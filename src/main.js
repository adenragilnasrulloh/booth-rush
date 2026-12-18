/**
 * Booth Rush — game logic.
 *
 * 60-second tap-the-target arcade round for event booths.
 * Pure vanilla JS, no backend, no external assets.
 */

import './styles.css';

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const ROUND_MS = 60_000;
const TICK_MS = 100;

// Difficulty phases. The round is split into four 15-second phases.
// Each phase spawns faster and shortens target lifetimes.
const PHASES = [
  { spawn: 950, life: 1750, gold: 0.10, trap: 0.18 },
  { spawn: 720, life: 1400, gold: 0.12, trap: 0.20 },
  { spawn: 540, life: 1100, gold: 0.14, trap: 0.22 },
  { spawn: 400, life: 860, gold: 0.16, trap: 0.24 },
];
const PHASE_MS = ROUND_MS / PHASES.length; // 15s per phase

const SCORE_NORMAL = 10;
const SCORE_GOLD = 25;
const SCORE_TRAP = -15;
const COMBO_CAP = 5; // multiplier caps at x5

// FEVER TIME: the final 10 seconds of the round award a flat +5 bonus
// on every correct hit (normal and gold). Traps are unaffected.
const FEVER_MS = 10_000;
const FEVER_BONUS = 5;

const LB_KEY = 'booth-rush:leaderboard';
const MUTE_KEY = 'booth-rush:muted';
const LB_MAX = 10;

const RANKS = [
  { min: 1200, name: 'CLOUD9', cls: 'rank-cloud9' },
  { min: 800, name: 'GOLD', cls: 'rank-gold' },
  { min: 400, name: 'SILVER', cls: 'rank-silver' },
  { min: 0, name: 'BRONZE', cls: 'rank-bronze' },
];

/* ------------------------------------------------------------------ */
/* DOM                                                                 */
/* ------------------------------------------------------------------ */

const $ = (id) => document.getElementById(id);

const screens = {
  attract: $('screen-attract'),
  game: $('screen-game'),
  end: $('screen-end'),
};
const arena = $('arena');
const floaters = $('floaters');
const hudScore = $('hud-score');
const hudTimer = $('hud-timer');
const hudCombo = $('hud-combo');
const feverBadge = $('fever-badge');
const btnStart = $('btn-start');
const btnAgain = $('btn-again');
const btnSave = $('btn-save');
const btnMute = $('btn-mute');
const inputName = $('input-name');
const rankLabel = $('rank-label');
const statScore = $('stat-score');
const statAccuracy = $('stat-accuracy');
const statCombo = $('stat-combo');
const leaderboardEl = $('leaderboard');

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

const state = {
  running: false,
  startTime: 0,
  elapsed: 0,
  score: 0,
  streak: 0,
  fever: false,
  bestCombo: 1,
  totalClicks: 0,
  correctClicks: 0,
  spawnTimer: null,
  tickTimer: null,
  liveTargets: new Set(),
};

/* ------------------------------------------------------------------ */
/* Sound (WebAudio beeps, no audio files)                              */
/* ------------------------------------------------------------------ */

let audioCtx = null;
let muted = localStorage.getItem(MUTE_KEY) === '1';

function ensureAudio() {
  if (muted) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function beep(freq, duration = 0.08, type = 'square', gain = 0.05, when = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

const sfx = {
  hit(multiplier) {
    const base = 440 + Math.min(multiplier, COMBO_CAP) * 90;
    beep(base, 0.07, 'square', 0.06);
  },
  gold() {
    beep(660, 0.07, 'square', 0.06);
    beep(880, 0.07, 'square', 0.06, 0.07);
    beep(1320, 0.10, 'square', 0.06, 0.14);
  },
  trap() {
    beep(120, 0.18, 'sawtooth', 0.07);
    beep(90, 0.20, 'sawtooth', 0.06, 0.06);
  },
  miss() {
    beep(200, 0.06, 'sine', 0.035);
  },
  start() {
    beep(520, 0.08, 'square', 0.05);
    beep(780, 0.10, 'square', 0.05, 0.09);
  },
  fever() {
    beep(523, 0.09, 'square', 0.06);
    beep(659, 0.09, 'square', 0.06, 0.09);
    beep(784, 0.09, 'square', 0.06, 0.18);
    beep(1047, 0.22, 'square', 0.06, 0.27);
  },
  end() {
    beep(523, 0.14, 'square', 0.05);
    beep(392, 0.14, 'square', 0.05, 0.14);
    beep(262, 0.30, 'square', 0.05, 0.28);
  },
};

function updateMuteButton() {
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
}

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  muted = !muted;
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  updateMuteButton();
});
updateMuteButton();

/* ------------------------------------------------------------------ */
/* Screens                                                             */
/* ------------------------------------------------------------------ */

function showScreen(name) {
  for (const [key, el] of Object.entries(screens)) {
    el.classList.toggle('screen-active', key === name);
  }
  const focusTarget = name === 'game' ? screens.game : name === 'end' ? rankLabel : null;
  focusTarget?.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------ */
/* Game helpers                                                        */
/* ------------------------------------------------------------------ */

function multiplier() {
  return Math.max(1, Math.min(state.streak, COMBO_CAP));
}

function applyFever(active) {
  state.fever = active;
  arena.classList.toggle('fever', active);
  feverBadge.hidden = !active;
  if (active) sfx.fever();
}

function currentPhase() {
  const idx = Math.min(PHASES.length - 1, Math.floor(state.elapsed / PHASE_MS));
  return Math.max(0, idx);
}

function updateHud() {
  hudScore.textContent = String(state.score);
  hudCombo.textContent = `x${multiplier()}`;
  const remain = Math.max(0, ROUND_MS - state.elapsed);
  const secs = Math.ceil(remain / 1000);
  hudTimer.textContent = String(secs);
  hudTimer.classList.toggle('timer-low', secs <= 10);
  const feverActive = state.running && remain > 0 && remain <= FEVER_MS;
  if (feverActive !== state.fever) applyFever(feverActive);
}

function floatText(x, y, text, cls) {
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  floaters.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

function arenaPoint(event) {
  const rect = arena.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

/* ------------------------------------------------------------------ */
/* Targets                                                             */
/* ------------------------------------------------------------------ */

function targetSize(kind) {
  // Keep targets comfortably tappable on touch devices.
  const base = Math.min(arena.clientWidth, arena.clientHeight) || 480;
  const scale = base < 480 ? 0.85 : 1;
  if (kind === 'gold') return Math.round(86 * scale);
  if (kind === 'trap') return Math.round(96 * scale);
  return Math.round(92 * scale);
}

function randomPosition(size) {
  const w = arena.clientWidth;
  const h = arena.clientHeight;
  const pad = 8;
  const maxX = Math.max(pad, w - size - pad);
  const maxY = Math.max(pad, h - size - pad);
  let pos = null;
  // A few attempts to avoid spawning directly on top of a live target.
  for (let attempt = 0; attempt < 8; attempt++) {
    const x = pad + Math.random() * (maxX - pad);
    const y = pad + Math.random() * (maxY - pad);
    const overlaps = [...state.liveTargets].some((t) => {
      const dx = x - t.x;
      const dy = y - t.y;
      return Math.hypot(dx, dy) < (size + t.size) * 0.55;
    });
    if (!overlaps) {
      pos = { x, y };
      break;
    }
    pos = { x, y };
  }
  return pos || { x: pad, y: pad };
}

function removeTarget(target, clicked) {
  if (!target.el.isConnected) return;
  state.liveTargets.delete(target);
  clearTimeout(target.lifeTimer);
  if (clicked) {
    target.el.classList.add('target-hit');
  } else {
    target.el.classList.add('target-gone');
  }
  const el = target.el;
  el.addEventListener('animationend', () => el.remove(), { once: true });
  // Safety removal in case the animation events are throttled.
  setTimeout(() => el.remove(), 600);
}

function spawnTarget() {
  if (!state.running) return;
  const phase = PHASES[currentPhase()];
  const roll = Math.random();
  let kind = 'normal';
  if (roll < phase.gold) kind = 'gold';
  else if (roll < phase.gold + phase.trap) kind = 'trap';

  const size = targetSize(kind);
  const { x, y } = randomPosition(size);

  // Gold targets vanish much faster than the phase lifetime.
  const life = kind === 'gold' ? Math.max(420, phase.life * 0.55) : phase.life;

  const el = document.createElement('button');
  el.type = 'button';
  el.className = `target target-${kind}`;
  el.setAttribute('aria-label', kind === 'trap' ? 'Trap, do not tap' : `${kind} target`);
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;

  const target = { el, kind, x, y, size, lifeTimer: null };

  el.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
    if (!state.running || !state.liveTargets.has(target) || el.classList.contains('target-hit')) return;
    onTargetClick(target, event);
  });

  el.addEventListener('click', (event) => {
    if (event.detail !== 0 || !state.running || !state.liveTargets.has(target)) return;
    event.stopPropagation();
    const rect = el.getBoundingClientRect();
    onTargetClick(target, {
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    });
  });

  target.lifeTimer = setTimeout(() => removeTarget(target, false), life);
  state.liveTargets.add(target);
  arena.appendChild(el);
}

function scheduleSpawn() {
  if (!state.running) return;
  const delay = PHASES[currentPhase()].spawn;
  state.spawnTimer = setTimeout(() => {
    spawnTarget();
    scheduleSpawn();
  }, delay);
}

/* ------------------------------------------------------------------ */
/* Scoring                                                             */
/* ------------------------------------------------------------------ */

function registerCorrect(kind, event) {
  state.totalClicks += 1;
  state.correctClicks += 1;
  state.streak += 1;
  state.bestCombo = Math.max(state.bestCombo, multiplier());
  const mult = multiplier();
  const base = kind === 'gold' ? SCORE_GOLD : SCORE_NORMAL;
  const gained = base * mult + (state.fever ? FEVER_BONUS : 0);
  state.score += gained;

  const p = arenaPoint(event);
  floatText(p.x, p.y - 12, `+${gained}`, kind === 'gold' ? 'floater-gold' : 'floater-normal');
  if (mult > 1) {
    hudCombo.classList.remove('combo-pulse');
    void hudCombo.offsetWidth; // restart the CSS animation
    hudCombo.classList.add('combo-pulse');
  }
  if (kind === 'gold') sfx.gold();
  else sfx.hit(mult);
}

function registerBad(reason, event, points) {
  state.totalClicks += 1;
  state.streak = 0;
  state.score += points;
  const p = arenaPoint(event);
  floatText(p.x, p.y - 12, String(points), reason === 'trap' ? 'floater-trap' : 'floater-miss');
  if (reason === 'trap') sfx.trap();
  else sfx.miss();
}

function onTargetClick(target, event) {
  if (target.kind === 'trap') {
    registerBad('trap', event, SCORE_TRAP);
  } else {
    registerCorrect(target.kind, event);
  }
  removeTarget(target, true);
  updateHud();
}

// Clicking empty arena space breaks the combo and hurts accuracy.
arena.addEventListener('pointerdown', (event) => {
  if (!state.running) return;
  if (event.target !== arena) return; // clicks landed on a target are handled there
  registerBad('miss', event, 0);
  updateHud();
});

/* ------------------------------------------------------------------ */
/* Round lifecycle                                                     */
/* ------------------------------------------------------------------ */

function startRound() {
  Object.assign(state, {
    running: true,
    startTime: performance.now(),
    elapsed: 0,
    score: 0,
    streak: 0,
    bestCombo: 1,
    totalClicks: 0,
    correctClicks: 0,
    fever: false,
  });
  applyFever(false);
  state.liveTargets.clear();
  arena.querySelectorAll('.target').forEach((el) => el.remove());
  floaters.querySelectorAll('.floater').forEach((el) => el.remove());
  inputName.value = '';
  btnSave.disabled = false;
  inputName.disabled = false;
  inputName.placeholder = 'NAME / INITIALS';

  updateHud();
  showScreen('game');
  ensureAudio();
  sfx.start();

  scheduleSpawn();
  state.tickTimer = setInterval(() => {
    state.elapsed = performance.now() - state.startTime;
    updateHud();
    if (state.elapsed >= ROUND_MS) endRound();
  }, TICK_MS);
}

function endRound() {
  state.running = false;
  applyFever(false);
  clearTimeout(state.spawnTimer);
  clearInterval(state.tickTimer);
  for (const target of [...state.liveTargets]) {
    removeTarget(target, false);
  }
  state.liveTargets.clear();

  const accuracy = state.totalClicks === 0
    ? 0
    : Math.round((state.correctClicks / state.totalClicks) * 100);

  statScore.textContent = String(state.score);
  statAccuracy.textContent = `${accuracy}%`;
  statCombo.textContent = `x${state.bestCombo}`;

  const rank = RANKS.find((r) => state.score >= r.min) || RANKS[RANKS.length - 1];
  rankLabel.textContent = rank.name;
  rankLabel.className = `rank-label ${rank.cls}`;

  renderLeaderboard();
  showScreen('end');
  sfx.end();
}

/* ------------------------------------------------------------------ */
/* Leaderboard (localStorage, top 10)                                  */
/* ------------------------------------------------------------------ */

function loadBoard() {
  try {
    const raw = localStorage.getItem(LB_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveBoard(list) {
  try {
    localStorage.setItem(LB_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable — leaderboard simply stays in-memory for this round */
  }
}

let board = [];

function renderLeaderboard(highlightIndex = -1) {
  board = loadBoard();
  leaderboardEl.innerHTML = '';
  if (board.length === 0) {
    const li = document.createElement('li');
    li.className = 'lb-empty';
    li.textContent = 'No scores yet — be the first.';
    leaderboardEl.appendChild(li);
    return;
  }
  board.slice(0, LB_MAX).forEach((entry, i) => {
    const li = document.createElement('li');
    li.className = `lb-row${i === highlightIndex ? ' lb-new' : ''}`;
    const rank = document.createElement('span');
    rank.className = 'lb-rank';
    rank.textContent = String(i + 1).padStart(2, '0');
    const name = document.createElement('span');
    name.className = 'lb-name';
    name.textContent = entry.name;
    const score = document.createElement('span');
    score.className = 'lb-score';
    score.textContent = String(entry.score);
    li.append(rank, name, score);
    leaderboardEl.appendChild(li);
  });
}

function saveScore() {
  if (btnSave.disabled) return;
  const raw = inputName.value.trim().toUpperCase().slice(0, 12);
  const name = raw.length >= 2 ? raw : 'AAA';
  const entry = { name, score: state.score, combo: state.bestCombo };
  const list = loadBoard();
  list.push(entry);
  list.sort((a, b) => b.score - a.score || b.combo - a.combo);
  const trimmed = list.slice(0, LB_MAX);
  saveBoard(trimmed);
  const idx = trimmed.indexOf(entry);
  renderLeaderboard(idx);
  btnSave.disabled = true;
  inputName.disabled = true;
  inputName.value = name;
  btnAgain.focus();
  beep(880, 0.08, 'square', 0.05);
}

btnSave.addEventListener('click', saveScore);
inputName.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    saveScore();
  }
});

/* ------------------------------------------------------------------ */
/* Attract / restart                                                   */
/* ------------------------------------------------------------------ */

function handleStart(event) {
  event.preventDefault();
  startRound();
}

btnStart.addEventListener('click', handleStart);
btnAgain.addEventListener('click', handleStart);
// Booth-friendly: tapping anywhere on the attract screen starts the round.
screens.attract.addEventListener('pointerdown', (event) => {
  if (event.target.closest('#btn-start')) return;
  startRound();
});

// Keep iOS/Android from double-tap zooming or selecting during play.
document.body.style.userSelect = 'none';
document.body.style.webkitUserSelect = 'none';

renderLeaderboard();
