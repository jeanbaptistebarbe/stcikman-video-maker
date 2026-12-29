# Mise en scène

Exemple complet : `projets/exemple-fictif/`.

## Fiche de décor, `decors/<lieu>.json`

Écrite par le script du décor. Coordonnées en pixels de l'image.

- `sol` : points `[x, y]` de la ligne où marchent les personnages
- `reperes` : `nom: x` pour un endroit, `nom: [x, y]` pour un point que l'on touche
- `horloge` : `{x, y, r}`, facultatif, cadran sans aiguilles
- `vitres` : rectangles `[x0, y0, x1, y1]` où tombe la pluie, facultatif
- `fenetres` : rectangles `[x0, y0, x1, y1]` que le moteur peut éclairer, facultatif
- `echelle` : taille des personnages dans ce décor, 1 par défaut

## Apparences, à la racine de scenes.json

`apparences: {personnage: {accessoire, taille, incline}}`. `accessoire` : `casquette`, `kepi`, `chignon`. `incline` : degrés vers l'avant.

## `jeu`, dans chaque scène

Les temps sont en secondes depuis le début de la scène. Les coordonnées sont celles du décor ramené à 1920 px de haut ; un nom de repère marche partout.

| Champ | Contenu |
|---|---|
| `camera` | liste de `{t, x, y, zoom}`. `x` : nombre, repère ou personnage à suivre. `zoom` à partir de 1. Sans `y`, le sol est placé au-dessus des sous-titres |
| `acteurs` | liste de `{qui, x, sens, posture, tient, hauteur, taille, actions}`. `sens` : 1 droite, -1 gauche. `hauteur` : au-dessus du sol |
| `lumiere` | `{t, niveau, rampe}`, de 0 à 1 ; 0,13 pour une nuit à la lampe, 0,3 pour une pénombre |
| `horloge` | `{t, heure}` |
| `meteo` | `pluie` |
| `objets` | `{objet: "escabeau", place, hauteur}`, `{objet: "tiroir", place, ouvre, ferme}` |
| `fenetres` | `{n, eteint}` : la fenêtre `n` de la fiche est éclairée, puis s'éteint |
| `foule` | `{debut, fin}` : silhouettes blanches qui apparaissent autour d'une première |
| `sons` | `{t, son, volume}`, plus `boucle: true` ou `repete: 1`, et `fin` |
| `musique` | `{son, volume}` ; continue sur les scènes suivantes ; `null` l'arrête |
| `ouverture`, `fermeture` | durée du fondu avec le noir |

Actions, une par ligne : `{t, marche: x, fin}`, `{t, tourne: 1}`, `{t, posture}`, `{t, main: [x, y]}` (ou `"aiguille"`), `{t, lache: true}`, `{t, tient: "cle"}`, `{t, salue: true}`, `{t, revele: true}` pour un acteur `ombre: true`, dont on ne voyait que le contour. Pour un figurant différent des autres : `taille`, `accessoire`.

Postures : `debout`, `voute`, `penche`, `accroupi`, `assis`, `tombe`. Objets tenus : `lampe`, `lampe-eteinte`, `cle`, `lettre`, `sac`, `valise`. Bruits de pas ajoutés tout seuls.

Repères : un personnage mesure environ 505 px, sa main porte à 170 px de l'épaule, un pas fait 167 px. Une marche naturelle fait environ deux pas par seconde. À un zoom de 1, l'écran montre 1080 px de large.
