// public/history_script.js
document.addEventListener('DOMContentLoaded', fetchHistory);

async function fetchHistory() {
    const container = document.getElementById('historyTableContainer');
    container.innerHTML = '<p><span class="spinner"></span> Fetching data...</p>';

    try {
        const response = await fetch('http://localhost:3000/api/assessments/history');
        const historyData = await response.json();

        if (response.ok && historyData.length > 0) {
            container.innerHTML = generateHistoryTable(historyData);
        } else if (response.ok && historyData.length === 0) {
            container.innerHTML = '<p>No assessment history found yet.</p>';
        } else {
            container.innerHTML = `<p class="error">❌ Failed to load history: ${historyData.message}</p>`;
        }
    } catch (error) {
        container.innerHTML = '<p class="error">❌ Network error: Could not connect to the server API.</p>';
    }
}

function generateHistoryTable(data) {
    let tableHTML = `
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>BMI</th>
                    <th>Score</th>
                    <th>Category</th>
                    <th>Risk Meter</th> 
                </tr>
            </thead>
            <tbody>
    `;

    data.forEach(item => {
        const badgeClass = item.risk_category.replace(/\s/g, '-').toLowerCase();
        const date = new Date(item.date_recorded).toLocaleString();
        
        // Advanced UI: Calculate the width for the meter bar 
        // We assume a max score of 20 for scaling the visualization
        const maxScore = 20; 
        const meterWidth = Math.min(100, (item.risk_score / maxScore) * 100);

        tableHTML += `
            <tr>
                <td>${date}</td>
                <td>${item.type}</td>
                <td>${item.bmi}</td>
                <td>${item.risk_score}</td>
                <td><span class="${badgeClass}">${item.risk_category}</span></td>
                
                <td>
                    <div class="risk-meter-container ${badgeClass}">
                        <div class="risk-meter-bar" style="width: ${meterWidth}%;"></div>
                    </div>
                </td>
            </tr>
        `;
    });

    tableHTML += `
            </tbody>
        </table>
    `;
    return tableHTML;
}