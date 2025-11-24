// server/routes/assessments.js
const express = require('express');
const router = express.Router();
const db = require('../database/db'); 
const wsHandler = require('../websocket/wsHandler');

// POST /api/assessments/submit - Endpoint to save a new assessment
router.post('/submit', async (req, res) => {
    const { userId, type, bmi, riskScore, riskCategory } = req.body;
    
    const sql = `
        INSERT INTO assessments (user_id, type, bmi, risk_score, risk_category) 
        VALUES (?, ?, ?, ?, ?)
    `;
    
    try {
        const [result] = await db.query(sql, [userId, type, bmi, riskScore, riskCategory]);
        
        // WebSocket Notification Logic
        if (riskCategory === 'High Risk') {
            const message = { action: 'NEW_HIGH_RISK', data: { type, score: riskScore } };
            wsHandler.broadcast(JSON.stringify(message)); 
        }

        res.status(201).json({ message: "Assessment saved successfully!", id: result.insertId });

    } catch (err) {
        console.error('MySQL Error:', err);
        res.status(500).json({ message: "Error saving assessment to database." });
    }
});

// GET /api/assessments/history - Endpoint to fetch all assessment history
router.get('/history', async (req, res) => {
    const sql = `
        SELECT * FROM assessments ORDER BY date_recorded DESC
    `;
    
    try {
        const [rows] = await db.query(sql);
        res.status(200).json(rows); // Send the array of history records
    } catch (err) {
        console.error('MySQL History Fetch Error:', err);
        res.status(500).json({ message: "Error fetching assessment history." });
    }
});


module.exports = router;