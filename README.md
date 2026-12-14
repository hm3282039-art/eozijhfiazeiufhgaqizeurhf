# MiniCraft 3D

Un clone simplifié de **Minecraft** jouable dans le navigateur, écrit en JavaScript pur
avec [Three.js](https://threejs.org/) (vendored localement, aucune dépendance réseau).

## Jouer

1. Démarrer le serveur (sans cache) depuis la racine du projet :
   ```bash
   python3 server.py
   ```
2. Ouvrir l'URL fournie par la prévisualisation (port 8000).
3. Cliquer sur l'écran pour commencer.

## Contrôles

| Action | Touche |
| --- | --- |
| Se déplacer | `ZQSD` / `WASD` |
| Sauter | `Espace` |
| Regarder | Souris (verrouillage ou clic gauche maintenu) |
| Casser un bloc (maintenir) / attaquer / allumer du TNT | Clic gauche |
| Placer un bloc | Clic droit |
| Choisir un bloc | `1-9`, `0` ou molette |
| Atelier (craft) | `E` |
| Manger la viande | `F` |
| Météo (clair → pluie → neige) | `P` |
| Réinitialiser le monde | `K` |
| Libérer la souris | `Échap` |

## Fonctionnalités

- **Monde infini** généré procéduralement (bruit de Perlin) : collines, lacs, plages, arbres, streaming par chunk autour du joueur.
- **4 biomes** : plaine, forêt, désert (sable), neige (neige) — blocs de surface, densité d'arbres et couleurs propres à chaque biome (HUD « Biome » en haut à droite).
- **Grottes** creusées dans le monde (bruit 3D) + **minerais** : charbon, fer, or (profond), diamant (très profond et rare).
- **Outils & armes** : pioche (pierre/minerais 3× plus vite), hache (bois 2,5×), épée (6 de dégâts) — durabilité affichée dans le HUD, casse à l'usage. Fabriqués à l'atelier avec des bâtons.
- **Minage temps réel** : maintiens le clic gauche, barre de progression sous le viseur ; le bedrock est indestructible.
- **Animaux** : poules, moutons, vaches errent près du joueur ; un clic gauche les tue et leur fait lâcher de la 🥩 (cru) — `F` pour manger (cuit = +8 faim, cru = +4).
- **Four** : fabriqué avec 4 pierres, posé dans le monde → débloque la recette de cuisson (viande crue → cuite).
- **TNT** : clic gauche dessus → il s'allume 💥 et explose (sphère de ~9 blocs, dégâts aux joueurs et mobs, bedrock résiste).
- **Mobs hostiles la nuit** : zombies qui apparaissent au crépuscule, poursuivent et frappent (3 de dégâts), brûlent au lever du jour. Épée = 2 coups.
- **Mode survie** : 20 PV (cœurs) et 20 faim, chute avec dégâts au-delà de 4 blocs, faim qui diminue, régénération si bien nourri, mort → réapparition.
- **Météo** : pluie et neige avec particules, éclair + tonnerre (`P` pour changer).
- **Jour / nuit** : cycle de 2 min, ciel et éclairage dynamiques, coucher de soleil orangé.
- **Rendu** : ombre portée du joueur, nuages animés en altitude, brouillard dynamique.
- **21 types de blocs** dont laine, neige, TNT, torche, four, or, diamant ; textures générées par code (atlas procédural).
- **Inventaire + hotbar** (16 emplacements) et **atelier** : planches, verre, brique, laine, bâtons, outils, four, cuisson.
- **Sons** synthétisés en WebAudio (casser, poser, pas, craft, tonnerre, explosion, grognements) et **particules** de blocs.
- **Sauvegarde locale** : les blocs modifiés sont persistés dans `localStorage`.
- **Mode créatif** par défaut : ressources illimitées à la pose.

## Structure

```
index.html        Point d'entrée (overlay, HUD, hotbar, atelier)
css/style.css     Interface
server.py         Serveur HTTP sans cache (port 8000)
vendor/           Three.js (module ES local)
js/noise.js       Bruit de Perlin seedable + RNG
js/blocks.js      Définition des 18 blocs
js/textures.js    Génération de l'atlas de textures
js/world.js       Monde infini, biomes, chunks, maillage, sauvegarde
js/player.js      Contrôles, collisions, suivi de chute
js/game.js        Boucle principale, météo, mobs, survie, sons, entrées
```

## Personnalisation

- Niveau de la mer : `SEA_LEVEL` dans `js/world.js`.
- Biomes : seuils dans `classifyBiome()` (`js/world.js`).
- Durée du jour : `DAY_LENGTH` dans `js/game.js`.
- Animaux : tableau `MOB_DEFS` dans `js/game.js`.
- Vitesse / gravité / saut : constructeur `Player` (`js/player.js`).
