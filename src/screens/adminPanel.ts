import { CHAPTERS } from '../data/campaignData';
import { HEROES } from '../data/heroesData';
import { playerStore } from '../core/store';
import { sfx } from '../core/sfx';

/** Petit panneau ADMIN demandé pour tester librement la progression et l’équilibrage. */
export function renderAdminButtonHtml(): string {
  return `<button type="button" class="hub-admin-btn" data-admin-open title="Outils de test">ADMIN · TEST</button>`;
}

function statusHtml(): string {
  const save = playerStore.snapshot;
  const cleared = CHAPTERS.reduce(
    (sum, chapter) => sum + chapter.stages.filter((stage) => save.clearedStages.includes(stage.id)).length,
    0,
  );
  const total = CHAPTERS.reduce((sum, chapter) => sum + chapter.stages.length, 0);
  const levels = HEROES.map((hero) => save.heroLevels[hero.id] ?? 1);
  const minLevel = Math.min(...levels);
  const maxLevel = Math.max(...levels);
  return `
    <div class="admin-status">
      <span><b>${save.gold.toLocaleString('fr-FR')}</b> OR</span>
      <span><b>${save.astralShards.toLocaleString('fr-FR')}</b> ✦</span>
      <span><b>${save.unlockedHeroes.length}/${HEROES.length}</b> héros</span>
      <span><b>${cleared}/${total}</b> niveaux</span>
      <span>Niv. <b>${minLevel}–${maxLevel}</b></span>
    </div>
  `;
}

function panelHtml(): string {
  return `
    <section class="admin-panel rpg-panel" role="dialog" aria-modal="true" aria-label="Panneau de test administrateur">
      <header class="admin-head">
        <div>
          <span class="admin-kicker">OUTILS DE TEST · SAUVEGARDE LOCALE</span>
          <h2>ADMIN</h2>
        </div>
        <button type="button" class="admin-close" data-admin-close aria-label="Fermer">✕</button>
      </header>
      ${statusHtml()}
      <div class="admin-grid">
        <button type="button" class="admin-btn is-primary" data-admin="pack">
          <strong>PACK DE TEST</strong><span>Tout débloquer · héros niv. 60 · +100 000 OR · +5 000 ✦</span>
        </button>
        <button type="button" class="admin-btn" data-admin="gold10k"><strong>+10 000 OR</strong></button>
        <button type="button" class="admin-btn" data-admin="gold100k"><strong>+100 000 OR</strong></button>
        <button type="button" class="admin-btn" data-admin="shards1k"><strong>+1 000 ✦</strong></button>
        <button type="button" class="admin-btn" data-admin="shards10k"><strong>+10 000 ✦</strong></button>
        <button type="button" class="admin-btn" data-admin="heroes"><strong>DÉBLOQUER LES 7 HÉROS</strong></button>
        <button type="button" class="admin-btn" data-admin="campaign"><strong>DÉBLOQUER LES 30 CHAPITRES</strong><span>Toutes les étapes en 3★</span></button>
        <button type="button" class="admin-btn" data-admin="ulti"><strong>ULTIMES RANG 10</strong></button>
        <button type="button" class="admin-btn" data-admin="level20"><strong>HÉROS NIVEAU 20</strong></button>
        <button type="button" class="admin-btn" data-admin="level60"><strong>HÉROS NIVEAU 60</strong></button>
        <button type="button" class="admin-btn" data-admin="level100"><strong>HÉROS NIVEAU 100</strong></button>
        <button type="button" class="admin-btn is-danger" data-admin="reset"><strong>RÉINITIALISER LA SAUVEGARDE</strong><span>Repart d’une nouvelle partie</span></button>
      </div>
      <p class="admin-note">Ces actions modifient uniquement la sauvegarde locale du navigateur. Aucun mode de jeu supplémentaire n’est ajouté.</p>
    </section>
  `;
}

export function bindAdminPanel(root: HTMLElement): () => void {
  const openButton = root.querySelector<HTMLButtonElement>('[data-admin-open]');
  if (!openButton) return () => {};

  const overlay = document.createElement('div');
  overlay.className = 'admin-overlay is-hidden';
  root.appendChild(overlay);

  const close = () => {
    overlay.classList.add('is-hidden');
    overlay.innerHTML = '';
  };
  const open = () => {
    overlay.innerHTML = panelHtml();
    overlay.classList.remove('is-hidden');
  };
  const refresh = () => {
    if (!overlay.classList.contains('is-hidden')) overlay.innerHTML = panelHtml();
  };

  const onOpen = () => {
    sfx.playClick();
    open();
  };
  const onClick = (ev: Event) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    if (target === overlay || target.closest('[data-admin-close]')) {
      sfx.playBack();
      close();
      return;
    }
    const button = target.closest<HTMLButtonElement>('[data-admin]');
    if (!button) return;
    const action = button.dataset.admin;
    if (action === 'reset') {
      if (!window.confirm('Effacer la sauvegarde locale et recommencer ?')) return;
      playerStore.adminResetSave();
    } else if (action === 'pack') playerStore.adminUnlockEverything(60);
    else if (action === 'gold10k') playerStore.adminGrantResources(10_000, 0);
    else if (action === 'gold100k') playerStore.adminGrantResources(100_000, 0);
    else if (action === 'shards1k') playerStore.adminGrantResources(0, 1_000);
    else if (action === 'shards10k') playerStore.adminGrantResources(0, 10_000);
    else if (action === 'heroes') playerStore.adminUnlockAllHeroes();
    else if (action === 'campaign') playerStore.adminUnlockCampaign();
    else if (action === 'ulti') playerStore.adminMaxUltimates();
    else if (action === 'level20') playerStore.adminSetAllHeroLevels(20);
    else if (action === 'level60') playerStore.adminSetAllHeroLevels(60);
    else if (action === 'level100') playerStore.adminSetAllHeroLevels(100);
    else return;
    sfx.playChestClaim();
    refresh();
  };
  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || overlay.classList.contains('is-hidden')) return;
    ev.preventDefault();
    close();
  };

  openButton.addEventListener('click', onOpen);
  overlay.addEventListener('click', onClick);
  window.addEventListener('keydown', onKeyDown, true);
  const unsubscribe = playerStore.subscribe(refresh);

  return () => {
    openButton.removeEventListener('click', onOpen);
    overlay.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKeyDown, true);
    unsubscribe();
    overlay.remove();
  };
}
