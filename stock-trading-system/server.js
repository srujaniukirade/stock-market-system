const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3306;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve frontend files

// MySQL Connection
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root', // your MySQL username
    password: 'Srujani@2023', // your MySQL password
    database: 'StockDB'
});

db.connect((err) => {
    if (err) {
        console.error('Database connection failed: ' + err.stack);
        return;
    }
    console.log('Connected to MySQL database');
});

// API Routes

// Get all stocks
app.get('/api/stocks', (req, res) => {
    db.query('SELECT * FROM Stocks', (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(results);
    });
});

// Get user portfolio
app.get('/api/portfolio/:userId', (req, res) => {
    const userId = req.params.userId;
    const query = `
        SELECT p.*, s.stock_name, s.current_price 
        FROM Portfolio p 
        JOIN Stocks s ON p.stock_id = s.stock_id 
        WHERE p.user_id = ?
    `;
    
    db.query(query, [userId], (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(results);
    });
});

// Get user transactions
app.get('/api/transactions/:userId', (req, res) => {
    const userId = req.params.userId;
    const query = `
        SELECT t.*, s.stock_name 
        FROM Transactions t 
        JOIN Stocks s ON t.stock_id = s.stock_id 
        WHERE t.user_id = ? 
        ORDER BY t.transaction_date DESC
    `;
    
    db.query(query, [userId], (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(results);
    });
});

// Get user data
app.get('/api/user/:userId', (req, res) => {
    const userId = req.params.userId;
    
    db.query('SELECT * FROM Users WHERE user_id = ?', [userId], (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        if (results.length === 0) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        
        res.json(results[0]);
    });
});

// Buy stock
app.post('/api/buy', (req, res) => {
    const { userId, stockId, quantity } = req.body;
    
    // Call the MySQL procedure
    const query = 'CALL buy_stock(?, ?, ?)';
    
    db.query(query, [userId, stockId, quantity], (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ message: 'Buy order executed successfully' });
    });
});

// Sell stock
app.post('/api/sell', (req, res) => {
    const { userId, stockId, quantity } = req.body;
    
    // Call the MySQL procedure
    const query = 'CALL sell_stock(?, ?, ?)';
    
    db.query(query, [userId, stockId, quantity], (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ message: 'Sell order executed successfully' });
    });
});

// Admin: Add user
app.post('/api/admin/users', (req, res) => {
    const { adminId, username, email, balance, role } = req.body;
    
    // Verify admin privileges
    db.query('SELECT role FROM Users WHERE user_id = ?', [adminId], (err, results) => {
        if (err || results.length === 0 || results[0].role !== 'admin') {
            res.status(403).json({ error: 'Admin access required' });
            return;
        }
        
        // Add user using the function
        const query = 'SELECT admin_add_user(?, ?, ?, ?, ?) as result';
        db.query(query, [adminId, username, email, balance, role], (err, results) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json({ message: results[0].result });
        });
    });
});

// Admin: Add stock
app.post('/api/admin/stocks', (req, res) => {
    const { adminId, stockName, currentPrice } = req.body;
    
    // Verify admin privileges
    db.query('SELECT role FROM Users WHERE user_id = ?', [adminId], (err, results) => {
        if (err || results.length === 0 || results[0].role !== 'admin') {
            res.status(403).json({ error: 'Admin access required' });
            return;
        }
        
        // Add stock using the function
        const query = 'SELECT admin_add_stock(?, ?, ?) as result';
        db.query(query, [adminId, stockName, currentPrice], (err, results) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json({ message: results[0].result });
        });
    });
});

// Admin: Update stock price
app.put('/api/admin/stocks/:stockId', (req, res) => {
    const { adminId, newPrice } = req.body;
    const stockId = req.params.stockId;
    
    // Verify admin privileges
    db.query('SELECT role FROM Users WHERE user_id = ?', [adminId], (err, results) => {
        if (err || results.length === 0 || results[0].role !== 'admin') {
            res.status(403).json({ error: 'Admin access required' });
            return;
        }
        
        // Update stock price using the function
        const query = 'SELECT admin_update_stock_price(?, ?, ?) as result';
        db.query(query, [adminId, stockId, newPrice], (err, results) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json({ message: results[0].result });
        });
    });
});

// Get user balance
app.get('/api/user/:userId/balance', (req, res) => {
    const userId = req.params.userId;
    
    const query = 'SELECT get_user_balance(?) as balance';
    db.query(query, [userId], (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ balance: results[0].balance });
    });
});

// Get portfolio value
app.get('/api/user/:userId/portfolio-value', (req, res) => {
    const userId = req.params.userId;
    
    const query = 'SELECT get_portfolio_value(?) as portfolio_value';
    db.query(query, [userId], (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ portfolio_value: results[0].portfolio_value });
    });
});

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});