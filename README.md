# MiniCraft 3D

Un clone simplifié de **Minecraft** jouable dans le navigateur, écrit en JavaScript pur
avec [Three.js](https://threejs.org/) (vendored localement, aucune dépendance réseau).

## Jouer

1. Démarrer un serveur statique depuis la racine du projet :
   ```bash
   python3 -m http.server 8000
   ```
2. Ouvrir l'URL fournie par la prévisualisation (port 8000).
3. Cliquer sur l'écran pour verrouiller la souris et commencer.

## Contrôles

| Action | Touche |
| --- | --- |
| Se déplacer | `ZQSD` / `WASD` |
| Sauter | `Espace` |
| Regarder | Souris |
| Casser un bloc | Clic gauche |
| Placer un bloc | Clic droit |
| Choisir un bloc | `1-9`, `0` ou molette |
| Libérer la souris | `Échap` |

## Fonctionnalités

- **Monde voxel** généré procéduralement (bruit de Perlin) : collines, lacs, plages de sable, arbres.
- **Moteur de maillage par chunk** avec suppression des faces cachées (face culling) pour rester performant.
- **Déplacement à la première personne** : gravité, saut, collisions voxel précises.
- **Casser / placer des blocs** au rayon (algorithme DDA), avec surbrillance du bloc visé.
- **14 types de blocs** : herbe, terre, pierre, sable, bois, feuilles, planches, verre, brique, pierre brute, bedrock, charbon, fer, eau.
- **Textures générées par code** (atlas 16×16), donc aucun asset externe requis.
- Hotbar, brouillard, ciel et éclairage (hémisphérique + directionnel).

## Structure

```
index.html        Point d'entrée
css/style.css     Interface (overlay, crosshair, hotbar)
vendor/           Three.js (module ES local)
js/noise.js       Bruit de Perlin seedable + RNG
js/blocks.js      Définition des blocs
js/textures.js    Génération de l'atlas de textures
js/world.js        Données du monde + maillage par chunk
js/player.js      Contrôles et collisions du joueur
js/game.js        Boucle principale, entrées, interactions
```

## Personnalisation

- Taille du monde : `CHUNKS_X`, `CHUNKS_Z`, `WY` dans `js/world.js`.
- Niveau de la mer : `SEA_LEVEL`.
- Apparence des blocs : fonctions de dessin dans `js/textures.js`.
- Vitesse / gravité / saut : dans le constructeur `Player` (`js/player.js`).
