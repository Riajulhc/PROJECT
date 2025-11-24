// public/websocket_client.js
const socket = new WebSocket('ws://localhost:3000');
const notificationArea = document.getElementById('realtime-notifications'); 

socket.onopen = () => { console.log('WebSocket connected to server.'); };

socket.onmessage = (event) => {
    const data = JSON.parse(event.data);
    
    if (data.action === 'NEW_HIGH_RISK') {
        const message = `🚨 HIGH-RISK ALERT: A new <strong>${data.data.type}</strong> assessment has been submitted. Check the records!`;
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert high-risk-alert'; 
        alertDiv.innerHTML = message;

        if (notificationArea) {
            notificationArea.prepend(alertDiv);
            setTimeout(() => alertDiv.remove(), 10000); 
        }
    }
};

socket.onerror = (error) => { console.error('WebSocket Error:', error); };