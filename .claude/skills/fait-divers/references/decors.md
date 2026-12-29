# Dessiner un décor

Modèles : `projets/homme-du-parking/decors/*.mjs` s'ils sont présents, sinon `projets/exemple-fictif/decors/hall.mjs`. Regarde `references/style-reference.webp` avant de commencer.

Le script importe `gravure` de `moteur/gravure.mjs`, dessine du plus lointain au plus proche, puis appelle `G.enregistrer(import.meta.url, '<lieu>', fiche)`, qui écrit l'image et sa fiche. Image de 2880 × 1920.

| Outil | Usage |
|---|---|
| `gratter(forme, boîte, ton, {angle, dense, long, ep})` | matière organique : enduit, asphalte, écorce |
| `hachurer(forme, boîte, ton, {angle, pas, force})` | surfaces lisses : métal, vitre, façade moderne |
| `mur`, `pierre`, `dalles` | pierre, brique (rangs de 36 à 40) et sols en perspective |
| `planches` | bois, debout ou à plat |
| `arbre`, `sapin`, `buisson`, `herbe`, `feuille` | végétation |
| `voitureDessus`, `arbreDessus`, `haieDessus`, `ombre` | vue du ciel ; le dernier argument `[dx, dy]` décale l'ombre portée, dans le sens de `soleil` |
| `trait`, `suite`, `contour`, `vider`, `dans` | dessin direct ; `vider` cache ce qui est derrière |

Ce qui rend le résultat proche de la référence :

- la lumière est un `ton` de 0 à 1 : décide d'où elle vient, laisse de grandes zones presque noires
- arêtes claires, faces sombres ; bords irréguliers sur tout ce qui n'est pas industriel
- trois plans : lointain pâle (ton 0,2 à 0,4), milieu, premier plan plus net
- ciel entièrement noir ; pas de texte ; pas de lieu réel reconnaissable
- vu de dessus : asphalte en traits courts de toutes directions, assez clair pour que les ombres noires s'y lisent ; toit ou zone sombre en haut, sous le texte
- insert : un seul objet, texte illisible (des traits), fond de matière sombre
- sol dégagé vers y = 1300, sous-titres à y = 1470 : rien d'important à cet endroit
- adapte `echelle` au lieu : une porte doit dépasser les personnages, qui mesurent 505 px à l'échelle 1

Regarde l'image obtenue, puis le cadre vertical avec `rendu.mjs --image`, avant de continuer.
