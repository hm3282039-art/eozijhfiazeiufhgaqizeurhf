import type { Realm } from '../../core/types';

/**
 * Pixel-art runic pedestal displayed beneath the selected hero in the HÉROS Sanctuary (#073).
 * Motif adapts automatically to the hero's realm (Light solar sundial, Dark eclipse sigil, Rift split astrolabe).
 */
export function buildHeroPedestalSvg(realm: Realm): string {
  if (realm === 'light') {
    return `
      <svg class="pedestal-svg is-light" viewBox="0 0 96 96" shape-rendering="crispEdges" aria-hidden="true">
        <g class="ped-rot-cw">
          <path fill="#f5c762" d="M36 4h24v2H36zM26 6h10v2H26zM60 6h10v2H60zM18 10h8v2h-8zM70 10h8v2h-8zM12 16h6v2h-6zM78 16h6v2h-6zM8 24h4v8H8zM84 24h4v8h-4zM4 36h2v24H4zM90 36h2v24h-2zM8 64h4v8H8zM84 64h4v8h-4zM12 78h6v2h-6zM78 78h6v2h-6zM18 84h8v2h-8zM70 84h8v2h-8zM26 88h10v2H26zM60 88h10v2H60zM36 90h24v2H36z"/>
          <!-- 8 solar cardinal rays -->
          <rect x="46" y="0" width="4" height="10" fill="#fff6cc"/>
          <rect x="46" y="86" width="4" height="10" fill="#fff6cc"/>
          <rect x="0" y="46" width="10" height="4" fill="#fff6cc"/>
          <rect x="86" y="46" width="10" height="4" fill="#fff6cc"/>
          <rect x="14" y="14" width="6" height="6" fill="#ffe07a"/>
          <rect x="76" y="14" width="6" height="6" fill="#ffe07a"/>
          <rect x="14" y="76" width="6" height="6" fill="#ffe07a"/>
          <rect x="76" y="76" width="6" height="6" fill="#ffe07a"/>
        </g>
        <g class="ped-rot-ccw">
          <path fill="#ffe89c" opacity="0.82" d="M38 18h20v2H38zM28 22h10v2H28zM58 22h10v2H58zM22 28h2v10h-2zM72 28h2v10h-2zM18 38h2v20h-2zM76 38h2v20h-2zM22 58h2v10h-2zM72 58h2v10h-2zM28 72h10v2H28zM58 72h10v2H58zM38 76h20v2H38z"/>
          <rect x="34" y="34" width="28" height="2" fill="#f5c762"/>
          <rect x="34" y="60" width="28" height="2" fill="#f5c762"/>
          <rect x="34" y="34" width="2" height="28" fill="#f5c762"/>
          <rect x="60" y="34" width="2" height="28" fill="#f5c762"/>
        </g>
        <rect x="44" y="44" width="8" height="8" fill="#fff9db"/>
      </svg>
    `;
  }

  if (realm === 'dark') {
    return `
      <svg class="pedestal-svg is-dark" viewBox="0 0 96 96" shape-rendering="crispEdges" aria-hidden="true">
        <g class="ped-rot-cw">
          <path fill="#82d0ff" d="M34 4h28v2H34zM24 8h10v2H24zM62 8h10v2H62zM14 14h10v2H14zM72 14h10v2H72zM8 24h4v10H8zM84 24h4v10h-4zM4 34h2v28H4zM90 34h2v28h-2zM8 62h4v10H8zM84 62h4v10h-4zM14 80h10v2H14zM72 80h10v2H72zM24 86h10v2H24zM62 86h10v2H62zM34 90h28v2H34z"/>
          <!-- Gothic diamond fangs -->
          <rect x="46" y="1" width="4" height="8" fill="#d0a4ff"/>
          <rect x="46" y="87" width="4" height="8" fill="#d0a4ff"/>
          <rect x="1" y="46" width="8" height="4" fill="#d0a4ff"/>
          <rect x="87" y="46" width="8" height="4" fill="#d0a4ff"/>
        </g>
        <g class="ped-rot-ccw">
          <!-- Eclipse crescent & star shards -->
          <path fill="#b685ff" d="M36 20h24v2H36zM26 26h10v2H26zM60 26h10v2H60zM20 36h2v24h-2zM74 36h2v24h-2zM26 68h10v2H26zM60 68h10v2H60zM36 74h24v2H36z"/>
          <path fill="#8ef0ff" d="M40 30h8v4h-8zM34 34h6v6h-6zM30 40h6v16h-6zM34 56h6v6h-6zM40 62h8v4h-8z"/>
          <rect x="58" y="45" width="6" height="6" fill="#fff2ff"/>
          <rect x="60" y="42" width="2" height="12" fill="#8ef0ff"/>
          <rect x="55" y="47" width="12" height="2" fill="#8ef0ff"/>
        </g>
      </svg>
    `;
  }

  // Rift (Split-Sun dual gold/azure astrolabe)
  return `
    <svg class="pedestal-svg is-rift" viewBox="0 0 96 96" shape-rendering="crispEdges" aria-hidden="true">
      <g class="ped-rot-cw">
        <!-- Left gold half -->
        <path fill="#ffd966" d="M34 4h14v2H34zM24 8h10v2H24zM14 14h10v2H14zM8 24h4v10H8zM4 34h2v28H4zM8 62h4v10H8zM14 80h10v2H14zM24 86h10v2H24zM34 90h14v2H34z"/>
        <!-- Right cyan-violet half -->
        <path fill="#8ee6ff" d="M48 4h14v2H48zM62 8h10v2H62zM72 14h10v2H72zM84 24h4v10h-4zM90 34h2v28h-2zM84 62h4v10h-4zM72 80h10v2H72zM62 86h10v2H62zM48 90h14v2H48z"/>
        <rect x="46" y="0" width="4" height="12" fill="#ffffff"/>
        <rect x="46" y="84" width="4" height="12" fill="#ffffff"/>
        <rect x="2" y="46" width="8" height="4" fill="#ffe68a"/>
        <rect x="86" y="46" width="8" height="4" fill="#8ef0ff"/>
      </g>
      <g class="ped-rot-ccw">
        <path fill="#d4a6ff" d="M36 20h24v2H36zM26 26h10v2H26zM60 26h10v2H60zM20 36h2v24h-2zM74 36h2v24h-2zM26 68h10v2H26zM60 68h10v2H60zM36 74h24v2H36z"/>
        <rect x="28" y="28" width="4" height="4" fill="#ffe47a"/>
        <rect x="64" y="28" width="4" height="4" fill="#8ef0ff"/>
        <rect x="28" y="64" width="4" height="4" fill="#ffe47a"/>
        <rect x="64" y="64" width="4" height="4" fill="#8ef0ff"/>
        <rect x="47" y="28" width="2" height="40" fill="#ffffff" opacity="0.8"/>
      </g>
    </svg>
  `;
}
