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
- `sols` : `{nom: points}`, autres lignes de marche (escalier, estrade), choisies par `sol: "nom"` sur un acteur
- `vue` : `profil` par défaut, `dessus` ou `insert` ; `sol` est alors inutile
- `soleil` : `[direction de l'ombre en degrés, longueur]`, vue de dessus. 0 : vers la droite, 90 : vers le bas
- `horizon`, `fuite` : y de l'horizon et x du point de fuite, pour marcher de dos

## Apparences, à la racine de scenes.json

`apparences: {personnage: {accessoire, taille, incline}}`. `accessoire` : `casquette`, `kepi`, `chignon`. `incline` : degrés vers l'avant.

## `jeu`, dans chaque scène

Les temps sont en secondes depuis le début de la scène. Les coordonnées sont celles du décor ramené à 1920 px de haut ; un nom de repère marche partout.

| Champ | Contenu |
|---|---|
| `camera` | liste de `{t, x, y, zoom}`. `x` : nombre, repère ou personnage à suivre. `zoom` à partir de 1. Sans `y`, le sol est placé au-dessus des sous-titres |
| `acteurs` | liste de `{qui, x, sens, posture, tient, vise, hauteur, taille, actions}`. `vise: [dx, dy]` : centre du faisceau de la lampe par rapport à la main (330, 90 par défaut) ; à régler pour éclairer ce que la scène montre. `sens` : 1 droite, -1 gauche. `hauteur` : au-dessus du sol |
| `lumiere` | `{t, niveau, rampe}`, de 0 à 1 ; 0,13 pour une nuit à la lampe, 0,3 pour une pénombre |
| `horloge` | `{t, heure}` |
| `meteo` | `pluie` |
| `objets` | `{objet: "escabeau", place, hauteur}`, `{objet: "tiroir", place, ouvre, ferme}` |
| `fenetres` | `{n, eteint}` : la fenêtre `n` de la fiche est éclairée, puis s'éteint |
| `foule` | `{debut, fin}` : silhouettes blanches qui apparaissent autour d'une première |
| `sons` | `{t, son, volume}`, plus `boucle: true` ou `repete: 1`, et `fin` |
| `musique` | `{son, volume}` ; continue sur les scènes suivantes ; `null` l'arrête |
| `ouverture`, `fermeture` | durée du fondu avec le noir |

Actions, une par ligne : `{t, marche: x, fin}` (avec `recule: true`, à reculons sans se retourner), `{t, gauche: [x, y]}` et `{t, lacheGauche: true}` pour la main gauche, `{t, tourne: 1}`, `{t, posture}`, `{t, main: [x, y]}` (ou `"aiguille"`), `{t, lache: true}`, `{t, tient: "cle"}`, `{t, salue: true}`, `{t, revele: true}` pour un acteur `ombre: true`, dont on ne voyait que le contour. Pour un figurant différent des autres : `taille`, `accessoire`.

`visible: [début, fin]` sur un acteur : il n'existe à l'image qu'entre ces instants.

Dans un effet, ne jamais recopier un calque (`createCanvas` + `drawImage`) à chaque image : la mémoire monte jusqu'à l'arrêt du rendu. Pour une silhouette transparente, réunir ses traits en un seul `Path2D` (`stroke`, puis `op`).

`effets: ["nom"]` : animations propres au film (animal, magie, foule assise, objet qui tombe), écrites dans `projets/<film>/effets.mjs`. L'export par défaut associe chaque nom à `{derriere, devant}`, deux fonctions facultatives `(c, t, {acteurs, decor, niveau, duree})` appelées avant et après les acteurs. Elles ne dépendent que de `t`, sans hasard. Un effet qui sert à deux films passe dans `moteur/`.

Postures : `debout`, `voute`, `penche`, `accroupi`, `assis`, `assis-voute`, `assis-sol`, `assis-sol-voute`, `renverse` (en arrière), `tombe`. Objets tenus : `lampe`, `lampe-eteinte`, `cle`, `lettre`, `sac`, `valise`, `baguette`. Bruits de pas ajoutés tout seuls.

## Les autres plans

À réserver à un ou deux moments d'un film court, cinq au plus sur 5 minutes. Changer de plan, c'est changer de scène.

| Plan | Quand | Comment |
|---|---|---|
| Vue de dessus | solitude, disparition, trajet, disposition des lieux | décor `vue: "dessus"`, `echelle` vers 0,4. `x` et `marche` sont des points `[x, y]`. `cap` : direction de départ en degrés. Actions : `marche`, `tourne` (degrés), `revele`. La caméra suit dans les deux sens |
| De dos | départ, attente devant un lieu | décor de profil, acteur `vue: "dos"`, `x: [x, y]`. Il rapetisse en s'éloignant ; il ne peut pas revenir. Actions : `marche`, `revele`. Avec `taille: 3` et un `y` sous l'image, il devient une amorce au premier plan |
| Insert | un indice, un objet qui change le sens | décor `vue: "insert"` : l'objet dessiné en grand, `echelle` vers 3,6. Acteur facultatif : son bras part de `x: [x, y]`, hors du cadre. Actions : `main`, `lache`, `revele` |

`posture`, `tient`, `hauteur`, `objets` et `foule` n'existent que de profil (`objets` et `foule` aussi autour d'un personnage de dos).

Repères : un personnage mesure environ 505 px, sa main porte à 170 px de l'épaule, un pas fait 167 px. Une marche naturelle fait environ deux pas par seconde. À un zoom de 1, l'écran montre 1080 px de large.
