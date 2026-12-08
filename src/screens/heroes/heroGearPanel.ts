import type {
  EquipmentDefinition,
  EquipmentRarity,
  EquipmentSlot,
  HeroId,
  OwnedEquipment,
} from '../../core/types';
import { HERO_MAP } from '../../data/heroesData';
import {
  ASTRAL_CHEST_COST,
  EQUIPMENT_MAP,
  EQUIPMENT_SETS,
  EQUIPMENT_SLOTS,
  GOLD_CHEST_COST,
  MAX_GEAR_LEVEL,
  RARITY_META,
  RARITY_ORDER,
  computeGearStats,
  formatRealmLabel,
  getGearSellValue,
  getGearUpgradeCost,
} from '../../data/equipmentData';
import { renderEquipmentIcon } from '../../data/equipmentIcons';
import { playerStore } from '../../core/store';

export interface ChestRevealState {
  uid: string;
  def: EquipmentDefinition;
}

function formatStatChips(
  stats: { hp: number; atk: number; def: number; critPct: number; speed: number },
  nextStats?: { hp: number; atk: number; def: number; critPct: number; speed: number } | null,
): string {
  const entries: Array<{ label: string; val: number; next?: number; suffix?: string }> = [
    { label: 'PV', val: stats.hp, next: nextStats?.hp },
    { label: 'ATK', val: stats.atk, next: nextStats?.atk },
    { label: 'DÉF', val: stats.def, next: nextStats?.def },
    { label: 'CRIT', val: stats.critPct, next: nextStats?.critPct, suffix: '%' },
    { label: 'VIT', val: stats.speed, next: nextStats?.speed },
  ];
  return entries
    .filter((e) => e.val > 0 || (e.next && e.next > 0))
    .map((e) => {
      const sfx = e.suffix ?? '';
      const delta = e.next !== undefined ? e.next - e.val : 0;
      return `
        <span class="gear-stat-chip">
          <span class="gsc-lbl">${e.label}</span>
          <strong class="gsc-val">+${e.val}${sfx}</strong>
          ${delta > 0 ? `<em class="gsc-delta">+${delta}${sfx}</em>` : ''}
        </span>
      `;
    })
    .join('');
}

/** Renders the 4 interactive equipment slot frames flanking the standing hero sprite. */
export function renderStageGearSlots(
  heroId: HeroId,
  activeSlot: EquipmentSlot,
  inGearTab: boolean,
): { leftHtml: string; rightHtml: string } {
  const hero = HERO_MAP[heroId];

  const renderBtn = (slot: EquipmentSlot) => {
    const meta = EQUIPMENT_SLOTS.find((s) => s.slot === slot)!;
    const item = playerStore.getEquippedItem(heroId, slot);
    const def = item ? EQUIPMENT_MAP[item.defId] : null;
    const rar = def ? RARITY_META[def.rarity] : RARITY_META.common;
    const hasBetter = playerStore.hasBetterUnwornGear(heroId, slot);
    const affinity = def?.realm && def.realm === hero.realm;
    const selected = inGearTab && activeSlot === slot;

    return `
      <button
        type="button"
        class="stage-gear-slot${selected ? ' is-selected' : ''}${def ? ` rarity-${def.rarity}` : ' is-empty'}"
        data-gear-slot="${slot}"
        style="--g-color:${rar.color};--g-glow:${rar.glow};--g-bg:${rar.bg}"
        title="${def ? `${def.name}${item && item.level > 0 ? ` +${item.level}` : ''} (${rar.label})` : meta.label}"
      >
        <span class="sgs-icon">
          ${def ? renderEquipmentIcon(def.icon) : '<span class="sgs-plus">+</span>'}
        </span>
        ${item && item.level > 0 ? `<span class="sgs-lv">+${item.level}</span>` : ''}
        ${affinity ? `<span class="sgs-aff" title="Affinité ${hero.realmLabel} +15%">✦</span>` : ''}
        ${hasBetter ? `<span class="sgs-up" title="Meilleur équipement disponible">▲</span>` : ''}
        <span class="sgs-label">${meta.short}</span>
      </button>
    `;
  };

  return {
    leftHtml: renderBtn('weapon') + renderBtn('helm'),
    rightHtml: renderBtn('armor') + renderBtn('relic'),
  };
}

/** Renders the full "ÉQUIPEMENT" inspector tab: 4 slots, equipped forge, set bonus, chests & bag. */
export function renderGearInspectorHtml(
  heroId: HeroId,
  activeSlot: EquipmentSlot,
  rarityFilter: EquipmentRarity | 'all',
  lastChest: ChestRevealState | null,
): string {
  const hero = HERO_MAP[heroId];
  const save = playerStore.snapshot;
  const equipped = playerStore.getEquippedItem(heroId, activeSlot);
  const eqDef = equipped ? EQUIPMENT_MAP[equipped.defId] : null;
  const slotMeta = EQUIPMENT_SLOTS.find((s) => s.slot === activeSlot)!;
  const statsSummary = playerStore.getHeroStats(heroId);
  const hasAnyUpgrade = playerStore.heroHasAnyBetterGear(heroId);

  // Compact 4-slot tab strip inside the inspector
  const miniStrip = EQUIPMENT_SLOTS.map((s) => {
    const it = playerStore.getEquippedItem(heroId, s.slot);
    const d = it ? EQUIPMENT_MAP[it.defId] : null;
    const rar = d ? RARITY_META[d.rarity] : RARITY_META.common;
    const better = playerStore.hasBetterUnwornGear(heroId, s.slot);
    return `
      <button
        type="button"
        class="gear-mini-tab${s.slot === activeSlot ? ' is-active' : ''}${d ? ` rarity-${d.rarity}` : ''}"
        data-gear-slot="${s.slot}"
        style="--g-color:${rar.color}"
      >
        <span class="gmt-icon">${d ? renderEquipmentIcon(d.icon) : '+'}</span>
        <span class="gmt-txt">${s.short}</span>
        ${it && it.level > 0 ? `<span class="gmt-lv">+${it.level}</span>` : ''}
        ${better ? '<span class="gmt-dot"></span>' : ''}
      </button>
    `;
  }).join('');

  // Selected equipped item card + Forge button + Set info
  let focusHtml = '';
  if (equipped && eqDef) {
    const rar = RARITY_META[eqDef.rarity];
    const isMax = equipped.level >= MAX_GEAR_LEVEL;
    const cost = getGearUpgradeCost(eqDef.rarity, equipped.level);
    const canAfford = !isMax && save.gold >= cost;
    const curStats = computeGearStats(equipped, hero.realm);
    const nextStats = isMax ? null : computeGearStats(equipped, hero.realm, equipped.level + 1);
    const setSpec = eqDef.setId ? EQUIPMENT_SETS[eqDef.setId] : null;
    const setCount = eqDef.setId
      ? playerStore
          .getHeroEquippedList(heroId)
          .filter((x) => EQUIPMENT_MAP[x.defId]?.setId === eqDef.setId).length
      : 0;

    focusHtml = `
      <div class="gear-focus-card rarity-${eqDef.rarity}" style="--g-color:${rar.color};--g-glow:${rar.glow};--g-bg:${rar.bg}">
        <div class="gear-focus-top">
          <div class="gear-focus-icon rarity-${eqDef.rarity}">
            ${renderEquipmentIcon(eqDef.icon)}
            <span class="gfi-lv">+${equipped.level}</span>
          </div>
          <div class="gear-focus-info">
            <div class="gear-focus-badges">
              <span class="gear-rar-badge">${rar.label}</span>
              <span class="gear-realm-chip${curStats.affinityActive ? ' is-match' : ''}">
                ${curStats.affinityActive ? `✦ ${hero.realmLabel.toUpperCase()} +15%` : formatRealmLabel(eqDef.realm).toUpperCase()}
              </span>
            </div>
            <h3 class="gear-focus-name">${eqDef.name}</h3>
            <div class="gear-focus-sub">${slotMeta.label} · Forge ${equipped.level}/${MAX_GEAR_LEVEL}</div>
          </div>
        </div>

        <div class="gear-stat-row">
          ${formatStatChips(curStats, nextStats)}
        </div>

        ${
          setSpec
            ? `<div class="gear-set-box" style="--s-accent:${setSpec.accent}">
                <div class="gsb-title">
                  <span>PANOPLIE · ${setSpec.name.toUpperCase()}</span>
                  <strong>${setCount}/4</strong>
                </div>
                <div class="gsb-line${setCount >= 2 ? ' is-on' : ''}">(2) ${setSpec.bonus2.label}</div>
                <div class="gsb-line${setCount >= 4 ? ' is-on' : ''}">(4) ${setSpec.bonus4.label}</div>
              </div>`
            : ''
        }

        <div class="gear-focus-actions">
          <button
            type="button"
            class="rpg-cta-btn gear-forge-btn${canAfford ? ' is-affordable' : ''}${isMax ? ' is-max' : ''}"
            data-forge-uid="${equipped.uid}"
            ${!canAfford ? 'disabled' : ''}
          >
            <span class="rpg-cta-main">${isMax ? '✦ FORGE MAX' : `FORGER +${equipped.level + 1}`}</span>
            ${isMax ? '' : `<span class="rpg-cta-cost">${cost} OR</span>`}
          </button>
          <button
            type="button"
            class="gear-auto-btn${hasAnyUpgrade ? ' is-ready' : ''}"
            data-auto-equip="1"
            title="Équipe automatiquement les 4 meilleures pièces libres"
            ${!hasAnyUpgrade ? 'disabled' : ''}
          >
            AUTO
          </button>
        </div>
      </div>
    `;
  } else {
    focusHtml = `
      <div class="gear-empty-box">Aucun équipement dans l’emplacement ${slotMeta.label}.</div>
    `;
  }

  // Active sets pill bar if hero wears ≥1 set bonus
  const activeSetHtml =
    statsSummary.activeSets.length > 0
      ? `<div class="active-sets-bar">
          ${statsSummary.activeSets
            .map(
              (s) =>
                `<span class="asb-pill" style="--s-accent:${s.accent}" title="(2) ${s.bonus2Label} | (4) ${s.bonus4Label}">◆ ${s.name} ${s.count}/4</span>`,
            )
            .join('')}
        </div>`
      : '';

  // Forge Chests summon strip (Gold Chest & Astral Chest)
  const canGoldChest = save.gold >= GOLD_CHEST_COST;
  const canAstralChest = save.astralShards >= ASTRAL_CHEST_COST;

  let revealHtml = '';
  if (lastChest) {
    const rRar = RARITY_META[lastChest.def.rarity];
    const owned = playerStore.getItemByUid(lastChest.uid);
    const rStats = owned ? computeGearStats(owned, hero.realm) : null;
    const rSlotLabel = EQUIPMENT_SLOTS.find((s) => s.slot === lastChest.def.slot)?.short ?? '';
    const alreadyEquippedHere = playerStore.findItemOwner(lastChest.uid) === heroId;
    revealHtml = `
      <div class="chest-reveal-card rarity-${lastChest.def.rarity}" style="--g-color:${rRar.color};--g-glow:${rRar.glow};--g-bg:${rRar.bg}">
        <div class="crc-icon">${renderEquipmentIcon(lastChest.def.icon)}</div>
        <div class="crc-info">
          <div class="crc-kicker">✦ FORGÉ · ${rRar.label} · ${rSlotLabel}</div>
          <div class="crc-name">${lastChest.def.name}</div>
          ${rStats ? `<div class="crc-stats">${formatStatChips(rStats)}</div>` : ''}
        </div>
        ${
          owned && !alreadyEquippedHere
            ? `<button type="button" class="gbag-btn is-upgrade" data-equip-uid="${owned.uid}" data-jump-slot="${lastChest.def.slot}">ÉQUIPER</button>`
            : '<span class="gbag-equipped-tag">✓</span>'
        }
      </div>
    `;
  }

  const chestBoxHtml = `
    <div class="gear-chest-panel">
      <div class="gcp-head">
        <span>✦ FORGER UN NOUVEAU STUFF</span>
        <span class="gcp-rates" title="Coffre Or: Inh 44% · Rar 34% · Épi 16% · Lég 5% · Myt 1% | Coffre Astral: Rar 35% · Épi 40% · Lég 20% · Myt 5%">6 RARETÉS</span>
      </div>
      <div class="gcp-btns">
        <button type="button" class="gcp-btn is-gold${canGoldChest ? ' is-affordable' : ''}" data-open-chest="gold" ${!canGoldChest ? 'disabled' : ''} title="Inhabituel 44% · Rare 34% · Épique 16% · Légendaire 5% · Mythique 1%">
          <span class="gcp-title">COFFRE D’OR</span>
          <span class="gcp-sub">INH → MYT · <strong>${GOLD_CHEST_COST} OR</strong></span>
        </button>
        <button type="button" class="gcp-btn is-astral${canAstralChest ? ' is-affordable' : ''}" data-open-chest="astral" ${!canAstralChest ? 'disabled' : ''} title="Rare 35% · Épique 40% · Légendaire 20% · Mythique 5%">
          <span class="gcp-title">COFFRE ASTRAL</span>
          <span class="gcp-sub">RAR+ GARANTI · <strong>${ASTRAL_CHEST_COST} ✦</strong></span>
        </button>
      </div>
      ${revealHtml}
    </div>
  `;

  // Rarity filter pills
  const allInSlot = playerStore.getInventoryForSlot(activeSlot, heroId, 'all');
  const countsByRar = new Map<EquipmentRarity, number>();
  for (const it of allInSlot) {
    const r = EQUIPMENT_MAP[it.defId]?.rarity;
    if (r) countsByRar.set(r, (countsByRar.get(r) ?? 0) + 1);
  }

  const filterPills = [
    `<button type="button" class="rar-filter-pill${rarityFilter === 'all' ? ' is-active' : ''}" data-rar-filter="all">TOUS (${allInSlot.length})</button>`,
    ...RARITY_ORDER.map((r) => {
      const cnt = countsByRar.get(r) ?? 0;
      const meta = RARITY_META[r];
      return `<button type="button" class="rar-filter-pill${rarityFilter === r ? ' is-active' : ''}${cnt === 0 ? ' is-zero' : ''}" data-rar-filter="${r}" style="--rf-color:${meta.color}">${meta.short}${cnt > 0 ? ` ${cnt}` : ''}</button>`;
    }),
  ].join('');

  // Inventory list for this slot (filtered)
  const bagItems = playerStore.getInventoryForSlot(activeSlot, heroId, rarityFilter);
  const curScore = equipped ? computeGearStats(equipped, hero.realm).score : 0;
  const lowBulk = playerStore.countUnusedLowRarity();

  const bagRows = bagItems
    .map((item: OwnedEquipment) => {
      const def = EQUIPMENT_MAP[item.defId];
      if (!def) return '';
      const rar = RARITY_META[def.rarity];
      const owner = playerStore.findItemOwner(item.uid);
      const isHere = owner === heroId;
      const stats = computeGearStats(item, hero.realm);
      const diff = stats.score - curScore;
      const sellVal = getGearSellValue(item);

      let actionHtml = '';
      if (isHere) {
        actionHtml = `<span class="gbag-equipped-tag">ÉQUIPÉ</span>`;
      } else if (owner) {
        const ownerName = HERO_MAP[owner].name;
        actionHtml = `
          <button type="button" class="gbag-btn is-swap" data-equip-uid="${item.uid}" title="Échanger avec ${ownerName}">
            ÉCHANGER
          </button>
        `;
      } else {
        actionHtml = `
          <div class="gbag-btn-col">
            <button type="button" class="gbag-btn${diff > 0 ? ' is-upgrade' : ''}" data-equip-uid="${item.uid}">
              ÉQUIPER
            </button>
            <button type="button" class="gbag-sell-btn" data-sell-uid="${item.uid}" title="Vendre pour ${sellVal} OR">
              +${sellVal} OR
            </button>
          </div>
        `;
      }

      return `
        <div class="gbag-row${isHere ? ' is-current' : ''} rarity-${def.rarity}" style="--g-color:${rar.color};--g-bg:${rar.bg}">
          <div class="gbag-icon">
            ${renderEquipmentIcon(def.icon)}
            ${item.level > 0 ? `<span class="gbag-lv">+${item.level}</span>` : ''}
          </div>
          <div class="gbag-meta">
            <div class="gbag-name-line">
              <span class="gbag-rar-dot" title="${rar.label}"></span>
              <span class="gbag-name">${def.name}</span>
              ${!isHere && diff !== 0 ? `<span class="gbag-diff ${diff > 0 ? 'is-pos' : 'is-neg'}">${diff > 0 ? `+${diff}` : diff}</span>` : ''}
            </div>
            <div class="gbag-stats-line">
              ${formatStatChips(stats)}
            </div>
            <div class="gbag-sub-line">
              <span class="gbag-rar-lbl">${rar.label}</span>
              ${def.setId ? `<span class="gbag-set-tag">· ${EQUIPMENT_SETS[def.setId].name}</span>` : ''}
              ${owner && !isHere ? `<span class="gbag-owner">· ${HERO_MAP[owner].name}</span>` : ''}
            </div>
          </div>
          <div class="gbag-act">${actionHtml}</div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="gear-mini-strip">${miniStrip}</div>
    ${activeSetHtml}
    ${focusHtml}
    ${chestBoxHtml}
    <div class="gear-bag-head">
      <span>SAC · ${slotMeta.label.toUpperCase()} (${bagItems.length})</span>
      ${
        lowBulk.count > 0
          ? `<button type="button" class="gear-bulk-sell" data-sell-low="1" title="Vendre toutes les pièces libres Commun & Inhabituel">VENDRE COM/INH (+${lowBulk.totalGold} OR)</button>`
          : `<span class="gear-bag-hint">Total sac : ${save.inventory.length}</span>`
      }
    </div>
    <div class="rar-filter-bar">${filterPills}</div>
    <div class="gear-bag-list">
      ${bagRows || '<div class="gear-empty-box">Aucune pièce de cette rareté pour cet emplacement.</div>'}
    </div>
  `;
}
