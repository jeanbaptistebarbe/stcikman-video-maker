# Format

Exemple complet : `projets/exemple-fictif/`.

## faits.json

- `noms_reels` : noms à ne jamais faire apparaître
- `personnes_reconnaissables` : `true` ou `false`
- `faits` : liste de `{id, texte, source, statut}`, avec `statut` parmi `etabli`, `allegue`, `invente`

## scenes.json

**film** : `titre`, `format` (`9:16`, `16:9`, `1:1`), `duree_cible` en secondes, `voix` (nom Edge TTS), `angle`, `mention`, `personnage_suivi` (identifiant du personnage rouge).

**personnages** et **lieux** : `{identifiant: description}`. La description est fixe et complète, car elle est recopiée dans chaque scène : c'est elle qui garde le même personnage et le même décor. Pour un personnage : taille, posture, démarche, un accessoire en silhouette au plus ; pas de couleur, elle est déduite de `personnage_suivi`. Pour un lieu : vue de côté, sol où l'on marche, disposition (gauche, droite, fond), objets, source de lumière. L'heure et la météo vont dans `moment`. Le lieu `noir` est réservé : fond vide, aucune image à fournir.

**scenes**, dans l'ordre :

| Champ | Contenu |
|---|---|
| `id` | `S01`, `S02`… |
| `duree` | secondes |
| `lieu`, `moment` | identifiant du lieu ; heure, météo |
| `personnages` | identifiants, liste vide si personne |
| `faits` | identifiants des faits utilisés |
| `valeur` | `[début, fin]`, ce qui bascule |
| `action` | ce que le spectateur voit |
| `cadrage` | angle (profil par défaut, dessus, dos, insert), taille du plan, position, mouvement de caméra |
| `instructions` | gestes dans l'ordre avec repères en secondes, contacts, état final |
| `narration` | texte dit, vide si silence |
| `texte_ecran` | titre ou mention ; les sous-titres sont faits à part |
| `sons`, `musique` | bruitages liés aux gestes ; intention musicale |
| `raccord` | ce qui relie à la scène suivante |
| `jeu` | mise en scène exécutable, voir [mise-en-scene.md](mise-en-scene.md) ; remplie quand le décor existe |
| `moteur` | facultatif : `code` ou `video`, si différent du défaut de `style.md` |

Repère : 2,5 mots par seconde. Au-delà de 3, le contrôleur refuse. Pour une scène en `video`, reste entre 3 et 15 s.
