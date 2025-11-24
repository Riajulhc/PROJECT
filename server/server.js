// server/server.js 
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');

// Module imports using corrected paths
const db = require('./database/db'); 
const assessmentRoutes = require('./routes/assessments'); 
const wsHandler = require('./websocket/wsHandler');

const app = express();
const port = 3000;

// Middleware Setup
app.use(cors()); 
app.use(express.json()); 
app.use(express.static('public')); 

// REST API Route Registration
app.use('/api/assessments', assessmentRoutes); 

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

wss.on('connection', wsHandler.handleConnection);

// Start Server
server.listen(port, () => {
    console.log(`HTTP Server running on http://localhost:${port}`);
    console.log(`WebSocket Server running on ws://localhost:${port}`);
});