
const Expense = require('../models/Expense');
const Member = require('../models/Member');

const audit = require('../utils/audit');
const split = require('../utils/splitExpense');

const { lock } = require('../middleware/idempotency');

const {
    fail,
    id,
    money,
    str
} = require('../middleware/validation');

// Validate and prepare expense fields
async function fields(b, groupId, session) {

    const members = await Member.find({

        groupId,

        isDeleted: false

    }).sort({
        order: 1
    }).session(session);

    const ids = new Set(

        members.map(m => String(m._id))
    );

    // Validate payer
    if (!ids.has(String(b.paidBy))) {

        fail('Invalid payer');
    }

    // Validate participants
    if (

        !Array.isArray(b.participants) ||

        !b.participants.length ||

        new Set(
            b.participants.map(String)
        ).size !== b.participants.length ||

        b.participants.some(
            p => !ids.has(String(p))
        )

    ) {

        fail('Invalid participants');
    }

    // Convert amount to integer paise
    const amountPaise = money(b.amount);

    const splitType = b.splitType || 'equal';

    if (!['equal', 'custom'].includes(splitType)) {
        fail('Invalid split type');
    }

    // Custom split validation
    const custom = {};

    if (splitType === 'custom') {

        for (const participant of b.participants) {

            custom[participant] = money(

                b.customShares?.[participant],

                true
            );
        }
    }

    // Validate date
    const date = b.date ||
        new Date().toISOString().slice(0, 10);

    if (

        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||

        Number.isNaN(Date.parse(date)) ||

        new Date(date).toISOString().slice(0, 10) !== date

    ) {

        fail('Invalid date');
    }

    return {

        groupId,

        description: str(b.description),

        // Category is optional in the frontend
        category: str(b.category ?? 'Other'),

        amountPaise,

        paidBy: b.paidBy,

        splitType,

        shares: split(

            amountPaise,

            members.filter(m =>

                b.participants
                    .map(String)
                    .includes(String(m._id))
            ),

            splitType,

            custom
        ),

        date
    };
}

exports.fields = fields;

// GET all expenses
exports.list = async (req, res) => {

    const expenses = await Expense.find({

        isDeleted: false,

        ...(req.query.groupId

            ? {
                groupId: id(req.query.groupId)
            }

            : {})
    }).sort({
        createdAt: 1
    });

    res.json({

        success: true,

        data: expenses
    });
};

// Find an active expense
async function find(req, session) {

    const expense = await Expense.findOne({

        _id: id(req.params.id),

        isDeleted: false

    }).session(session || null);

    if (!expense) {

        fail(
            'Expense not found',
            404,
            'NOT_FOUND'
        );
    }

    return expense;
}

// GET single expense
exports.one = async (req, res) => {

    res.json({

        success: true,

        data: await find(req)
    });
};

// POST create expense
exports.create = async (req, session) => {

    await lock(
        req.body.groupId,
        session
    );

    const expenseFields = await fields(

        req.body,

        req.body.groupId,

        session
    );

    const [expense] = await Expense.create(

        [expenseFields],

        {
            session
        }
    );

    await audit(

        Expense,

        'create',

        null,

        expense.toObject(),

        session
    );

    return expense;
};

// PATCH update expense
exports.update = async (req, session) => {

    let expense = await find(req, session);

    await lock(
        expense.groupId,
        session
    );

    // Read the latest expense after acquiring the group lock
    expense = await find(req, session);

    const old = expense.toObject();

    const body = {

        description: expense.description,

        category: expense.category || 'Other',

        amount: expense.amountPaise / 100,

        paidBy: String(expense.paidBy),

        participants: expense.shares.map(

            share => String(share.memberId)
        ),

        splitType: expense.splitType,

        customShares: Object.fromEntries(

            expense.shares.map(share => [

                String(share.memberId),

                share.paise / 100
            ])
        ),

        date: expense.date,

        ...req.body
    };

    expense.set(

        await fields(

            body,

            expense.groupId,

            session
        )
    );

    await expense.save({
        session
    });

    await audit(

        Expense,

        'update',

        old,

        expense.toObject(),

        session
    );

    return expense;
};

// DELETE expense using soft deletion
exports.remove = async (req, session) => {

    let expense = await find(req, session);

    await lock(
        expense.groupId,
        session
    );

    expense = await find(req, session);

    const old = expense.toObject();

    expense.isDeleted = true;

    await expense.save({
        session
    });

    await audit(

        Expense,

        'delete',

        old,

        expense.toObject(),

        session
    );

    return expense;
};
