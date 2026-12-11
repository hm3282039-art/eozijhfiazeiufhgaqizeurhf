import type { HeroId, HeroRarity } from '../../core/types';
import { FEATURE_FLAGS, MAX_SQUAD_SIZE } from '../../core/featureFlags';
import { CHAPTERS } from '../../data/campaignData';
import { EQUIPMENT_CATALOG } from '../../data/equipmentCatalog';
import { EQUIPMENT_SETS } from '../../data/equipmentSets';
import {
  FAMILIARS,
  HERO_BASE_ADVANCED_STATS,
  HERO_PASSIVES,
  HERO_BASE_RARITY,
  HERO_RARITY_META,
  HERO_SKINS,
  HERO_SPECS,
  MAX_AWAKENING_R,
  MAX_AWAKENING_SR,
  MAX_AWAKENING_SSR,
  MAX_AWAKENING_TOTAL,
  MAX_AWAKENING_UR,
  SPEC_UNLOCK_LEVEL,
} from '../../data/heroProgressionData';
import { HEROES, HERO_MAP } from '../../data/heroesData';
import { CHAPTER_STAR_CHESTS, PROGRESSION_QUESTS } from '../../data/questsAndRewardsData';
import {
  SUMMON_COST_SHARDS_SINGLE,
  SUMMON_COST_SHARDS_TEN,
  SUMMON_PITY_SSR,
  SUMMON_PITY_UR,
  SUMMON_POOL,
  SUMMON_RARITY_RATES,
  type SummonMultiResult,
} from '../../data/summonData';
import {
  WORLD_BOT_COUNT,
  getWorldLeaderboardWindow,
  getWorldTop,
  type WorldRankEntry,
  type WorldStanding,
} from '../../data/worldRankingData';
import { MAX_ULTI_LEVEL } from '../../data/ultiScaling';
import { MAX_GEAR_LEVEL } from '../../data/equipmentData';

function fmt(n: number): string {
  return Math.round(n).toLocaleString('fr-FR');
}

function rarityBadge(r: HeroRarity, cls = ''): string {
  const meta = HERO_RARITY_META[r];
  return `<span class="hero-rarity-badge is-${r} ${cls}" style="--rar-color:${meta.color}">${meta.short}</span>`;
}

// ══════════════════════════════════════════════════════════════════════════════
// SUMMON / INVOCATION
// ══════════════════════════════════════════════════════════════════════════════

export interface SummonView {
  shards: number;
  pity: number;
  pityUr: number;
  totalSummons: number;
  unlockedHeroes: HeroId[];
}

export function renderSummonModalHtml(view: SummonView, embedded = false): string {
  const rates = SUMMON_RARITY_RATES.map(
    (r) => `
      <div class="sum-rate" style="--rar-color:${r.color}">
        <strong>${r.short}</strong>
        <span>${r.rate}%</span>
      </div>
    `,
  ).join('');

  const pool = SUMMON_RARITY_RATES.map((r) => {
    const ids = new Set(SUMMON_POOL.filter((p) => p.rarity === r.id).map((p) => p.heroId));
    const heroes = HEROES.filter((h) => ids.has(h.id));
    const cards = heroes
      .map((h) => {
        const isNewHero = h.id === 'nael' || h.id === 'thera';
        const owned = view.unlockedHeroes.includes(h.id);
        return `
          <div class="sum-pool-card${owned ? ' is-owned' : ''}" style="--h-accent:${h.accent}">
            <img src="${h.image}" alt="${h.name}" draggable="false" />
            ${rarityBadge(r.id, 'is-xxs')}
            <strong>${h.name}</strong>
            <small>${h.role}</small>
            ${isNewHero ? '<em>NOUVEAU</em>' : ''}
          </div>
        `;
      })
      .join('');
    return `
      <div class="sum-pool-row">
        <div class="sum-pool-title" style="--rar-color:${r.color}">${r.short} <span>${r.rate}%</span></div>
        <div class="sum-pool-grid">${cards}</div>
      </div>
    `;
  }).join('');

  return `
    <div class="sum-modal${embedded ? ' is-embedded' : ''}">
      <div class="sum-head">
        <div>
          <span class="sum-kicker">PORTAIL D’INVOCATION</span>
          <h2>LE SOLEIL FENDU</h2>
          <p>7 héros à collectionner · Taux UR 2% · Pity SSR ${SUMMON_PITY_SSR} / UR ${SUMMON_PITY_UR}</p>
        </div>
        ${embedded ? '' : '<button type="button" class="rpg-back-btn" data-sum-close>✕ FERMER</button>'}
      </div>
      <div class="sum-rates">${rates}</div>
      <div class="sum-pity">
        <div><span>Pity SSR+</span><strong>${view.pity}/${SUMMON_PITY_SSR}</strong><i><b style="width:${(view.pity / SUMMON_PITY_SSR) * 100}%"></b></i></div>
        <div><span>Pity UR</span><strong>${view.pityUr}/${SUMMON_PITY_UR}</strong><i><b style="width:${(view.pityUr / SUMMON_PITY_UR) * 100}%"></b></i></div>
        <div class="sum-wallet"><span>✦ ${fmt(view.shards)}</span><small>${fmt(view.totalSummons)} invocations</small></div>
      </div>
      <div class="sum-actions">
        <button type="button" class="sum-btn" data-summon="1" ${view.shards < SUMMON_COST_SHARDS_SINGLE ? 'disabled' : ''}>
          <strong>INVOCATION ×1</strong><span>✦ ${SUMMON_COST_SHARDS_SINGLE}</span>
        </button>
        <button type="button" class="sum-btn is-ten" data-summon="10" ${view.shards < SUMMON_COST_SHARDS_TEN ? 'disabled' : ''}>
          <strong>INVOCATION ×10</strong><span>✦ ${SUMMON_COST_SHARDS_TEN} · SSR garanti</span>
        </button>
      </div>
      <p class="sum-note">✦ Première ×10 : Théra UR · Les doublons rapportent de l’Or et des Éclats Astraux.</p>
      <div class="sum-result" data-sum-result></div>
      <details class="sum-pool" open>
        <summary>VOIR LE DÉTAIL DU POOL</summary>
        ${pool}
      </details>
    </div>
  `;
}

export function renderSummonResultsHtml(result: SummonMultiResult): string {
  const cards = result.pulls
    .map((p, idx) => {
      const hero = HERO_MAP[p.heroId];
      const r = SUMMON_RARITY_RATES.find((x) => x.id === p.rarity) ?? SUMMON_RARITY_RATES[0];
      return `
        <div class="sum-card is-${p.rarity}" style="--rar-color:${r.color};--h-accent:${hero.accent};animation-delay:${idx * 55}ms">
          <div class="sum-card-rays" aria-hidden="true"></div>
          ${rarityBadge(p.rarity, 'is-sm')}
          <img src="${hero.image}" alt="${hero.name}" draggable="false" />
          <strong>${hero.name}</strong>
          <small>${hero.title}</small>
          ${p.isNew ? '<em>✦ NOUVEAU HÉROS</em>' : `<span class="sum-dup">DOUBLON · +${p.duplicateShards} ✦ · +${p.duplicateGold} OR</span>`}
        </div>
      `;
    })
    .join('');
  return `
    <div class="sum-result-head">
      <strong>RÉSULTAT</strong>
      <span>${result.newHeroes.length > 0 ? `${result.newHeroes.length} NOUVEAU${result.newHeroes.length > 1 ? 'X' : ''}` : 'AUCUN NOUVEAU'} · +${fmt(result.totalShardsGained)} ✦ · +${fmt(result.totalGoldGained)} OR</span>
    </div>
    <div class="sum-grid">${cards}</div>
  `;
}

// ══════════════════════════════════════════════════════════════════════════════
// WORLD POWER RANKING — 5000 bots
// ══════════════════════════════════════════════════════════════════════════════

export interface RankingView {
  playerName: string;
  entries: WorldRankEntry[];
  standing: WorldStanding;
  top: readonly WorldRankEntry[];
}

export function buildRankingView(playerName: string, playerPower: number): RankingView {
  const { entries, standing } = getWorldLeaderboardWindow(playerPower, playerName, 22);
  return { playerName, entries, standing, top: getWorldTop(5) };
}

function rankRow(entry: WorldRankEntry): string {
  const hero = HERO_MAP[entry.avatarHeroId];
  const rankCls = entry.rank === 1 ? ' is-first' : entry.rank === 2 ? ' is-second' : entry.rank === 3 ? ' is-third' : '';
  return `
    <div class="wr-row${entry.isPlayer ? ' is-player' : ''}${rankCls}" style="--h-accent:${entry.accent}">
      <span class="wr-rank">${entry.rank <= 3 ? ['👑', '🥈', '🥉'][entry.rank - 1] : `#${entry.rank}`}</span>
      <span class="wr-avatar"><img src="${hero.image}" alt="" draggable="false" /></span>
      <span class="wr-name"><strong>${entry.name}</strong><small>${entry.title} · ${entry.guild}</small></span>
      <span class="wr-power">⚡ ${fmt(entry.power)}</span>
    </div>
  `;
}

export function renderWorldRankingModalHtml(view: RankingView): string {
  const { standing } = view;
  const topRows = view.top.map((e) => rankRow(e)).join('');
  const rows = view.entries.map((e) => rankRow(e)).join('');
  return `
    <div class="wr-modal">
      <div class="wr-head">
        <div>
          <span class="sum-kicker">CLASSEMENT MONDIAL · ${fmt(standing.totalPlayers)} JOUEURS</span>
          <h2>PUISSANCE ABSOLUE</h2>
        </div>
        <button type="button" class="rpg-back-btn" data-wr-close>✕ FERMER</button>
      </div>
      <div class="wr-me" style="--league-color:${standing.leagueColor}">
        <div class="wr-me-rank"><strong>#${standing.rank}</strong><span>${standing.league}</span></div>
        <div class="wr-me-power"><span>TON ESCADRON</span><b>⚡ ${fmt(standing.power)}</b><small>Top ${standing.topPercent.toFixed(standing.topPercent < 1 ? 2 : 1)}% · ${fmt(WORLD_BOT_COUNT)} bots simulés</small></div>
        <button type="button" class="wr-rename" data-wr-rename>✎ ${view.playerName}</button>
        ${standing.nextRival ? `<div class="wr-next"><span>Prochain rang</span><strong>${standing.nextRival.name}</strong><b>${fmt(standing.powerToNext)} ⚡ à rattraper</b></div>` : '<div class="wr-next"><strong>👑 RANG 1 MONDIAL</strong></div>'}
      </div>
      <div class="wr-columns">
        <div class="wr-col"><h3>🏆 TOP 5 MONDIAL</h3>${topRows}</div>
        <div class="wr-col"><h3>📍 TON CLASSEMENT · ${fmt(standing.rank)} / ${fmt(standing.totalPlayers)}</h3>${rows}</div>
      </div>
    </div>
  `;
}

// ══════════════════════════════════════════════════════════════════════════════
// COMPLETE IN-GAME CODEX / FICHE
// ══════════════════════════════════════════════════════════════════════════════

function renderCodexHeroes(): string {
  return HEROES.map((h) => {
    const baseRar = HERO_BASE_RARITY[h.id];
    const meta = HERO_RARITY_META[baseRar];
    const passive = HERO_PASSIVES[h.id];
    const adv = HERO_BASE_ADVANCED_STATS[h.id];
    const specs = HERO_SPECS[h.id]
      .map((s) => `<li><b>${s.icon} ${s.name}</b> (${s.tag}) — ${s.summary}<br/><small>${s.combatEffect}</small></li>`)
      .join('');
    const skins = HERO_SKINS[h.id]
      .map((s) => `<span class="cx-chip" style="--h-accent:${s.accent}">${s.name}${s.goldCost > 0 ? ` · ${s.goldCost} OR` : ''}</span>`)
      .join('');
    return `
      <article class="cx-hero" style="--h-accent:${h.accent}">
        <div class="cx-hero-art"><img src="${h.image}" alt="${h.name}" draggable="false" />${rarityBadge(baseRar, 'is-sm')}</div>
        <div class="cx-hero-body">
          <header><h3>${h.name}</h3><span>${h.title}</span></header>
          <p class="cx-role">${h.role} · ${h.realmLabel} · Ultime [${h.hotkey}]</p>
          <p>${h.lore}</p>
          <div class="cx-stats">
            <span>PV <b>${fmt(h.baseHp)}</b></span><span>ATK <b>${fmt(h.baseAtk)}</b></span><span>DÉF <b>${fmt(h.baseDef)}</b></span>
            <span>CRIT <b>${Math.round(h.critChance * 100)}%</b></span><span>VIT <b>${h.atkInterval.toFixed(2)}s</b></span>
          </div>
          <p class="cx-line"><b>Passif · ${passive.icon} ${passive.name} :</b> ${passive.desc}</p>
          <p class="cx-line"><b>Ultime · ${h.ultiName} :</b> ${h.ultiDesc}</p>
          <p class="cx-line"><b>Stats avancées :</b> Dég. CRIT ${adv.critDmgPct}% · Vol de vie ${adv.lifestealPct}% · Ténacité ${adv.tenacityPct}% · Gain énergie ${adv.energyGainPct}% · Pén. ${adv.armorPenPct}%</p>
          <ul class="cx-specs">${specs}</ul>
          <div class="cx-skins"><b>Skins :</b> ${skins}</div>
          <p class="cx-cap">Rareté de collection : <b style="color:${meta.color}">${meta.label}</b>${FEATURE_FLAGS.awakening ? ` · ${meta.maxLabel}` : ''}</p>
        </div>
      </article>
    `;
  }).join('');
}

function renderCodexGear(): string {
  return Object.values(EQUIPMENT_SETS)
    .map((set) => {
      const pieces = EQUIPMENT_CATALOG.filter((it) => it.setId === set.id);
      if (pieces.length === 0) return '';
      const rows = pieces
        .map(
          (it) => `
            <li><span class="cx-gear-slot">${it.slot.toUpperCase()}</span> <b>${it.name}</b> <small>${it.rarity}</small>
              <span class="cx-gear-stats">ATK ${it.baseStats.atk ?? 0} · PV ${it.baseStats.hp ?? 0} · DÉF ${it.baseStats.def ?? 0} · CRIT ${it.baseStats.critPct ?? 0}%</span>
              <em>${it.lore}</em>
            </li>
          `,
        )
        .join('');
      return `
        <article class="cx-set" style="--h-accent:${set.accent}">
          <h3>${set.name}</h3>
          <p><b>2 pièces :</b> ${set.bonus2.label} · <b>4 pièces :</b> ${set.bonus4.label}</p>
          <ul>${rows}</ul>
        </article>
      `;
    })
    .join('');
}

function renderCodexCampaign(): string {
  return CHAPTERS.map((ch) => {
    const stages = ch.stages
      .map((st) => `<li><b>${st.id}</b> ${st.name}${st.isBoss ? ' 👑' : st.isElite ? ' ★' : ''} <small>Recommandé ${st.recommendedPower} · ${st.waves.length} vague${st.waves.length > 1 ? 's' : ''}</small></li>`)
      .join('');
    return `
      <article class="cx-chapter">
        <h3>CHAPITRE ${ch.number} — ${ch.name}</h3>
        <p>${ch.subtitle ?? ''} · Royaume ${ch.realm}</p>
        <ul class="cx-stages">${stages}</ul>
      </article>
    `;
  }).join('');
}

function renderCodexSystems(): string {
  const visibleQuests = PROGRESSION_QUESTS.filter(
    (q) =>
      (FEATURE_FLAGS.equipment || q.id !== 'q_forge_1') &&
      (FEATURE_FLAGS.awakening || q.id !== 'q_awk_3'),
  );
  const quests = visibleQuests.map(
    (q) => `<li><b>${q.icon} ${q.title}</b> — ${q.desc} <small>+${q.rewardGold} OR · +${q.rewardShards} ✦${FEATURE_FLAGS.equipment && q.rewardGearId ? ' · Équipement' : ''}</small></li>`,
  ).join('');
  const chests = CHAPTER_STAR_CHESTS.map(
    (c) => `<li><b>${c.chapterId} · ${c.starsRequired}★</b> — ${c.label} <small>+${c.gold} OR · +${c.shards} ✦${FEATURE_FLAGS.equipment && c.gearId ? ' · Équipement' : ''}</small></li>`,
  ).join('');
  return `
    <div class="cx-system-grid">
      <article><h3>🌀 Invocation</h3><ul>
        <li>R 60% · SR 28% · SSR 10% · UR 2%</li>
        <li>Pity SSR+ à ${SUMMON_PITY_SSR} · Pity UR à ${SUMMON_PITY_UR}</li>
        <li>×1 = ${SUMMON_COST_SHARDS_SINGLE} ✦ · ×10 = ${SUMMON_COST_SHARDS_TEN} ✦ (SSR garanti)</li>
        <li>Première ×10 : UR garanti · Doublons = OR + Éclats</li>
      </ul></article>
      <article><h3>🏆 Classement mondial</h3><ul>
        <li>${fmt(WORLD_BOT_COUNT)} bots déterministes + toi</li>
        <li>Puissance = somme des ${MAX_SQUAD_SIZE} héros actifs</li>
        <li>6 ligues : Éclaireur → Légende du Soleil</li>
        <li>Rang calculé en direct après chaque amélioration</li>
      </ul></article>
      ${
        FEATURE_FLAGS.awakening
          ? `<article><h3>⭐ Éveil & Raretés</h3><ul>
              <li>R : max ${MAX_AWAKENING_R}/100 · SR : max ${MAX_AWAKENING_SR}/100 (3★ Rouge)</li>
              <li>SSR : max ${MAX_AWAKENING_SSR}/100 · UR : max ${MAX_AWAKENING_UR}/100</li>
              <li>MYTHIQUE : ${MAX_AWAKENING_TOTAL}/100 · Promotions R→SR→SSR→UR→MYTHIQUE</li>
              <li>Spécialisation à NV.${SPEC_UNLOCK_LEVEL} : 2 voies par héros</li>
            </ul></article>`
          : ''
      }
      <article><h3>⚔ Combat</h3><ul>
        <li>Escouade 1–${MAX_SQUAD_SIZE} héros · 5 slots tactiques</li>
        <li>Ultimes [1] à [7] · EX à 200% énergie (+45% puissance)</li>
        <li>Résonance : Duo à 2 Ultimes · Cataclysme à 3</li>
        <li>Pause [P] · Vitesse [V] · Auto [A] · Skins cosmétiques</li>
      </ul></article>
      ${
        FEATURE_FLAGS.equipment
          ? `<article><h3>🛡 Équipement</h3><ul>
              <li>${EQUIPMENT_CATALOG.length} pièces · 4 slots · ${Object.keys(EQUIPMENT_SETS).length} sets</li>
              <li>Raretés Commun → Mythique · Niveau max +${MAX_GEAR_LEVEL}</li>
              <li>Bonus de set à 2 et 4 pièces · Royaume matching</li>
            </ul></article>`
          : ''
      }
      <article><h3>📜 Progression</h3><ul>
        <li>${CHAPTERS.length} chapitres · ${CHAPTERS.reduce((s, c) => s + c.stages.length, 0)} niveaux</li>
        <li>Coffre AFK 12h · Coffre rapide quotidien</li>
        <li>${visibleQuests.length} quêtes · ${CHAPTER_STAR_CHESTS.length} coffres d’étoiles</li>
        <li>Ultime max NV.${MAX_ULTI_LEVEL}${FEATURE_FLAGS.familiars ? ' · 3 familiers' : ''} · 3 clés Blitz / régén.</li>
      </ul></article>
      ${
        FEATURE_FLAGS.familiars
          ? `<article><h3>🐾 Familiers</h3><ul>
              ${FAMILIARS.map((f) => `<li><b>${f.name}</b> — ${f.skillName} : ${f.skillDesc} <small>Toutes les ${f.cooldownSec}s</small></li>`).join('')}
            </ul></article>`
          : ''
      }
      <article><h3>🎁 Quêtes</h3><ul>${quests}</ul></article>
      <article><h3>⭐ Coffres d’étoiles</h3><ul>${chests}</ul></article>
    </div>
  `;
}

export function renderCodexModalHtml(): string {
  return `
    <div class="cx-modal">
      <div class="cx-head">
        <div>
          <span class="sum-kicker">FICHE OFFICIELLE · CODEX COMPLET</span>
          <h2>📖 TOUT LE JEU</h2>
          <p>${HEROES.length} héros${FEATURE_FLAGS.equipment ? ` · ${EQUIPMENT_CATALOG.length} équipements · ${Object.keys(EQUIPMENT_SETS).length} sets` : ''} · ${fmt(WORLD_BOT_COUNT)} bots · ${CHAPTERS.length} chapitres</p>
        </div>
        <button type="button" class="rpg-back-btn" data-cx-close>✕ FERMER</button>
      </div>
      <nav class="cx-tabs">
        <a href="#cx-heroes">HÉROS</a>${FEATURE_FLAGS.equipment ? '<a href="#cx-gear">ÉQUIPEMENTS</a>' : ''}<a href="#cx-campaign">CAMPAGNE</a><a href="#cx-systems">SYSTÈMES & QUÊTES</a>
      </nav>
      <section id="cx-heroes" class="cx-section"><h3>🦸 LES ${HEROES.length} HÉROS</h3>${renderCodexHeroes()}</section>
      ${FEATURE_FLAGS.equipment ? '<section id="cx-gear" class="cx-section"><h3>🛡 SETS & ÉQUIPEMENTS (${EQUIPMENT_CATALOG.length})</h3>${renderCodexGear()}</section>' : ''}
      <section id="cx-campaign" class="cx-section"><h3>🗺 CAMPAGNE</h3>${renderCodexCampaign()}</section>
      <section id="cx-systems" class="cx-section"><h3>⚙ SYSTÈMES, QUÊTES & RÉCOMPENSES</h3>${renderCodexSystems()}</section>
    </div>
  `;
}