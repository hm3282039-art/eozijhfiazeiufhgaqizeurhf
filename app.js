'use strict';
/* ================= SCRIMRANK — Solo Build Cash Cup Tracker ================= */

// ---------- Système de points officiel Fortnite Solo Cash Cup (Round 1) ----------
// Source: Fortnite Chapter 6 Season 2 Official Rules
const PLACEMENT_POINTS = {1:60, 2:53, 3:49, 4:47, 5:46, 6:45, 7:44, 8:43, 9:42, 10:41};
function placementPoints(p) {
  if (p <= 10) return PLACEMENT_POINTS[p] || 0;
  if (p <= 50) return 51 - p; // 11e=40 ... 50e=1
  return 0;
}
function gamePoints(placement, kills) {
  return placementPoints(placement) + kills * 2; // +2 pts par élimination
}

// ---------- Divisions & cadres ----------
const DIVISIONS = [
  { id: 'bronze',   name: 'Bronze',   min: 0,    icon: '🥉', frame: 'frame-bronze' },
  { id: 'argent',   name: 'Argent',   min: 500,  icon: '🥈', frame: 'frame-argent' },
  { id: 'or',       name: 'Or',       min: 1200, icon: '🥇', frame: 'frame-or' },
  { id: 'platine',  name: 'Platine',  min: 2200, icon: '💠', frame: 'frame-platine' },
  { id: 'diamant',  name: 'Diamant',  min: 3500, icon: '💎', frame: 'frame-diamant' },
  { id: 'champion', name: 'Champion', min: 5500, icon: '👑', frame: 'frame-champion' },
  { id: 'unreal',   name: 'Unreal',   min: 8000, icon: '🌌', frame: 'frame-unreal' },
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

// ---------- Bots : noms stylés ----------
const BOT_NAMES = [
  'Zyphr','Klyx','Vexo','Noctis','Reyzo','Onyx','Blitz','Kairo','Nyx','Phantom',
  'Ghosty','Orion','Zephyr','Koda','Rogue','Echo','Frost','Havoc','Nova','Raven',
  'Talon','Volt','Wraith','Xeno','Zenith','Skylr','Lunox','Karma','Lux','Mirage',
  'Ozone','Pulse','Quake','Storm','Umbra','Yeti','Astra','Vandal','Lynx','Titan',
  'Ion','Jolt','Sable','Kxrma','Zyro','Helix','Vortex','Cipher','Drift','Ember',
  'Flux','Glitch','Hydra','Inferno','Jaguar','Kraken','Lotus','Matrix','Neon','Obsidian'
];

// RNG déterministe pour que les bots soient stables à chaque visite
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function generateBots() {
  const rand = mulberry32(20251129);
  return BOT_NAMES.map((name, i) => {
    const skill = i / (BOT_NAMES.length - 1); // 0 = meilleur, 1 = moins bon
    const gamesCount = 45 + Math.floor(rand() * 75); // 45 à 119 games
    const games = [];
    let totalPoints = 0, totalKills = 0, top1 = 0, top10 = 0, placeSum = 0;
    for (let g = 0; g < gamesCount; g++) {
      const exponent = 2 - skill * 1.2; // les meilleurs ont des placements plus bas
      const placement = 1 + Math.floor(Math.pow(rand(), exponent) * 100);
      const maxKills = Math.round(12 - skill * 6);
      const kills = Math.floor(Math.pow(rand(), 1.5) * (maxKills + 1));
      const pts = gamePoints(placement, kills);
      games.push({ placement, kills, points: pts });
      totalPoints += pts; totalKills += kills; placeSum += placement;
      if (placement === 1) top1++;
      if (placement <= 10) top10++;
    }
    const division = getDivision(totalPoints);
    return {
      id: 'bot-' + i, name, isBot: true,
      games, gamesCount, totalPoints, totalKills, top1, top10,
      avgPlacement: placeSum / gamesCount,
      avgKills: totalKills / gamesCount,
      division, frame: division.frame,
      hue: Math.floor(rand() * 360)
    };
  });
}
const BOTS = generateBots();

// ---------- Stockage local ----------
const LS_GAMES = 'scrimrank_games_v1';
const LS_PROFILE = 'scrimrank_profile_v1';
function loadGames() {
  try { return JSON.parse(localStorage.getItem(LS_GAMES)) || []; } catch (e) { return []; }
}
function saveGames(games) { localStorage.setItem(LS_GAMES, JSON.stringify(games)); }
function loadProfile() {
  try { return JSON.parse(localStorage.getItem(LS_PROFILE)) || { pseudo: 'Joueur', frame: 'frame-bronze' }; }
  catch (e) { return { pseudo: 'Joueur', frame: 'frame-bronze' }; }
}
function saveProfile(p) { localStorage.setItem(LS_PROFILE, JSON.stringify(p)); }

let games = loadGames();
let profile = loadProfile();

// ---------- Stats joueur ----------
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

// ---------- Classement ----------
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
  entries.forEach((e, i) => e.rank = i + 1);
  const playerRank = player.rank;
  return { entries, player, playerRank };
}

// ---------- Badges ----------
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

// ---------- Helpers DOM ----------
const $ = id => document.getElementById(id);
function esc(str) { return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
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
function avatarHTML(entry, sizeClass) {
  const letter = esc((entry.name || '?').charAt(0).toUpperCase());
  const style = entry.isBot ? ` style="background:linear-gradient(135deg,hsl(${entry.hue},70%,45%),hsl(${(entry.hue+60)%360},70%,55%))"` : '';
  return `<div class="avatar ${sizeClass} ${entry.frame}"${style}>${letter}</div>`;
}

// ---------- Navigation ----------
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  $('view-' + name).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---------- Rendu global ----------
function renderAll() {
  const { entries, player, playerRank } = buildLeaderboard();
  const s = computeStats(games);
  const division = getDivision(s.totalPoints);
  const next = getNextDivision(s.totalPoints);

  // Header
  $('chip-name').textContent = profile.pseudo;
  $('chip-points').textContent = s.totalPoints;
  $('chip-division').textContent = division.name;
  $('chip-avatar').textContent = profile.pseudo.charAt(0).toUpperCase();
  $('chip-avatar').className = 'avatar avatar-sm ' + profile.frame;

  // Dashboard hero
  $('hero-name').textContent = profile.pseudo;
  $('hero-rank').textContent = playerRank;
  $('hero-points').textContent = s.totalPoints;
  $('hero-division').textContent = division.icon + ' ' + division.name;
  if (next) {
    const pct = Math.min(100, ((s.totalPoints - division.min) / (next.min - division.min)) * 100);
    $('division-progress').style.width = pct + '%';
    $('division-progress-label').textContent = `Plus que ${next.min - s.totalPoints} pts pour ${next.name}`;
  } else {
    $('division-progress').style.width = '100%';
    $('division-progress-label').textContent = '🏆 Division maximale atteinte : Unreal !';
  }

  // Stats
  $('stat-games').textContent = s.count;
  $('stat-top1').textContent = s.top1;
  $('stat-top10').textContent = s.top10;
  $('stat-kills').textContent = s.totalKills;
  $('stat-avg-place').textContent = s.avgPlacement !== null ? s.avgPlacement.toFixed(1) : '—';
  $('stat-avg-kills').textContent = s.avgKills !== null ? s.avgKills.toFixed(1) : '—';
  $('stat-winrate').textContent = s.winRate !== null ? s.winRate.toFixed(1) + '%' : '—';
  $('stat-points').textContent = s.totalPoints;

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

// ---------- Graphique ----------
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
  const padL = 50, padB = 30, padT = 20, padR = 20;
  const iw = W - padL - padR, ih = H - padT - padB;

  // Grille
  ctx.strokeStyle = '#26264a'; ctx.fillStyle = '#9a9ab5'; ctx.font = '12px Inter'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (ih * i) / 4;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillText(Math.round(max - (max * i) / 4), 8, y + 4);
  }
  // Courbe
  ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 3; ctx.beginPath();
  points.forEach((p, i) => {
    const x = padL + (iw * i) / (points.length - 1);
    const y = padT + ih - (p / max) * ih;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();
  // Points
  ctx.fillStyle = '#22d3ee';
  points.forEach((p, i) => {
    const x = padL + (iw * i) / (points.length - 1);
    const y = padT + ih - (p / max) * ih;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#f1f1f8'; ctx.font = 'bold 13px Inter';
  ctx.fillText(points[points.length - 1] + ' pts', W - padR - 70, padT + 14);
}

// ---------- Classement Cash Cup ----------
function renderLeaderboard(entries, playerRank) {
  // Podium Top 3
  const podium = $('podium');
  const top3 = entries.slice(0, 3);
  const order = [top3[1], top3[0], top3[2]].filter(Boolean);
  const medals = { 1: '👑', 2: '🥈', 3: '🥉' };
  podium.innerHTML = order.map(e => `
    <div class="podium-card ${e.rank === 1 ? 'first' : ''} ${!e.isBot ? 'me' : ''}" data-player="${e.id}">
      <div class="podium-crown">${medals[e.rank]}</div>
      <div class="podium-rank">#${e.rank}</div>
      ${avatarHTML(e, 'avatar-md')}
      <div class="podium-name">${esc(e.name)}${!e.isBot ? ' 💜' : ''}</div>
      <div class="podium-pts">${e.totalPoints} pts</div>
      <div><span class="division-badge">${e.division.icon} ${e.division.name}</span></div>
    </div>`).join('');

  // Infos
  $('lb-total-players').textContent = entries.length;
  $('lb-cutoff').textContent = entries.length >= 50 ? entries[49].totalPoints : '—';

  // Tableau
  const q = ($('lb-search').value || '').toLowerCase();
  const filtered = entries.filter(e => e.name.toLowerCase().includes(q));
  const body = $('lb-body');
  body.innerHTML = filtered.map(e => {
    const qualified = e.rank <= 50;
    return `
    <tr class="${!e.isBot ? 'me' : ''} ${e.rank === 50 ? 'cutoff-row' : ''}" data-player="${e.id}">
      <td><span class="rank-num">${e.rank}</span></td>
      <td><div class="player-cell">${avatarHTML(e, 'avatar-sm')}<span>${esc(e.name)}${!e.isBot ? ' <span class="division-badge">TOI</span>' : ''}</span></div></td>
      <td><strong>${e.totalPoints}</strong></td>
      <td>${e.gamesCount}</td>
      <td>${e.totalKills}</td>
      <td>${e.avgPlacement !== null ? e.avgPlacement.toFixed(1) : '—'}</td>
      <td><span class="division-badge">${e.division.icon} ${e.division.name}</span></td>
      <td>${qualified ? '<span class="status-q">✅ Qualifié</span>' : '<span class="status-out">—</span>'}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--muted)">Aucun joueur trouvé.</td></tr>';
}

// ---------- Profil ----------
function renderProfile(s, division, playerRank) {
  $('profile-avatar').textContent = profile.pseudo.charAt(0).toUpperCase();
  $('profile-avatar').className = 'avatar avatar-lg ' + profile.frame;
  $('profile-name').textContent = profile.pseudo;
  $('profile-division').textContent = division.icon + ' ' + division.name;
  $('profile-points').textContent = s.totalPoints;
  $('profile-rank').textContent = '#' + playerRank;
  $('p-games').textContent = s.count;
  $('p-top1').textContent = s.top1;
  $('p-kills').textContent = s.totalKills;
  $('p-avg').textContent = s.avgPlacement !== null ? s.avgPlacement.toFixed(1) : '—';
  $('input-pseudo').value = profile.pseudo;

  // Cadres
  $('frames-grid').innerHTML = DIVISIONS.map(div => {
    const unlocked = s.totalPoints >= div.min;
    const equipped = profile.frame === div.frame;
    return `
    <div class="frame-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}" data-frame="${div.frame}" data-unlocked="${unlocked}">
      <div class="avatar avatar-md ${div.frame}">${profile.pseudo.charAt(0).toUpperCase()}</div>
      <div class="frame-name">${div.icon} ${div.name}</div>
      <div class="frame-req">${equipped ? '✅ Équipé' : unlocked ? 'Cliquer pour équiper' : '🔒 ' + div.min + ' pts requis'}</div>
    </div>`;
  }).join('');

  // Badges
  const unlockedCount = BADGES.filter(b => b.check(s, playerRank)).length;
  $('badges-count').textContent = unlockedCount + '/' + BADGES.length;
  $('badges-grid').innerHTML = BADGES.map(b => {
    const un = b.check(s, playerRank);
    return `<div class="badge ${un ? 'unlocked' : 'locked'}">
      <div class="b-icon">${un ? b.icon : '🔒'}</div>
      <div class="b-name">${b.name}</div>
      <div class="b-desc">${b.desc}</div>
    </div>`;
  }).join('');
}

// ---------- Historique ----------
function renderHistory() {
  const body = $('history-body');
  $('history-empty').style.display = games.length ? 'none' : 'block';
  let cumul = 0;
  const rows = games.map((g, i) => {
    cumul += g.points;
    return { ...g, num: i + 1, cumul };
  }).reverse();
  body.innerHTML = rows.map(g => `
    <tr style="cursor:default">
      <td>${g.num}</td>
      <td>${fmtDate(g.date)}</td>
      <td><strong>${g.placement === 1 ? '👑 #1' : '#' + g.placement}</strong></td>
      <td>${g.kills}</td>
      <td>${placementPoints(g.placement)}</td>
      <td>${g.kills * 2}</td>
      <td><strong>+${g.points}</strong></td>
      <td>${g.cumul}</td>
      <td><button class="btn btn-danger" data-delete="${g.id}" style="padding:6px 10px;font-size:12px">🗑️</button></td>
    </tr>`).join('');
}

// ---------- Aperçu des points ----------
function updatePreview() {
  const p = parseInt($('input-placement').value, 10);
  const k = parseInt($('input-kills').value, 10);
  if (isNaN(p) || isNaN(k)) return;
  $('preview-place-pts').textContent = placementPoints(p) + ' pts';
  $('preview-kill-pts').textContent = (k * 2) + ' pts';
  $('preview-total').textContent = gamePoints(p, k) + ' pts';
}

// ---------- Modal profil bot ----------
function openPlayer(id) {
  const { entries } = buildLeaderboard();
  const entry = entries.find(e => e.id === id);
  if (!entry) return;
  if (!entry.isBot) { showView('profile'); return; }
  const bot = BOTS.find(b => b.id === id);
  const winRate = bot.gamesCount ? (bot.top1 / bot.gamesCount * 100).toFixed(1) : '0.0';
  const recent = [...bot.games].slice(-8).reverse();
  const botBadges = BADGES.filter(b => b.check({
    top1: bot.top1, totalKills: bot.totalKills, count: bot.gamesCount,
    top10: bot.top10, totalPoints: bot.totalPoints
  }, entry.rank));
  $('modal-content').innerHTML = `
    <div class="modal-head">
      ${avatarHTML(entry, 'avatar-lg')}
      <div>
        <h2>${esc(entry.name)}</h2>
        <div class="profile-meta">
          <span class="division-badge">${entry.division.icon} ${entry.division.name}</span>
          <span>🌍 Rang #${entry.rank}</span>
          <span>${entry.rank <= 50 ? '✅ Qualifié Top 50' : '—'}</span>
        </div>
      </div>
    </div>
    <div class="modal-stats">
      <div><strong>${entry.totalPoints}</strong><span>Points</span></div>
      <div><strong>${entry.gamesCount}</strong><span>Games</span></div>
      <div><strong>${entry.totalKills}</strong><span>Kills</span></div>
      <div><strong>${entry.top1}</strong><span>Top 1</span></div>
      <div><strong>${entry.top10}</strong><span>Top 10</span></div>
      <div><strong>${entry.avgPlacement.toFixed(1)}</strong><span>Moy. placement</span></div>
      <div><strong>${entry.avgKills.toFixed(1)}</strong><span>Kills / game</span></div>
      <div><strong>${winRate}%</strong><span>Win rate</span></div>
      <div><strong>${botBadges.length}</strong><span>Badges</span></div>
    </div>
    <h3>🎖️ Badges débloqués</h3>
    <div class="badges-grid">${botBadges.length ? botBadges.map(b => `<div class="badge unlocked"><div class="b-icon">${b.icon}</div><div class="b-name">${b.name}</div></div>`).join('') : '<p style="color:var(--muted);font-size:13px">Aucun badge pour l\'instant.</p>'}</div>
    <h3>🕐 Dernières games</h3>
    ${recent.map(g => `<div class="recent-item"><div class="place">${g.placement === 1 ? '👑 #1' : '#' + g.placement}</div><div class="detail">${g.kills} kills</div><div class="pts">+${g.points} pts</div></div>`).join('')}
  `;
  $('bot-modal').classList.remove('hidden');
}
function closeModal() { $('bot-modal').classList.add('hidden'); }

// ---------- Événements ----------
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
$('user-chip').addEventListener('click', () => showView('profile'));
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
  if (isNaN(placement) || placement < 1 || placement > 100) { toast('⚠️ Placement entre 1 et 100 !'); return; }
  if (isNaN(kills) || kills < 0 || kills > 30) { toast('⚠️ Kills entre 0 et 30 !'); return; }
  const pts = gamePoints(placement, kills);
  games.push({ id: Date.now() + Math.random(), date: new Date().toISOString(), placement, kills, points: pts });
  saveGames(games);
  renderAll();
  toast(`✅ Game enregistrée : +${pts} pts !`);
  $('input-kills').value = 0; updatePreview();
});

$('lb-search').addEventListener('input', () => {
  const { entries, playerRank } = buildLeaderboard();
  renderLeaderboard(entries, playerRank);
});

// Clics sur joueurs (podium + tableau) — délégation
document.addEventListener('click', e => {
  const row = e.target.closest('[data-player]');
  if (row) { openPlayer(row.dataset.player); return; }
  const del = e.target.closest('[data-delete]');
  if (del) {
    games = games.filter(g => String(g.id) !== del.dataset.delete);
    saveGames(games); renderAll(); toast('🗑️ Game supprimée.');
    return;
  }
  const frame = e.target.closest('[data-frame]');
  if (frame) {
    if (frame.dataset.unlocked !== 'true') { toast('🔒 Cadre pas encore débloqué ! Monte de division.'); return; }
    profile.frame = frame.dataset.frame; saveProfile(profile); renderAll();
    toast('🖼️ Cadre équipé !');
  }
});

$('modal-close').addEventListener('click', closeModal);
$('bot-modal').addEventListener('click', e => { if (e.target === $('bot-modal')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

$('pseudo-form').addEventListener('submit', e => {
  e.preventDefault();
  const pseudo = $('input-pseudo').value.trim();
  if (!pseudo) { toast('⚠️ Pseudo vide !'); return; }
  profile.pseudo = pseudo; saveProfile(profile); renderAll();
  toast('✅ Pseudo mis à jour !');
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
  saveGames(games); renderAll(); toast('🎲 5 games de démo ajoutées !');
});

// ---------- Init ----------
renderAll();
