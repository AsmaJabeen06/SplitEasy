const Group = require('../models/Group');
const Member = require('../models/Member');
const Expense = require('../models/Expense');
const Payment = require('../models/Payment');

const audit = require('../utils/audit');
const summary = require('../utils/settlement');

const { lock } = require('../middleware/idempotency');

const {
    fail,
    id,
    str,
    money
} = require('../middleware/validation');

// List groups
exports.list = async (req, res) => {

    res.json({
        success: true,
        data: await Group.find({
            isDeleted: false
        })
    });

};

// List members
exports.members = async (req, res) => {

    res.json({
        success: true,
        data: await Member.find({
            groupId: id(req.params.id),
            isDeleted: false
        }).sort({ order: 1 })
    });

};

// Add members
exports.add = async (req, s) => {

    const groupId = req.params.id;

    await lock(groupId, s);

    const names = req.body.names || [req.body.name];

    if (!Array.isArray(names) || !names.length) {
        fail('Enter names');
    }

    const last = await Member.findOne({
        groupId
    }).sort({
        order: -1
    }).session(s);

    let order = (last?.order ?? -1) + 1;

    const out = [];

    for (const name of names) {

        const cleanName = str(name);

        if (cleanName.length > 25) {
            fail('Member name must not exceed 25 characters');
        }

        const [m] = await Member.create([{
            groupId,
            name: cleanName,
            order: order++
        }], {
            session: s
        });

        await audit(
            Member,
            'create',
            null,
            m.toObject(),
            s
        );

        out.push(m);
    }

    return out;
};

// Remove member
exports.remove = async (req, s) => {

    const groupId = req.params.id;

    const g = await lock(groupId, s);

    const m = await Member.findOne({
        _id: id(req.params.memberId),
        groupId,
        isDeleted: false
    }).session(s);

    if (!m) {
        fail('Member not found', 404, 'NOT_FOUND');
    }

    const hasExpenses = await Expense.exists({
        groupId,
        isDeleted: false
    }).session(s);

    if (hasExpenses) {

        const usedInExpenses = await Expense.exists({
            groupId,
            isDeleted: false,
            $or: [
                { paidBy: m._id },
                { 'shares.memberId': m._id }
            ]
        }).session(s);

        if (usedInExpenses) {
            fail(
                'Remove expenses involving this member first',
                409,
                'DUPLICATE'
            );
        }

        const usedInPayments = await Payment.exists({
            groupId,
            isDeleted: false,
            $or: [
                { from: m._id },
                { to: m._id }
            ]
        }).session(s);

        if (usedInPayments) {
            fail(
                'Member has active repayment records',
                409,
                'DUPLICATE'
            );
        }

        if (
            ((g.taxPaise || 0) + (g.tipPaise || 0)) > 0 &&
            String(g.extraPaidBy) === String(m._id)
        ) {
            fail(
                'Member is assigned as tax or tip payer',
                409,
                'DUPLICATE'
            );
        }

    } else {

        // Clear remaining repayments when no expenses exist
        const payments = await Payment.find({
            groupId,
            isDeleted: false
        }).session(s);

        for (const payment of payments) {

            const oldPayment = payment.toObject();

            payment.isDeleted = true;

            await payment.save({
                session: s
            });

            await audit(
                Payment,
                'delete',
                oldPayment,
                payment.toObject(),
                s
            );
        }

        // Reset tax and tip
        const oldGroup = g.toObject();

        g.taxPaise = 0;
        g.tipPaise = 0;
        g.extraPaidBy = undefined;

        await g.save({
            session: s
        });

        await audit(
            Group,
            'update',
            oldGroup,
            g.toObject(),
            s
        );
    }

    const old = m.toObject();

    m.isDeleted = true;

    await m.save({
        session: s
    });

    await audit(
        Member,
        'delete',
        old,
        m.toObject(),
        s
    );

    return m;
};

// Group summary
exports.summary = async (req, res) => {

    const groupId = id(req.params.id);

    if (!await Group.exists({
        _id: groupId,
        isDeleted: false
    })) {
        fail('Group not found', 404, 'NOT_FOUND');
    }

    res.json({
        success: true,
        data: await summary(groupId)
    });

};

// Group settlement
exports.settlement = async (req, res) => {

    const groupId = id(req.params.id);

    if (!await Group.exists({
        _id: groupId,
        isDeleted: false
    })) {
        fail('Group not found', 404, 'NOT_FOUND');
    }

    const result = await summary(groupId);

    res.json({
        success: true,
        data: result.settlement.map(
            ({ from, to, amount }) => ({
                from,
                to,
                amount
            })
        )
    });

};

// Add or update tax and tip
exports.extra = async (req, s) => {

    const g = await lock(req.params.id, s);

    const old = g.toObject();

    g.taxPaise = money(req.body.tax ?? 0, true);

    g.tipPaise = money(req.body.tip ?? 0, true);

    if (g.taxPaise + g.tipPaise) {

        const validPayer = await Member.exists({
            _id: id(req.body.paidBy),
            groupId: g._id,
            isDeleted: false
        }).session(s);

        const hasExpenses = await Expense.exists({
            groupId: g._id,
            isDeleted: false
        }).session(s);

        if (!validPayer || !hasExpenses) {
            fail('Select payer and add expense first');
        }

        g.extraPaidBy = req.body.paidBy;

    } else {

        g.extraPaidBy = undefined;

    }

    await g.save({
        session: s
    });

    await audit(
        Group,
        'update',
        old,
        g.toObject(),
        s
    );

    return g;
};


