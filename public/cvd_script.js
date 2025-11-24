// public/cvd_script.js 

// --- 1. CORE CALCULATION FUNCTIONS ---
function calculateBMI(weight, height) {
    if (height > 0) {
        return (weight / (height * height));
    }
    return 0;
}
function assignCVDScore(age, systolic, cholesterol, isSmoker, hasDiabetes) {
    let score = 0;
    if (age >= 60) score += 4; else if (age >= 45) score += 2;
    if (cholesterol >= 240) score += 3; else if (cholesterol >= 200) score += 1;
    if (systolic >= 140) score += 3; else if (systolic >= 120) score += 1;
    if (isSmoker === 'yes') score += 5;
    if (hasDiabetes === 'yes') score += 5;
    return score;
}
function getRiskCategory(score) {
    if (score >= 15) return 'High Risk';
    if (score >= 8) return 'Moderate Risk';
    return 'Low Risk';
}

// --- 2. Real-Time Validation Structure (New UX Feature) ---
const cvdForm = document.getElementById('cvdForm');
const resultsContainer = document.getElementById('results');
const ageInput = document.getElementById('age');
const heightInput = document.getElementById('height');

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
ageInput.addEventListener('input', () => validateInput(ageInput, 20, 80));
heightInput.addEventListener('input', () => validateInput(heightInput, 1.0, 2.5)); 


// --- 3. FORM HANDLER (ADVANCED LOADING STATE) ---
const handleSubmit = async (event) => {
    event.preventDefault();

    const submitButton = cvdForm.querySelector('button[type="submit"]');

    // Advanced UX: Set Processing State
    submitButton.disabled = true;
    submitButton.classList.add('is-loading');
    submitButton.innerHTML = '<span class="spinner"></span> Calculating & Saving...';
    resultsContainer.innerHTML = '<h2><span class="pulse-icon"></span> Processing data...</h2>'; 

    // Gather input values...
    const age = parseInt(document.getElementById('age').value);
    const weight = parseFloat(document.getElementById('weight').value);
    const height = parseFloat(document.getElementById('height').value);
    const systolic = parseInt(document.getElementById('systolic').value);
    const cholesterol = parseInt(document.getElementById('cholesterol').value);
    const isSmoker = document.querySelector('input[name="smoker"]:checked').value;
    const hasDiabetes = document.querySelector('input[name="diabetes"]:checked').value;

    // Perform Calculations...
    const calculatedBMI = calculateBMI(weight, height).toFixed(2);
    const totalCVDScore = assignCVDScore(age, systolic, cholesterol, isSmoker, hasDiabetes);
    const finalRiskCategory = getRiskCategory(totalCVDScore);
    const badgeClass = finalRiskCategory.replace(/\s/g, '-').toLowerCase();

    // API Submission Data...
    const assessmentData = {
        userId: 'temp-user-001', 
        type: 'CVD',
        bmi: calculatedBMI,
        riskScore: totalCVDScore,
        riskCategory: finalRiskCategory
    };
    
    try {
        const response = await fetch('http://localhost:3000/api/assessments/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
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
            <p>Risk Score: ${totalCVDScore}</p>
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

cvdForm.addEventListener('submit', handleSubmit);