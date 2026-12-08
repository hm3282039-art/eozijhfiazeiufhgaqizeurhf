import type { ScreenController, ScreenRoute } from './types';

export type RouteFactory = (route: ScreenRoute, navigate: (next: ScreenRoute) => void) => ScreenController;

/** Crisp pixel-art astrolabe ring SVG for the 220ms screen transition (#050). */
function buildAstrolabeTransitionMarkup(): string {
  return `
    <div class="astro-veil-core">
      <svg class="astro-ring astro-ring--outer" viewBox="0 0 64 64" width="128" height="128" shape-rendering="crispEdges" aria-hidden="true">
        <path fill="#f5c762" d="M24 2h16v2H24zM18 4h6v2h-6zM40 4h6v2h-6zM12 6h6v2h-6zM46 6h6v2h-6zM8 10h4v2H8zM52 10h4v2h-4zM6 12h2v6H6zM56 12h2v6h-2zM4 18h2v6H4zM58 18h2v6h-2zM2 24h2v16H2zM60 24h2v16h-2zM4 40h2v6H4zM58 40h2v6h-2zM6 46h2v6H6zM56 46h2v6h-2zM8 52h4v2H8zM52 52h4v2h-4zM12 56h6v2h-6zM46 56h6v2h-6zM18 58h6v2h-6zM40 58h6v2h-6zM24 60h16v2H24z"/>
        <rect x="30" y="0" width="4" height="6" fill="#fff6cc"/>
        <rect x="30" y="58" width="4" height="6" fill="#fff6cc"/>
        <rect x="0" y="30" width="6" height="4" fill="#fff6cc"/>
        <rect x="58" y="30" width="6" height="4" fill="#9aeaff"/>
      </svg>
      <svg class="astro-ring astro-ring--inner" viewBox="0 0 48 48" width="88" height="88" shape-rendering="crispEdges" aria-hidden="true">
        <path fill="#9aeaff" d="M18 4h12v2H18zM12 6h6v2h-6zM30 6h6v2h-6zM8 10h4v4H8zM36 10h4v4h-4zM6 14h2v6H6zM40 14h2v6h-2zM4 20h2v8H4zM42 20h2v8h-2zM6 28h2v6H6zM40 28h2v6h-2zM8 34h4v4H8zM36 34h4v4h-4zM12 40h6v2h-6zM30 40h6v2h-6zM18 42h12v2H18z"/>
        <rect x="10" y="10" width="3" height="3" fill="#ffe68c"/>
        <rect x="35" y="10" width="3" height="3" fill="#d4a6ff"/>
        <rect x="10" y="35" width="3" height="3" fill="#ffe68c"/>
        <rect x="35" y="35" width="3" height="3" fill="#d4a6ff"/>
      </svg>
      <svg class="astro-sun" viewBox="0 0 24 24" width="42" height="42" shape-rendering="crispEdges" aria-hidden="true">
        <!-- Left golden half of Split Sun -->
        <path fill="#ffd966" d="M9 4h2v16H9zM7 5h2v14H7zM5 7h2v10H5zM4 9h1v6H4z"/>
        <rect x="8" y="7" width="2" height="10" fill="#fff8d6"/>
        <!-- Center rift spark -->
        <rect x="11" y="2" width="2" height="20" fill="#ffffff"/>
        <!-- Right eclipse half of Split Sun -->
        <path fill="#8ee6ff" d="M13 4h2v16h-2zM15 5h2v14h-2zM17 7h2v10h-2zM19 9h1v6h-1z"/>
        <rect x="14" y="7" width="2" height="10" fill="#d6b4ff"/>
      </svg>
    </div>
  `;
}

/**
 * Lightweight screen router with a 220ms opening/closing pixel-art astrolabe ring transition (#050).
 */
export class AppRouter {
  private readonly host: HTMLElement;
  private readonly screenLayer: HTMLElement;
  private readonly veil: HTMLElement;
  private readonly factory: RouteFactory;

  private activeScreen: ScreenController | null = null;
  private transitioning = false;
  private transitionTimer = 0;

  constructor(host: HTMLElement, factory: RouteFactory) {
    this.host = host;
    this.factory = factory;

    this.screenLayer = document.createElement('div');
    this.screenLayer.className = 'app-screen-layer';

    this.veil = document.createElement('div');
    this.veil.className = 'app-transition-veil';
    this.veil.setAttribute('aria-hidden', 'true');
    this.veil.innerHTML = buildAstrolabeTransitionMarkup();

    this.host.replaceChildren(this.screenLayer, this.veil);
  }

  public start(initialRoute: ScreenRoute): void {
    this.swapImmediate(initialRoute);
  }

  public navigate(next: ScreenRoute, instant = false): void {
    if (instant) {
      window.clearTimeout(this.transitionTimer);
      this.transitioning = false;
      this.veil.classList.remove('is-visible');
      this.swapImmediate(next);
      return;
    }

    if (this.transitioning) return;
    this.transitioning = true;
    this.veil.classList.add('is-visible');

    this.transitionTimer = window.setTimeout(() => {
      this.swapImmediate(next);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          this.veil.classList.remove('is-visible');
          this.transitioning = false;
        });
      });
    }, 220);
  }

  private swapImmediate(route: ScreenRoute): void {
    if (this.activeScreen) {
      this.activeScreen.destroy();
      this.activeScreen = null;
    }
    this.screenLayer.replaceChildren();
    const screen = this.factory(route, (target) => this.navigate(target));
    this.activeScreen = screen;
    screen.mount(this.screenLayer);
  }
}
