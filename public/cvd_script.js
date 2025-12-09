// cvd.js
// Client logic for CVD form: compute, POST to /api/assessments/submit, queue & sync, UI updates, websocket notify.

(() => {
  'use strict';

  // CONFIG
  const API_ENDPOINT = '/api/assessments/submit'; // update if needed
  const POST_TIMEOUT_MS = 10000;
  const LAST_KEY = 'cvd_assessment_last';
  const HISTORY_KEY = 'cvd_assessment_history';
  const PENDING_KEY = 'cvd_assessment_pending_queue';

  // --- Core calculation functions (preserved) ---
  function calculateBMI(weight, height) {
    if (height > 0) return weight / (height * height);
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

  // --- Utilities: storage / ids / parsing ---
  function makeClientId() {
    return 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }

  function safeParse(json, fallback) {
    if (json === null || json === undefined) return fallback;
    if (typeof json === 'string' && json.trim() === '') return fallback;
    try {
      const parsed = JSON.parse(json);
      return (parsed === null ? fallback : parsed);
    } catch (e) {
      return fallback;
    }
  }

  function saveToLocalHistory(obj) {
    try {
      const history = safeParse(localStorage.getItem(HISTORY_KEY), []);
      history.push(obj);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
      localStorage.setItem(LAST_KEY, JSON.stringify(obj));
      updatePendingBadge();
      return true;
    } catch (e) {
      console.error('save error', e);
      return false;
    }
  }

  function enqueuePending(obj) {
    try {
      const q = safeParse(localStorage.getItem(PENDING_KEY), []);
      q.push(obj);
      localStorage.setItem(PENDING_KEY, JSON.stringify(q));
      updatePendingBadge();
      return true;
    } catch (e) {
      console.error('enqueue error', e);
      return false;
    }
  }

  function removeFromPending(clientId) {
    try {
      const q = safeParse(localStorage.getItem(PENDING_KEY), []);
      const filtered = q.filter(item => item.clientId !== clientId);
      localStorage.setItem(PENDING_KEY, JSON.stringify(filtered));
      updatePendingBadge();
    } catch (e) {
      console.warn('remove pending failed', e);
    }
  }

  function getPendingCount() {
    const arr = safeParse(localStorage.getItem(PENDING_KEY), []);
    return Array.isArray(arr) ? arr.length : 0;
  }

  function updatePendingBadge() {
    const box = document.getElementById('realtime-notifications');
    if (!box) return;
    const count = getPendingCount();
    box.innerHTML = count > 0
      ? `<div style="padding:8px;background:#fff4e5;border:1px solid #ffd8a8;border-radius:6px;margin-bottom:8px">🔁 ${count} unsynced assessment(s). They will be sent when online.</div>`
      : `<div style="padding:8px;color:#666">No unsynced assessments.</div>`;
  }

  // --- Networking: POST with timeout ---
  async function postToServer(obj) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), POST_TIMEOUT_MS);
    try {
      const resp = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(obj),
        signal: controller.signal
      });
      clearTimeout(id);
      const text = await resp.text().catch(() => '');
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
      if (!resp.ok) {
        const msg = data && data.message ? data.message : `${resp.status} ${resp.statusText} ${text}`;
        throw new Error(msg);
      }
      return { ok: true, data };
    } catch (err) {
      clearTimeout(id);
      return { ok: false, error: err };
    }
  }

  // Attempt send & save; if fail -> enqueue
  async function trySendAndSave(record) {
    localStorage.setItem(LAST_KEY, JSON.stringify(record));
    if (navigator.onLine) {
      const result = await postToServer(record);
      if (result.ok) {
        const serverId = result.data && (result.data.id || result.data._id || null);
        const savedRecord = Object.assign({}, record, { savedOnServer: true, serverId });
        saveToLocalHistory(savedRecord);
        removeFromPending(record.clientId);
        return { savedOnServer: true, serverId, data: result.data };
      }
    }
    // offline or failure
    enqueuePending(record);
    saveToLocalHistory(Object.assign({}, record, { savedOnServer: false }));
    return { savedOnServer: false };
  }

  // Sync pending queue sequentially
  async function syncPendingQueue() {
    if (!navigator.onLine) return { synced: 0 };
    try {
      const q = safeParse(localStorage.getItem(PENDING_KEY), []);
      if (!Array.isArray(q) || !q.length) { updatePendingBadge(); return { synced: 0 }; }
      let synced = 0;
      for (const item of q) {
        const r = await postToServer(item);
        if (r.ok) {
          try {
            const history = safeParse(localStorage.getItem(HISTORY_KEY), []);
            const idx = Array.isArray(history) ? history.findIndex(h => h.clientId === item.clientId) : -1;
            if (idx >= 0) {
              history[idx].savedOnServer = true;
              history[idx].serverId = r.data && (r.data.id || r.data._id || null);
              localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
            }
          } catch (e) { console.warn('update history after sync failed', e); }
          synced++;
        }
      }
      const remaining = safeParse(localStorage.getItem(PENDING_KEY), []).filter(item => {
        const hist = safeParse(localStorage.getItem(HISTORY_KEY), []);
        const h = Array.isArray(hist) ? hist.find(x => x.clientId === item.clientId) : null;
        return !(h && h.savedOnServer);
      });
      localStorage.setItem(PENDING_KEY, JSON.stringify(remaining));
      updatePendingBadge();
      return { synced };
    } catch (e) {
      console.warn('sync failed', e);
      return { synced: 0, error: e };
    }
  }

  // --- lightweight websocket helper (best-effort notifications) ---
  const WebsocketClient = (function () {
    let socket = null;
    let url = null;
    let reconnectDelay = 2000;
    let onMessageHandler = null;
    let manuallyClosed = false;

    function init(opts = {}) {
      url = opts.url || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/notifications';
      onMessageHandler = typeof opts.onMessage === 'function' ? opts.onMessage : null;
      manuallyClosed = false;
      connect();
      return { send, close, isConnected: () => socket && socket.readyState === WebSocket.OPEN };
    }

    function connect() {
      try {
        socket = new WebSocket(url);
        socket.addEventListener('open', () => { console.debug('[WebSocket] connected', url); });
        socket.addEventListener('message', ev => {
          try { const d = JSON.parse(ev.data); if (onMessageHandler) onMessageHandler(d); } catch (e) { /* ignore */ }
        });
        socket.addEventListener('close', () => { socket = null; if (!manuallyClosed) setTimeout(connect, reconnectDelay); });
        socket.addEventListener('error', () => { /* ignore */ });
      } catch (e) { setTimeout(connect, reconnectDelay); }
    }

    function send(obj) {
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      try { socket.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
    }

    function close() { manuallyClosed = true; if (socket) socket.close(); }

    return { init };
  })();

  // --- DOM wiring & form handler ---
  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('cvdForm');
    const results = document.getElementById('results');
    const ageEl = document.getElementById('age');
    const heightEl = document.getElementById('height');

    if (!form || !results || !ageEl || !heightEl) {
      console.error('CVD: required DOM elements missing.');
      return;
    }

    ageEl.addEventListener('input', () => validateInput(ageEl, 18, 120));
    heightEl.addEventListener('input', () => validateInput(heightEl, 0.5, 2.5));
    updatePendingBadge();

    // init websocket to show incoming notifications
    let ws = null;
    try {
      ws = WebsocketClient.init({
        onMessage: data => {
          const box = document.getElementById('realtime-notifications');
          if (!box) return;
          const el = document.createElement('div');
          el.style.padding = '8px';
          el.style.borderBottom = '1px solid #eee';
          el.textContent = data && data.message ? data.message : JSON.stringify(data);
          box.prepend(el);
        }
      });
    } catch (e) { console.warn('ws init failed', e); }

    const submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!submitBtn) return;

      // loading state
      submitBtn.disabled = true;
      submitBtn.classList.add('is-loading');
      submitBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Calculating & Saving...';
      results.innerHTML = '<h2>Processing data...</h2>';

      // gather and validate
      const age = Number(document.getElementById('age').value) || 0;
      const weight = Number(document.getElementById('weight').value) || 0;
      const height = Number(document.getElementById('height').value) || 0;
      const systolic = Number(document.getElementById('systolic_bp').value) || 0;
      const cholesterol = Number(document.getElementById('cholesterol').value) || 0;
      const smokerEl = document.querySelector('input[name="smoker"]:checked');
      const diabetesEl = document.querySelector('input[name="diabetes"]:checked');
      const smoker = smokerEl ? smokerEl.value : 'no';
      const diabetes = diabetesEl ? diabetesEl.value : 'no';

      if (!age || !weight || !height || !systolic || !cholesterol) {
        results.innerHTML = '<p class="error">Please fill all numeric fields correctly.</p>';
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-loading');
        submitBtn.innerHTML = 'Calculate & Save Risk';
        return;
      }

      const bmi = Number(calculateBMI(weight, height).toFixed(2));
      const score = assignCVDScore(age, systolic, cholesterol, smoker, diabetes);
      const category = getRiskCategory(score);

      const clientId = makeClientId();
      const timestamp = new Date().toISOString();

      const payload = {
        clientId,
        userId: 'temp-user-001',
        type: 'CVD',
        timestamp,
        age, weight, height,
        bmi, systolic, cholesterol,
        smoker, diabetes,
        riskScore: score,
        riskCategory: category
      };

      try {
        const saved = await trySendAndSave(payload);
        let msgHtml = '';
        if (saved.savedOnServer) {
          msgHtml = `<p class="success-message">✅ Saved to server${saved.serverId ? ` (id: ${saved.serverId})` : ''}.</p>`;
        } else {
          msgHtml = `<p class="warning">⚠️ Saved locally — will sync when online.</p>`;
        }

        results.innerHTML = `
          <h2>Assessment Results</h2>
          <p><strong>BMI:</strong> ${bmi}</p>
          <p><strong>Risk Score:</strong> ${score}</p>
          <p><strong>Risk Category:</strong> <span class="${category.replace(/\s+/g, '-').toLowerCase()}">${category}</span></p>
          ${msgHtml}
        `;

        // notify via websocket (best-effort)
        try { if (ws && ws.send) ws.send({ type: 'new_cvd_assessment', clientId, timestamp, riskScore: score }); } catch (e) { /* ignore */ }
      } catch (err) {
        console.error('CVD save error', err);
        results.innerHTML = '<p class="error">Unexpected error. See console.</p>';
      } finally {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-loading');
        submitBtn.innerHTML = 'Calculate & Save Risk';
        updatePendingBadge();
      }
    });

    // sync when online
    window.addEventListener('online', () => {
      syncPendingQueue().then(r => {
        if (r && r.synced && r.synced > 0) {
          const n = document.createElement('div');
          n.className = 'success-message';
          n.textContent = `${r.synced} pending assessment(s) synced to server.`;
          document.body.prepend(n);
          setTimeout(() => n.remove(), 6000);
        }
      });
    });

    // initial attempt
    syncPendingQueue().then(() => updatePendingBadge());

    // export for manual use
    window.cvdSync = { syncPendingQueue, getPendingCount };
  });

  // small validation util used by both files
  function validateInput(inputElement, minVal, maxVal) {
    const v = parseFloat(inputElement.value);
    inputElement.classList.remove('error-border', 'success-border');
    if (inputElement.value === '') return;
    if (!Number.isNaN(v) && v >= minVal && v <= maxVal) inputElement.classList.add('success-border');
    else inputElement.classList.add('error-border');
  }
})();
