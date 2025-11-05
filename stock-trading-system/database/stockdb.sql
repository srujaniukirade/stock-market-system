-- Clean up first
DROP DATABASE IF EXISTS StockDB;
CREATE DATABASE StockDB;
USE StockDB;

-- Create tables with role management
CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100),
    balance DECIMAL(10,2) DEFAULT 10000.00,
    role ENUM('user', 'admin') DEFAULT 'user'
);

CREATE TABLE Stocks (
    stock_id INT AUTO_INCREMENT PRIMARY KEY,
    stock_name VARCHAR(50) UNIQUE NOT NULL,
    current_price DECIMAL(10,2) NOT NULL
);

CREATE TABLE Portfolio (
    portfolio_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    stock_id INT,
    quantity INT DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES Users(user_id),
    FOREIGN KEY (stock_id) REFERENCES Stocks(stock_id)
);

CREATE TABLE Transactions (
    transaction_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    stock_id INT,
    quantity INT,
    total_amount DECIMAL(10,2),
    transaction_type ENUM('BUY', 'SELL'),
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES Users(user_id),
    FOREIGN KEY (stock_id) REFERENCES Stocks(stock_id)
);

CREATE TABLE PriceHistory (
    history_id INT AUTO_INCREMENT PRIMARY KEY,
    stock_id INT,
    price DECIMAL(10,2),
    date_recorded TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (stock_id) REFERENCES Stocks(stock_id)
);

SHOW TABLES;

-- =============================================
-- USER ROLE MANAGEMENT FUNCTIONS
-- =============================================

DELIMITER //

-- Function to check if user is admin
CREATE FUNCTION is_admin(p_user_id INT)
RETURNS BOOLEAN
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE user_role VARCHAR(10);
    SELECT role INTO user_role FROM Users WHERE user_id = p_user_id;
    RETURN user_role = 'admin';
END //

-- Function to check if user exists
CREATE FUNCTION user_exists(p_username VARCHAR(50))
RETURNS BOOLEAN
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE user_count INT;
    SELECT COUNT(*) INTO user_count FROM Users WHERE username = p_username;
    RETURN user_count > 0;
END //

-- Function to check if stock exists
CREATE FUNCTION stock_exists(p_stock_name VARCHAR(50))
RETURNS BOOLEAN
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE stock_count INT;
    SELECT COUNT(*) INTO stock_count FROM Stocks WHERE stock_name = p_stock_name;
    RETURN stock_count > 0;
END //

-- =============================================
-- ADMIN-ONLY FUNCTIONS
-- =============================================

-- Admin function to add new user
CREATE FUNCTION admin_add_user(
    p_admin_id INT,
    p_username VARCHAR(50),
    p_email VARCHAR(100),
    p_balance DECIMAL(10,2),
    p_role ENUM('user', 'admin')
)
RETURNS VARCHAR(100)
DETERMINISTIC
BEGIN
    -- Check if admin
    IF NOT is_admin(p_admin_id) THEN
        RETURN 'Error: Admin access required!';
    END IF;
    
    -- Check if username exists
    IF user_exists(p_username) THEN
        RETURN 'Error: Username already exists';
    END IF;
    
    -- Insert new user
    INSERT INTO Users (username, email, balance, role) 
    VALUES (p_username, p_email, p_balance, p_role);
    
    RETURN CONCAT('User ', p_username, ' added successfully as ', p_role);
END //

-- Admin function to add new stock
CREATE FUNCTION admin_add_stock(
    p_admin_id INT,
    p_stock_name VARCHAR(50),
    p_current_price DECIMAL(10,2)
)
RETURNS VARCHAR(100)
DETERMINISTIC
BEGIN
    -- Check if admin
    IF NOT is_admin(p_admin_id) THEN
        RETURN 'Error: Admin access required!';
    END IF;
    
    -- Check if stock exists
    IF stock_exists(p_stock_name) THEN
        RETURN 'Error: Stock already exists';
    END IF;
    
    -- Insert new stock
    INSERT INTO Stocks (stock_name, current_price) 
    VALUES (p_stock_name, p_current_price);
    
    RETURN CONCAT('Stock ', p_stock_name, ' added successfully at price ', p_current_price);
END //

-- Admin function to update stock price
CREATE FUNCTION admin_update_stock_price(
    p_admin_id INT,
    p_stock_id INT,
    p_new_price DECIMAL(10,2)
)
RETURNS VARCHAR(100)
DETERMINISTIC
BEGIN
    DECLARE stock_count INT;
    
    -- Check if admin
    IF NOT is_admin(p_admin_id) THEN
        RETURN 'Error: Admin access required!';
    END IF;
    
    -- Check if stock exists
    SELECT COUNT(*) INTO stock_count FROM Stocks WHERE stock_id = p_stock_id;
    IF stock_count = 0 THEN
        RETURN 'Error: Stock not found';
    END IF;
    
    -- Update stock price
    UPDATE Stocks SET current_price = p_new_price WHERE stock_id = p_stock_id;
    
    RETURN CONCAT('Stock price updated to ', p_new_price);
END //

-- =============================================
-- USER-ACCESSIBLE FUNCTIONS
-- =============================================

-- Function for any user to register
CREATE FUNCTION user_register(
    p_username VARCHAR(50),
    p_email VARCHAR(100),
    p_initial_balance DECIMAL(10,2)
)
RETURNS VARCHAR(100)
DETERMINISTIC
BEGIN
    -- Check if username exists
    IF user_exists(p_username) THEN
        RETURN 'Error: Username already exists';
    END IF;
    
    -- Insert new user (default role is 'user')
    INSERT INTO Users (username, email, balance, role) 
    VALUES (p_username, p_email, p_initial_balance, 'user');
    
    RETURN CONCAT('User ', p_username, ' registered successfully');
END //

-- Function to get user balance (any user can check their own)
CREATE FUNCTION get_user_balance(p_user_id INT)
RETURNS DECIMAL(10,2)
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE user_balance DECIMAL(10,2);
    
    SELECT balance INTO user_balance 
    FROM Users WHERE user_id = p_user_id;
    
    RETURN user_balance;
END //

-- Function to get stock price (anyone can check)
CREATE FUNCTION get_stock_price(p_stock_id INT)
RETURNS DECIMAL(10,2)
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE stock_price DECIMAL(10,2);
    
    SELECT current_price INTO stock_price 
    FROM Stocks WHERE stock_id = p_stock_id;
    
    RETURN stock_price;
END //

-- Function to get user portfolio value
CREATE FUNCTION get_portfolio_value(p_user_id INT)
RETURNS DECIMAL(10,2)
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE total_value DECIMAL(10,2);
    
    SELECT COALESCE(SUM(p.quantity * s.current_price), 0) INTO total_value
    FROM Portfolio p
    JOIN Stocks s ON p.stock_id = s.stock_id
    WHERE p.user_id = p_user_id;
    
    RETURN total_value;
END //

DELIMITER ;

-- =============================================
-- PORTFOLIO TRIGGER
-- =============================================

DELIMITER //

CREATE TRIGGER after_user_insert
AFTER INSERT ON Users
FOR EACH ROW
BEGIN
    INSERT INTO Portfolio (user_id, stock_id, quantity)
    SELECT NEW.user_id, stock_id, 0 FROM Stocks;
END //

DELIMITER ;

-- =============================================
-- TRADING PROCEDURES (User accessible)
-- =============================================

DELIMITER //

CREATE PROCEDURE buy_stock(
    IN p_user_id INT,
    IN p_stock_id INT,
    IN p_qty INT
)
BEGIN
    DECLARE v_price DECIMAL(10,2);
    DECLARE v_total DECIMAL(10,2);
    DECLARE v_balance DECIMAL(10,2);

    -- Get current stock price
    SELECT current_price INTO v_price FROM Stocks WHERE stock_id = p_stock_id;
    SET v_total = v_price * p_qty;

    -- Get user balance
    SELECT balance INTO v_balance FROM Users WHERE user_id = p_user_id;

    -- Check balance
    IF v_balance >= v_total THEN
        -- Start transaction
        START TRANSACTION;
        
        -- Deduct balance
        UPDATE Users SET balance = balance - v_total WHERE user_id = p_user_id;
        
        -- Update portfolio
        UPDATE Portfolio 
        SET quantity = quantity + p_qty 
        WHERE user_id = p_user_id AND stock_id = p_stock_id;
        
        -- Insert transaction
        INSERT INTO Transactions (user_id, stock_id, quantity, total_amount, transaction_type)
        VALUES (p_user_id, p_stock_id, p_qty, v_total, 'BUY');
        
        COMMIT;
        SELECT 'BUY transaction completed successfully!' as result;
    ELSE
        SELECT 'Error: Insufficient balance!' as result;
    END IF;
END //

CREATE PROCEDURE sell_stock(
    IN p_user_id INT,
    IN p_stock_id INT,
    IN p_qty INT
)
BEGIN
    DECLARE v_price DECIMAL(10,2);
    DECLARE v_total DECIMAL(10,2);
    DECLARE v_current_qty INT;

    -- Get stock price
    SELECT current_price INTO v_price FROM Stocks WHERE stock_id = p_stock_id;
    
    -- Check user's portfolio quantity
    SELECT quantity INTO v_current_qty 
    FROM Portfolio 
    WHERE user_id = p_user_id AND stock_id = p_stock_id;

    IF v_current_qty >= p_qty THEN
        SET v_total = v_price * p_qty;

        -- Start transaction
        START TRANSACTION;
        
        -- Update portfolio
        UPDATE Portfolio 
        SET quantity = quantity - p_qty 
        WHERE user_id = p_user_id AND stock_id = p_stock_id;
        
        -- Add to balance
        UPDATE Users SET balance = balance + v_total WHERE user_id = p_user_id;
        
        -- Insert transaction
        INSERT INTO Transactions (user_id, stock_id, quantity, total_amount, transaction_type)
        VALUES (p_user_id, p_stock_id, p_qty, v_total, 'SELL');
        
        COMMIT;
        SELECT 'SELL transaction completed successfully!' as result;
    ELSE
        SELECT 'Error: Not enough stock quantity!' as result;
    END IF;
END //

DELIMITER ;

-- =============================================
-- PRICE HISTORY TRIGGER
-- =============================================

DELIMITER //

CREATE TRIGGER after_stock_update
AFTER UPDATE ON Stocks
FOR EACH ROW
BEGIN
    IF OLD.current_price != NEW.current_price THEN
        INSERT INTO PriceHistory (stock_id, price)
        VALUES (NEW.stock_id, NEW.current_price);
    END IF;
END //

DELIMITER ;

-- =============================================
-- DEMONSTRATION DATA
-- =============================================

-- First, create admin user manually (since we need admin to create other users)
INSERT INTO Users (username, email, balance, role) VALUES
('admin', 'admin@stockdb.com', 50000.00, 'admin');

-- Add stocks using admin function
SELECT admin_add_stock(1, 'TCS', 3500.75) as result;
SELECT admin_add_stock(1, 'INFOSYS', 1650.50) as result;
SELECT admin_add_stock(1, 'RELIANCE', 2800.25) as result;
SELECT admin_add_stock(1, 'HDFC', 1700.00) as result;

-- Add users using admin function
SELECT admin_add_user(1, 'john_doe', 'john@email.com', 15000.00, 'user') as result;
SELECT admin_add_user(1, 'jane_smith', 'jane@email.com', 20000.00, 'user') as result;
SELECT admin_add_user(1, 'bob_wilson', 'bob@email.com', 12000.00, 'user') as result;

-- Also demonstrate user self-registration
SELECT user_register('alice_brown', 'alice@email.com', 18000.00) as result;

-- Show what we added
SELECT '=== USERS ===' as '';
SELECT user_id, username, email, balance, role FROM Users;

SELECT '=== STOCKS ===' as '';
SELECT * FROM Stocks;

SELECT '=== PORTFOLIO (Initial) ===' as '';
SELECT u.username, s.stock_name, p.quantity 
FROM Portfolio p
JOIN Users u ON p.user_id = u.user_id
JOIN Stocks s ON p.stock_id = s.stock_id
ORDER BY u.username, s.stock_name;

-- =============================================
-- DEMONSTRATE ACCESS CONTROL
-- =============================================

SELECT '=== ACCESS CONTROL DEMONSTRATION ===' as '';

-- Admin can add stocks
SELECT admin_add_stock(1, 'NEW_STOCK', 100.50) as 'Admin adding stock';

-- Regular user CANNOT add stocks (should fail)
SELECT admin_add_stock(2, 'ILLEGAL_STOCK', 50.00) as 'User trying to add stock';

-- Regular user CAN register themselves
SELECT user_register('new_user', 'new@email.com', 10000.00) as 'User self-registration';

-- =============================================
-- DEMONSTRATE TRADING
-- =============================================

-- Test buying stocks
SELECT '=== BUYING STOCKS ===' as '';
CALL buy_stock(2, 1, 5);  -- John buys 5 TCS
CALL buy_stock(2, 2, 10); -- John buys 10 INFOSYS
CALL buy_stock(3, 1, 3);  -- Jane buys 3 TCS
CALL buy_stock(4, 3, 2);  -- Bob buys 2 RELIANCE

-- Test selling stocks
SELECT '=== SELLING STOCKS ===' as '';
CALL sell_stock(2, 1, 2);  -- John sells 2 TCS

-- Show portfolio after trading
SELECT '=== PORTFOLIO AFTER TRADING ===' as '';
SELECT u.username, s.stock_name, p.quantity, 
       (p.quantity * s.current_price) as value,
       u.balance as cash_balance
FROM Portfolio p
JOIN Users u ON p.user_id = u.user_id
JOIN Stocks s ON p.stock_id = s.stock_id
WHERE p.quantity > 0
ORDER BY u.username, s.stock_name;

-- Show transactions
SELECT '=== TRANSACTIONS ===' as '';
SELECT u.username, s.stock_name, t.quantity, t.total_amount, t.transaction_type
FROM Transactions t
JOIN Users u ON t.user_id = u.user_id
JOIN Stocks s ON t.stock_id = s.stock_id
ORDER BY t.transaction_date DESC;

-- =============================================
-- DEMONSTRATE FUNCTIONS
-- =============================================

SELECT '=== FUNCTION DEMONSTRATION ===' as '';
SELECT 
    get_user_balance(2) as 'John Balance',
    get_user_balance(3) as 'Jane Balance',
    get_stock_price(1) as 'TCS Price',
    get_stock_price(2) as 'INFOSYS Price',
    get_portfolio_value(2) as 'John Portfolio Value';

-- =============================================
-- ADMIN PRICE UPDATE (triggers price history)
-- =============================================

SELECT '=== ADMIN UPDATING STOCK PRICES ===' as '';
SELECT admin_update_stock_price(1, 1, 3600.00) as result;  -- TCS price up
SELECT admin_update_stock_price(1, 2, 1600.00) as result;  -- INFOSYS price down

SELECT '=== PRICE HISTORY ===' as '';
SELECT s.stock_name, ph.price, ph.date_recorded
FROM PriceHistory ph
JOIN Stocks s ON ph.stock_id = s.stock_id
ORDER BY ph.date_recorded DESC;

-- =============================================
-- FINAL SYSTEM STATUS
-- =============================================

SELECT '=== SYSTEM SUMMARY ===' as '';
SELECT 
    (SELECT COUNT(*) FROM Users) as total_users,
    (SELECT COUNT(*) FROM Stocks) as total_stocks,
    (SELECT COUNT(*) FROM Transactions) as total_transactions,
    (SELECT SUM(balance) FROM Users) as total_cash_balance,
    (SELECT COUNT(*) FROM Users WHERE role = 'admin') as admin_users,
    (SELECT COUNT(*) FROM Users WHERE role = 'user') as regular_users;

SELECT '=== ACCESS PERMISSIONS SUMMARY ===' as '';
SELECT 
    'Admin Functions' as permission_type,
    'add_user, add_stock, update_stock_price' as functions
UNION ALL
SELECT 
    'User Functions' as permission_type,
    'register, get_balance, get_stock_price, buy_stock, sell_stock' as functions;

SELECT '=== COMPLETED SUCCESSFULLY ===' as '';