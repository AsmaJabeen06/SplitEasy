
const express = require('express');
const path = require('node:path');
const connect = require('./backend/config/db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(require('./backend/middleware/logger'));
app.use(express.json({ limit: '1mb' }));

// Reuse the MongoDB connection
let dbPromise;

function connectDB() {
    if (!dbPromise) {
        dbPromise = Promise.resolve()
            .then(() => connect())
            .catch(error => {
                dbPromise = null;
                throw error;
            });
    }

    return dbPromise;
}

// Connect to MongoDB before processing API requests
app.use('/api/v1', async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (error) {
        next(error);
    }
});

// API routes
for (const [url, file] of Object.entries({
    groups: 'group',
    expenses: 'expense',
    payments: 'payment',
    reports: 'report',
    import: 'import',
    auditlogs: 'audit'
})) {
    app.use(
        '/api/v1/' + url,
        require('./backend/routes/' + file + 'Routes')
    );
}

// Handle invalid API routes
app.use('/api/v1', (req, res) => {
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: 'Route not found'
        }
    });
});

// Serve frontend files
app.use(express.static(
    path.join(__dirname, 'frontend')
));

// Error handler
app.use(require('./backend/middleware/errorHandler'));

// Start server only when running locally
if (!process.env.VERCEL && require.main === module) {
    connectDB()
        .then(() => {
            app.listen(PORT, () => {
                console.log('MongoDB connected successfully');
                console.log('SplitEasy ready');
                console.log(`Server running at http://localhost:${PORT}`);
            });
        })
        .catch(error => {
            console.error(error);
            process.exit(1);
        });
}

// Export Express application for Vercel
module.exports = app;
