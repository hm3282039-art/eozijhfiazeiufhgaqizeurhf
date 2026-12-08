/**
 * Pure geometric luxury SVG ornaments for the two hub accesses.
 * Aspect-locked viewBoxes keep every arc, tick, facet and star glint razor-sharp.
 */

export function buildLightOrbitSvg(): string {
  // Subtle solar armillary astrolabe echoing the giant rings around the Split Sun
  const ticks: string[] = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const r1 = isMajor ? 82 : 85;
    const r2 = 90;
    const x1 = (110 + Math.cos(a) * r1).toFixed(1);
    const y1 = (110 + Math.sin(a) * r1).toFixed(1);
    const x2 = (110 + Math.cos(a) * r2).toFixed(1);
    const y2 = (110 + Math.sin(a) * r2).toFixed(1);
    ticks.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffe6a1" stroke-width="${isMajor ? 1.1 : 0.55}" opacity="${isMajor ? 0.85 : 0.42}" />`,
    );
  }

  return `
    <svg class="hub-btn__orbit hub-btn__orbit--light" viewBox="0 0 220 220" aria-hidden="true">
      <defs>
        <linearGradient id="orb-gold-a" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff6cf" stop-opacity="0.9" />
          <stop offset="50%" stop-color="#eab54c" stop-opacity="0.32" />
          <stop offset="100%" stop-color="#fff2bd" stop-opacity="0.85" />
        </linearGradient>
        <linearGradient id="orb-gold-b" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffe082" stop-opacity="0.7" />
          <stop offset="50%" stop-color="#eab54c" stop-opacity="0.06" />
          <stop offset="100%" stop-color="#fff6cf" stop-opacity="0.75" />
        </linearGradient>
      </defs>
      <!-- Slow outer graduated ring -->
      <g class="hub-btn__ring-cw">
        <circle cx="110" cy="110" r="90" fill="none" stroke="url(#orb-gold-a)" stroke-width="0.9" />
        <circle cx="110" cy="110" r="78" fill="none" stroke="#f5cb6e" stroke-width="0.5" stroke-dasharray="3 6" opacity="0.55" />
        ${ticks.join('')}
        <circle cx="110" cy="20" r="2.2" fill="#fff9db" />
        <circle cx="110" cy="200" r="1.8" fill="#ffe28a" />
      </g>
      <!-- Counter-rotating tilted armillary ellipse -->
      <g class="hub-btn__ring-ccw">
        <ellipse cx="110" cy="110" rx="102" ry="44" transform="rotate(-18 110 110)" fill="none" stroke="url(#orb-gold-b)" stroke-width="0.95" />
        <ellipse cx="110" cy="110" rx="96" ry="38" transform="rotate(16 110 110)" fill="none" stroke="url(#orb-gold-b)" stroke-width="0.6" opacity="0.7" />
        <polygon points="110,6 113,11 110,16 107,11" fill="#fff7d1" opacity="0.9" />
      </g>
    </svg>
  `;
}

export function buildDarkOrbitSvg(): string {
  // Gothic lunar eclipse astrolabe with angular rune ticks & fractured crescent arcs
  const ticks: string[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const r1 = isMajor ? 80 : 85;
    const r2 = 90;
    const x1 = (110 + Math.cos(a) * r1).toFixed(1);
    const y1 = (110 + Math.sin(a) * r1).toFixed(1);
    const x2 = (110 + Math.cos(a) * r2).toFixed(1);
    const y2 = (110 + Math.sin(a) * r2).toFixed(1);
    ticks.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${isMajor ? '#a8e6ff' : '#b794ff'}" stroke-width="${isMajor ? 1.05 : 0.55}" opacity="${isMajor ? 0.85 : 0.45}" />`,
    );
  }

  return `
    <svg class="hub-btn__orbit hub-btn__orbit--dark" viewBox="0 0 220 220" aria-hidden="true">
      <defs>
        <linearGradient id="orb-dark-a" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#c4f0ff" stop-opacity="0.9" />
          <stop offset="50%" stop-color="#8b6eff" stop-opacity="0.34" />
          <stop offset="100%" stop-color="#9fe0ff" stop-opacity="0.88" />
        </linearGradient>
        <linearGradient id="orb-dark-b" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#c39eff" stop-opacity="0.8" />
          <stop offset="50%" stop-color="#60b8ff" stop-opacity="0.08" />
          <stop offset="100%" stop-color="#bceeff" stop-opacity="0.82" />
        </linearGradient>
      </defs>
      <!-- Outer fractured eclipse compass -->
      <g class="hub-btn__ring-ccw">
        <path d="M 32,64 A 90,90 0 0 1 188,64" fill="none" stroke="url(#orb-dark-a)" stroke-width="1.05" />
        <path d="M 188,156 A 90,90 0 0 1 32,156" fill="none" stroke="url(#orb-dark-a)" stroke-width="1.05" />
        <circle cx="110" cy="110" r="76" fill="none" stroke="#9e82ff" stroke-width="0.55" stroke-dasharray="8 6 2 6" opacity="0.6" />
        ${ticks.join('')}
        <polygon points="110,15 113,20 110,25 107,20" fill="#c8f2ff" />
        <polygon points="110,195 113,200 110,205 107,200" fill="#cca8ff" />
      </g>
      <!-- Inner counter-rotating tilted crystal orbit -->
      <g class="hub-btn__ring-cw">
        <ellipse cx="110" cy="110" rx="102" ry="42" transform="rotate(20 110 110)" fill="none" stroke="url(#orb-dark-b)" stroke-width="0.95" />
        <polygon points="110,36 184,110 110,184 36,110" fill="none" stroke="#a6c8ff" stroke-width="0.45" opacity="0.38" />
        <circle cx="206" cy="145" r="2" fill="#9ee8ff" opacity="0.9" />
      </g>
    </svg>
  `;
}

/** Imperial Solar filigree frame for CAMPAGNE (Lumière) */
export function buildLightFrameSvg(): string {
  return `
    <svg class="hub-btn__frame" viewBox="0 0 420 108" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id="l-rail" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#ffd982" stop-opacity="0" />
          <stop offset="12%" stop-color="#f5c663" stop-opacity="0.88" />
          <stop offset="50%" stop-color="#fff7d6" stop-opacity="1" />
          <stop offset="88%" stop-color="#f5c663" stop-opacity="0.88" />
          <stop offset="100%" stop-color="#ffd982" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="l-gold-v" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fff8d6" />
          <stop offset="52%" stop-color="#f0bd54" />
          <stop offset="100%" stop-color="#9e6b1b" />
        </linearGradient>
        <linearGradient id="l-lance-l" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#fff3c4" stop-opacity="0.95" />
          <stop offset="48%" stop-color="#eab448" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#eab448" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="l-lance-r" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#fff3c4" stop-opacity="0.95" />
          <stop offset="48%" stop-color="#eab448" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#eab448" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="l-fill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="rgba(54, 34, 14, 0.68)" />
          <stop offset="52%" stop-color="rgba(26, 16, 7, 0.74)" />
          <stop offset="100%" stop-color="rgba(16, 10, 4, 0.8)" />
        </linearGradient>
        <pattern id="l-damask" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M7,0 L14,7 L7,14 L0,7 Z" fill="none" stroke="#ffdf8e" stroke-width="0.45" opacity="0.09" />
          <circle cx="7" cy="7" r="0.65" fill="#fff0be" opacity="0.1" />
        </pattern>
      </defs>

      <!-- Feathered horizontal golden lance rays extending gracefully outward -->
      <line class="hub-btn__lance" x1="56" y1="54" x2="2" y2="54" stroke="url(#l-lance-l)" stroke-width="1.3" />
      <line class="hub-btn__lance" x1="364" y1="54" x2="418" y2="54" stroke="url(#l-lance-r)" stroke-width="1.3" />
      <line x1="72" y1="50" x2="28" y2="50" stroke="url(#l-lance-l)" stroke-width="0.5" opacity="0.55" />
      <line x1="72" y1="58" x2="28" y2="58" stroke="url(#l-lance-l)" stroke-width="0.5" opacity="0.55" />
      <line x1="348" y1="50" x2="392" y2="50" stroke="url(#l-lance-r)" stroke-width="0.5" opacity="0.55" />
      <line x1="348" y1="58" x2="392" y2="58" stroke="url(#l-lance-r)" stroke-width="0.5" opacity="0.55" />

      <!-- Sculpted curved imperial glass-enamel silhouette -->
      <path
        class="hub-btn__svg-fill"
        d="M 88,22 L 168,22 Q 210,14 252,22 L 332,22 Q 350,36 364,54 Q 350,72 332,86 L 252,86 Q 210,94 168,86 L 88,86 Q 70,72 56,54 Q 70,36 88,22 Z"
        fill="url(#l-fill)"
      />
      <path
        d="M 88,22 L 168,22 Q 210,14 252,22 L 332,22 Q 350,36 364,54 Q 350,72 332,86 L 252,86 Q 210,94 168,86 L 88,86 Q 70,72 56,54 Q 70,36 88,22 Z"
        fill="url(#l-damask)"
      />

      <!-- Crisp primary metallic double bevel -->
      <path
        class="hub-btn__outer-stroke"
        d="M 88,22 L 168,22 Q 210,14 252,22 L 332,22 Q 350,36 364,54 Q 350,72 332,86 L 252,86 Q 210,94 168,86 L 88,86 Q 70,72 56,54 Q 70,36 88,22 Z"
        fill="none"
        stroke="url(#l-gold-v)"
        stroke-width="1.65"
      />
      <path
        class="hub-btn__inner-stroke"
        d="M 92,26.5 L 170,26.5 Q 210,19.5 250,26.5 L 328,26.5 Q 343,39 356,54 Q 343,69 328,81.5 L 250,81.5 Q 210,88.5 170,81.5 L 92,81.5 Q 77,69 64,54 Q 77,39 92,26.5 Z"
        fill="none"
        stroke="url(#l-rail)"
        stroke-width="0.75"
        opacity="0.72"
      />

      <!-- Delicate curved golden corner bracket flourishes -->
      <path d="M 82,27 Q 65,40 50,54 Q 65,68 82,81" fill="none" stroke="#ffdf8a" stroke-width="0.75" opacity="0.65" />
      <path d="M 338,27 Q 355,40 370,54 Q 355,68 338,81" fill="none" stroke="#ffdf8a" stroke-width="0.75" opacity="0.65" />

      <!-- Top vaulted solar crown apex & fine radiant micro-rays -->
      <g class="hub-btn__apex">
        <path d="M 176,17 Q 210,4 244,17" fill="none" stroke="url(#l-rail)" stroke-width="0.9" />
        <line x1="210" y1="0" x2="210" y2="7" stroke="#fff7d4" stroke-width="1.1" />
        <line x1="201" y1="3" x2="205" y2="9" stroke="#ffe18a" stroke-width="0.8" opacity="0.8" />
        <line x1="219" y1="3" x2="215" y2="9" stroke="#ffe18a" stroke-width="0.8" opacity="0.8" />
        <polygon class="hub-btn__gem" points="210,8 214.5,14 210,20 205.5,14" fill="#fff4c4" stroke="#b87e22" stroke-width="0.6" />
        <circle cx="188" cy="14" r="1.15" fill="#ffe596" />
        <circle cx="232" cy="14" r="1.15" fill="#ffe596" />
      </g>

      <!-- Bottom mirrored solar finial -->
      <g class="hub-btn__apex">
        <path d="M 182,91 Q 210,101 238,91" fill="none" stroke="url(#l-rail)" stroke-width="0.8" opacity="0.85" />
        <polygon class="hub-btn__gem" points="210,89 213.5,94 210,99 206.5,94" fill="#ffe699" />
      </g>

      <!-- Left & right radiant four-point star pearls -->
      <path class="hub-btn__gem" d="M 56,45 L 58.2,51.8 L 65,54 L 58.2,56.2 L 56,63 L 53.8,56.2 L 47,54 L 53.8,51.8 Z" fill="#fff6cc" />
      <path class="hub-btn__gem" d="M 364,45 L 366.2,51.8 L 373,54 L 366.2,56.2 L 364,63 L 361.8,56.2 L 355,54 L 361.8,51.8 Z" fill="#fff6cc" />
      <circle cx="38" cy="54" r="1.35" fill="#ffe082" opacity="0.8" />
      <circle cx="382" cy="54" r="1.35" fill="#ffe082" opacity="0.8" />
    </svg>
  `;
}

/** Gothic Eclipse & Sapphire Crystal filigree frame for HÉROS (Obscurité) */
export function buildDarkFrameSvg(): string {
  return `
    <svg class="hub-btn__frame" viewBox="0 0 420 108" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id="d-rail" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#84d2ff" stop-opacity="0" />
          <stop offset="14%" stop-color="#80ccff" stop-opacity="0.9" />
          <stop offset="50%" stop-color="#e3f7ff" stop-opacity="1" />
          <stop offset="86%" stop-color="#b18cff" stop-opacity="0.9" />
          <stop offset="100%" stop-color="#a87cff" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="d-rim-v" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#c9f1ff" />
          <stop offset="46%" stop-color="#8d96ff" />
          <stop offset="100%" stop-color="#6942b8" />
        </linearGradient>
        <linearGradient id="d-lance-l" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#c6f0ff" stop-opacity="0.95" />
          <stop offset="48%" stop-color="#76bfff" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#76bfff" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="d-lance-r" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#d4bdff" stop-opacity="0.95" />
          <stop offset="48%" stop-color="#9e72ff" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#9e72ff" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="d-fill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="rgba(24, 19, 56, 0.68)" />
          <stop offset="52%" stop-color="rgba(12, 11, 34, 0.75)" />
          <stop offset="100%" stop-color="rgba(7, 6, 22, 0.82)" />
        </linearGradient>
        <pattern id="d-lattice" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M0,8 L8,0 L16,8 L8,16 Z" fill="none" stroke="#9ad6ff" stroke-width="0.4" opacity="0.085" />
          <line x1="8" y1="0" x2="8" y2="16" stroke="#b594ff" stroke-width="0.3" opacity="0.06" />
        </pattern>
      </defs>

      <!-- Feathered sapphire-to-amethyst lance rays -->
      <line class="hub-btn__lance" x1="52" y1="54" x2="2" y2="54" stroke="url(#d-lance-l)" stroke-width="1.3" />
      <line class="hub-btn__lance" x1="368" y1="54" x2="418" y2="54" stroke="url(#d-lance-r)" stroke-width="1.3" />
      <line x1="68" y1="49" x2="26" y2="49" stroke="url(#d-lance-l)" stroke-width="0.45" opacity="0.52" />
      <line x1="68" y1="59" x2="26" y2="59" stroke="url(#d-lance-l)" stroke-width="0.45" opacity="0.52" />
      <line x1="352" y1="49" x2="394" y2="49" stroke="url(#d-lance-r)" stroke-width="0.45" opacity="0.52" />
      <line x1="352" y1="59" x2="394" y2="59" stroke="url(#d-lance-r)" stroke-width="0.45" opacity="0.52" />

      <!-- Distinct angular gothic-crystal plaque silhouette -->
      <polygon
        class="hub-btn__svg-fill"
        points="82,22 184,22 210,13 236,22 338,22 352,36 368,54 352,72 338,86 236,86 210,95 184,86 82,86 68,72 52,54 68,36"
        fill="url(#d-fill)"
      />
      <polygon
        points="82,22 184,22 210,13 236,22 338,22 352,36 368,54 352,72 338,86 236,86 210,95 184,86 82,86 68,72 52,54 68,36"
        fill="url(#d-lattice)"
      />

      <!-- Razor-crisp faceted double metallic rim -->
      <polygon
        class="hub-btn__outer-stroke"
        points="82,22 184,22 210,13 236,22 338,22 352,36 368,54 352,72 338,86 236,86 210,95 184,86 82,86 68,72 52,54 68,36"
        fill="none"
        stroke="url(#d-rim-v)"
        stroke-width="1.65"
      />
      <polygon
        class="hub-btn__inner-stroke"
        points="86,26.5 186,26.5 210,18.5 234,26.5 334,26.5 346,39 360,54 346,69 334,81.5 234,81.5 210,89.5 186,81.5 86,81.5 74,69 60,54 74,39"
        fill="none"
        stroke="url(#d-rail)"
        stroke-width="0.75"
        opacity="0.75"
      />

      <!-- Sleek angular gothic spur chevrons embracing each side -->
      <polyline points="77,26 60,40 46,54 60,68 77,82" fill="none" stroke="#91d8ff" stroke-width="0.75" opacity="0.65" />
      <polyline points="343,26 360,40 374,54 360,68 343,82" fill="none" stroke="#b996ff" stroke-width="0.75" opacity="0.65" />
      <!-- Corner micro-notches -->
      <polyline points="80,18 90,18 94,22" fill="none" stroke="#bfeaff" stroke-width="0.85" opacity="0.75" />
      <polyline points="340,18 330,18 326,22" fill="none" stroke="#c8abff" stroke-width="0.85" opacity="0.75" />
      <polyline points="80,90 90,90 94,86" fill="none" stroke="#9cd6ff" stroke-width="0.85" opacity="0.65" />
      <polyline points="340,90 330,90 326,86" fill="none" stroke="#b18cff" stroke-width="0.85" opacity="0.65" />

      <!-- Top pointed eclipse-crystal spire apex -->
      <g class="hub-btn__apex">
        <path d="M 192,12 A 22,22 0 0 1 228,12" fill="none" stroke="#b2e6ff" stroke-width="0.85" opacity="0.8" />
        <polygon class="hub-btn__gem" points="210,2 214,13 210,21 206,13" fill="#c7f2ff" stroke="#5b4bb5" stroke-width="0.6" />
        <polygon points="184,14 187,16 184,18 181,16" fill="#92d8ff" opacity="0.85" />
        <polygon points="236,14 239,16 236,18 233,16" fill="#c29eff" opacity="0.85" />
      </g>

      <!-- Bottom mirrored spire crystal -->
      <g class="hub-btn__apex">
        <polygon class="hub-btn__gem" points="210,87 213.5,95 210,105 206.5,95" fill="#bca0ff" stroke="#443294" stroke-width="0.55" />
      </g>

      <!-- Floating faceted crystal shards at left & right tips -->
      <polygon class="hub-btn__gem" points="52,44 56.5,54 52,64 47.5,54" fill="#a8e9ff" stroke="#2c4e8a" stroke-width="0.55" />
      <polygon class="hub-btn__gem" points="368,44 372.5,54 368,64 363.5,54" fill="#c7a4ff" stroke="#4f2c8a" stroke-width="0.55" />
      <polygon points="36,51.5 39,54 36,56.5 33,54" fill="#8bd8ff" opacity="0.85" />
      <polygon points="384,51.5 387,54 384,56.5 381,54" fill="#c09aff" opacity="0.85" />
    </svg>
  `;
}
