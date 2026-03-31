'use strict';

// ── State ────────────────────────────────────────────────────────────────────

let currentState = null;

// ── SSE connection ────────────────────────────────────────────────────────────

const evtSource = new EventSource('/events');

evtSource.onmessage = (e) => {
  const state = JSON.parse(e.data);
  currentState = state;
  updateUI(state);
};

evtSource.onerror = () => {
  console.warn('SSE connection lost, retrying...');
};

// ── Render ────────────────────────────────────────────────────────────────────

const RING_CIRCUMFERENCE = 2 * Math.PI * 68; // r=68 → 427.26

function updateUI(state) {
  const {
    state: pomState,
    timeLeft,
    completedSessions,
    isRunning,
    workEndTime,
    workEndCountdown,
    formattedTimer,
    formattedCountdown
  } = state;

  // ── Status badge ────────────────────────────────────────────
  const badge = document.getElementById('statusBadge');
  badge.textContent = isRunning ? 'running' : (pomState === 'idle' ? 'idle' : 'paused');
  badge.className = 'status-badge ' + (isRunning ? 'running' : (pomState !== 'idle' ? 'paused' : ''));

  // ── Session state label ──────────────────────────────────────
  const sessionStateEl = document.getElementById('sessionState');
  const sessionStateText = document.getElementById('sessionStateText');
  sessionStateEl.className = 'session-state state-' + pomState;
  const labels = { work: 'Focus', shortBreak: 'Short Break', longBreak: 'Long Break', idle: 'Idle' };
  sessionStateText.textContent = labels[pomState] || 'Idle';

  // ── Ring timer ───────────────────────────────────────────────
  document.getElementById('timerDisplay').textContent = formattedTimer;

  const ringLabel = document.getElementById('timerLabel');
  ringLabel.textContent = labels[pomState] ? labels[pomState].toLowerCase() : 'idle';

  // Calculate ring progress
  const totalSecs = pomState === 'work' ? 25 * 60
    : pomState === 'shortBreak' ? 5 * 60
    : pomState === 'longBreak' ? 15 * 60
    : 25 * 60;
  const pct = 1 - timeLeft / totalSecs;
  const offset = RING_CIRCUMFERENCE * (1 - pct);
  const ring = document.getElementById('ringProgress');
  ring.style.strokeDashoffset = offset;

  // Ring color by state
  const ringColors = { work: '#ff6b6b', shortBreak: '#51cf66', longBreak: '#74c0fc', idle: '#555' };
  ring.style.stroke = ringColors[pomState] || '#555';

  // ── Session dots ─────────────────────────────────────────────
  const dotsContainer = document.getElementById('sessionDots');
  const sessionsCount = 4;
  dotsContainer.innerHTML = '';
  for (let i = 0; i < sessionsCount; i++) {
    const dot = document.createElement('div');
    dot.className = 'session-dot' + (i < completedSessions % sessionsCount ? ' done' : '');
    dotsContainer.appendChild(dot);
  }
  document.getElementById('sessionsLabel').textContent =
    `${completedSessions} session${completedSessions !== 1 ? 's' : ''} done`;

  // ── Start/Pause button ───────────────────────────────────────
  const btn = document.getElementById('btnStartPause');
  if (isRunning) {
    btn.textContent = '⏸ Pause';
    btn.onclick = () => apiPost('/api/pause');
  } else {
    btn.textContent = '▶ Start';
    btn.onclick = () => apiPost('/api/start');
  }

  // ── Countdown clock ──────────────────────────────────────────
  const countdownEl = document.getElementById('countdownDisplay');
  countdownEl.textContent = formattedCountdown;
  countdownEl.className = 'countdown-time' + (workEndCountdown === 0 ? ' zero' : '');

  // Progress bar: fraction of work day remaining
  // Use 8 hours as reference work day
  const WORK_DAY_SECS = 8 * 3600;
  const pctRemaining = Math.min(1, workEndCountdown / WORK_DAY_SECS);
  document.getElementById('countdownBar').style.width = (pctRemaining * 100).toFixed(1) + '%';
  document.getElementById('countdownBar').style.background =
    workEndCountdown === 0 ? '#ff6b6b' : '#51cf66';

  // ── End time input ───────────────────────────────────────────
  const input = document.getElementById('endTimeInput');
  if (document.activeElement !== input) {
    input.value = workEndTime;
  }
}

// ── API calls ─────────────────────────────────────────────────────────────────

async function apiPost(url, body) {
  try {
    const opts = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    const state = await res.json();
    currentState = state;
    updateUI(state);
  } catch (e) {
    console.error('API error:', e);
  }
}

function toggleStartPause() {
  if (currentState && currentState.isRunning) {
    apiPost('/api/pause');
  } else {
    apiPost('/api/start');
  }
}

function setEndTime() {
  const val = document.getElementById('endTimeInput').value.trim();
  if (!/^\d{1,2}:\d{2}$/.test(val)) {
    const input = document.getElementById('endTimeInput');
    input.style.borderColor = '#ff4444';
    setTimeout(() => { input.style.borderColor = ''; }, 1500);
    return;
  }
  apiPost('/api/end-time', { time: val });
}

// ── Keyboard shortcuts ────────────────────────────────────────────────────────

document.addEventListener('keydown', (e) => {
  const tag = document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  switch (e.key) {
    case ' ':
      e.preventDefault();
      toggleStartPause();
      break;
    case 'r':
    case 'R':
      apiPost('/api/reset');
      break;
    case 'n':
    case 'N':
      apiPost('/api/skip');
      break;
  }
});

// ── Enter key on input ────────────────────────────────────────────────────────

document.getElementById('endTimeInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') setEndTime();
});
