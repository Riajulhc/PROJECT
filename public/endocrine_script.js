// public/endocrine.js
document.addEventListener('DOMContentLoaded', () => {
    const API_ENDPOINT = 'http://localhost:4000/api/assessments/submit';
    const LAST_KEY = 'endocrine_assessment_last';
    const PENDING_KEY = 'endocrine_assessment_pending_queue';

    const form = document.getElementById('endocrineAssessmentForm');

    function calculateBMI(weight, height) { return height > 0 ? (weight / (height * height)) : 0; }
    function makeClientId() { return 'e_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9); }
    function safeParse(s, fallback) { try { return JSON.parse(s); } catch(e) { return fallback; } }
    function enqueuePending(obj) { const q = safeParse(localStorage.getItem(PENDING_KEY), []); q.push(obj); localStorage.setItem(PENDING_KEY, JSON.stringify(q)); }
    function removeFromPending(clientId) { const q = safeParse(localStorage.getItem(PENDING_KEY), []).filter(i => i.clientId !== clientId); localStorage.setItem(PENDING_KEY, JSON.stringify(q)); }
    function updatePendingBadge() { if(typeof fetchHistory === 'function') fetchHistory(); }

    async function postToServer(obj) {
        try {
            const resp = await fetch(API_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(obj)
            });
            const data = await resp.json().catch(() => null);
            if (!resp.ok) throw new Error(data?.message || `${resp.status} ${resp.statusText}`);
            return { ok: true, data };
        } catch (err) { return { ok: false, error: err }; }
    }

    async function trySendAndSave(record) {
        localStorage.setItem(LAST_KEY, JSON.stringify(record));
        if (navigator.onLine) {
            const result = await postToServer(record);
            if (result.ok) { removeFromPending(record.clientId); updatePendingBadge(); return; }
        }
        enqueuePending(record);
        updatePendingBadge();
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const age = parseInt(document.getElementById('age').value);
        const weight = parseFloat(document.getElementById('weight').value);
        const height = parseFloat(document.getElementById('height').value);
        const tsh = parseFloat(document.getElementById('tsh_level').value);
        const familyDiabetes = document.querySelector('input[name="family_diabetes"]:checked')?.value || '0';
        const highGlucose = document.querySelector('input[name="high_glucose_history"]:checked')?.value || '0';

        const record = {
            clientId: makeClientId(),
            userId: 'temp-user-001',
            type: 'Endocrine',
            timestamp: new Date().toISOString(),
            date_recorded: new Date().toISOString(),
            age, weight, height,
            bmi: Number(calculateBMI(weight, height).toFixed(2)),
            tsh,
            family_diabetes: familyDiabetes,
            high_glucose: highGlucose,
            risk_score: Number(tsh) + Number(familyDiabetes) + Number(highGlucose), // example scoring
            risk_category: (Number(tsh) + Number(familyDiabetes) + Number(highGlucose)) > 5 ? 'High Risk' : 'Low Risk'
        };

        await trySendAndSave(record);
        if (typeof fetchHistory === 'function') fetchHistory();
        form.reset();
    });

    window.addEventListener('online', async () => {
        const pending = safeParse(localStorage.getItem(PENDING_KEY), []);
        for (const record of pending) await postToServer(record).then(res => res.ok && removeFromPending(record.clientId));
        if (typeof fetchHistory === 'function') fetchHistory();
    });
});
