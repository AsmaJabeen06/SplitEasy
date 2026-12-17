
const $ = id => document.getElementById(id);

const esc = v => String(v ?? '').replace(
    /[&<>"']/g,
    c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c])
);

const ru = p => '₹' + (p / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

let group;
let members = [];
let expenses = [];
let state;
let editing = null;

// API requests
async function api(path, method = 'GET', body) {

    const response = await fetch('/api/v1' + path, {
        method,

        headers: {
            'Content-Type': 'application/json',

            ...(method === 'POST'
                ? { 'Idempotency-Key': crypto.randomUUID() }
                : {})
        },

        ...(body
            ? { body: JSON.stringify(body) }
            : {})
    });

    const result = await response.json();

    if (!result.success) {
        throw new Error(
            result.error.code + ': ' + result.error.message
        );
    }

    return result.data;
}

// Pop-up alerts
function notice(message) {
    window.alert(message);
}

// Error handling
function run(fn) {
    return async event => {

        if (event?.type === 'submit') {
            event.preventDefault();
        }

        try {
            await fn(event);
        } catch (error) {
            notice(error.message);
        }
    };
}

// Find member name
function name(id) {
    return members.find(m => m._id === id)?.name
        || 'Unknown';
}

// Populate member dropdowns
function options(id) {

    const old = $(id).value;

    $(id).innerHTML =
        '<option value="">Select a member</option>' +

        members.map(m => `
            <option value="${m._id}">
                ${esc(m.name)}
            </option>
        `).join('');

    $(id).value = old;
}

// Participant selection
function participants(
    selected = members.map(m => m._id),
    shares = {}
) {

    $('participants').innerHTML = members.map(m => `

        <label>

            <input
                type="checkbox"
                class="participant"
                value="${m._id}"
                ${selected.includes(m._id) ? 'checked' : ''}
            >

            ${esc(m.name)}

            <input
                class="form-control custom
                ${$('splitType').value === 'custom'
                    ? ''
                    : 'd-none'}"

                type="number"
                min="0"
                step="0.01"
                data-id="${m._id}"
                value="${shares[m._id] ?? 0}"
            >

        </label>

    `).join('');
}

// Refresh application data
async function refresh() {

    members = await api(`/groups/${group}/members`);

    expenses = await api(`/expenses?groupId=${group}`);

    state = await api(`/groups/${group}/summary`);

    for (const id of [
        'payer',
        'extraPayer',
        'from',
        'to'
    ]) {
        options(id);
    }

    participants();

    // Members list
    $('members').innerHTML = members.map(m => `

        <div class="member-row">

            👤 ${esc(m.name)}

            <button
                class="btn btn-sm btn-outline-danger"
                data-remove="${m._id}">
                Remove
            </button>

        </div>

    `).join('');

    // Expenses table
    $('expenses').innerHTML = expenses.map(e => `

        <tr>
            <td>${esc(e.description)}</td>
            <td>${ru(e.amountPaise)}</td>
            <td>${esc(name(e.paidBy))}</td>
            <td>${esc(e.splitType)}</td>

            <td>

                <button
                    class="btn btn-sm btn-outline-primary"
                    data-edit="${e._id}">
                    Edit
                </button>

                <button
                    class="btn btn-sm btn-outline-danger"
                    data-delete="${e._id}">
                    Remove
                </button>

            </td>
        </tr>

    `).join('');

    // Expense history
    $('history').innerHTML = expenses.map(e => `

        <div class="member-row">

            ${esc(e.description)} · ${ru(e.amountPaise)}

            <span>

                <button
                    class="btn btn-sm btn-outline-primary"
                    data-edit="${e._id}">
                    View
                </button>

                <button
                    class="btn btn-sm btn-outline-danger"
                    data-delete="${e._id}">
                    Delete
                </button>

            </span>

        </div>

    `).join('');

    // Dashboard cards
    $('cards').innerHTML = [

        [ru(state.totalExpenses), 'Total expenses'],
        [ru(state.repaid), 'Repaid so far'],
        [state.members, 'Members']

    ].map(([value, label]) => `

        <div class="col-4">

            <div class="metric">
                <strong>${value}</strong>
                <small>${label}</small>
            </div>

        </div>

    `).join('');

    // Individual balance summary
    $('balances').innerHTML = state.rows.map(r => `

        <tr>

            <td>${esc(r.name)}</td>
            <td>${ru(r.paid)}</td>
            <td>${ru(r.share)}</td>

            <td>
                ${[
                    r.sent
                        ? 'paid ' + ru(r.sent)
                        : '',

                    r.received
                        ? 'received ' + ru(r.received)
                        : ''

                ].filter(Boolean).join(', ') || '—'}
            </td>

            <td>

                <span class="${
                    r.balance < 0
                        ? 'negative'
                        : 'positive'
                }">

                    ${
                        r.balance > 0
                            ? '+'
                            : r.balance < 0
                                ? '−'
                                : ''
                    }

                    ${ru(Math.abs(r.balance))}

                </span>

            </td>

        </tr>

    `).join('');

    // Final settlement
    $('settlement').innerHTML =
        state.settlement.map(s => `

            <tr>
                <td>${esc(s.from)}</td>
                <td>${esc(s.to)}</td>
                <td>${ru(Math.round(s.amount * 100))}</td>
            </tr>

        `).join('') ||

        '<tr><td colspan="3">All expenses settled</td></tr>';

    owed();
}

// Calculate outstanding repayment amount
function owed() {

    const sender = state?.rows.find(
        r => r.id === $('from').value
    );

    const receiver = state?.rows.find(
        r => r.id === $('to').value
    );

    const outstanding = Math.max(
        0,
        Math.min(
            -(sender?.balance || 0),
            receiver?.balance || 0
        )
    );

    $('owed').textContent =
        'Outstanding amount: ' + ru(outstanding);
}

$('from').onchange = owed;
$('to').onchange = owed;

// Show custom split inputs
$('splitType').onchange = () => {

    document.querySelectorAll('.custom').forEach(input => {

        input.classList.toggle(
            'd-none',
            $('splitType').value !== 'custom'
        );

    });
};

// Add members
$('memberForm').onsubmit = run(async () => {

    const names = $('names').value
        .split(',')
        .map(n => n.trim());

    // Empty name validation
    if (!names.length || names.some(n => !n)) {
        throw new Error('Enter valid member names.');
    }

    // Maximum 25 characters per member
    if (names.some(n => n.length > 25)) {
        throw new Error(
            'Member name must not exceed 25 characters.'
        );
    }

    // Duplicate names in current input
    const uniqueNames = new Set(
        names.map(n => n.toLowerCase())
    );

    if (uniqueNames.size !== names.length) {
        throw new Error('Duplicate member name.');
    }

    // Check existing members
    const existingNames = new Set(
        members.map(m => m.name.toLowerCase())
    );

    if (names.some(n => existingNames.has(n.toLowerCase()))) {
        throw new Error('Member already exists.');
    }

    await api(
        `/groups/${group}/members`,
        'POST',
        { names }
    );

    $('names').value = '';

    await refresh();

    notice('Members added successfully.');
});

// Reset expense editing
function resetEdit() {

    editing = null;

    $('expenseForm').reset();

    $('expenseSubmit').textContent = 'Add Expense';

    $('cancelEdit').classList.add('d-none');

    participants();
}

$('cancelEdit').onclick = resetEdit;

// Add or update expense
$('expenseForm').onsubmit = run(async () => {

    const description = $('description').value.trim();

    const amount = Number($('amount').value);

    const payer = $('payer').value;

    const selected = [
        ...document.querySelectorAll('.participant:checked')
    ].map(e => e.value);

    if (!description) {
        throw new Error('Enter an expense description.');
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Enter a valid expense amount.');
    }

    if (!payer) {
        throw new Error('Select who paid the expense.');
    }

    if (!selected.length) {
        throw new Error('Select at least one participant.');
    }

    const body = {

        groupId: group,

        description,

        amount: $('amount').value,

        paidBy: payer,

        splitType: $('splitType').value,

        participants: selected,

        customShares: Object.fromEntries(

            [...document.querySelectorAll('.custom')]

                .filter(e => selected.includes(e.dataset.id))

                .map(e => [
                    e.dataset.id,
                    e.value
                ])
        )
    };

    const wasEditing = Boolean(editing);

    await api(

        '/expenses' + (editing ? '/' + editing : ''),

        editing ? 'PATCH' : 'POST',

        body
    );

    resetEdit();

    await refresh();

    notice(
        wasEditing
            ? 'Expense updated successfully.'
            : 'Expense added successfully.'
    );
});

// Member removal and expense actions
document.addEventListener('click', run(async event => {

    const data = event.target.dataset;

    // Remove member
    if (data.remove) {

        if (confirm('Are you sure you want to remove this member?')) {

            await api(
                `/groups/${group}/members/${data.remove}`,
                'DELETE'
            );

            await refresh();

            notice('Member removed successfully.');
        }
    }

    // Remove expense
    if (data.delete) {

        if (confirm('Are you sure you want to remove this expense?')) {

            await api(
                '/expenses/' + data.delete,
                'DELETE'
            );

            await refresh();

            notice('Expense removed successfully.');
        }
    }

    // Edit expense
    if (data.edit) {

        const expense = expenses.find(
            e => e._id === data.edit
        );

        if (!expense) {
            throw new Error('Expense not found.');
        }

        editing = expense._id;

        $('description').value = expense.description;

        $('amount').value = expense.amountPaise / 100;

        $('payer').value = expense.paidBy;

        $('splitType').value = expense.splitType;

        participants(

            expense.shares.map(s => s.memberId),

            Object.fromEntries(

                expense.shares.map(s => [
                    s.memberId,
                    s.paise / 100
                ])
            )
        );

        $('expenseSubmit').textContent = 'Update Expense';

        $('cancelEdit').classList.remove('d-none');

        $('expenseForm').scrollIntoView({
            behavior: 'smooth'
        });
    }
}));

// Tax and tip
async function extras() {

    const tax = Number($('tax').value);
    const tip = Number($('tip').value);

    if (
        !Number.isFinite(tax) ||
        !Number.isFinite(tip) ||
        tax < 0 ||
        tip < 0
    ) {
        throw new Error('Enter valid tax and tip amounts.');
    }

    if ((tax > 0 || tip > 0) && !$('extraPayer').value) {
        throw new Error('Select who paid the tax or tip.');
    }

    await api(

        `/groups/${group}/extras`,

        'PATCH',

        {
            tax: $('tax').value,
            tip: $('tip').value,
            paidBy: $('extraPayer').value
        }
    );

    await refresh();
}

$('extraForm').onsubmit = run(extras);

$('calculate').onclick = run(extras);

// Record repayment
$('paymentForm').onsubmit = run(async () => {

    const from = $('from').value;
    const to = $('to').value;
    const amount = Number($('payment').value);

    if (!from || !to) {
        throw new Error('Select both sender and receiver.');
    }

    if (from === to) {
        throw new Error('Sender and receiver cannot be the same.');
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Enter a valid repayment amount.');
    }

    const payment = await api(

        '/payments',

        'POST',

        {
            groupId: group,
            from,
            to,
            amount: $('payment').value
        }
    );

    await refresh();

    $('payment').value = '';

    $('paymentNotice').innerHTML = `

        <div class="alert alert-success">

            ✓ Payment of ₹${payment.amount} recorded:
            ${esc(payment.from)} to ${esc(payment.to)}

        </div>

    `;

    notice(
        `Payment of ₹${payment.amount} recorded: ` +
        `${payment.from} to ${payment.to}`
    );
});

// Clear expense history
$('clear').onclick = run(async () => {

    if (!expenses.length) {
        notice('No expenses to clear.');
        return;
    }

    if (confirm('Are you sure you want to clear expense history?')) {

        for (const expense of expenses) {

            await api(
                '/expenses/' + expense._id,
                'DELETE'
            );
        }

        await refresh();

        notice('Expense history cleared successfully.');
    }
});

// Generate settlement summary
function textSummary() {

    return 'SplitEasy\n' +

        state.settlement.map(s =>

            `${s.from} pays ${s.to} ₹${s.amount.toFixed(2)}`

        ).join('\n');
}

// Copy summary
$('copy').onclick = run(async () => {

    await navigator.clipboard.writeText(textSummary());

    notice('Summary copied successfully.');
});

// Share summary
$('share').onclick = run(async () => {

    if (navigator.share) {

        await navigator.share({
            text: textSummary()
        });

    } else {

        await navigator.clipboard.writeText(textSummary());

        notice('Summary copied successfully.');
    }
});

// Convert HTML validation errors into pop-ups
document.addEventListener('invalid', event => {

    event.preventDefault();

    window.alert(event.target.validationMessage);

    event.target.focus();

}, true);

// Initialise application
(async () => {

    try {

        const groups = await api('/groups');

        if (!groups.length) {
            throw new Error('Run npm run seed first.');
        }

        group = groups[0]._id;

        $('tax').value =
            (groups[0].taxPaise || 0) / 100;

        $('tip').value =
            (groups[0].tipPaise || 0) / 100;

        await refresh();

        $('extraPayer').value =
            groups[0].extraPaidBy || '';

    } catch (error) {

        notice(error.message);
    }

})();
