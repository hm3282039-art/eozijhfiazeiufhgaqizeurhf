import type { ScreenController, ScreenRoute } from '../../core/types';

export class SummonScreen implements ScreenController {
  private readonly navigate: (next: ScreenRoute) => void;
  private rootEl: HTMLElement | null = null;
  private readonly onKeyDownBound: (ev: KeyboardEvent) => void;
  constructor(navigate: (next: ScreenRoute) => void) {
    this.navigate = navigate;
    this.onKeyDownBound = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        this.navigate({ name: 'hub' });
      }
    };
  }
  public mount(container: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'screen-shell summon-screen';
    el.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;background:#050610;color:#fff8ea;min-height:100vh;text-align:center;padding:40px;';
    el.innerHTML = `
      <div style="font-family:Cinzel,serif;font-weight:900;letter-spacing:0.16em;font-size:1.6rem;color:#ffdf76">INVOCATION</div>
      <div style="font-family:Inter,sans-serif;font-size:1rem;color:rgba(255,248,234,0.72);max-width:40ch">En reconstruction totale — le portail est purgé. On recommence de 0 avec de vrais assets.</div>
      <button type="button" data-role="back" style="margin-top:12px;padding:12px 22px;border-radius:999px;border:1.5px solid rgba(240,193,75,0.22);background:#12162e;color:#ffdf76;font-family:Cinzel,serif;font-weight:900;cursor:pointer">← RETOUR CITÉ</button>
    `;
    container.replaceChildren(el);
    this.rootEl = el;
    el.querySelector('[data-role="back"]')?.addEventListener('click', () => this.navigate({ name: 'hub' }));
    window.addEventListener('keydown', this.onKeyDownBound);
  }
  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.rootEl = null;
  }
}
