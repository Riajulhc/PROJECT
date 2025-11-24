// public/endocrine_script.js

// --- 1. CORE CALCULATION FUNCTIONS (Example) ---
function calculateBMI(weight, height) {
    if (height > 0) {
        return (weight / (height * height));
    }
    return 0;
}
function assignEndoScore(age, calculatedBMI, tsh, hasFamilyHistory) {
    let score = 0;
    if (age >= 50) score += 3; else if (age >= 35) score += 1;
    if (calculatedBMI >= 30) score += 5; else if (calculatedBMI >= 25) score += 2;
    if (tsh > 4.5) score += 4; 
    if (hasFamilyHistory === 'yes') score += 5;
    return score;
}
function getRiskCategory(score) {
    if (score >= 12) return 'High Risk';
    if (score >= 6) return 'Moderate Risk';
    return 'Low Risk';
}

// --- 2. Real-Time Validation Structure (New UX Feature) ---
const endocrineForm = document.getElementById('endocrineForm');
const resultsContainer = document.getElementById('results');
const ageEndoInput = document.getElementById('age_endo');
const heightEndoInput = document.getElementById('height_endo');

// Function to apply immediate visual feedback
function validateInput(inputElement, minVal, maxVal) {
    const value = parseFloat(inputElement.value);
    const isValid = value >= minVal && value <= maxVal;
    
    // Apply CSS classes for visual feedback
    if (isValid && inputElement.value !== "") {
        inputElement.classList.remove('error-border');
        inputElement.classList.add('success-border');
    } else if (inputElement.value !== "") {
        inputElement.classList.add('error-border');
        inputElement.classList.remove('success-border');
    } else {
        inputElement.classList.remove('error-border', 'success-border');
    }
}

// Add real-time listeners for key inputs
ageEndoInput.addEventListener('input', () => validateInput(ageEndoInput, 20, 80));
heightEndoInput.addEventListener('input', () => validateInput(heightEndoInput, 1.0, 2.5)); 


// --- 3. FORM HANDLER (ADVANCED LOADING STATE) ---
const handleEndocrineSubmit = async (event) => {
    event.preventDefault();

    const submitButton = endocrineForm.querySelector('button[type="submit"]');

    // Advanced UX: Set Processing State
    submitButton.disabled = true;
    submitButton.classList.add('is-loading');
    submitButton.innerHTML = '<span class="spinner"></span> Calculating & Saving...';
    resultsContainer.innerHTML = '<h2><span class="pulse-icon"></span> Processing data...</h2>'; 

    // Gather input values
    const age = parseInt(document.getElementById('age_endo').value);
    const weight = parseFloat(document.getElementById('weight_endo').value);
    const height = parseFloat(document.getElementById('height_endo').value);
    const tsh = parseFloat(document.getElementById('tsh').value);
    const hasFamilyHistory = document.querySelector('input[name="familyHistory"]:checked').value;

    // Perform Calculations
    const calculatedBMI = calculateBMI(weight, height).toFixed(2);
    const totalEndocrineScore = assignEndoScore(age, calculatedBMI, tsh, hasFamilyHistory);
    const finalRiskCategory = getRiskCategory(totalEndocrineScore);
    const badgeClass = finalRiskCategory.replace(/\s/g, '-').toLowerCase();

    // API Submission Data
    const assessmentData = {
        userId: 'temp-user-001', 
        type: 'Endocrine',
        bmi: calculatedBMI,
        riskScore: totalEndocrineScore,
        riskCategory: finalRiskCategory
    };

    try {
        const response = await fetch('http://localhost:3000/api/assessments/submit', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(assessmentData),
        });

        const result = await response.json();

        // Render Final Results
        let messageHtml = '';
        if (response.ok) {
            messageHtml = `<p class="success-message">✅ Result successfully saved to history! (ID: ${result.id})</p>`;
        } else {
             messageHtml = `<p class="error">❌ Error saving data: ${result.message}</p>`;
        }
        
        resultsContainer.innerHTML = `
            <h2>Assessment Results</h2>
            <p>BMI: ${calculatedBMI}</p>
            <p>Risk Score: ${totalEndocrineScore}</p>
            <p>Risk Category: <span class="${badgeClass}">${finalRiskCategory}</span></p>
            ${messageHtml}
        `;

    } catch (error) {
        resultsContainer.innerHTML = `
            <h2>Assessment Results</h2>
            <p class="error">❌ Network error: Cannot connect to server.</p>
        `;
    } finally {
        // Advanced UX: Always Reset Button State
        submitButton.disabled = false;
        submitButton.classList.remove('is-loading');
        submitButton.innerHTML = 'Calculate & Save Risk';
    }
}
endocrineForm.addEventListener('submit', handleEndocrineSubmit);