'use strict';
/* ================= SCRIMRANK — Solo Build Cash Cup Tracker =================
   Points officiels Fortnite Solo Cash Cup (Round 1) :
   1er=60, 2e=53, 3e=49, 4e=47, 5e=46, 6e=45, 7e=44, 8e=43, 9e=42, 10e=41,
   11e→50e = 51 − placement, au-delà = 0 • Chaque élimination = 2 points.
   ========================================================================= */

const PLACEMENT_POINTS = {1:60, 2:53, 3:49, 4:47, 5:46, 6:45, 7:44, 8:43, 9:42, 10:41};
function placementPoints(p) {
  if (p <= 10) return PLACEMENT_POINTS[p] || 0;
  if (p <= 50) return 51 - p;
  return 0;
}
function gamePoints(placement, kills) {
  return placementPoints(placement) + kills * 2;
}

/* ---------- Divisions & cadres (assets SVG dans assets/frames/) ---------- */
const DIVISIONS = [
  { id: 'bronze',   name: 'Bronze',   min: 0,    icon: '🥉', frame: 'frame-bronze'   },
  { id: 'argent',   name: 'Argent',   min: 500,  icon: '🥈', frame: 'frame-argent'   },
  { id: 'or',       name: 'Or',       min: 1200, icon: '🥇', frame: 'frame-or'       },
  { id: 'platine',  name: 'Platine',  min: 2200, icon: '💠', frame: 'frame-platine'  },
  { id: 'diamant',  name: 'Diamant',  min: 3500, icon: '💎', frame: 'frame-diamant'  },
  { id: 'champion', name: 'Champion', min: 4500, icon: '👑', frame: 'frame-champion' },
  { id: 'unreal',   name: 'Unreal',   min: 7000, icon: '🌌', frame: 'frame-unreal'   },
];
function getDivision(points) {
  let d = DIVISIONS[0];
  for (const div of DIVISIONS) if (points >= div.min) d = div;
  return d;
}
function getNextDivision(points) {
  for (const div of DIVISIONS) if (points < div.min) return div;
  return null;
}

/* ============================================================
   10 000 BOTS — noms générés, RNG déterministe par index
   Les stats agrégées sont calculées une fois au chargement ;
   le détail des games d'un bot est rejoué à la demande (modal).
   ============================================================ */
const BOT_COUNT = 10000;
const NAME_ROOTS = [
  'Zeph','Kly','Vex','Noct','Reyz','Onyk','Blitz','Kaz','Nyx','Phan','Spect','Ori','Kal','Rogu','Echo','Fros',
  'Havo','Nov','Rav','Tal','Volt','Wra','Xen','Zen','Skyl','Lun','Kar','Lux','Mir','Oz','Pul','Stor',
  'Umb','Yet','Ast','Van','Lynx','Tit','Ion','Jolt','Sab','Heli','Vort','Ciph','Drif','Emb','Flux','Gli','Hyd',
  'Inf','Jag','Krak','Lot','Mat','Neo','Obi','Pyr','Quin','Rex','Syl','Ten','Arc','Ash','Blade','Cyrus','Drak',
  'Ecl','Falc','Gr','Hel','Ign','Jace','Kain','Lor','Mor','Ner','Om','Pax','Rad','Stra','Thyr','Ul',
  'Vyp','Wol','Xar','Yll','Zy','Aeth','Nero','Kael','Ren','Sorin','Val','Xan','Yor','Zar','Cyr','Dek',
  'Eryn','Faro','Gal','Hesp','Kai','Lyron','Mal','Nyra','Per','Quil','Rusk','Sarx','Tor','Vel','Wyn','Zen'
];
const NAME_SUFFIXES = [
  'ox','is','on','ax','ix','eon','yr','or','ith','os','ar','ek','us','en','yx','ion','rik','mon','gar','dor',
  'vane','ric','ther','zak','nix','ros','vos','sor','kian','lex','tek','zed','fyr','gal','nir','vo','rec','saw','tius','eth',
  'orn','aar','oul','ivar','rim','wick','thorne','mere','gard','holt','mond','dred','crest','bane','row','helm','sley','ron','ias','el',
  'ir','ur','aan','esh','as','ek','ik','ak','at','et','it','ot','ut','ex','az','ez','iz','oz','yz','xon',
  'gon','gor','ner','dar','rim','val','th','mir','syn','pax','ren','kal','sen','vik','ra','la','ta','sa','ya','ka'
];
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function buildBotNames() {
  const names = [];
  const used = new Set();
  for (const root of NAME_ROOTS) {
    for (const suffix of NAME_SUFFIXES) {
      if (names.length >= BOT_COUNT) return names;
      const name = root + suffix;
      if (!used.has(name)) { used.add(name); names.push(name); }
    }
  }
  let i = 2;
  while (names.length < BOT_COUNT) {
    const name = 'Pro' + i;
    if (!used.has(name)) { used.add(name); names.push(name); }
    i++;
  }
  return names;
}
const BOT_NAMES = buildBotNames();

function botGameParams(bot) {
  return {
    exponent: 5.2 - bot.skill * 4.5,
    maxKills: Math.max(1, Math.round(9 - bot.skill * 6))
  };
}
function genBotGames(bot) {
  const rand = mulberry32(bot.seed);
  const { exponent, maxKills } = botGameParams(bot);
  const gs = [];
  for (let g = 0; g < bot.gamesCount; g++) {
    const placement = Math.min(100, 1 + Math.floor(Math.pow(rand(), exponent) * 100));
    const kills = Math.floor(Math.pow(rand(), 1.45) * (maxKills + 1));
    gs.push({ placement, kills, points: gamePoints(placement, kills) });
  }
  return gs;
}
function aggregateBot(bot) {
  const rand = mulberry32(bot.seed);
  const { exponent, maxKills } = botGameParams(bot);
  let totalPoints = 0, totalKills = 0, top1 = 0, top10 = 0, placeSum = 0;
  for (let g = 0; g < bot.gamesCount; g++) {
    const placement = Math.min(100, 1 + Math.floor(Math.pow(rand(), exponent) * 100));
    const kills = Math.floor(Math.pow(rand(), 1.45) * (maxKills + 1));
    totalPoints += gamePoints(placement, kills);
    totalKills += kills; placeSum += placement;
    if (placement === 1) top1++;
    if (placement <= 10) top10++;
  }
  return { totalPoints, totalKills, top1, top10, avgPlacement: placeSum / bot.gamesCount, avgKills: totalKills / bot.gamesCount };
}
function generateBots() {
  const names = BOT_NAMES.slice(0, BOT_COUNT);
  return names.map((name, i) => {
    const seed = 1337 + i * 7919;
    const rand = mulberry32(seed);
    const skill = 1 - Math.pow(rand(), 1.35);       // 0 = cracked, 1 = débutant
    const gamesCount = 45 + Math.floor(Math.pow(rand(), 0.8) * 70);
    const bot = { id: 'bot-' + i, name, isBot: true, seed, skill, gamesCount, hue: Math.floor(rand() * 360) };
    // Agrégats (même séquence RNG que genBotGames, sans créer les objets)
    const agg = aggregateBot(bot);
    const division = getDivision(agg.totalPoints);
    Object.assign(bot, agg, { division, frame: division.frame });
    return bot;
  });
}
const BOTS = generateBots();

/* ---------- Stockage local (blindé : jamais de crash si le navigateur bloque) ---------- */
const LS_GAMES = 'scrimrank_games_v1';
const LS_PROFILE = 'scrimrank_profile_v1';
const LS_SOUND = 'scrimrank_sound_v1';
let storageWarned = false;
const storage = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { notifyStorageDown(); return false; }
  },
  remove(key) { try { localStorage.removeItem(key); } catch (e) { /* stockage bloqué */ } }
};
function loadGames() { return storage.get(LS_GAMES, []); }
function saveGames(gs) { storage.set(LS_GAMES, gs); }
function loadProfile() { return storage.get(LS_PROFILE, { pseudo: 'Joueur', frame: 'frame-bronze' }); }
function saveProfile(p) { storage.set(LS_PROFILE, p); }
function notifyStorageDown() {
  if (storageWarned) return;
  storageWarned = true;
  toast('⚠️ Mode sans sauvegarde : le navigateur bloque le stockage local.');
}

let games = loadGames();
let profile = loadProfile();

/* ---------- Stats joueur ---------- */
function computeStats(gs) {
  const totalPoints = gs.reduce((s, g) => s + g.points, 0);
  const totalKills = gs.reduce((s, g) => s + g.kills, 0);
  const top1 = gs.filter(g => g.placement === 1).length;
  const top10 = gs.filter(g => g.placement <= 10).length;
  const avgPlacement = gs.length ? gs.reduce((s, g) => s + g.placement, 0) / gs.length : null;
  const avgKills = gs.length ? totalKills / gs.length : null;
  const winRate = gs.length ? (top1 / gs.length) * 100 : null;
  return { totalPoints, totalKills, top1, top10, avgPlacement, avgKills, winRate, count: gs.length };
}

/* ---------- Classement (10k bots + joueur) ---------- */
function buildLeaderboard() {
  const s = computeStats(games);
  const division = getDivision(s.totalPoints);
  const player = {
    id: 'player', name: profile.pseudo, isBot: false,
    totalPoints: s.totalPoints, gamesCount: s.count, totalKills: s.totalKills,
    top1: s.top1, top10: s.top10, avgPlacement: s.avgPlacement, avgKills: s.avgKills,
    division, frame: profile.frame
  };
  const entries = [...BOTS, player];
  entries.sort((a, b) =>
    b.totalPoints - a.totalPoints ||
    b.totalKills - a.totalKills ||
    ((a.avgPlacement ?? 999) - (b.avgPlacement ?? 999))
  );
  for (let i = 0; i < entries.length; i++) entries[i].rank = i + 1;
  return { entries, player, playerRank: player.rank };
}

/* ---------- Badges ---------- */
const BADGES = [
  { icon: '👑', name: 'Premier Top 1', desc: 'Gagner ta première game', check: s => s.top1 >= 1 },
  { icon: '🔥', name: 'Roi du Top 1', desc: '10 Victory Royales', check: s => s.top1 >= 10 },
  { icon: '🌟', name: 'Légende', desc: '25 Victory Royales', check: s => s.top1 >= 25 },
  { icon: '💀', name: 'Chasseur', desc: '100 kills au total', check: s => s.totalKills >= 100 },
  { icon: '⚔️', name: 'Slayer', desc: '500 kills au total', check: s => s.totalKills >= 500 },
  { icon: '☠️', name: 'Machine à kills', desc: '1000 kills au total', check: s => s.totalKills >= 1000 },
  { icon: '🎮', name: 'Régulier', desc: '50 games jouées', check: s => s.count >= 50 },
  { icon: '🏅', name: 'Vétéran', desc: '100 games jouées', check: s => s.count >= 100 },
  { icon: '🎯', name: 'Top 10 régulier', desc: '10 Top 10', check: s => s.top10 >= 10 },
  { icon: '⭐', name: '1000 points', desc: 'Atteindre 1000 points', check: s => s.totalPoints >= 1000 },
  { icon: '💎', name: '5000 points', desc: 'Atteindre 5000 points', check: s => s.totalPoints >= 5000 },
  { icon: '🏆', name: 'Qualifié Top 50', desc: 'Être dans le Top 50 mondial', check: (s, rank) => s.count > 0 && rank <= 50 },
];

/* ---------- Réduction des animations (réglage OS) ---------- */
const prefersReducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ---------- Sons (Web Audio API, aucun fichier externe) ---------- */
const SFX = (() => {
  let ctx = null;
  let enabled = storage.get(LS_SOUND, true) !== false;
  function ac() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, when) {
    if (!enabled) return;
    const c = ac(); if (!c) return;
    try {
      const t = c.currentTime + (when || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'triangle'; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { /* audio indisponible */ }
  }
  return {
    get enabled() { return enabled; },
    toggle() { enabled = !enabled; storage.set(LS_SOUND, enabled); return enabled; },
    click() { tone(650, 0.055, 'square', 0.045); },
    success() { tone(660, 0.12, 'triangle', 0.12); tone(880, 0.22, 'triangle', 0.12, 0.09); },
    error() { tone(170, 0.22, 'sawtooth', 0.1); },
    fanfare() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.34, 'triangle', 0.13, i * 0.12)); }
  };
})();

/* ---------- Confettis maison (canvas, sans librairie) ---------- */
const confetti = (() => {
  const canvas = document.getElementById('confetti-canvas');
  const ctx2 = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  const COLORS = ['#ffd700','#f59e0b','#8b5cf6','#a78bfa','#3b82f6','#22d3ee','#e879f9','#ffffff','#22c55e'];
  let particles = [], raf = null;
  function resize() { if (canvas) { canvas.width = window.innerWidth || 800; canvas.height = window.innerHeight || 600; } }
  if (window.addEventListener) window.addEventListener('resize', resize);
  resize();
  function burst(originX, originY, count) {
    if (prefersReducedMotion || !ctx2 || !canvas) return;
    const cx = (originX ?? 0.5) * canvas.width, cy = (originY ?? 0.32) * canvas.height;
    for (let i = 0; i < (count || 130); i++) {
      const angle = Math.random() * Math.PI * 2, speed = 4 + Math.random() * 9;
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 4.5,
        size: 4 + Math.random() * 7, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        life: 90 + Math.random() * 55, shape: Math.random() < 0.35 ? 'circle' : 'rect'
      });
    }
    if (!raf) tick();
  }
  function tick() {
    raf = requestAnimationFrame(tick);
    try {
      ctx2.clearRect(0, 0, canvas.width, canvas.height);
      particles = particles.filter(p => p.life > 0 && p.y < canvas.height + 30);
      if (!particles.length) { cancelAnimationFrame(raf); raf = null; ctx2.clearRect(0, 0, canvas.width, canvas.height); return; }
      for (const p of particles) {
        p.life--; p.vy += 0.22; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.vx *= 0.995;
        ctx2.save(); ctx2.translate(p.x, p.y); ctx2.rotate(p.rot);
        ctx2.globalAlpha = Math.min(1, p.life / 45); ctx2.fillStyle = p.color;
        if (p.shape === 'circle') { ctx2.beginPath(); ctx2.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx2.fill(); }
        else if (ctx2.fillRect) { ctx2.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62); }
        ctx2.restore();
      }
    } catch (e) {
      // Un canvas défaillant ne doit jamais casser le jeu : on arrête proprement.
      try { cancelAnimationFrame(raf); } catch (e2) { /* ignore */ }
      raf = null; particles = [];
    }
  }
  return { burst };
})();

/* ---------- Compteurs animés ---------- */
function animateCount(el, target, suffix) {
  if (!el) return;
  const from = parseFloat(el.dataset.value || '0') || 0;
  el.dataset.value = String(target);
  const render = v => { el.textContent = fmtNum(Math.round(v)) + (suffix || ''); };
  if (prefersReducedMotion || from === target) { render(target); return; }
  const dur = 620, start = performance.now();
  function frame(now) {
    const t = Math.min(1, (now - start) / dur);
    const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    render(from + (target - from) * eased);
    if (t < 1 && el.isConnected) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ---------- Bannière d'erreur (jamais silencieuse) ---------- */
function showErrorBanner(message) {
  const banner = document.getElementById('error-banner');
  if (!banner) return;
  const text = document.getElementById('error-text');
  if (text) text.textContent = 'Une erreur est survenue : ' + (message || 'erreur inconnue') + ' — le reste du site fonctionne, mais recharge si ça persiste.';
  banner.classList.remove('hidden');
}
window.addEventListener('error', e => showErrorBanner(e && e.message));
window.addEventListener('unhandledrejection', e => {
  const r = e && e.reason;
  showErrorBanner((r && (r.message || String(r))) || 'promesse rejetée');
});

/* ---------- Helpers DOM ---------- */
const $ = id => document.getElementById(id);
function esc(str) { return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function fmtNum(n) { return Number(n).toLocaleString('fr-FR'); }
function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) + ' ' +
         d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}
function framedAvatar(entry, size) {
  const letter = esc((entry.name || '?').charAt(0).toUpperCase());
  const style = entry.isBot
    ? ` style="background:linear-gradient(135deg,hsl(${entry.hue},72%,46%),hsl(${(entry.hue + 65) % 360},72%,58%))"`
    : '';
  const frame = entry.frame || 'frame-bronze';
  return `<span class="frame-ring ${size} ${frame}"><span class="avatar"${style}>${letter}</span></span>`;
}

/* ---------- Navigation ---------- */
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  $('view-' + name).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  try { window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' }); } catch (e) { /* scroll indisponible */ }
}

/* ---------- Rendu global ---------- */
function renderAll() {
  const { entries, playerRank } = buildLeaderboard();
  const s = computeStats(games);
  const division = getDivision(s.totalPoints);
  const next = getNextDivision(s.totalPoints);

  $('chip-name').textContent = profile.pseudo;
  animateCount($('chip-points'), s.totalPoints);
  $('chip-division').textContent = division.name;
  $('chip-avatar-wrap').innerHTML = framedAvatar({ name: profile.pseudo, frame: profile.frame, isBot: false }, 'sm');

  $('hero-name').textContent = profile.pseudo;
  animateCount($('hero-rank'), playerRank);
  animateCount($('hero-points'), s.totalPoints);
  $('hero-division').textContent = division.icon + ' ' + division.name;
  if (next) {
    const pct = Math.min(100, ((s.totalPoints - division.min) / (next.min - division.min)) * 100);
    $('division-progress').style.width = pct + '%';
    $('division-progress-label').textContent = `Plus que ${fmtNum(next.min - s.totalPoints)} pts pour ${next.name} ${next.icon}`;
  } else {
    $('division-progress').style.width = '100%';
    $('division-progress-label').textContent = '🌌 Division maximale atteinte : Unreal !';
  }

  animateCount($('stat-games'), s.count);
  animateCount($('stat-top1'), s.top1);
  animateCount($('stat-top10'), s.top10);
  animateCount($('stat-kills'), s.totalKills);
  $('stat-avg-place').textContent = s.avgPlacement !== null ? s.avgPlacement.toFixed(1) : '—';
  $('stat-avg-kills').textContent = s.avgKills !== null ? s.avgKills.toFixed(1) : '—';
  $('stat-winrate').textContent = s.winRate !== null ? s.winRate.toFixed(1) + '%' : '—';
  animateCount($('stat-points'), s.totalPoints);

  renderRecent();
  drawChart();
  renderLeaderboard(entries, playerRank);
  renderProfile(s, division, playerRank);
  renderHistory();
  updatePreview();
}

function renderRecent() {
  const box = $('recent-games');
  if (!games.length) {
    box.innerHTML = '<div class="empty">Aucune game pour l\'instant. Ajoute ta première game ci-dessus ! 🚀</div>';
    return;
  }
  const last = [...games].slice(-5).reverse();
  box.innerHTML = last.map(g => `
    <div class="recent-item">
      <div class="place">${g.placement === 1 ? '👑 #1' : '#' + g.placement}</div>
      <div class="detail">${g.kills} kills • ${fmtDate(g.date)}</div>
      <div class="pts">+${g.points} pts</div>
    </div>`).join('');
}

/* ---------- Graphique ---------- */
function drawChart() {
  const canvas = $('chart');
  const empty = $('chart-empty');
  if (games.length < 2) { canvas.style.display = 'none'; empty.style.display = 'block'; return; }
  canvas.style.display = 'block'; empty.style.display = 'none';
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  let cumul = 0;
  const points = games.map(g => { cumul += g.points; return cumul; });
  const max = Math.max(...points) * 1.15;
  const padL = 55, padB = 30, padT = 24, padR = 24;
  const iw = W - padL - padR, ih = H - padT - padB;

  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.fillStyle = '#9d9dbf'; ctx.font = '600 12px Inter'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (ih * i) / 4;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillText(String(Math.round(max - (max * i) / 4)), 8, y + 4);
  }
  const grad = ctx.createLinearGradient(padL, 0, W - padR, 0);
  grad.addColorStop(0, '#a78bfa'); grad.addColorStop(1, '#22d3ee');
  ctx.strokeStyle = grad; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.beginPath();
  points.forEach((p, i) => {
    const x = padL + (iw * i) / (points.length - 1);
    const y = padT + ih - (p / max) * ih;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.fillStyle = '#22d3ee';
  points.forEach((p, i) => {
    const x = padL + (iw * i) / (points.length - 1);
    const y = padT + ih - (p / max) * ih;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#ffd700'; ctx.font = '800 13px Inter';
  ctx.fillText('★ ' + fmtNum(points[points.length - 1]) + ' pts', Math.max(padL, W - padR - 120), padT + 2);
}

/* ---------- Classement Cash Cup : pagination 10k ---------- */
const LB_PAGE_SIZE = 25;
let lbPage = 1;
let lbQuery = '';
let cachedEntries = null;
let cachedRank = null;

function renderLeaderboard(entries, playerRank) {
  cachedEntries = entries; cachedRank = playerRank;

  // Podium Top 3
  const podium = $('podium');
  const [first, second, third] = entries;
  const medals = { 1: '👑', 2: '🥈', 3: '🥉' };
  podium.innerHTML = [second, first, third].filter(Boolean).map(e => `
    <div class="podium-card ${e.rank === 1 ? 'first' : ''} ${!e.isBot ? 'me' : ''}" data-player="${e.id}" role="button" tabindex="0" aria-label="Voir le profil de ${esc(e.name)}">
      <div class="podium-crown">${medals[e.rank]}</div>
      <div class="podium-rank">#${e.rank}</div>
      ${framedAvatar(e, 'md')}
      <div class="podium-name">${esc(e.name)}${!e.isBot ? ' 💜' : ''}</div>
      <div class="podium-pts">${fmtNum(e.totalPoints)} PTS</div>
      <span class="division-badge">${e.division.icon} ${e.division.name}</span>
    </div>`).join('');

  $('lb-total-players').textContent = fmtNum(entries.length);
  $('lb-cutoff').textContent = entries.length >= 50 ? fmtNum(entries[49].totalPoints) : '—';

  const q = lbQuery.trim().toLowerCase();
  const filtered = q ? entries.filter(e => e.name.toLowerCase().includes(q)) : entries;
  const totalPages = Math.max(1, Math.ceil(filtered.length / LB_PAGE_SIZE));
  if (lbPage > totalPages) lbPage = totalPages;
  const start = (lbPage - 1) * LB_PAGE_SIZE;
  const pageEntries = filtered.slice(start, start + LB_PAGE_SIZE);

  $('lb-body').innerHTML = pageEntries.map(e => {
    const qualified = e.rank <= 50;
    return `
    <tr class="${!e.isBot ? 'me' : ''} ${e.rank === 50 ? 'cutoff-row' : ''}" data-player="${e.id}">
      <td><span class="rank-num">${e.rank}</span></td>
      <td><div class="player-cell">${framedAvatar(e, 'sm')}<span>${esc(e.name)}${!e.isBot ? ' <span class="division-badge">TOI</span>' : ''}</span></div></td>
      <td><strong>${fmtNum(e.totalPoints)}</strong></td>
      <td>${fmtNum(e.gamesCount)}</td>
      <td>${fmtNum(e.totalKills)}</td>
      <td>${e.avgPlacement !== null && e.avgPlacement !== undefined ? e.avgPlacement.toFixed(1) : '—'}</td>
      <td><span class="division-badge">${e.division.icon} ${e.division.name}</span></td>
      <td>${qualified ? '<span class="status-q">✅ Qualifié</span>' : '<span class="status-out">—</span>'}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:24px">Aucun joueur trouvé pour « ' + esc(lbQuery) + ' »</td></tr>';

  $('lb-page-info').textContent = `Page ${fmtNum(lbPage)} / ${fmtNum(totalPages)}${q ? ` (${fmtNum(filtered.length)} trouvés)` : ''}`;
  $('lb-prev').disabled = lbPage <= 1;
  $('lb-next').disabled = lbPage >= totalPages;
}

/* ---------- Profil ---------- */
function renderProfile(s, division, playerRank) {
  $('profile-avatar-wrap').innerHTML = framedAvatar({ name: profile.pseudo, frame: profile.frame, isBot: false }, 'xl');
  $('profile-name').textContent = profile.pseudo;
  $('profile-division').textContent = division.icon + ' ' + division.name;
  animateCount($('profile-points'), s.totalPoints);
  $('profile-rank').textContent = '#' + fmtNum(playerRank);
  $('p-games').textContent = fmtNum(s.count);
  $('p-top1').textContent = fmtNum(s.top1);
  $('p-kills').textContent = fmtNum(s.totalKills);
  $('p-avg').textContent = s.avgPlacement !== null ? s.avgPlacement.toFixed(1) : '—';
  $('input-pseudo').value = profile.pseudo;

  // Cadres — reward track
  $('frames-grid').innerHTML = DIVISIONS.map(div => {
    const unlocked = s.totalPoints >= div.min;
    const equipped = profile.frame === div.frame;
    return `
    <div class="frame-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}" data-frame="${div.frame}" data-unlocked="${unlocked}" role="button" tabindex="0" aria-label="Cadre ${div.name}">
      ${unlocked ? '' : '<span class="frame-lock">🔒</span>'}
      <span class="frame-ring lg ${div.frame}"><span class="avatar">${esc(profile.pseudo.charAt(0).toUpperCase())}</span></span>
      <div class="frame-name">${div.icon} ${div.name}</div>
      <div class="frame-req">${equipped ? 'Équipé !' : unlocked ? 'Cliquer pour équiper' : '🔒 ' + fmtNum(div.min) + ' pts<br>requis'}</div>
    </div>`;
  }).join('');

  // Badges
  const bs = { top1: s.top1, totalKills: s.totalKills, count: s.count, top10: s.top10, totalPoints: s.totalPoints };
  const unlockedCount = BADGES.filter(b => b.check(bs, playerRank)).length;
  $('badges-count').textContent = unlockedCount + '/' + BADGES.length;
  $('badges-grid').innerHTML = BADGES.map(b => {
    const un = b.check(bs, playerRank);
    return `<div class="badge ${un ? 'unlocked' : 'locked'}">
      <div class="b-icon">${un ? b.icon : '🔒'}</div>
      <div class="b-name">${b.name}</div>
      <div class="b-desc">${b.desc}</div>
    </div>`;
  }).join('');
}

/* ---------- Historique ---------- */
function renderHistory() {
  const body = $('history-body');
  $('history-empty').style.display = games.length ? 'none' : 'block';
  let cumul = 0;
  const rows = games.map((g, i) => {
    cumul += g.points;
    return { ...g, num: i + 1, cumul };
  }).reverse();
  body.innerHTML = rows.map(g => `
    <tr>
      <td>${g.num}</td>
      <td>${fmtDate(g.date)}</td>
      <td><strong>${g.placement === 1 ? '👑 #1' : '#' + g.placement}</strong></td>
      <td>${g.kills}</td>
      <td>${placementPoints(g.placement)}</td>
      <td>${g.kills * 2}</td>
      <td><strong>+${g.points}</strong></td>
      <td>${fmtNum(g.cumul)}</td>
      <td><button class="btn btn-danger" data-delete="${g.id}" style="padding:6px 10px;font-size:12px" aria-label="Supprimer la game">🗑️</button></td>
    </tr>`).join('');
}

/* ---------- Aperçu des points ---------- */
function updatePreview() {
  const p = parseInt($('input-placement').value, 10);
  const k = parseInt($('input-kills').value, 10);
  if (isNaN(p) || isNaN(k)) return;
  $('preview-place-pts').textContent = placementPoints(p) + ' pts';
  $('preview-kill-pts').textContent = (k * 2) + ' pts';
  $('preview-total').textContent = gamePoints(p, k) + ' pts';
}

/* ---------- Modal profil (bot ou joueur) ---------- */
function openPlayer(id) {
  if (id === 'player') { showView('profile'); return; }
  const { entries } = buildLeaderboard();
  const entry = entries.find(e => e.id === id);
  if (!entry) return;
  const bot = BOTS.find(b => b.id === id);
  const botGames = genBotGames(bot);
  const winRate = bot.gamesCount ? (bot.top1 / bot.gamesCount * 100).toFixed(1) : '0.0';
  const recent = [...botGames].slice(-8).reverse();
  const bs = { top1: bot.top1, totalKills: bot.totalKills, count: bot.gamesCount, top10: bot.top10, totalPoints: bot.totalPoints };
  const botBadges = BADGES.filter(b => b.check(bs, entry.rank));
  $('modal-content').innerHTML = `
    <div class="modal-head">
      ${framedAvatar(entry, 'xl')}
      <div>
        <h2>${esc(entry.name)}</h2>
        <div class="profile-meta">
          <span class="division-badge">${entry.division.icon} ${entry.division.name}</span>
          <span>🌍 Rang #${fmtNum(entry.rank)}</span>
          <span>${entry.rank <= 50 ? '✅ Qualifié Top 50' : '—'}</span>
        </div>
      </div>
    </div>
    <div class="modal-stats">
      <div><strong>${fmtNum(entry.totalPoints)}</strong><span>Points</span></div>
      <div><strong>${fmtNum(entry.gamesCount)}</strong><span>Games</span></div>
      <div><strong>${fmtNum(entry.totalKills)}</strong><span>Kills</span></div>
      <div><strong>${fmtNum(entry.top1)}</strong><span>Top 1</span></div>
      <div><strong>${fmtNum(entry.top10)}</strong><span>Top 10</span></div>
      <div><strong>${entry.avgPlacement.toFixed(1)}</strong><span>Moy. placement</span></div>
      <div><strong>${entry.avgKills.toFixed(1)}</strong><span>Kills / game</span></div>
      <div><strong>${winRate}%</strong><span>Win rate</span></div>
      <div><strong>${botBadges.length}</strong><span>Badges</span></div>
    </div>
    <h3>🎖️ Badges débloqués (${botBadges.length})</h3>
    <div class="badges-grid">${botBadges.length ? botBadges.map(b => `<div class="badge unlocked"><div class="b-icon">${b.icon}</div><div class="b-name">${b.name}</div></div>`).join('') : '<p style="color:var(--muted);font-size:13px">Aucun badge pour l\'instant.</p>'}</div>
    <h3>🕐 Dernières games</h3>
    ${recent.map(g => `<div class="recent-item"><div class="place">${g.placement === 1 ? '👑 #1' : '#' + g.placement}</div><div class="detail">${g.kills} kills</div><div class="pts">+${g.points} pts</div></div>`).join('')}
  `;
  $('bot-modal').classList.remove('hidden');
}
function closeModal() { $('bot-modal').classList.add('hidden'); }

/* ---------- Événements ---------- */
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => { SFX.click(); showView(b.dataset.view); }));
$('user-chip').addEventListener('click', () => showView('profile'));
$('user-chip').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showView('profile'); } });
document.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => showView(b.dataset.goto)));

$('input-placement').addEventListener('input', updatePreview);
$('input-kills').addEventListener('input', updatePreview);

document.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', () => {
  const [p, k] = b.dataset.quick.split(',').map(Number);
  $('input-placement').value = p; $('input-kills').value = k; updatePreview();
}));

$('add-game-form').addEventListener('submit', e => {
  e.preventDefault();
  const placement = parseInt($('input-placement').value, 10);
  const kills = parseInt($('input-kills').value, 10);
  if (isNaN(placement) || placement < 1 || placement > 100) { SFX.error(); toast('⚠️ Placement entre 1 et 100 !'); return; }
  if (isNaN(kills) || kills < 0 || kills > 30) { SFX.error(); toast('⚠️ Kills entre 0 et 30 !'); return; }
  const pts = gamePoints(placement, kills);
  const beforeStats = computeStats(games);
  const beforeDivision = getDivision(beforeStats.totalPoints);
  const beforeBadges = BADGES.filter(b => b.check({ top1: beforeStats.top1, totalKills: beforeStats.totalKills, count: beforeStats.count, top10: beforeStats.top10, totalPoints: beforeStats.totalPoints }, buildLeaderboard().playerRank)).length;

  games.push({ id: Date.now() + Math.random(), date: new Date().toISOString(), placement, kills, points: pts });
  saveGames(games);

  const afterStats = computeStats(games);
  const afterDivision = getDivision(afterStats.totalPoints);
  const afterBadges = BADGES.filter(b => b.check({ top1: afterStats.top1, totalKills: afterStats.totalKills, count: afterStats.count, top10: afterStats.top10, totalPoints: afterStats.totalPoints }, buildLeaderboard().playerRank)).length;

  renderAll();
  $('input-kills').value = 0; updatePreview();

  SFX.success();
  let message = `✅ Game enregistrée : +${pts} pts !`;
  if (placement === 1) {
    message = `👑 VICTORY ROYALE ! +${pts} pts dans la poche !`;
    confetti.burst(0.5, 0.28, 170); SFX.fanfare();
  } else if (afterDivision.id !== beforeDivision.id) {
    message = `🎊 NOUVELLE DIVISION : ${afterDivision.icon} ${afterDivision.name} !`;
    confetti.burst(0.5, 0.28, 200); SFX.fanfare();
  } else if (afterBadges > beforeBadges) {
    message = `🎖️ Nouveau badge débloqué ! (+${pts} pts)`;
    confetti.burst(0.82, 0.18, 90); SFX.fanfare();
  }
  toast(message);
});

$('lb-search').addEventListener('input', e => {
  lbQuery = e.target.value;
  lbPage = 1;
  if (cachedEntries) renderLeaderboard(cachedEntries, cachedRank);
});
$('lb-prev').addEventListener('click', () => { if (lbPage > 1) { lbPage--; renderLeaderboard(cachedEntries, cachedRank); } });
$('lb-next').addEventListener('click', () => { lbPage++; renderLeaderboard(cachedEntries, cachedRank); });
$('lb-my-rank').addEventListener('click', () => {
  $('lb-search').value = ''; lbQuery = '';
  lbPage = Math.ceil(cachedRank / LB_PAGE_SIZE);
  renderLeaderboard(cachedEntries, cachedRank);
  toast(`📍 Tu es rang #${fmtNum(cachedRank)}`);
});

// Délégation : lignes du tableau, podium, boutons suppression, cadres
document.addEventListener('click', e => {
  const del = e.target.closest('[data-delete]');
  if (del) {
    games = games.filter(g => String(g.id) !== del.dataset.delete);
    saveGames(games); renderAll(); toast('🗑️ Game supprimée.');
    return;
  }
  const frame = e.target.closest('[data-frame]');
  if (frame) {
    if (frame.dataset.unlocked !== 'true') { SFX.error(); toast('🔒 Cadre pas encore débloqué ! Monte de division.'); return; }
    profile.frame = frame.dataset.frame; saveProfile(profile); renderAll();
    SFX.success(); toast('🖼️ Cadre équipé !');
    return;
  }
  const row = e.target.closest('[data-player]');
  if (row) openPlayer(row.dataset.player);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); return; }
  if (e.key === 'Enter' || e.key === ' ') {
    const row = e.target.closest && e.target.closest('[data-player],[data-frame]');
    if (row && row.getAttribute('role') === 'button') { e.preventDefault(); row.click(); }
  }
});

$('modal-close').addEventListener('click', closeModal);
$('bot-modal').addEventListener('click', e => { if (e.target === $('bot-modal')) closeModal(); });

$('pseudo-form').addEventListener('submit', e => {
  e.preventDefault();
  const pseudo = $('input-pseudo').value.trim();
  if (!pseudo) { toast('⚠️ Pseudo vide !'); return; }
  profile.pseudo = pseudo; saveProfile(profile); renderAll();
  SFX.success(); toast('✅ Pseudo mis à jour !');
});

$('btn-clear').addEventListener('click', () => {
  if (!games.length) { toast('Aucune game à effacer.'); return; }
  if (confirm('Effacer TOUT ton historique ? Cette action est définitive.')) {
    games = []; saveGames(games); renderAll(); toast('🗑️ Historique effacé.');
  }
});

$('btn-demo').addEventListener('click', () => {
  for (let i = 0; i < 5; i++) {
    const placement = 1 + Math.floor(Math.pow(Math.random(), 1.6) * 60);
    const kills = Math.floor(Math.random() * 9);
    games.push({ id: Date.now() + Math.random() + i, date: new Date().toISOString(), placement, kills, points: gamePoints(placement, kills) });
  }
  saveGames(games); renderAll(); SFX.success(); toast('🎲 5 games de démo ajoutées !');
});

/* ---------- Bannière d'erreur : câblage ---------- */
(function wireErrorBanner() {
  const reload = $('error-reload'), reset = $('error-reset'), dismiss = $('error-dismiss');
  if (reload) reload.addEventListener('click', () => window.location.reload());
  if (reset) reset.addEventListener('click', () => { storage.remove(LS_GAMES); storage.remove(LS_PROFILE); window.location.reload(); });
  if (dismiss) dismiss.addEventListener('click', () => $('error-banner').classList.add('hidden'));
})();
(function wireSoundToggle() {
  const btn = $('sound-toggle');
  if (!btn) return;
  btn.textContent = SFX.enabled ? '🔊' : '🔇';
  btn.setAttribute('aria-pressed', String(SFX.enabled));
  btn.addEventListener('click', () => {
    const on = SFX.toggle();
    btn.textContent = on ? '🔊' : '🔇';
    btn.setAttribute('aria-pressed', String(on));
    if (on) SFX.success();
  });
})();

/* ---------- Init ---------- */
try {
  renderAll();
  console.log(`ScrimRank prêt — ${fmtNum(BOTS.length)} bots classés 🤖`);
} catch (err) {
  console.error('[ScrimRank] erreur init:', err);
  showErrorBanner(err && err.message);
}
