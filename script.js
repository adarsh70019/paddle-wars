/* ============================================================
   PADDLE WARS — arcade table tennis
   Table space: x = 0..1 (across), y = 0..2 (0 = far end, 2 = your end)
   z = height above the table. You play at the near (bottom) end.
   ============================================================ */

const $ = (id) => document.getElementById(id);

const canvas = $('table');
const ctx = canvas.getContext('2d');
const statusEl = $('status');
const stageEl = $('stage');
const msgEl = $('msg');
const msgTag = $('msgTag');
const msgTitle = $('msgTitle');
const msgText = $('msgText');
const msgMain = $('msgMain');
const pScoreEl = $('pScore');
const aScoreEl = $('aScore');
const levelTag = $('levelTag');
const pauseBtn = $('pauseBtn');
const soundBtn = $('soundBtn');
const themeBtn = $('themeBtn');
const batBtn = $('batBtn');

/* ---------------- constants ---------------- */
const W = 660, H = 880;
const DPR = Math.min(2, window.devicePixelRatio || 1);
canvas.width = W * DPR;
canvas.height = H * DPR;
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

const VIEW = { cx: W / 2, top: 76, bottom: H - 92, farW: W * 0.60, nearW: W * 0.97 };
const HEIGHT_SCALE = 200;      // px per unit of ball height
const FLAT_RECT = { left: 40, right: W - 40, top: 78, bottom: H - 78 };  // 2D top-down board (local 2P)
function isFlat() { return S.mode === 'local'; }
function heightScale() { return isFlat() ? 110 : HEIGHT_SCALE; }
const NET_Y = 1, NET_H = 0.14;
const GRAV = 5.2;
const TARGET_SCORE = 10;
// Player can cover the whole table area (as requested)
const PADDLE_X = [0.02, 0.98];
const PLAYER_Y = [1.12, 1.96]; // bottom player stays on own side (all modes)
const P2_Y = [0.04, 0.90];   // top player (local P2 / online guest) stays on own side
const P1_Y_2P = [1.12, 1.96]; // bottom player side in 2P modes (bat stays on own side)
const AI_Y = 0.36;

const LEVELS = {
  easy:   { name: 'EASY',      aiSpeed: 0.80, missRate: 0.34, flight: 0.95, close: 0.65, aimSpread: 0.26 },
  medium: { name: 'MEDIUM',    aiSpeed: 1.30, missRate: 0.19, flight: 0.80, close: 0.40, aimSpread: 0.18 },
  hard:   { name: 'DIFFICULT', aiSpeed: 1.90, missRate: 0.07, flight: 0.66, close: 0.18, aimSpread: 0.10 }
};

// Superhero background palettes
const THEMES = {
  spiderman: { name: 'SPIDER-MAN', bgA: '#16265c', bgB: '#0d1030', bgC: '#05060f',
           tableTop: '#12245e', tableMid: '#1d2a52', tableLow: '#3a0f1e',
           rim: '#ff3b57', net: '#ff3b57', player: '#2f7bff', ai: '#ff3b57' },
  hulk: { name: 'HULK', bgA: '#0d2b16', bgB: '#071a0d', bgC: '#020a04',
           tableTop: '#0e3320', tableMid: '#1a4d2a', tableLow: '#0a2415',
           rim: '#39ff6a', net: '#39ff6a', player: '#39ff6a', ai: '#ffe14d' },
  thor: { name: 'THOR', bgA: '#102a4d', bgB: '#0a1a33', bgC: '#040814',
           tableTop: '#122f57', tableMid: '#173d6e', tableLow: '#0c2242',
           rim: '#7dd3fc', net: '#7dd3fc', player: '#38bdf8', ai: '#fbbf24' },
  ironman: { name: 'IRON MAN', bgA: '#2b0f08', bgB: '#180806', bgC: '#070303',
           tableTop: '#3d1608', tableMid: '#57200c', tableLow: '#2b0e05',
           rim: '#ffb020', net: '#ffb020', player: '#ff6a3d', ai: '#ffd23f' }
};
const THEME_ORDER = Object.keys(THEMES);

// Bat designs (player can switch anytime)
const BAT_STYLES = {
  classic: { name: 'CLASSIC', label: 'C' },
  neon:    { name: 'NEON',    label: 'N' },
  carbon:  { name: 'CARBON',  label: 'X' },
  retro:   { name: 'RETRO',   label: 'R' }
};
const BAT_ORDER = Object.keys(BAT_STYLES);

const logoImg = new Image();
logoImg.src = 'logo.png';

/* ---------------- state ---------------- */
const S = {
  screen: 'home',
  level: 'easy',
  targetScore: 10,
  mode: 'computer',   // computer | local | online-host | online-guest
  isServe: false,
  soundEvents: [],
  netDisconnected: false,
  net: { peer: null, conn: null, code: '', guestTarget: { x: 0.5, y: 0.36 }, remoteTarget: { x: 0.5, y: 0.36 }, sendAcc: 0, inputAcc: 0, target: null },
  theme: 'spiderman',
  batStyle: 'classic',
  cfg: LEVELS.easy,
  stage: 'idle',          // idle | point | serve | rally | over | paused
  prevStage: 'rally',
  timer: 0,
  clock: 0,
  scores: { player: 0, ai: 0 },
  server: 'player',
  serveCount: 0,
  lastHitter: null,
  bounceCount: 0,
  aiNoise: 0,
  flash: null,
  pulse: 0,
  trail: [],
  contact: null,
  player: { x: 0.5, y: 1.62, tx: 0.5, ty: 1.62, r: 0.082, speed: 0, vx: 0, vy: 0,
            angle: 0, lift: 0.16, tilt: 0, impact: 0 },
  ai: { x: 0.5, y: AI_Y, tx: 0.5, ty: AI_Y, r: 0.082, vx: 0, vy: 0,
        lift: 0.16, tilt: 0, impact: 0 },
  ball: { x: 0.5, y: 1.5, z: 0.18, vx: 0, vy: 0, vz: 0, r: 0.022, spin: 0 }
};

/* player stats (vs computer, saved locally) */
function loadStats() {
  try {
    const s = JSON.parse(localStorage.getItem('paddleWarsStats') || 'null');
    if (s && typeof s === 'object') return { matches: s.matches || 0, wins: s.wins || 0, losses: s.losses || 0, streak: s.streak || 0, best: s.best || 0 };
  } catch (_) {}
  return { matches: 0, wins: 0, losses: 0, streak: 0, best: 0 };
}
let pStats = loadStats();
function saveStats() { try { localStorage.setItem('paddleWarsStats', JSON.stringify(pStats)); } catch (_) {} }
function renderStats() {
  const el = $('statsLine');
  if (!el) return;
  el.textContent = pStats.matches > 0 ? ('MATCHES ' + pStats.matches + ' · WINS ' + pStats.wins + ' · STREAK ' + pStats.streak) : '';
}
function recordResult(who) {
  if (S.mode !== 'computer') return;
  pStats.matches++;
  if (who === 'player') { pStats.wins++; pStats.streak++; if (pStats.streak > pStats.best) pStats.best = pStats.streak; }
  else { pStats.losses++; pStats.streak = 0; }
  saveStats();
  renderStats();
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const other = (who) => who === 'player' ? 'ai' : 'player';
function rgba(hex, a) {
  const h = hex.replace('#', '');
  return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' +
                   parseInt(h.slice(2, 4), 16) + ',' +
                   parseInt(h.slice(4, 6), 16) + ',' + a + ')';
}

/* ---------------- sound (synthesized, no audio files) ---------------- */
const Sound = (() => {
  let ac = null, master = null, noiseBuf = null, enabled = true;

  function ensure() {
    if (!enabled) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ac) {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.28;
      master.connect(ac.destination);
      const len = Math.floor(ac.sampleRate * 0.25);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') {
      const p = ac.resume();
      if (p && p.catch) p.catch(() => {});
    }
    return ac;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    const a = ensure();
    if (!a) return;
    const t = a.currentTime + (delay || 0);
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, freq, q, gain, delay) {
    const a = ensure();
    if (!a || !noiseBuf) return;
    const t = a.currentTime + (delay || 0);
    const src = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const g = a.createGain();
    src.buffer = noiseBuf;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q || 1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function bounce(impact) {
    const v = clamp(impact, 0.25, 1);
    noise(0.055, 1600 + v * 700, 1.2, 0.10 * v);
    tone(190 + v * 60, 0.075, 'sine', 0.16 * v, 110);
  }
  function hit(who, power) {
    if (who === 'player') {
      const p = clamp(power || 1, 0.8, 2.6);
      noise(0.045, 2300 + p * 450, 1.6, 0.13);
      tone(520 + p * 90, 0.085, 'triangle', 0.13, 260 + p * 40);
      tone(900 + p * 160, 0.05, 'sine', 0.05, 620, 0.012);
    } else {
      noise(0.04, 1500, 1.3, 0.08);
      tone(360, 0.075, 'triangle', 0.08, 210);
    }
  }
  function net() {
    noise(0.09, 420, 0.8, 0.09);
    tone(150, 0.12, 'sine', 0.08, 90);
  }
  function score(winner) {
    const base = winner === 'player' ? 620 : 330;
    tone(base, 0.10, 'sine', 0.07, base * 1.25);
    tone(base * 1.5, 0.12, 'sine', 0.045, base * 1.8, 0.07);
  }
  function ui() {
    tone(760, 0.045, 'sine', 0.045, 980);
  }

  return {
    ensure, bounce, hit, net, score, ui,
    get enabled() { return enabled; },
    toggle() {
      enabled = !enabled;
      if (enabled) { ensure(); ui(); }
      return enabled;
    }
  };
})();

/* ---------------- projection ---------------- */
/* Online guest sees the board from their own side (own bat at the bottom). */
function isFlipped() { return S.mode === 'online-guest'; }
function projRaw(x, y) {
  const t = clamp(y / 2, -0.15, 1.15);
  const w = VIEW.farW + (VIEW.nearW - VIEW.farW) * t;
  return {
    sx: VIEW.cx + (x - 0.5) * w,
    sy: VIEW.top + (VIEW.bottom - VIEW.top) * t,
    w: w
  };
}
function proj(x, y) {
  if (isFlat()) {
    return {
      sx: FLAT_RECT.left + x * (FLAT_RECT.right - FLAT_RECT.left),
      sy: FLAT_RECT.top + (y / 2) * (FLAT_RECT.bottom - FLAT_RECT.top),
      w: FLAT_RECT.right - FLAT_RECT.left
    };
  }
  return isFlipped() ? projRaw(1 - x, 2 - y) : projRaw(x, y);
}
function toTable(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const px = (clientX - r.left) * (W / r.width);
  const py = (clientY - r.top) * (H / r.height);
  if (isFlat()) {
    return {
      x: (px - FLAT_RECT.left) / (FLAT_RECT.right - FLAT_RECT.left),
      y: ((py - FLAT_RECT.top) / (FLAT_RECT.bottom - FLAT_RECT.top)) * 2
    };
  }
  const t = (py - VIEW.top) / (VIEW.bottom - VIEW.top);
  const w = VIEW.farW + (VIEW.nearW - VIEW.farW) * t;
  const raw = { x: 0.5 + (px - VIEW.cx) / w, y: t * 2 };
  return isFlipped() ? { x: 1 - raw.x, y: 2 - raw.y } : raw;
}

/* ---------------- screens / overlay ---------------- */
function showScreen(name) {
  ['home', 'mode', 'level', 'game'].forEach(k => $(k).classList.toggle('hidden', k !== name));
  document.body.classList.toggle('in-game', name === 'game');
  S.screen = name;
}
function showMsg(tag, title, text, mainLabel) {
  msgTag.textContent = tag;
  msgTitle.textContent = title;
  msgText.textContent = text;
  msgMain.textContent = mainLabel;
  msgEl.classList.remove('hidden');
}
function hideMsg() { msgEl.classList.add('hidden'); }

/* ---------------- match control ---------------- */
function modeLabel() {
  if (S.mode === 'local') return '2P LOCAL';
  if (S.mode === 'online-host' || S.mode === 'online-guest') return 'ONLINE';
  return (S.cfg || LEVELS.easy).name;
}
function goFullscreen() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el && el.requestFullscreen) {
      const p = el.requestFullscreen();
      if (p && p.catch) p.catch(() => {});
      if (screen.orientation && screen.orientation.lock) {
        setTimeout(() => {
          try {
            const lp = screen.orientation.lock('portrait');
            if (lp && lp.catch) lp.catch(() => {});
          } catch (_) {}
        }, 350);
      }
    }
  } catch (_) {}
}
function exitFullscreen() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      const p = document.exitFullscreen();
      if (p && p.catch) p.catch(() => {});
    }
  } catch (_) {}
}
function startMatch() {
  if (!LEVELS[S.level]) S.level = 'easy';
  S.cfg = LEVELS[S.level];
  S.scores.player = 0;
  S.scores.ai = 0;
  S.server = 'player';
  S.serveCount = 0;
  S.isServe = false;
  S.soundEvents.length = 0;
  S.netDisconnected = false;
  S.stage = 'point';
  S.timer = 1.0;
  S.flash = null;
  S.trail.length = 0;
  S.contact = null;
  S.player.x = 0.5; S.player.y = 1.62; S.player.tx = 0.5; S.player.ty = 1.62;
  S.player.speed = 0; S.player.vx = 0; S.player.vy = 0;
  S.player.lift = 0.16; S.player.tilt = 0; S.player.impact = 0;
  S.ai.x = 0.5; S.ai.tx = 0.5; S.ai.ty = AI_Y; S.ai.vx = 0; S.ai.vy = 0;
  S.ai.lift = 0.16; S.ai.tilt = 0; S.ai.impact = 0;
  S.net.remoteTarget.x = 0.5; S.net.remoteTarget.y = AI_Y;
  S.net.guestTarget.x = 0.5; S.net.guestTarget.y = AI_Y;
  S.ball.z = 0.3; S.ball.vx = S.ball.vy = S.ball.vz = 0; S.ball.spin = 0;
  levelTag.textContent = modeLabel();
  const tt = $('targetTag'); if (tt) tt.textContent = 'FIRST TO ' + (S.targetScore || TARGET_SCORE);
  const pl = $('pLabel'), al = $('aLabel');
  if (pl) pl.textContent = S.mode === 'computer' ? 'YOU' : 'PLAYER 1';
  if (al) al.textContent = S.mode === 'computer' ? 'COMPUTER' : 'PLAYER 2';
  const hint = $('controlsHint');
  if (hint) {
    if (S.mode === 'local') hint.innerHTML = 'Player 1: Drag / <kbd>W A S D</kbd> &nbsp;·&nbsp; Player 2: <kbd>← ↑ ↓ →</kbd> / <kbd>I J K L</kbd> &nbsp;·&nbsp; On phones, use multi-touch';
    else if (S.mode === 'online-guest') hint.innerHTML = 'You are the top player — drag, touch, or use <kbd>← ↑ ↓ →</kbd>';
    else if (S.mode === 'online-host') hint.innerHTML = 'You are the bottom player — drag, touch, or use <kbd>W A S D</kbd>';
    else hint.innerHTML = 'Drag / touch the table to move your paddle &nbsp;·&nbsp; <kbd>W A S D</kbd> also works';
  }
  updateHud();
  statusEl.textContent = 'IN MATCH';
  pauseBtn.textContent = 'Ⅱ Pause';
  hideMsg();
  showScreen('game');
  flash('MATCH START · ' + modeLabel(), 1.2);
  goFullscreen();
}
function matchWinner() {
  const target = S.targetScore || TARGET_SCORE;
  if (S.scores.player >= target) return 'player';
  if (S.scores.ai >= target) return 'ai';
  return null;
}
function pauseMatch() {
  if (S.mode === 'online-host' || S.mode === 'online-guest') { flash('Pause is disabled in online matches', 1.0); return; }
  if (S.stage === 'paused' || S.stage === 'over' || S.stage === 'idle') return;
  S.prevStage = S.stage;
  S.stage = 'paused';
  statusEl.textContent = 'PAUSED';
  pauseBtn.textContent = '▶ Resume';
  showMsg('PAUSED', 'Take a breather', 'The match is paused.', 'RESUME');
}
function resumeMatch() {
  if (S.stage !== 'paused') return;
  S.stage = S.prevStage;
  statusEl.textContent = 'IN MATCH';
  pauseBtn.textContent = 'Ⅱ Pause';
  hideMsg();
}
function quitToMenu() {
  exitFullscreen();
  closeNet();
  S.stage = 'idle';
  S.paused = false;
  statusEl.textContent = 'READY';
  hideMsg();
  showScreen('home');
}
function endMatch(who) {
  recordResult(who);
  S.stage = 'over';
  statusEl.textContent = 'MATCH COMPLETE';
  pauseBtn.textContent = 'Ⅱ Pause';
  let tag, title;
  if (S.mode === 'computer') {
    tag = who === 'player' ? 'VICTORY' : 'GAME OVER';
    title = who === 'player' ? 'You win!' : 'Computer wins';
  } else if (S.mode === 'local') {
    tag = 'MATCH OVER';
    title = who === 'player' ? 'PLAYER 1 WINS!' : 'PLAYER 2 WINS!';
  } else {
    const iWin = S.mode === 'online-guest' ? who === 'ai' : who === 'player';
    tag = iWin ? 'VICTORY' : 'GAME OVER';
    title = iWin ? 'You win!' : 'Opponent wins';
  }
  showMsg(
    tag,
    title,
    'Final score  ' + S.scores.player + ' — ' + S.scores.ai,
    'PLAY AGAIN'
  );
}
function updateHud() {
  pScoreEl.textContent = S.scores.player;
  aScoreEl.textContent = S.scores.ai;
}
function syncSoundBtn() {
  soundBtn.textContent = Sound.enabled ? '♪ Sound On' : '♪ Sound Off';
}
function setBatStyle(name) {
  if (!BAT_STYLES[name]) return;
  S.batStyle = name;
  document.querySelectorAll('.bat-dot').forEach(dot => {
    dot.classList.toggle('selected', dot.dataset.bat === name);
  });
  if (batBtn) batBtn.textContent = '🏓 ' + BAT_STYLES[name].name;
  try { localStorage.setItem('paddleWarsBat', name); } catch (_) {}
}
function cycleBatStyle() {
  const i = BAT_ORDER.indexOf(S.batStyle);
  setBatStyle(BAT_ORDER[(i + 1) % BAT_ORDER.length]);
  Sound.ui();
}
function setTheme(name) {
  if (!THEMES[name]) return;
  S.theme = name;
  document.body.dataset.theme = name;
  document.querySelectorAll('.theme-dot').forEach(dot => {
    dot.classList.toggle('selected', dot.dataset.theme === name);
  });
  themeBtn.textContent = '◈ ' + THEMES[name].name;
  try { localStorage.setItem('paddleWarsTheme', name); } catch (_) {}
}
function cycleTheme() {
  const i = THEME_ORDER.indexOf(S.theme);
  setTheme(THEME_ORDER[(i + 1) % THEME_ORDER.length]);
  Sound.ui();
}
function flash(text, seconds) { S.flash = { text: text, t: seconds, max: seconds }; }

/* ---------------- serving ---------------- */
function prepareServe() {
  const ser = S.server;
  const paddle = ser === 'player' ? S.player : S.ai;
  const b = S.ball;
  b.x = clamp(paddle.x + (Math.random() - .5) * 0.24, 0.14, 0.86);
  b.y = ser === 'player' ? 1.66 : 0.34;
  b.z = 0.18;
  b.vx = b.vy = b.vz = 0;
  b.spin = 0;
  S.contact = null;
  S.lastHitter = ser;
  S.bounceCount = 0;
  S.stage = 'serve';
  const humanServer = (ser === 'player') || S.mode !== 'computer';
  S.timer = humanServer ? 9999 : 0.8;   // human serve waits for tap/key — ball auto nahi jayegi
  if (S.mode === 'computer') flash(ser === 'player' ? 'YOUR SERVE — TAP TO SERVE' : 'COMPUTER TO SERVE', 1.2);
  else flash(ser === 'player' ? 'P1 SERVE — TAP TO SERVE' : 'P2 SERVE — TAP TO SERVE', 1.2);
}
function tryServe(who) {
  if (S.stage !== 'serve') return;
  if (S.mode === 'online-guest') {
    if (who === 'ai') sendCtrlServe();
    return;
  }
  if (S.server === who) releaseServe();
}
function releaseServe() {
  const ser = S.server;
  const b = S.ball;
  const tx = clamp(0.5 + (Math.random() - .5) * 0.55, 0.2, 0.8);
  const ty = ser === 'player' ? 0.30 + Math.random() * 0.38 : 1.32 + Math.random() * 0.38;
  launch(b, tx, ty, 0.92, b.z);
  S.stage = 'rally';
  S.isServe = true;
  S.bounceCount = 0;
  S.aiNoise = newAiNoise();
  S.trail.length = 0;
}

function newAiNoise() {
  const cfg = S.cfg || LEVELS.easy;
  if (Math.random() < cfg.missRate) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    return dir * (0.15 + Math.random() * 0.15);   // misjudged shot → the ball gets past
  }
  return (Math.random() - 0.5) * 0.05;            // normal small wobble
}

/* ---------------- ball launch / hitting ---------------- */
function launch(b, tx, ty, t, z0) {
  b.vx = (tx - b.x) / t;
  b.vy = (ty - b.y) / t;
  b.vz = (0.5 * GRAV * t * t - z0) / t;
}
function doHit(paddle, who) {
  const b = S.ball;
  const off = clamp((b.x - paddle.x) / (paddle.r * 1.5), -1, 1);
  let flight, tx, ty, power = 1;

  if (who === 'player') {
    // "Jitni tez maara" => actual (smoothed) bat swing sets ball speed
    const swing = Math.hypot(paddle.vx || 0, paddle.vy || 0);
    power = clamp(0.85 + swing / 5.5, 0.8, 2.6);
    flight = clamp(0.82 / power, 0.30, 0.92);     // fast swing = fast ball
    // aim where the bat is swinging: vx steers left/right, vy (forward) drives depth
    tx = clamp(b.x + off * 0.38 + (paddle.vx || 0) * 0.14, 0.05, 0.95);
    ty = clamp(0.34 + (paddle.vy || 0) * 0.045 + Math.random() * 0.18, 0.14, 0.64);
    b.spin = clamp((paddle.vx || 0) * 0.8 + off * 3, -9, 9);
    S.aiNoise = newAiNoise();
  } else if (S.mode === 'computer') {
    flight = S.cfg.flight;
    const away = 1 - S.player.x;
    const mixed = away * (1 - S.cfg.close) + 0.5 * S.cfg.close;
    tx = clamp(mixed + (Math.random() - .5) * S.cfg.aimSpread * 2, 0.06, 0.94);
    // aim at where your bat actually is, so the ball arrives at the bat
    ty = clamp(S.player.y + (Math.random() - .5) * 0.18, 1.30, 1.82);
    b.spin = clamp((Math.random() - .5) * 6 + (0.5 - tx) * 4, -7, 7);
  } else {
    // human top player (local P2 / online guest) — same swing-speed rule, mirrored
    const swing = Math.hypot(paddle.vx || 0, paddle.vy || 0);
    power = clamp(0.85 + swing / 5.5, 0.8, 2.6);
    flight = clamp(0.82 / power, 0.30, 0.92);
    tx = clamp(b.x + off * 0.38 + (paddle.vx || 0) * 0.14, 0.05, 0.95);
    ty = clamp(1.66 + (paddle.vy || 0) * 0.045 + Math.random() * 0.18, 1.36, 1.86);
    b.spin = clamp((paddle.vx || 0) * 0.8 + off * 3, -9, 9);
  }

  b.z = Math.max(b.z, 0.06);
  launch(b, tx, ty, flight, b.z);
  // keep player's swing energy in the shot (aimed launch + swing push)
  if (who === 'player' || S.mode !== 'computer') {
    b.vx += (paddle.vx || 0) * 0.22;
    b.vy += (paddle.vy || 0) * 0.05;
    b.vz += Math.min(Math.abs(paddle.vy || 0) * 0.07, 0.8);
  }
  paddle.impact = 1;
  const hitWho = (who === 'player' || S.mode !== 'computer') ? 'player' : 'ai';
  Sound.hit(hitWho, power);
  S.soundEvents.push({ k: 'hit', who: hitWho, power: power });
  S.isServe = false;
  S.contact = { x: b.x, y: b.y, z: b.z, t: 0.36, who: who };
  S.lastHitter = who;
  S.bounceCount = 0;
  S.trail.length = 0;
  S.pulse = 1;
  if (S.flash && S.flash.t < 0.99) S.flash = null;
}

/* ---------------- scoring ---------------- */
function pointTo(who, reason) {
  if (S.stage !== 'rally' && S.stage !== 'serve') return;
  S.stage = 'point';
  S.timer = 1.15;
  S.scores[who]++;
  Sound.score(who);
  S.soundEvents.push({ k: 'score', who: who });
  updateHud();
  S.serveCount++;
  if (S.serveCount % 2 === 0) S.server = other(S.server);
  let pointText;
  if (S.mode === 'computer') pointText = who === 'player' ? 'YOUR POINT' : 'COMPUTER POINT';
  else if (S.mode === 'local') pointText = who === 'player' ? 'PLAYER 1 POINT' : 'PLAYER 2 POINT';
  else pointText = who === 'player' ? 'YOUR POINT' : 'OPPONENT POINT';
  flash(reason + ' · ' + pointText, 1.2);

  const w = matchWinner();
  if (w) endMatch(w);
}

/* ---------------- physics ---------------- */
function inReach(p) {
  const b = S.ball;
  // wider, height-aware contact window => the ball visibly reaches the blade
  return Math.abs(b.y - p.y) < 0.13 &&
         Math.abs(b.x - p.x) < p.r + b.r * 1.6 &&
         b.z > 0.015 && b.z < 0.62;
}
function onBounce() {
  const b = S.ball;
  const inside = b.x > 0 && b.x < 1 && b.y > 0 && b.y < 2;
  const side = b.y > NET_Y ? 'player' : 'ai';

  if (S.bounceCount === 0) {
    if (!inside) { pointTo(other(S.lastHitter), 'OUT'); return; }
    if (side === S.lastHitter) { pointTo(other(S.lastHitter), 'FAULT'); return; }
    S.bounceCount = 1;
    return;
  }
  if (!inside) { pointTo(other(S.lastHitter), 'OUT'); return; }
  if (side !== S.lastHitter) pointTo(S.lastHitter, 'DOUBLE BOUNCE');
}
function subStep(h) {
  const b = S.ball;
  const prevY = b.y;

  b.x += b.vx * h;
  b.y += b.vy * h;
  b.z += b.vz * h;
  b.vz -= GRAV * h;

  // net
  if ((prevY - NET_Y) * (b.y - NET_Y) < 0 && b.z < NET_H) {
    b.y = NET_Y + (prevY < NET_Y ? -0.015 : 0.015);
    b.z = Math.min(b.z, 0.05);
    b.vx *= 0.25; b.vy *= -0.2; b.vz = 0;
    Sound.net();
    S.soundEvents.push({ k: 'net' });
    pointTo(other(S.lastHitter), 'NET');
    return;
  }
  // bounce off the table
  if (b.z <= 0) {
    b.z = 0;
    const impact = Math.abs(b.vz);
    Sound.bounce(impact / 2.6);
    S.soundEvents.push({ k: 'bounce', v: impact / 2.6 });
    b.vz = Math.max(impact * 0.5, 0.55);
    onBounce();
    if (S.stage !== 'rally') return;
  }
  // past a baseline
  if (b.y > 2.15) { pointTo('ai', 'MISSED'); return; }
  if (b.y < -0.15) { pointTo('player', 'MISSED'); return; }

  // paddle contacts (player can cover full area and hit when it's their turn)
  if (S.lastHitter !== 'player' && inReach(S.player)) { doHit(S.player, 'player'); return; }
  if (b.vy < -0.05 && b.y < NET_Y && inReach(S.ai)) { doHit(S.ai, 'ai'); return; }

  S.trail.push({ x: b.x, y: b.y, z: b.z });
  if (S.trail.length > 14) S.trail.shift();
}
function stepSim(dt) {
  const steps = Math.max(1, Math.ceil(dt / 0.01));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    if (S.stage !== 'rally') return;
    subStep(h);
  }
}

/* ---------------- top paddle: AI or human P2 ---------------- */
function updateTopHuman(dt) {
  const a = S.ai, b = S.ball;
  if (S.mode === 'local') {
    let kx = 0, ky = 0;
    if (keys['arrowleft'] || keys['j']) kx -= 1;
    if (keys['arrowright'] || keys['l']) kx += 1;
    if (keys['arrowup'] || keys['i']) ky -= 1;
    if (keys['arrowdown'] || keys['k']) ky += 1;
    if (kx || ky) {
      const n = Math.hypot(kx, ky);
      a.tx = clamp(a.tx + (kx / n) * 1.35 * dt, PADDLE_X[0], PADDLE_X[1]);
      a.ty = clamp(a.ty + (ky / n) * 1.10 * dt, P2_Y[0], P2_Y[1]);
    }
  } else if (S.mode === 'online-host') {
    a.tx = clamp(S.net.remoteTarget.x, PADDLE_X[0], PADDLE_X[1]);
    a.ty = clamp(S.net.remoteTarget.y, P2_Y[0], P2_Y[1]);
  }
  const ox = a.x, oy = a.y;
  const k = 1 - Math.exp(-dt * 16);
  a.x = clamp(a.x + (a.tx - a.x) * k, PADDLE_X[0], PADDLE_X[1]);
  a.y = clamp(a.y + (a.ty - a.y) * k, P2_Y[0], P2_Y[1]);
  a.vx = dt > 0 ? (a.x - ox) / dt : 0;
  a.vy = dt > 0 ? (a.y - oy) / dt : 0;
  const incoming = S.stage === 'rally' && b.vy < 0;
  const near = Math.abs(b.y - a.y) < 0.35;
  const targetLift = incoming && near ? clamp(b.z, 0.12, 0.55) : 0.16;
  a.lift += (targetLift - a.lift) * Math.min(1, dt * 12);
  const targetTilt = clamp(-a.vx * 0.06, -0.4, 0.4);
  a.tilt += (targetTilt - a.tilt) * Math.min(1, dt * 12);
  if (dt > 0 && !pointersHas('ai') && S.mode === 'local' && !keys['arrowleft'] && !keys['arrowright'] && !keys['arrowup'] && !keys['arrowdown'] && !keys['i'] && !keys['j'] && !keys['k'] && !keys['l']) {
    a.vx *= Math.max(0, 1 - dt * 8); a.vy *= Math.max(0, 1 - dt * 8);
  }
}

/* ---------------- AI (computer mode only) ---------------- */
function updateAI(dt) {
  if (S.mode !== 'computer') { updateTopHuman(dt); return; }
  const a = S.ai, b = S.ball;
  if (S.stage !== 'rally' && S.stage !== 'serve') return;

  let targetX = a.x;
  if (S.stage === 'rally' && b.vy < -0.05 && b.y > a.y) {
    const t = clamp((a.y - b.y) / b.vy, 0, 1.2);
    targetX = b.x + b.vx * t + S.aiNoise;
  } else {
    targetX = 0.5 + (a.x - 0.5) * 0.9;
  }
  a.tx = targetX;
  const maxStep = S.cfg.aiSpeed * dt;
  const nx = a.x + clamp(a.tx - a.x, -maxStep, maxStep);
  a.vx = dt > 0 ? (nx - a.x) / dt : 0;
  a.x = clamp(nx, PADDLE_X[0], PADDLE_X[1]);

  const incoming = S.stage === 'rally' && b.vy < 0 && b.y < a.y + 0.6;
  const targetLift = incoming ? clamp(b.z, 0.12, 0.45) : 0.16;
  a.lift += (targetLift - a.lift) * Math.min(1, dt * 10);
  const targetTilt = clamp(-a.vx * 0.10, -0.35, 0.35);
  a.tilt += (targetTilt - a.tilt) * Math.min(1, dt * 12);
}

/* ---------------- player input (mouse + multi-touch) ---------------- */
const keys = {};
const activePointers = new Map();   // pointerId -> 'player' | 'ai' (multi-touch on phones)
function pointersHas(who) {
  for (const v of activePointers.values()) if (v === who) return true;
  return false;
}
function p1YRange() {
  return (S.mode === 'local' || S.mode === 'online-host') ? P1_Y_2P : PLAYER_Y;
}
function movePlayerTo(x, y) {
  // set a target; updatePlayer() eases the bat there so movement stays smooth
  const yr = p1YRange();
  S.player.tx = clamp(x, PADDLE_X[0], PADDLE_X[1]);
  S.player.ty = clamp(y, yr[0], yr[1]);
}
function moveTopTo(x, y) {
  const cx = clamp(x, PADDLE_X[0], PADDLE_X[1]);
  const cy = clamp(y, P2_Y[0], P2_Y[1]);
  if (S.mode === 'online-guest') { S.net.guestTarget.x = cx; S.net.guestTarget.y = cy; }
  else { S.ai.tx = cx; S.ai.ty = cy; }
}
function whoForTouch(t) {
  if (S.mode === 'online-guest') return 'ai';
  if (S.mode === 'local') {
    // pehli ungli/mouse = Player 1, dusri saath wali ungli = Player 2 (phone multi-touch)
    return pointersHas('player') ? 'ai' : 'player';
  }
  return 'player';
}
function routePointer(e, isDown) {
  Sound.ensure();
  if (S.screen !== 'game' || S.stage === 'over' || S.stage === 'paused') return;
  if (e.target && e.target.closest && e.target.closest('.msg')) return;
  e.preventDefault();
  const t = toTable(e.clientX, e.clientY);
  let who = activePointers.get(e.pointerId);
  if (isDown || !who) { who = whoForTouch(t); activePointers.set(e.pointerId, who); }
  if (who === 'ai') moveTopTo(t.x, t.y); else movePlayerTo(t.x, t.y);
  if (isDown) {
    goFullscreen();
    tryServe(who);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }
}
canvas.addEventListener('pointerdown', e => routePointer(e, true));
canvas.addEventListener('pointermove', e => { if (activePointers.has(e.pointerId)) routePointer(e, false); });
canvas.addEventListener('pointerup', e => { activePointers.delete(e.pointerId); });
canvas.addEventListener('pointercancel', e => { activePointers.delete(e.pointerId); });

window.addEventListener('keydown', e => {
  Sound.ensure();
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === 'm') {
    Sound.toggle();
    syncSoundBtn();
    return;
  }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (S.screen !== 'game') {
    if (k === 'enter' && !$('level').classList.contains('hidden')) startMatch();
    else if (k === 'enter' && !$('mode').classList.contains('hidden')) $('modeNextBtn').click();
    return;
  }
  if (S.stage === 'serve') {
    if (S.mode === 'online-guest') {
      if (k === ' ' || k.indexOf('arrow') === 0 || ['i', 'j', 'k', 'l'].includes(k)) tryServe('ai');
    } else if (S.server === 'player' && (k === ' ' || ['w', 'a', 's', 'd'].includes(k))) {
      releaseServe();
    } else if (S.server === 'ai' && S.mode !== 'computer' && (k === ' ' || k.indexOf('arrow') === 0 || ['i', 'j', 'k', 'l'].includes(k))) {
      releaseServe();
    }
  }
  if (k === 'p' || k === 'escape') S.stage === 'paused' ? resumeMatch() : pauseMatch();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

/* ---------------- UI wiring ---------------- */
$('letsPlayBtn').addEventListener('click', () => { Sound.ui(); showScreen('mode'); statusEl.textContent = 'MODE'; });
$('backHomeBtn').addEventListener('click', () => { Sound.ui(); showScreen('mode'); statusEl.textContent = 'MODE'; });
$('startMatchBtn').addEventListener('click', () => { Sound.ui(); S.mode = 'computer'; startMatch(); });

/* mode select */
let selectedMode = 'computer';
function setMode(m) {
  selectedMode = m;
  document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('selected', c.dataset.mode === m));
  $('onlinePanel').classList.toggle('hidden', m !== 'online');
  $('modeNextBtn').textContent = m === 'computer' ? 'CHOOSE DIFFICULTY →' : m === 'local' ? 'START MATCH →' : 'CREATE OR JOIN ↑';
  if (m === 'online') statusEl.textContent = 'ONLINE';
}
document.querySelectorAll('.mode-card').forEach(card => {
  card.addEventListener('click', () => { Sound.ui(); setMode(card.dataset.mode); });
});
document.querySelectorAll('.len-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    Sound.ui();
    document.querySelectorAll('.len-chip').forEach(c => c.classList.remove('selected'));
    chip.classList.add('selected');
    S.targetScore = parseInt(chip.dataset.target, 10) || 10;
    try { localStorage.setItem('paddleWarsTarget', String(S.targetScore)); } catch (_) {}
  });
});
$('backFromModeBtn').addEventListener('click', () => { Sound.ui(); closeNet(); showScreen('home'); statusEl.textContent = 'READY'; });
$('modeNextBtn').addEventListener('click', () => {
  Sound.ui();
  if (selectedMode === 'computer') { S.mode = 'computer'; showScreen('level'); statusEl.textContent = 'SETUP'; }
  else if (selectedMode === 'local') { S.mode = 'local'; startMatch(); }
  else if (!S.net.code) setOnlineStatus('First create a room, or enter a code and press JOIN.');
  else flash('Room is ready — the match starts when your friend joins', 1.4);
});
$('createRoomBtn').addEventListener('click', () => { Sound.ui(); selectedMode = 'online'; setMode('online'); createRoom(); });
$('joinRoomBtn').addEventListener('click', () => { Sound.ui(); S.net.retries = 0; joinRoom($('joinCode').value); });
$('copyLinkBtn').addEventListener('click', () => {
  Sound.ui();
  const link = joinLink(S.net.code);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(
      () => setOnlineStatus('Invite link copied: ' + link),
      () => setOnlineStatus('Link: ' + link)
    );
  } else setOnlineStatus('Link: ' + link);
});

document.querySelectorAll('.level-card').forEach(card => {
  card.addEventListener('click', () => {
    if (!card.dataset.level) return;   // mode cards share styling but are not difficulty cards
    document.querySelectorAll('.level-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    S.level = card.dataset.level;
    S.cfg = LEVELS[S.level];
    levelTag.textContent = S.cfg.name;
  });
});

pauseBtn.addEventListener('click', () => { Sound.ui(); S.stage === 'paused' ? resumeMatch() : pauseMatch(); });
soundBtn.addEventListener('click', () => { Sound.toggle(); syncSoundBtn(); });
themeBtn.addEventListener('click', cycleTheme);
batBtn.addEventListener('click', cycleBatStyle);
document.querySelectorAll('.theme-dot').forEach(dot => {
  dot.addEventListener('click', () => { Sound.ui(); setTheme(dot.dataset.theme); });
});
document.querySelectorAll('.bat-dot').forEach(dot => {
  dot.addEventListener('click', () => { Sound.ui(); setBatStyle(dot.dataset.bat); });
});
$('quitBtn').addEventListener('click', () => { Sound.ui(); quitToMenu(); });

msgMain.addEventListener('click', () => {
  Sound.ui();
  if (S.stage === 'paused') resumeMatch();
  else if (S.stage === 'over') {
    if (S.netDisconnected) { S.netDisconnected = false; quitToMenu(); }
    else if (S.mode === 'online-guest') requestRematch();
    else { startMatch(); if (S.mode === 'online-host') sendSnapshot(true); }
  }
});
$('msgMenu').addEventListener('click', () => { Sound.ui(); quitToMenu(); });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && S.stage !== 'idle' && S.stage !== 'over') pauseMatch();
});

/* ---------------- online 2P (PeerJS free cloud broker — no custom server) ---------------- */
function setOnlineStatus(t) {
  const el = $('onlineStatus');
  if (el) el.textContent = t;
}
function genRoomCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}
function peerIdFor(code) { return 'paddlewars1-' + code.toLowerCase(); }
function joinLink(code) {
  return location.origin + location.pathname + '?join=' + code;
}
function closeNet() {
  try { if (S.net.conn) S.net.conn.close(); } catch (_) {}
  try { if (S.net.peer) S.net.peer.destroy(); } catch (_) {}
  S.net.conn = null;
  S.net.peer = null;
}
function playNetEvent(e) {
  if (!e) return;
  if (e.k === 'bounce') Sound.bounce(e.v);
  else if (e.k === 'hit') Sound.hit(e.who, e.power);
  else if (e.k === 'net') Sound.net();
  else if (e.k === 'score') Sound.score(e.who);
}
function makeSnapshot(reset) {
  const p = S.player, a = S.ai, b = S.ball;
  return {
    reset: !!reset,
    stage: S.stage, timer: +S.timer.toFixed(3),
    scores: { player: S.scores.player, ai: S.scores.ai },
    targetScore: S.targetScore || TARGET_SCORE,
    server: S.server, serveCount: S.serveCount, lastHitter: S.lastHitter, bounceCount: S.bounceCount, isServe: S.isServe,
    flash: S.flash ? { text: S.flash.text, t: +S.flash.t.toFixed(2), max: S.flash.max } : null,
    pulse: S.pulse, clock: S.clock,
    contact: S.contact ? { x: S.contact.x, y: S.contact.y, z: S.contact.z, t: S.contact.t, who: S.contact.who } : null,
    player: { x: p.x, y: p.y, tx: p.tx, ty: p.ty, vx: p.vx, vy: p.vy, lift: p.lift, tilt: p.tilt, impact: p.impact },
    ai: { x: a.x, y: a.y, tx: a.tx, ty: a.ty, vx: a.vx, vy: a.vy, lift: a.lift, tilt: a.tilt, impact: a.impact },
    ball: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, spin: b.spin },
    events: S.soundEvents.slice()
  };
}
function sendSnapshot(reset) {
  const c = S.net.conn;
  if (!c || !c.open) return;
  try { c.send({ type: 'snap', snap: makeSnapshot(reset) }); } catch (_) {}
  S.soundEvents.length = 0;
}
function sendGuestInput() {
  const c = S.net.conn;
  if (!c || !c.open) return;
  try { c.send({ type: 'input', x: S.net.guestTarget.x, y: S.net.guestTarget.y }); } catch (_) {}
}
function applySnapshot(snap) {
  if (!snap) return;
  const prevStage = S.stage;
  if (snap.reset) {
    const m = S.mode;
    startMatch();
    S.mode = m;
  }
  S.stage = snap.stage; S.timer = snap.timer;
  S.scores.player = snap.scores.player; S.scores.ai = snap.scores.ai;
  if (snap.targetScore) S.targetScore = snap.targetScore;
  S.server = snap.server; S.serveCount = snap.serveCount; S.lastHitter = snap.lastHitter;
  S.bounceCount = snap.bounceCount; S.isServe = !!snap.isServe;
  S.flash = snap.flash ? { text: snap.flash.text, t: snap.flash.t, max: snap.flash.max } : null;
  S.pulse = snap.pulse || 0; S.clock = snap.clock || S.clock;
  S.contact = snap.contact;
  if (snap.reset || S.mode !== 'online-guest') {
    Object.assign(S.player, snap.player);
    Object.assign(S.ai, snap.ai);
    Object.assign(S.ball, snap.ball);
    S.net.target = null;
  } else {
    // guest: positions smooth/dead-reckon in update(); meta + velocities apply now
    S.net.target = { player: snap.player, ai: snap.ai, ball: snap.ball };
    const meta = (p, s) => { p.tx = s.tx; p.ty = s.ty; p.vx = s.vx; p.vy = s.vy; p.lift = s.lift; p.tilt = s.tilt; p.impact = s.impact; };
    meta(S.player, snap.player);
    meta(S.ai, snap.ai);
    S.ball.vx = snap.ball.vx; S.ball.vy = snap.ball.vy; S.ball.vz = snap.ball.vz; S.ball.spin = snap.ball.spin;
    S.ball.x += (snap.ball.x - S.ball.x) * 0.7;
    S.ball.y += (snap.ball.y - S.ball.y) * 0.7;
    S.ball.z += (snap.ball.z - S.ball.z) * 0.7;
  }
  S.trail.push({ x: S.ball.x, y: S.ball.y, z: S.ball.z });
  if (S.trail.length > 14) S.trail.shift();
  if (snap.events) snap.events.forEach(playNetEvent);
  updateHud();
  if (snap.stage === 'over') {
    statusEl.textContent = 'MATCH COMPLETE';
    if (prevStage !== 'over') {
      const w = matchWinner() || (S.scores.player > S.scores.ai ? 'player' : 'ai');
      endMatch(w);
    }
  } else if (snap.stage !== 'idle') {
    statusEl.textContent = 'IN MATCH';
  }
}
function onNetData(data) {
  if (!data) return;
  if (data.type === 'snap' && S.mode === 'online-guest') applySnapshot(data.snap);
  else if (data.type === 'input' && S.mode === 'online-host') {
    S.net.remoteTarget.x = clamp(+data.x || 0.5, PADDLE_X[0], PADDLE_X[1]);
    S.net.remoteTarget.y = clamp(+data.y || AI_Y, P2_Y[0], P2_Y[1]);
  } else if (data.type === 'ctrl' && data.action === 'serve' && S.mode === 'online-host' && S.stage === 'serve' && S.server === 'ai') {
    releaseServe();
  } else if (data.type === 'ctrl' && data.action === 'rematch' && S.mode === 'online-host' && S.stage === 'over') {
    startMatch();
    sendSnapshot(true);
  }
}
function onNetClose() {
  if (S.mode !== 'online-host' && S.mode !== 'online-guest') return;
  if (S.screen === 'game' && S.stage !== 'over') {
    S.stage = 'over';
    S.netDisconnected = true;
    statusEl.textContent = 'DISCONNECTED';
    showMsg('DISCONNECTED', 'Opponent disconnected', 'The match has ended. Return to the menu to play again.', 'MAIN MENU');
  }
  setOnlineStatus('Connection closed.');
}
function wireConn(conn) {
  conn.on('data', onNetData);
  conn.on('close', onNetClose);
  conn.on('error', () => setOnlineStatus('Connection error. Please check your network and try again.'));
}
const PEER_OPTS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'turn:openrelay.metered.ca:80', username: 'openrelay.metered.ca', credential: 'openrelay.metered.ca' },
      { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelay.metered.ca', credential: 'openrelay.metered.ca' }
    ]
  }
};
function createRoom() {
  Sound.ensure();
  if (!window.Peer) { setOnlineStatus('An internet connection is required for online play.'); return; }
  closeNet();
  S.mode = 'online-host';
  const code = genRoomCode();
  S.net.code = code;
  setOnlineStatus('Creating room...');
  const peer = new Peer(peerIdFor(code), PEER_OPTS);
  S.net.peer = peer;
  peer.on('open', () => {
    $('roomCode').textContent = code;
    $('roomInfo').classList.remove('hidden');
    setOnlineStatus('Room ready! Share the invite link below — your friend can join from any device.');
  });
  peer.on('connection', conn => {
    S.net.conn = conn;
    wireConn(conn);
    conn.on('open', () => {
      setOnlineStatus('Opponent connected — match starting...');
      startMatch();
      sendSnapshot(true);
    });
  });
  peer.on('error', err => {
    if (err && err.type === 'unavailable-id') { createRoom(); return; }
    setOnlineStatus('Error: ' + (err && err.type ? err.type : 'connection failed') + ' — please try creating the room again.');
  });
}
function joinRoom(rawCode) {
  Sound.ensure();
  const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (code.length < 4) { setOnlineStatus('Please enter a valid 6-character room code.'); return; }
  if (!window.Peer) { setOnlineStatus('An internet connection is required for online play.'); return; }
  closeNet();
  S.mode = 'online-guest';
  S.net.code = code;
  setOnlineStatus('Connecting...');
  const peer = new Peer(undefined, PEER_OPTS);
  S.net.peer = peer;
  peer.on('open', () => {
    const conn = peer.connect(peerIdFor(code));
    S.net.conn = conn;
    wireConn(conn);
    conn.on('open', () => setOnlineStatus('Connected — match starting...'));
    setTimeout(() => {
      if (S.mode === 'online-guest' && conn && !conn.open) {
        if ((S.net.retries || 0) < 1) {
          S.net.retries = 1;
          setOnlineStatus('Retrying connection...');
          joinRoom(code);
        } else {
          setOnlineStatus('Room not found. Please check the code and ensure the host has created the room.');
        }
      }
    }, 12000);
  });
  peer.on('error', err => {
    if (err && err.type === 'peer-unavailable' && (S.net.retries || 0) < 1) {
      S.net.retries = 1;
      setOnlineStatus('Retrying connection...');
      setTimeout(() => { if (S.mode === 'online-guest') joinRoom(code); }, 1500);
      return;
    }
    setOnlineStatus('Error: ' + (err && err.type ? err.type : 'connect failed') + ' — please check the room code and try again.');
  });
}
function sendCtrlServe() {
  const c = S.net.conn;
  if (c && c.open) { try { c.send({ type: 'ctrl', action: 'serve' }); } catch (_) {} }
}
function requestRematch() {
  const c = S.net.conn;
  if (c && c.open) { try { c.send({ type: 'ctrl', action: 'rematch' }); } catch (_) {} }
  flash('Rematch request sent — a new match starts when the host taps PLAY AGAIN', 1.6);
}

/* ---------------- player paddle update ---------------- */
function updatePlayer(dt) {
  if (S.mode === 'online-guest') return;   // guest ka paddle snapshot se aata hai
  let kx = 0, ky = 0;
  const arrowsForP1 = S.mode === 'computer';   // 2P me arrows = Player 2
  if (keys['a'] || (arrowsForP1 && keys['arrowleft'])) kx -= 1;
  if (keys['d'] || (arrowsForP1 && keys['arrowright'])) kx += 1;
  if (keys['w'] || (arrowsForP1 && keys['arrowup'])) ky -= 1;
  if (keys['s'] || (arrowsForP1 && keys['arrowdown'])) ky += 1;
  if (kx || ky) {
    const n = Math.hypot(kx, ky);
    const yr = p1YRange();
    S.player.tx = clamp(S.player.tx + (kx / n) * 1.35 * dt, PADDLE_X[0], PADDLE_X[1]);
    S.player.ty = clamp(S.player.ty + (ky / n) * 1.10 * dt, yr[0], yr[1]);
  }

  // smooth follow: the bat glides to the pointer instead of teleporting
  const ox = S.player.x, oy = S.player.y;
  const k = 1 - Math.exp(-dt * 16);
  S.player.x = clamp(S.player.x + (S.player.tx - S.player.x) * k, PADDLE_X[0], PADDLE_X[1]);
  { const yr = p1YRange(); S.player.y = clamp(S.player.y + (S.player.ty - S.player.y) * k, yr[0], yr[1]); }
  const vx = dt > 0 ? (S.player.x - ox) / dt : 0;
  const vy = dt > 0 ? (S.player.y - oy) / dt : 0;
  S.player.vx = S.player.vx * 0.25 + vx * 0.75;
  S.player.vy = S.player.vy * 0.25 + vy * 0.75;
  S.player.speed = Math.min(Math.hypot(S.player.vx, S.player.vy), 22);

  // lift/tilt the blade toward the incoming ball so contact looks real
  const b = S.ball;
  const incoming = S.lastHitter !== 'player' && b.vy > 0;
  const near = Math.abs(b.y - S.player.y) < 0.35;
  const targetLift = incoming && near ? clamp(b.z, 0.12, 0.55) : 0.16;
  S.player.lift += (targetLift - S.player.lift) * Math.min(1, dt * 12);
  const targetTilt = clamp(-S.player.vx * 0.06, -0.4, 0.4) +
                     (incoming && near ? clamp((b.x - S.player.x) * 0.3, -0.2, 0.2) : 0);
  S.player.tilt += (targetTilt - S.player.tilt) * Math.min(1, dt * 12);
}

/* ---------------- update loop ---------------- */
function guestKeyboard(dt) {
  const g = S.net.guestTarget;
  let kx = 0, ky = 0;
  if (keys['arrowleft'] || keys['j']) kx -= 1;
  if (keys['arrowright'] || keys['l']) kx += 1;
  if (keys['arrowup'] || keys['i']) ky -= 1;
  if (keys['arrowdown'] || keys['k']) ky += 1;
  kx = -kx; ky = -ky;   // guest view is flipped: screen-left/up = logical +x/+y
  if (kx || ky) {
    const n = Math.hypot(kx, ky);
    g.x = clamp(g.x + (kx / n) * 1.35 * dt, PADDLE_X[0], PADDLE_X[1]);
    g.y = clamp(g.y + (ky / n) * 1.10 * dt, P2_Y[0], P2_Y[1]);
  }
}
function update(dt) {
  S.clock += dt;
  if (S.mode !== 'online-host' && S.mode !== 'online-guest') S.soundEvents.length = 0;
  if (S.pulse > 0) S.pulse = Math.max(0, S.pulse - dt * 3);
  if (S.player.impact > 0) S.player.impact = Math.max(0, S.player.impact - dt * 3.5);
  if (S.ai.impact > 0) S.ai.impact = Math.max(0, S.ai.impact - dt * 3.5);
  if (S.contact) {
    S.contact.t -= dt;
    if (S.contact.t <= 0) S.contact = null;
  }
  S.ball.spin *= Math.max(0, 1 - dt * 0.8);

  if (S.mode === 'online-guest') {
    // guest only sends input; ball/paddles arrive via host snapshots (smoothed above)
    guestKeyboard(dt);
    S.net.inputAcc += dt;
    if (S.net.inputAcc >= 1 / 60) { S.net.inputAcc = 0; sendGuestInput(); }
    const tg = S.net.target;
    if (tg) {
      const k = 1 - Math.exp(-dt * 40);
      S.player.x += (tg.player.x - S.player.x) * k;
      S.player.y += (tg.player.y - S.player.y) * k;
      S.ai.x += (tg.ai.x - S.ai.x) * k;
      S.ai.y += (tg.ai.y - S.ai.y) * k;
      const b = S.ball;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= GRAV * dt;
      if (b.z < 0) { b.z = 0; b.vz = Math.abs(b.vz) * 0.5; }
      S.trail.push({ x: b.x, y: b.y, z: b.z });
      if (S.trail.length > 14) S.trail.shift();
    }
    if (S.flash) {
      S.flash.t -= dt;
      if (S.flash.t <= 0) S.flash = null;
    }
    return;
  }

  updateAI(dt);
  updatePlayer(dt);

  if (S.stage === 'point') {
    S.timer -= dt;
    if (S.timer <= 0) prepareServe();
  } else if (S.stage === 'serve') {
    S.timer -= dt;
    // sirf computer (AI) apna serve khud karega — human serve tap/key ka wait karega
    if (S.timer <= 0 && S.mode === 'computer' && S.server === 'ai') releaseServe();
  } else if (S.stage === 'rally') {
    stepSim(dt);
  }

  if (S.flash) {
    S.flash.t -= dt;
    if (S.flash.t <= 0) S.flash = null;
  }

  if (S.mode === 'online-host') {
    S.net.sendAcc += dt;
    if (S.stage === 'over' || S.net.sendAcc >= 1 / 60) {
      S.net.sendAcc = 0;
      sendSnapshot(false);
    }
  }
}

/* ============================================================
   RENDERING
   ============================================================ */
function tablePath(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.lineTo(c.sx, c.sy);
  ctx.lineTo(d.sx, d.sy);
  ctx.closePath();
}

function drawWeb(oc, cx, cy, R, fx, fy, alpha) {
  oc.save();
  oc.translate(cx, cy);
  oc.scale(fx, fy);
  oc.strokeStyle = 'rgba(255,235,240,' + alpha + ')';
  oc.lineWidth = 1.6;
  const spokes = 7;
  const pt = (i, r) => { const a = (i / (spokes - 1)) * Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; };
  oc.beginPath();
  for (let i = 0; i < spokes; i++) { const p = pt(i, R); oc.moveTo(0, 0); oc.lineTo(p[0], p[1]); }
  oc.stroke();
  for (const fr of [0.3, 0.55, 0.8, 1]) {
    const r = R * fr;
    oc.beginPath();
    for (let i = 0; i < spokes; i++) {
      const p = pt(i, r);
      if (i === 0) oc.moveTo(p[0], p[1]);
      else {
        const ma = ((i - 0.5) / (spokes - 1)) * Math.PI / 2;
        oc.quadraticCurveTo(Math.cos(ma) * r * 0.84, Math.sin(ma) * r * 0.84, p[0], p[1]);
      }
    }
    oc.stroke();
  }
  oc.restore();
}
function drawSpider(oc, x, y) {
  oc.save();
  oc.translate(x, y);
  oc.scale(1.45, 1.45);
  oc.strokeStyle = 'rgba(20,20,28,.9)';
  oc.fillStyle = 'rgba(20,20,28,.92)';
  oc.lineWidth = 1.8;
  oc.beginPath(); oc.moveTo(0, -y); oc.lineTo(0, -12); oc.stroke();
  for (const s of [-1, 1]) {
    oc.beginPath();
    oc.moveTo(s * 4, -4); oc.lineTo(s * 14, -10); oc.lineTo(s * 18, -2);
    oc.moveTo(s * 4, 0); oc.lineTo(s * 15, -1); oc.lineTo(s * 19, 5);
    oc.moveTo(s * 4, 4); oc.lineTo(s * 14, 6); oc.lineTo(s * 17, 13);
    oc.moveTo(s * 3, 7); oc.lineTo(s * 11, 12); oc.lineTo(s * 12, 19);
    oc.stroke();
  }
  oc.beginPath(); oc.ellipse(0, 4, 8, 10, 0, 0, Math.PI * 2); oc.fill();
  oc.beginPath(); oc.arc(0, -7, 5.5, 0, Math.PI * 2); oc.fill();
  oc.fillStyle = 'rgba(255,70,90,.95)';
  oc.beginPath(); oc.ellipse(0, 3, 3.4, 5, 0, 0, Math.PI * 2); oc.fill();
  oc.restore();
}

function drawLightning(oc, x, y, s, alpha) {
  oc.save();
  oc.translate(x, y);
  oc.scale(s, s);
  oc.globalAlpha = alpha;
  oc.fillStyle = '#7dd3fc';
  oc.beginPath();
  oc.moveTo(10, 0); oc.lineTo(0, 28); oc.lineTo(8, 28); oc.lineTo(2, 48);
  oc.lineTo(22, 20); oc.lineTo(13, 20); oc.lineTo(24, 0);
  oc.closePath();
  oc.fill();
  oc.restore();
}
function drawHammer(oc, x, y, rot, alpha) {
  oc.save();
  oc.translate(x, y);
  oc.rotate(rot);
  oc.scale(1.3, 1.3);
  oc.globalAlpha = alpha;
  oc.fillStyle = '#8a5a33';
  oc.fillRect(-5, 8, 10, 54);
  oc.fillStyle = '#cbd5e1';
  oc.strokeStyle = '#64748b';
  oc.lineWidth = 2;
  oc.beginPath();
  oc.moveTo(-34, -26); oc.lineTo(34, -26); oc.lineTo(28, 8); oc.lineTo(-28, 8);
  oc.closePath();
  oc.fill(); oc.stroke();
  oc.fillStyle = '#f59e0b';
  oc.fillRect(-33, -13, 66, 8);
  oc.restore();
}
function drawGammaSplash(oc, x, y, R, alpha) {
  const blobs = [[0, 0, 1], [0.7, 0.2, 0.6], [-0.6, 0.35, 0.7], [0.25, -0.5, 0.55], [-0.35, -0.4, 0.5], [0.5, 0.55, 0.45]];
  oc.save();
  oc.globalAlpha = alpha;
  for (const b of blobs) {
    oc.fillStyle = '#22c55e';
    oc.beginPath();
    oc.ellipse(x + b[0] * R, y + b[1] * R, R * 0.55 * b[2], R * 0.42 * b[2], b[0] * 2, 0, Math.PI * 2);
    oc.fill();
  }
  oc.fillStyle = '#bbf7d0';
  for (const b of [[0.4, 0.1], [-0.5, 0.6], [0.1, -0.7], [-0.8, -0.2], [0.9, -0.3]]) {
    oc.beginPath(); oc.arc(x + b[0] * R, y + b[1] * R, R * 0.07, 0, Math.PI * 2); oc.fill();
  }
  oc.restore();
}
function drawFist(oc, x, y, rot, alpha) {
  oc.save();
  oc.translate(x, y);
  oc.rotate(rot);
  oc.scale(1.15, 1.15);
  oc.globalAlpha = alpha;
  oc.fillStyle = '#2fbf52';
  oc.strokeStyle = '#14532d';
  oc.lineWidth = 2.5;
  oc.fillRect(-22, -4, 44, 40);
  oc.strokeRect(-22, -4, 44, 40);
  for (const fx of [-22, -9, 4, 16]) { oc.fillRect(fx, -20, 11, 20); oc.strokeRect(fx, -20, 11, 20); }
  oc.beginPath(); oc.ellipse(26, 22, 9, 13, -0.3, 0, Math.PI * 2); oc.fill(); oc.stroke();
  oc.beginPath(); oc.moveTo(-16, 14); oc.lineTo(16, 14); oc.moveTo(-14, 26); oc.lineTo(14, 26); oc.stroke();
  oc.restore();
}
function drawReactor(oc, x, y, R, alpha) {
  oc.save();
  oc.globalAlpha = alpha;
  oc.strokeStyle = '#67e8f9';
  oc.lineWidth = Math.max(2, R * 0.14);
  oc.beginPath(); oc.arc(x, y, R, 0, Math.PI * 2); oc.stroke();
  oc.lineWidth = Math.max(1.5, R * 0.07);
  oc.beginPath(); oc.arc(x, y, R * 0.68, 0, Math.PI * 2); oc.stroke();
  oc.fillStyle = '#cffafe';
  oc.beginPath(); oc.arc(x, y, R * 0.4, 0, Math.PI * 2); oc.fill();
  oc.strokeStyle = '#0891b2';
  oc.lineWidth = Math.max(2, R * 0.1);
  oc.beginPath();
  oc.moveTo(x, y - R * 0.42); oc.lineTo(x + R * 0.36, y + R * 0.3); oc.lineTo(x - R * 0.36, y + R * 0.3);
  oc.closePath(); oc.stroke();
  oc.restore();
}
function drawThemeDecor(oc) {
  if (S.theme === 'spiderman') {
    drawWeb(oc, 0, 0, 210, 1, 1, 0.5);
    drawWeb(oc, W, 0, 160, -1, 1, 0.42);
    drawWeb(oc, 0, H, 130, 1, -1, 0.32);
    drawWeb(oc, W, H, 180, -1, -1, 0.38);
    drawSpider(oc, W - 105, 122);
  } else if (S.theme === 'thor') {
    drawLightning(oc, 16, 12, 1.3, 0.75);
    drawLightning(oc, W - 64, 128, 0.9, 0.5);
    drawLightning(oc, 26, H - 140, 1, 0.45);
    drawHammer(oc, W - 95, 108, 0.55, 0.95);
  } else if (S.theme === 'hulk') {
    drawGammaSplash(oc, 8, H - 4, 95, 0.5);
    drawGammaSplash(oc, W - 6, 18, 72, 0.4);
    drawFist(oc, W - 80, H - 96, -0.35, 0.55);
  } else if (S.theme === 'ironman') {
    drawReactor(oc, 60, 60, 36, 0.85);
    drawReactor(oc, W - 54, H - 54, 28, 0.7);
  }
}

function drawBackground(oc) {
  const t = THEMES[S.theme];
  const g = oc.createRadialGradient(W / 2, H * 0.38, 40, W / 2, H * 0.38, H * 0.85);
  g.addColorStop(0, t.bgA);
  g.addColorStop(0.55, t.bgB);
  g.addColorStop(1, t.bgC);
  oc.fillStyle = g;
  oc.fillRect(0, 0, W, H);

  // faint logo watermark ties the arena back to the Paddle Wars artwork
  if (logoImg.complete && logoImg.naturalWidth) {
    const scale = Math.min(W / logoImg.naturalWidth, H / logoImg.naturalHeight) * 1.12;
    const dw = logoImg.naturalWidth * scale;
    const dh = logoImg.naturalHeight * scale;
    oc.save();
    oc.globalAlpha = 0.075;
    oc.drawImage(logoImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    oc.restore();
  }

}

function drawTable(oc) {
  const t = THEMES[S.theme];
  const a = proj(-0.03, -0.06), b = proj(1.03, -0.06), c = proj(1.03, 2.06), d = proj(-0.03, 2.06);

  // outer rim glow
  oc.save();
  oc.shadowColor = t.rim;
  oc.shadowBlur = 40;
  oc.fillStyle = t.tableLow;
  tablePath(oc, a, b, c, d);
  oc.fill();
  oc.restore();

  // playing surface
  const inner = [proj(0, 0), proj(1, 0), proj(1, 2), proj(0, 2)];
  const g = oc.createLinearGradient(0, VIEW.top, 0, VIEW.bottom);
  g.addColorStop(0, t.tableTop);
  g.addColorStop(0.5, t.tableMid);
  g.addColorStop(1, t.tableLow);
  oc.fillStyle = g;
  tablePath(oc, inner[0], inner[1], inner[2], inner[3]);
  oc.fill();

  // soft table-top sheen (keeps the neon look but reads as a real surface)
  const sheen = oc.createLinearGradient(0, VIEW.top, W, VIEW.bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,.07)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, rgba(t.rim, .035));
  oc.fillStyle = sheen;
  oc.fill();

  // crisp markings: neon edge + thin white playing line
  oc.strokeStyle = rgba(t.rim, .55);
  oc.lineWidth = 3;
  oc.stroke();
  oc.strokeStyle = 'rgba(235,255,255,.62)';
  oc.lineWidth = 1.2;
  oc.stroke();

  // centre line
  const c1 = proj(0.5, 0), c2 = proj(0.5, 2);
  oc.beginPath();
  oc.moveTo(c1.sx, c1.sy);
  oc.lineTo(c2.sx, c2.sy);
  oc.strokeStyle = 'rgba(255,255,255,.28)';
  oc.lineWidth = 2;
  oc.stroke();

  // subtle side glow on the far end
  const fg = oc.createLinearGradient(0, VIEW.top, 0, VIEW.top + 90);
  fg.addColorStop(0, rgba(t.rim, .10));
  fg.addColorStop(1, rgba(t.rim, 0));
  oc.fillStyle = fg;
  tablePath(oc, inner[0], inner[1], proj(1, 0.5), proj(0, 0.5));
  oc.fill();
}

function drawNet() {
  const l = proj(0, NET_Y), r = proj(1, NET_Y);
  const h = NET_H * heightScale();
  const top = l.sy - h;

  if (isFlat()) {
    const band = 10;
    ctx.fillStyle = 'rgba(180,225,245,.18)';
    ctx.fillRect(l.sx, l.sy - band, r.sx - l.sx, band * 2);
    ctx.strokeStyle = 'rgba(200,240,255,.35)';
    ctx.lineWidth = 1;
    for (let x = l.sx + 7; x < r.sx; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, l.sy - band); ctx.lineTo(x, l.sy + band); ctx.stroke();
    }
    ctx.strokeStyle = rgba(THEMES[S.theme].rim, .85);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(l.sx, l.sy); ctx.lineTo(r.sx, l.sy); ctx.stroke();
    ctx.strokeStyle = rgba(THEMES[S.theme].rim, .45);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(l.sx, l.sy - band); ctx.lineTo(r.sx, l.sy - band);
    ctx.moveTo(l.sx, l.sy + band); ctx.lineTo(r.sx, l.sy + band);
    ctx.stroke();
    return;
  }

  // net sheet
  ctx.beginPath();
  ctx.moveTo(l.sx, l.sy);
  ctx.lineTo(r.sx, r.sy);
  ctx.lineTo(r.sx, r.sy - h);
  ctx.lineTo(l.sx, l.sy - h);
  ctx.closePath();
  ctx.fillStyle = 'rgba(180,225,245,.10)';
  ctx.fill();

  // mesh
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(l.sx, l.sy); ctx.lineTo(r.sx, r.sy);
  ctx.lineTo(r.sx, r.sy - h); ctx.lineTo(l.sx, l.sy - h);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(200,240,255,.20)';
  ctx.lineWidth = 1;
  for (let x = l.sx; x < r.sx; x += 14) {
    ctx.beginPath(); ctx.moveTo(x, l.sy); ctx.lineTo(x, l.sy - h); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(l.sx, l.sy - h); ctx.lineTo(r.sx, r.sy - h);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(THEMES[S.theme].rim, .75);
  ctx.stroke();
  ctx.restore();

  // net base line
  ctx.beginPath();
  ctx.moveTo(l.sx, l.sy); ctx.lineTo(r.sx, r.sy);
  ctx.strokeStyle = rgba(THEMES[S.theme].rim, .5);
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPaddle(p, color, glow, dir) {
  const q = proj(p.x, p.y);
  const lift = p.lift == null ? 0.16 : p.lift;
  const rx = p.r * q.w;
  const ry = rx * 0.56;
  let liftPx = lift * heightScale();
  { // bat ka lift screen par net ke us paar nahi jana chahiye
    const netSy = proj(p.x, NET_Y).sy;
    if (q.sy > netSy) liftPx = Math.min(liftPx, Math.max(0, (q.sy - netSy) * 0.92));
  }
  const headY = q.sy - liftPx;
  const tilt = (p.tilt || 0) * (isFlipped() ? -1 : 1);
  const shadow = clamp(1 - lift * 1.1, 0.32, 1);
  const style = S.batStyle || 'classic';

  // soft shadow on the table; it shrinks as the blade rises
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(q.sx + rx * 0.10, q.sy + ry * 0.25,
              rx * 0.92 * shadow, ry * 0.62 * shadow, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,' + (0.42 * shadow) + ')';
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(q.sx, headY);
  ctx.rotate(tilt);

  // handle (style-dependent)
  const hStart = dir * ry * 0.55;
  const hEnd = dir * (ry * 0.65 + liftPx * (dir > 0 ? 0.95 : 0.45));
  const wood = ctx.createLinearGradient(-rx * 0.2, hStart, rx * 0.2, hEnd);
  if (style === 'neon') {
    wood.addColorStop(0, '#1b2333'); wood.addColorStop(0.5, '#51607a'); wood.addColorStop(1, '#141b28');
  } else if (style === 'carbon') {
    wood.addColorStop(0, '#1a1a1a'); wood.addColorStop(0.5, '#4a4a4a'); wood.addColorStop(1, '#0f0f0f');
  } else if (style === 'retro') {
    wood.addColorStop(0, '#8a5a35'); wood.addColorStop(0.5, '#efc58f'); wood.addColorStop(1, '#6a3f24');
  } else {
    wood.addColorStop(0, '#7d5941'); wood.addColorStop(0.5, '#d8b291'); wood.addColorStop(1, '#664632');
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = wood;
  ctx.lineWidth = rx * (style === 'carbon' ? 0.32 : 0.36);
  ctx.beginPath(); ctx.moveTo(0, hStart); ctx.lineTo(0, hEnd); ctx.stroke();
  ctx.strokeStyle = style === 'neon' ? rgba(color, .35) : 'rgba(255,238,214,.32)';
  ctx.lineWidth = rx * 0.10;
  ctx.beginPath(); ctx.moveTo(-rx * 0.06, hStart); ctx.lineTo(-rx * 0.06, hEnd); ctx.stroke();
  // grip wrap for carbon/retro
  if (style === 'carbon' || style === 'retro') {
    ctx.strokeStyle = style === 'carbon' ? 'rgba(255,255,255,.18)' : 'rgba(70,35,18,.35)';
    ctx.lineWidth = 1;
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const yy = hStart + (hEnd - hStart) * (0.25 + t * 0.7);
      ctx.beginPath(); ctx.moveTo(-rx * 0.16, yy); ctx.lineTo(rx * 0.16, yy + (hEnd - hStart) * 0.04); ctx.stroke();
    }
  }

  // blade shape helper
  function bladePath(sx, sy, srx, sry) {
    ctx.beginPath();
    if (style === 'retro') {
      // squarer retro blade
      const r = srx * 0.35;
      const x = sx - srx, y = sy - sry, w = srx * 2, h = sry * 2;
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    } else if (style === 'carbon') {
      // slightly wider/aggressive hex-oval
      ctx.moveTo(sx, sy - sry);
      ctx.bezierCurveTo(sx + srx * 1.05, sy - sry, sx + srx * 1.05, sy + sry, sx, sy + sry);
      ctx.bezierCurveTo(sx - srx * 1.05, sy + sry, sx - srx * 1.05, sy - sry, sx, sy - sry);
      ctx.closePath();
    } else {
      ctx.ellipse(sx, sy, srx, sry, 0, 0, Math.PI * 2);
    }
  }

  // blade thickness / side wall
  const thick = rx * 0.22;
  ctx.save();
  ctx.translate(rx * 0.06, thick * 0.55);
  bladePath(0, 0, rx, ry);
  const side = ctx.createLinearGradient(-rx, -ry, rx, ry);
  if (style === 'carbon') {
    side.addColorStop(0, '#444'); side.addColorStop(0.55, '#111'); side.addColorStop(1, '#000');
  } else {
    side.addColorStop(0, color);
    side.addColorStop(0.55, 'rgba(10,20,32,.75)');
    side.addColorStop(1, 'rgba(0,0,0,.9)');
  }
  ctx.fillStyle = side;
  ctx.fill();
  ctx.restore();

  // rubber face
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = (style === 'neon' ? 16 : 11) + (p.impact || 0) * 12;
  bladePath(0, 0, rx, ry);
  ctx.fillStyle = style === 'carbon' ? '#1c1f24' : (style === 'retro' ? '#e07a3a' : color);
  ctx.fill();
  ctx.shadowBlur = 0;

  const face = ctx.createRadialGradient(-rx * 0.38, -ry * 0.52, rx * 0.08,
                                        rx * 0.12, ry * 0.18, rx * 1.08);
  face.addColorStop(0, style === 'carbon' ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.92)');
  face.addColorStop(0.22, 'rgba(255,255,255,.30)');
  face.addColorStop(0.58, 'rgba(255,255,255,0)');
  face.addColorStop(1, 'rgba(0,0,0,.45)');
  ctx.fillStyle = face;
  ctx.fill();
  ctx.restore();

  // design details
  ctx.save();
  bladePath(0, 0, rx * 0.96, ry * 0.96);
  ctx.clip();
  if (style === 'neon') {
    ctx.strokeStyle = rgba(color, .85);
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-rx * 0.75, 0); ctx.lineTo(rx * 0.75, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -ry * 0.75); ctx.lineTo(0, ry * 0.75); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.45, ry * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (style === 'carbon') {
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    ctx.lineWidth = 1;
    for (let i = -10; i <= 10; i++) {
      ctx.beginPath(); ctx.moveTo(-rx + i * rx * 0.25, -ry); ctx.lineTo(-rx + i * rx * 0.25 + ry * 2, ry); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-rx + i * rx * 0.25, ry); ctx.lineTo(-rx + i * rx * 0.25 + ry * 2, -ry); ctx.stroke();
    }
    ctx.strokeStyle = rgba(color, .9);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (style === 'retro') {
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.fillRect(-rx, -ry * 0.15, rx * 2, ry * 0.3);
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    ctx.fillRect(-rx, ry * 0.45, rx * 2, ry * 0.18);
    ctx.strokeStyle = 'rgba(255,245,220,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
  } else {
    // classic rubber grain
    ctx.strokeStyle = 'rgba(255,255,255,.07)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0, i * ry * 0.28, rx * 0.78, ry * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.50, ry * 0.50, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  // rim
  ctx.strokeStyle = style === 'neon' ? rgba(color, .95) : 'rgba(255,255,255,.88)';
  ctx.lineWidth = Math.max(1.4, rx * 0.045);
  bladePath(0, 0, rx, ry);
  ctx.stroke();

  // impact pop at the moment of contact
  if (p.impact > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * p.impact) + ')';
    ctx.lineWidth = 2;
    const er = rx * (0.55 + (1 - p.impact) * 0.75);
    ctx.beginPath(); ctx.ellipse(0, 0, er, er * 0.56, 0, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.restore();
}

function drawBall() {
  const b = S.ball;

  // motion trail
  for (let i = 0; i < S.trail.length; i++) {
    const t = S.trail[i];
    const q = proj(t.x, t.y);
    const a = (i + 1) / S.trail.length * 0.30;
    ctx.beginPath();
    ctx.arc(q.sx, q.sy - t.z * heightScale(), Math.max(1.5, b.r * q.w * (0.45 + a)), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,' + a + ')';
    ctx.fill();
  }

  const p = proj(b.x, b.y);
  const r = Math.max(4.5, b.r * p.w);
  const lift = b.z * heightScale();
  const bx = p.sx, by = p.sy - lift;

  // shadow on the table (bigger/softer when higher)
  const sh = clamp(1 - b.z * 1.6, 0.12, 1);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy,
              r * (0.7 + 0.55 * (1 - sh)),
              r * 0.34 * (0.7 + 0.45 * (1 - sh)), 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,' + (0.48 * sh) + ')';
  ctx.fill();
  ctx.restore();

  // 3D ball: overhead light, shaded sphere, glossy hotspot
  const bg = ctx.createRadialGradient(bx - r * 0.42, by - r * 0.46, r * 0.12,
                                      bx + r * 0.18, by + r * 0.22, r * 1.18);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.32, '#f2f8ff');
  bg.addColorStop(0.76, '#d2e2ef');
  bg.addColorStop(1, '#829bb2');

  ctx.save();
  ctx.shadowColor = '#dff6ff';
  ctx.shadowBlur = 8;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // rotating seam makes spin readable instead of a plain dot
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(b.spin || 0);
  ctx.strokeStyle = 'rgba(110,150,185,.55)';
  ctx.lineWidth = Math.max(1, r * 0.11);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.92, r * 0.30, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(bx - r * 0.32, by - r * 0.36, r * 0.34, r * 0.22, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.36)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // visible contact burst exactly where bat met ball
  if (S.contact) {
    const c = S.contact;
    const cq = proj(c.x, c.y);
    const a = clamp(c.t / 0.36, 0, 1);
    const cr = r * (0.55 + (1 - a) * 2.2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = c.who === 'player' ? '#ffffff' : '#d9ccff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cq.sx, cq.sy - c.z * heightScale(), cr, cr * 0.60, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 + S.clock;
      const x1 = cq.sx + Math.cos(ang) * cr * 0.95;
      const y1 = cq.sy - c.z * heightScale() + Math.sin(ang) * cr * 0.57;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(ang) * r * 0.5, y1 + Math.sin(ang) * r * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFlash() {
  if (!S.flash) return;
  const a = clamp(S.flash.t / S.flash.max, 0, 1);
  const ease = a * a;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px "Space Grotesk", Arial';
  const rim = THEMES[S.theme].rim;
  ctx.fillStyle = rgba(rim, 0.9 * ease);
  ctx.shadowColor = rgba(rim, .9);
  ctx.shadowBlur = 24;
  ctx.fillText(S.flash.text, W / 2, H * 0.46);
  ctx.restore();
}

/* static background+table cached once per theme (big mobile FPS win) */
let staticLayer = null;
let staticThemeKey = '';
function buildStaticLayer() {
  staticLayer = document.createElement('canvas');
  staticLayer.width = W * DPR;
  staticLayer.height = H * DPR;
  const oc = staticLayer.getContext('2d');
  oc.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBackground(oc);
  drawTable(oc);
  drawThemeDecor(oc);
  staticThemeKey = S.theme + (isFlipped() ? 'F' : 'N') + (isFlat() ? '2D' : '3D');
}

function render() {
  ctx.clearRect(0, 0, W, H);
  const key = S.theme + (isFlipped() ? 'F' : 'N') + (isFlat() ? '2D' : '3D');
  if (!staticLayer || staticThemeKey !== key) buildStaticLayer();
  ctx.drawImage(staticLayer, 0, 0, W, H);

  const theme = THEMES[S.theme];
  const fd = isFlipped() ? -1 : 1;
  const aiFirst = S.ball.y > S.ai.y;
  if (aiFirst) drawPaddle(S.ai, theme.ai, theme.ai, -1 * fd);

  drawNet();
  drawBall();

  if (!aiFirst) drawPaddle(S.ai, theme.ai, theme.ai, -1 * fd);
  drawPaddle(S.player, theme.player, theme.player, 1 * fd);

  drawFlash();
}

/* ---------------- main loop ---------------- */
let lastTs = 0;
function loop(ts) {
  const now = typeof ts === 'number' ? ts : performance.now();
  if (!lastTs) lastTs = now;
  let dt = (now - lastTs) / 1000;
  lastTs = now;
  dt = Math.min(dt, 0.05);

  try {
    if (S.stage !== 'idle' && S.stage !== 'paused' && S.stage !== 'over') update(dt);
    render();
  } catch (e) {
    console.error(e);
  }
  requestAnimationFrame(loop);
}

/* ---------------- boot ---------------- */
function boot() {
  let savedTheme = 'spiderman';
  let savedBat = 'classic';
  try {
    savedTheme = localStorage.getItem('paddleWarsTheme') || 'spiderman';
    savedBat = localStorage.getItem('paddleWarsBat') || 'classic';
  } catch (_) {}
  setTheme(THEMES[savedTheme] ? savedTheme : 'spiderman');
  setBatStyle(BAT_STYLES[savedBat] ? savedBat : 'classic');
  try {
    const t = parseInt(localStorage.getItem('paddleWarsTarget') || '10', 10);
    if ([5, 10, 15, 21].includes(t)) S.targetScore = t;
  } catch (_) {}
  document.querySelectorAll('.len-chip').forEach(chip => {
    chip.classList.toggle('selected', parseInt(chip.dataset.target, 10) === S.targetScore);
  });
  document.querySelectorAll('.dot-img').forEach(img => {
    img.addEventListener('error', () => img.remove());
    if (img.complete && img.naturalWidth === 0) img.remove();
  });
  renderStats();
  try {
    const jc = new URLSearchParams(location.search).get('join');
    if (jc) {
      setMode('online');
      $('joinCode').value = jc.toUpperCase();
      setOnlineStatus('Room found — press JOIN to enter the match.');
    }
  } catch (_) {}
  updateHud();
  syncSoundBtn();
  render();
  requestAnimationFrame(loop);
}
boot();
