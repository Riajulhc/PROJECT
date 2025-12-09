// server/database/db.js
const mysql = require('mysql2');

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root', // <--- UPDATE THIS
    password: 'NOTEBOOK@789', // <--- UPDATE THIS
    database: 'healthportalDB', 
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
}).promise();

module.exports = pool;