// Global variables
let currentUser = null;
let stocks = [];
let portfolio = [];
let transactions = [];

// API Base URL
const API_BASE = 'http://localhost:3000/api';

// Real API calls
async function makeAPICall(endpoint, options = {}) {
    try {
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        if (options.body) {
            config.body = JSON.stringify(options.body);
        }

        const response = await fetch(`${API_BASE}${endpoint}`, config);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `API error: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error('API call failed:', error);
        throw error;
    }
}

// DOM Content Loaded
document.addEventListener('DOMContentLoaded', function() {
    checkLoginStatus();
    loadStocks();
});

// Login System
async function login() {
    const userId = parseInt(document.getElementById('loginUserId').value);
    
    if (!userId || userId < 1) {
        showNotification('Please enter a valid User ID', 'error');
        return;
    }

    try {
        // Verify user exists
        const userData = await makeAPICall(`/user/${userId}`);
        
        currentUser = {
            id: userId,
            name: userData.username,
            balance: userData.balance,
            role: userData.role,
            isAdmin: userData.role === 'admin'
        };
        
        document.getElementById('currentUser').textContent = currentUser.name;
        document.getElementById('loginSection').classList.add('hidden');
        document.getElementById('mainApp').classList.remove('hidden');
        
        if (currentUser.isAdmin) {
            document.getElementById('adminTab').classList.remove('hidden');
        }
        
        // Save to localStorage
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        loadUserData();
        showNotification(`Welcome ${currentUser.name}!`, 'success');
    } catch (error) {
        showNotification('Login failed: User not found', 'error');
    }
}

function logout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    document.getElementById('loginSection').classList.remove('hidden');
    document.getElementById('mainApp').classList.add('hidden');
    showNotification('Logged out successfully', 'success');
}

function checkLoginStatus() {
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        document.getElementById('loginSection').classList.add('hidden');
        document.getElementById('mainApp').classList.remove('hidden');
        
        if (currentUser.isAdmin) {
            document.getElementById('adminTab').classList.remove('hidden');
        }
        
        document.getElementById('currentUser').textContent = currentUser.name;
        loadUserData();
    }
}

// Tab Navigation
function showTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Remove active class from all buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected tab
    document.getElementById(tabName).classList.add('active');
    
    // Add active class to clicked button
    event.target.classList.add('active');
    
    // Load tab-specific data
    switch(tabName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'stocks':
            loadStocks();
            break;
        case 'portfolio':
            loadPortfolio();
            break;
        case 'transactions':
            loadTransactions();
            break;
        case 'admin':
            loadAdminData();
            break;
    }
}

// Data Loading Functions
async function loadUserData() {
    if (!currentUser) return;
    
    try {
        const [portfolioData, transactionsData] = await Promise.all([
            makeAPICall(`/portfolio/${currentUser.id}`),
            makeAPICall(`/transactions/${currentUser.id}`)
        ]);
        
        portfolio = portfolioData;
        transactions = transactionsData;
        
        updateDashboard();
        updateTradeForm();
    } catch (error) {
        showNotification('Error loading user data', 'error');
    }
}

async function loadStocks() {
    try {
        const stocksData = await makeAPICall('/stocks');
        stocks = stocksData;
        displayStocks();
        updateTradeStocks();
    } catch (error) {
        showNotification('Error loading stocks', 'error');
    }
}

async function loadPortfolio() {
    if (!currentUser) return;
    
    try {
        const portfolioData = await makeAPICall(`/portfolio/${currentUser.id}`);
        displayPortfolio(portfolioData);
    } catch (error) {
        showNotification('Error loading portfolio', 'error');
    }
}

async function loadTransactions() {
    if (!currentUser) return;
    
    try {
        const transactionsData = await makeAPICall(`/transactions/${currentUser.id}`);
        displayTransactions(transactionsData);
    } catch (error) {
        showNotification('Error loading transactions', 'error');
    }
}

function loadDashboard() {
    updateDashboard();
}

function loadAdminData() {
    updateAdminStocks();
}

// Display Functions
function displayStocks() {
    const stocksList = document.getElementById('stocksList');
    
    if (stocks.length === 0) {
        stocksList.innerHTML = '<div class="card">No stocks available</div>';
        return;
    }
    
    stocksList.innerHTML = stocks.map(stock => `
        <div class="stock-card">
            <div class="stock-header">
                <div class="stock-name">${stock.stock_name}</div>
                <div class="stock-price">₹${parseFloat(stock.current_price).toFixed(2)}</div>
            </div>
            <div class="stock-info">
                <div>Stock ID: ${stock.stock_id}</div>
                <div>Available for trading</div>
            </div>
        </div>
    `).join('');
}

function displayPortfolio(portfolioData) {
    const portfolioList = document.getElementById('portfolioList');
    const userPortfolio = portfolioData.filter(item => item.quantity > 0);
    
    if (userPortfolio.length === 0) {
        portfolioList.innerHTML = '<div class="card">No stocks in portfolio</div>';
        return;
    }
    
    portfolioList.innerHTML = userPortfolio.map(item => {
        const value = item.quantity * item.current_price;
        return `
            <div class="portfolio-card">
                <div class="portfolio-header">
                    <div class="stock-name">${item.stock_name}</div>
                    <div class="stock-price">₹${value.toFixed(2)}</div>
                </div>
                <div class="portfolio-info">
                    <div>Quantity: ${item.quantity}</div>
                    <div>Current Price: ₹${parseFloat(item.current_price).toFixed(2)}</div>
                    <div>Total Value: ₹${value.toFixed(2)}</div>
                </div>
            </div>
        `;
    }).join('');
}

function displayTransactions(transactionsData) {
    const transactionsList = document.getElementById('transactionsList');
    
    if (transactionsData.length === 0) {
        transactionsList.innerHTML = '<div class="card">No transactions yet</div>';
        return;
    }
    
    transactionsList.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Stock</th>
                    <th>Type</th>
                    <th>Quantity</th>
                    <th>Amount</th>
                </tr>
            </thead>
            <tbody>
                ${transactionsData.map(transaction => {
                    const date = new Date(transaction.transaction_date);
                    return `
                        <tr>
                            <td>${date.toLocaleDateString()} ${date.toLocaleTimeString()}</td>
                            <td>${transaction.stock_name || 'N/A'}</td>
                            <td>
                                <span class="transaction-type ${transaction.transaction_type.toLowerCase()}">
                                    ${transaction.transaction_type}
                                </span>
                            </td>
                            <td>${transaction.quantity}</td>
                            <td>₹${parseFloat(transaction.total_amount).toFixed(2)}</td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;
}

async function updateDashboard() {
    if (!currentUser) return;
    
    try {
        const [balance, portfolioValue] = await Promise.all([
            get_user_balance(currentUser.id),
            get_portfolio_value(currentUser.id)
        ]);
        
        const stocksOwned = portfolio.filter(item => item.quantity > 0).length;
        
        document.getElementById('cashBalance').textContent = `₹${parseFloat(balance).toFixed(2)}`;
        document.getElementById('portfolioValue').textContent = `₹${parseFloat(portfolioValue).toFixed(2)}`;
        document.getElementById('totalNetWorth').textContent = `₹${(parseFloat(balance) + parseFloat(portfolioValue)).toFixed(2)}`;
        document.getElementById('stocksOwned').textContent = stocksOwned;
        
        // Update recent transactions
        const recentTransactions = document.getElementById('recentTransactions');
        const recent = transactions.slice(0, 5);
        
        if (recent.length === 0) {
            recentTransactions.innerHTML = '<div class="no-data">No recent transactions</div>';
        } else {
            recentTransactions.innerHTML = recent.map(transaction => {
                return `
                    <div class="transaction-item">
                        <div class="transaction-type ${transaction.transaction_type.toLowerCase()}">
                            ${transaction.transaction_type}
                        </div>
                        <div class="transaction-stock">${transaction.stock_name || 'N/A'}</div>
                        <div class="transaction-amount">₹${parseFloat(transaction.total_amount).toFixed(2)}</div>
                    </div>
                `;
            }).join('');
        }
        
        // Update top stocks
        const topStocks = document.getElementById('topStocks');
        const top5Stocks = stocks.slice(0, 5);
        
        topStocks.innerHTML = top5Stocks.map(stock => `
            <div class="stock-item">
                <div class="stock-name">${stock.stock_name}</div>
                <div class="stock-price">₹${parseFloat(stock.current_price).toFixed(2)}</div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error updating dashboard:', error);
    }
}

// Trade Functions
function updateTradeStocks() {
    const select = document.getElementById('tradeStockId');
    select.innerHTML = '<option value="">Select a stock</option>' +
        stocks.map(stock => 
            `<option value="${stock.stock_id}">${stock.stock_name} (₹${parseFloat(stock.current_price).toFixed(2)})</option>`
        ).join('');
}

async function updateTradeInfo() {
    const stockId = parseInt(document.getElementById('tradeStockId').value);
    const quantity = parseInt(document.getElementById('tradeQuantity').value) || 0;
    
    if (!stockId || quantity <= 0) {
        document.getElementById('currentPrice').textContent = '-';
        document.getElementById('totalAmount').textContent = '-';
        document.getElementById('availableBalance').textContent = '-';
        document.getElementById('ownedQuantity').textContent = '-';
        return;
    }
    
    const stock = stocks.find(s => s.stock_id === stockId);
    const portfolioItem = portfolio.find(p => p.stock_id === stockId);
    
    if (stock) {
        const total = stock.current_price * quantity;
        const balance = await get_user_balance(currentUser.id);
        
        document.getElementById('currentPrice').textContent = `₹${parseFloat(stock.current_price).toFixed(2)}`;
        document.getElementById('totalAmount').textContent = `₹${total.toFixed(2)}`;
        document.getElementById('availableBalance').textContent = `₹${parseFloat(balance).toFixed(2)}`;
        document.getElementById('ownedQuantity').textContent = portfolioItem ? portfolioItem.quantity : 0;
    }
}

async function executeTrade(type) {
    if (!currentUser) {
        showNotification('Please login first', 'error');
        return;
    }
    
    const stockId = parseInt(document.getElementById('tradeStockId').value);
    const quantity = parseInt(document.getElementById('tradeQuantity').value);
    
    if (!stockId || !quantity || quantity <= 0) {
        showNotification('Please select a stock and enter valid quantity', 'error');
        return;
    }
    
    try {
        const result = await makeAPICall(type === 'BUY' ? '/buy' : '/sell', {
            method: 'POST',
            body: {
                userId: currentUser.id,
                stockId: stockId,
                quantity: quantity
            }
        });
        
        showNotification(result.message, 'success');
        
        // Reload data
        await loadUserData();
        await updateTradeInfo();
        
    } catch (error) {
        showNotification('Trade failed: ' + error.message, 'error');
    }
}

// Admin Functions
async function addUser() {
    if (!currentUser || !currentUser.isAdmin) {
        showNotification('Admin access required', 'error');
        return;
    }
    
    const username = document.getElementById('newUsername').value.trim();
    const email = document.getElementById('newEmail').value.trim();
    const balance = parseFloat(document.getElementById('newBalance').value);
    const role = document.getElementById('newRole').value;
    
    if (!username || !email) {
        showNotification('Please fill all fields', 'error');
        return;
    }
    
    if (balance < 0) {
        showNotification('Balance cannot be negative', 'error');
        return;
    }
    
    try {
        const result = await makeAPICall('/admin/users', {
            method: 'POST',
            body: {
                adminId: currentUser.id,
                username: username,
                email: email,
                balance: balance,
                role: role
            }
        });
        
        showNotification(result.message, 'success');
        
        // Clear form
        document.getElementById('newUsername').value = '';
        document.getElementById('newEmail').value = '';
        document.getElementById('newBalance').value = '10000';
        
    } catch (error) {
        showNotification('Failed to add user: ' + error.message, 'error');
    }
}

async function addStock() {
    if (!currentUser || !currentUser.isAdmin) {
        showNotification('Admin access required', 'error');
        return;
    }
    
    const stockName = document.getElementById('newStockName').value.trim();
    const price = parseFloat(document.getElementById('newStockPrice').value);
    
    if (!stockName || !price || price <= 0) {
        showNotification('Please fill all fields with valid values', 'error');
        return;
    }
    
    try {
        const result = await makeAPICall('/admin/stocks', {
            method: 'POST',
            body: {
                adminId: currentUser.id,
                stockName: stockName,
                currentPrice: price
            }
        });
        
        showNotification(result.message, 'success');
        
        // Clear form and reload stocks
        document.getElementById('newStockName').value = '';
        document.getElementById('newStockPrice').value = '100';
        await loadStocks();
        
    } catch (error) {
        showNotification('Failed to add stock: ' + error.message, 'error');
    }
}

async function updateStockPrice() {
    if (!currentUser || !currentUser.isAdmin) {
        showNotification('Admin access required', 'error');
        return;
    }
    
    const stockId = parseInt(document.getElementById('updateStockId').value);
    const newPrice = parseFloat(document.getElementById('updateStockPrice').value);
    
    if (!stockId || !newPrice || newPrice <= 0) {
        showNotification('Please select a stock and enter valid price', 'error');
        return;
    }
    
    try {
        const result = await makeAPICall(`/admin/stocks/${stockId}`, {
            method: 'PUT',
            body: {
                adminId: currentUser.id,
                newPrice: newPrice
            }
        });
        
        showNotification(result.message, 'success');
        
        // Clear form and reload stocks
        document.getElementById('updateStockPrice').value = '';
        await loadStocks();
        
    } catch (error) {
        showNotification('Failed to update price: ' + error.message, 'error');
    }
}

function updateAdminStocks() {
    const select = document.getElementById('updateStockId');
    select.innerHTML = '<option value="">Select stock</option>' +
        stocks.map(stock => 
            `<option value="${stock.stock_id}">${stock.stock_name} (Current: ₹${parseFloat(stock.current_price).toFixed(2)})</option>`
        ).join('');
}

function updateTradeForm() {
    updateTradeStocks();
    updateTradeInfo();
}

// Search Functionality
function searchStocks() {
    const searchTerm = document.getElementById('stockSearch').value.toLowerCase();
    const filteredStocks = stocks.filter(stock => 
        stock.stock_name.toLowerCase().includes(searchTerm)
    );
    
    const stocksList = document.getElementById('stocksList');
    
    if (filteredStocks.length === 0) {
        stocksList.innerHTML = '<div class="card">No stocks found</div>';
        return;
    }
    
    stocksList.innerHTML = filteredStocks.map(stock => `
        <div class="stock-card">
            <div class="stock-header">
                <div class="stock-name">${stock.stock_name}</div>
                <div class="stock-price">₹${parseFloat(stock.current_price).toFixed(2)}</div>
            </div>
            <div class="stock-info">
                <div>Stock ID: ${stock.stock_id}</div>
                <div>Available for trading</div>
            </div>
        </div>
    `).join('');
}

// Helper functions that call the API
async function get_user_balance(userId) {
    try {
        const result = await makeAPICall(`/user/${userId}/balance`);
        return result.balance;
    } catch (error) {
        console.error('Error getting balance:', error);
        return 0;
    }
}

async function get_portfolio_value(userId) {
    try {
        const result = await makeAPICall(`/user/${userId}/portfolio-value`);
        return result.portfolio_value;
    } catch (error) {
        console.error('Error getting portfolio value:', error);
        return 0;
    }
}

// Notification System
function showNotification(message, type = 'info') {
    const notification = document.getElementById('notification');
    const messageElement = document.getElementById('notificationMessage');
    
    messageElement.textContent = message;
    notification.className = `notification ${type}`;
    notification.classList.remove('hidden');
    
    setTimeout(() => {
        hideNotification();
    }, 5000);
}

function hideNotification() {
    document.getElementById('notification').classList.add('hidden');
}

// Utility function to format numbers
function formatCurrency(amount) {
    return '₹' + parseFloat(amount).toFixed(2);
}

// Add CSS classes for transaction types
const style = document.createElement('style');
style.textContent = `
    .transaction-type.buy {
        color: #28a745;
        font-weight: bold;
    }
    .transaction-type.sell {
        color: #dc3545;
        font-weight: bold;
    }
    .no-data {
        text-align: center;
        color: #6c757d;
        font-style: italic;
    }
    .transaction-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px;
        border-bottom: 1px solid #e9ecef;
    }
    .transaction-item:last-child {
        border-bottom: none;
    }
    .stock-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 0;
        border-bottom: 1px solid #e9ecef;
    }
`;
document.head.appendChild(style);