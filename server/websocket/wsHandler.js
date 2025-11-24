// server/websocket/wsHandler.js
const clients = new Set(); 
const WebSocket = require('ws');

const handleConnection = (ws) => {
    clients.add(ws);
    console.log('Client connected. Total clients:', clients.size);
    ws.on('close', () => {
        clients.delete(ws);
        console.log('Client disconnected. Total clients:', clients.size);
    });
};

const broadcast = (message) => {
    clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
};

module.exports = {
    handleConnection,
    broadcast,
    clients
};