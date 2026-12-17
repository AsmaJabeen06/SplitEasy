
const mongoose = require('mongoose');

const schema = new mongoose.Schema({

    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    name: {
        type: String,
        required: [true, 'Member name is required.'],
        trim: true,

        minlength: [
            1,
            'Member name cannot be empty.'
        ],

        maxlength: [
            25,
            'Member name must not exceed 25 characters.'
        ]
    },

    order: {
        type: Number,
        required: true
    },

    isDeleted: {
        type: Boolean,
        default: false
    }

}, {
    timestamps: true
});

// Index for efficient group member queries
schema.index({
    groupId: 1,
    createdAt: 1
});

// Prevent duplicate active member names
schema.index(

    {
        groupId: 1,
        name: 1
    },

    {
        unique: true,

        partialFilterExpression: {
            isDeleted: false
        },

        collation: {
            locale: 'en',
            strength: 2
        }
    }
);

module.exports = mongoose.model(
    'Member',
    schema,
    'members'
);
