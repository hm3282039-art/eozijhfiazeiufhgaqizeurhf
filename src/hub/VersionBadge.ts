import { GAME_VERSION, GITHACK_URL } from '../core/version';

export function renderVersionBadgeHtml(): string {
  return `
    <div class="version-badge" data-version-badge>
      <button type="button" class="version-badge-btn" data-version-toggle title="Feuille de route des MAJ">
        <span class="vb-dot"></span>
        <span class="vb-label">v${GAME_VERSION.shortCommit}</span>
        <span class="vb-hint">MAJ</span>
      </button>
      <div class="version-popover is-hidden" data-version-popover>
        <div class="version-popover-title">FEUILLE DE ROUTE · 1-100 FAIT ✅</div>
        <div class="version-popover-sub">Build ${GAME_VERSION.commit} · ${GAME_VERSION.date} · <a href="${GITHACK_URL}" target="_blank" rel="noopener">githack</a> · cache: <b>?v=${GAME_VERSION.shortCommit}</b></div>
        <div class="version-lots">
          ${GAME_VERSION.lots.map(l => `
            <div class="version-lot is-${l.status}">
              <span class="vl-check">${l.status==='done'?'✅':'⏳'}</span>
              <span class="vl-range">${l.range}</span>
              <span class="vl-title">${l.title}</span>
              <span class="vl-commit">${l.commit}</span>
            </div>
          `).join('')}
        </div>
        <div class="version-next">Prochain : ${GAME_VERSION.next}</div>
        <div class="version-tip">Si tu ne vois pas les effets, fais <b>Ctrl+F5</b> ou ouvre en navigation privée avec <code>?v=${GAME_VERSION.shortCommit}</code></div>
      </div>
    </div>
  `;
}

export function bindVersionBadge(root: HTMLElement): () => void {
  const badge = root.querySelector<HTMLElement>('[data-version-badge]');
  const btn = root.querySelector<HTMLButtonElement>('[data-version-toggle]');
  const pop = root.querySelector<HTMLElement>('[data-version-popover]');
  if (!badge || !btn || !pop) return () => {};
  const close = () => { pop.classList.add('is-hidden'); badge.classList.remove('is-open'); btn.setAttribute('aria-expanded','false'); };
  const open = () => { pop.classList.remove('is-hidden'); badge.classList.add('is-open'); btn.setAttribute('aria-expanded','true'); };
  const onToggle = (e:Event)=>{ e.stopPropagation(); if(pop.classList.contains('is-hidden')) open(); else close(); };
  const onDoc = ()=> close();
  btn.addEventListener('click', onToggle);
  document.addEventListener('click', onDoc);
  return ()=>{ btn.removeEventListener('click', onToggle); document.removeEventListener('click', onDoc); };
}
