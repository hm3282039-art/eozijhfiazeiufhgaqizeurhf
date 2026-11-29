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

/* ---------- Stockage local ---------- */
const LS_GAMES = 'scrimrank_games_v1';
const LS_PROFILE = 'scrimrank_profile_v1';
function loadGames() {
  try { return JSON.parse(localStorage.getItem(LS_GAMES)) || []; } catch (e) { return []; }
}
function saveGames(gs) { localStorage.setItem(LS_GAMES, JSON.stringify(gs)); }
function loadProfile() {
  try { return JSON.parse(localStorage.getItem(LS_PROFILE)) || { pseudo: 'Joueur', frame: 'frame-bronze' }; }
  catch (e) { return { pseudo: 'Joueur', frame: 'frame-bronze' }; }
}
function saveProfile(p) { localStorage.setItem(LS_PROFILE, JSON.stringify(p)); }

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
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- Rendu global ---------- */
function renderAll() {
  const { entries, playerRank } = buildLeaderboard();
  const s = computeStats(games);
  const division = getDivision(s.totalPoints);
  const next = getNextDivision(s.totalPoints);

  $('chip-name').textContent = profile.pseudo;
  $('chip-points').textContent = fmtNum(s.totalPoints);
  $('chip-division').textContent = division.name;
  $('chip-avatar-wrap').innerHTML = framedAvatar({ name: profile.pseudo, frame: profile.frame, isBot: false }, 'sm');

  $('hero-name').textContent = profile.pseudo;
  $('hero-rank').textContent = fmtNum(playerRank);
  $('hero-points').textContent = fmtNum(s.totalPoints);
  $('hero-division').textContent = division.icon + ' ' + division.name;
  if (next) {
    const pct = Math.min(100, ((s.totalPoints - division.min) / (next.min - division.min)) * 100);
    $('division-progress').style.width = pct + '%';
    $('division-progress-label').textContent = `Plus que ${fmtNum(next.min - s.totalPoints)} pts pour ${next.name} ${next.icon}`;
  } else {
    $('division-progress').style.width = '100%';
    $('division-progress-label').textContent = '🌌 Division maximale atteinte : Unreal !';
  }

  $('stat-games').textContent = fmtNum(s.count);
  $('stat-top1').textContent = fmtNum(s.top1);
  $('stat-top10').textContent = fmtNum(s.top10);
  $('stat-kills').textContent = fmtNum(s.totalKills);
  $('stat-avg-place').textContent = s.avgPlacement !== null ? s.avgPlacement.toFixed(1) : '—';
  $('stat-avg-kills').textContent = s.avgKills !== null ? s.avgKills.toFixed(1) : '—';
  $('stat-winrate').textContent = s.winRate !== null ? s.winRate.toFixed(1) + '%' : '—';
  $('stat-points').textContent = fmtNum(s.totalPoints);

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
  $('profile-points').textContent = fmtNum(s.totalPoints);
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
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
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
  if (isNaN(placement) || placement < 1 || placement > 100) { toast('⚠️ Placement entre 1 et 100 !'); return; }
  if (isNaN(kills) || kills < 0 || kills > 30) { toast('⚠️ Kills entre 0 et 30 !'); return; }
  const pts = gamePoints(placement, kills);
  games.push({ id: Date.now() + Math.random(), date: new Date().toISOString(), placement, kills, points: pts });
  saveGames(games);
  renderAll();
  toast(`✅ Game enregistrée : +${pts} pts !`);
  $('input-kills').value = 0; updatePreview();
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
    if (frame.dataset.unlocked !== 'true') { toast('🔒 Cadre pas encore débloqué ! Monte de division.'); return; }
    profile.frame = frame.dataset.frame; saveProfile(profile); renderAll();
    toast('🖼️ Cadre équipé !');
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

/* ---------- Init ---------- */
renderAll();
console.log(`ScrimRank prêt — ${fmtNum(BOTS.length)} bots classés 🤖`);
