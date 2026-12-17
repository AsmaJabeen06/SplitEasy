const express = require('express');
const path = require('node:path');
const connect = require('./backend/config/db');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(require('./backend/middleware/logger'));

app.use(express.json({ limit: '1mb' }));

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
app.use('/api/v1', (req, res) =>
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: 'Route not found'
        }
    })
);

// Serve frontend files
app.use(express.static(path.join(__dirname, 'frontend')));

// Error handling middleware
app.use(require('./backend/middleware/errorHandler'));

// Connect MongoDB and start server
connect()
    .then(() => {
        app.listen(PORT, () => {
            console.log('MongoDB connected successfully');
            console.log('SplitEasy ready');
            console.log(`Server running at http://localhost:${PORT}`);
        });
    })
    .catch(e => {
        console.error(e);
        process.exit(1);
    });