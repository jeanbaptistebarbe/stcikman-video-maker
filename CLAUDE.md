# Faits divers en vidéo

Un fait divers en entrée, des scènes en sortie, avec les instructions pour le moteur vidéo. Pour tout travail sur un film, utilise le skill `fait-divers`.

- `projets/<film>/` : `source.md` (texte fourni), `faits.json`, `scenario.md`, `scenes.json` (fait foi), `moteur/` (généré, ne pas éditer)
- `projet-claude/instructions.md` : consignes à coller dans un projet claude.ai, qui rend `faits.json` et `scenes.json` d'un film de 5 minutes. À garder d'accord avec le format, `style.md` et les gestes du moteur
- `style.md` : style visuel et sonore commun à tous les films
- `outils/scenes.py` : `nouveau`, `verifier`, `moteur` (Python standard)
- `outils/voix.py` : voix Edge TTS et sous-titres (`.venv/bin/python outils/voix.py <film>`)
- `moteur/rendu.mjs` : film final 9:16 dans `projets/<film>/rendu/` ; `scene.mjs` lit la mise en scène (`jeu`), `bonhomme.mjs` dessine les personnages, `objets.mjs` les objets, `plans.mjs` les vues de dessus, de dos et les inserts
- `projets/<film>/decors/<lieu>.mjs` : décor dessiné par code avec `moteur/gravure.mjs` ; produit `.png` et `.json`. Jamais d'image générée ailleurs
- `projets/<film>/effets.mjs` : animations propres à un film, facultatif
- `sons/catalogue.json` : sons, licences, crédits obligatoires
- Installation : `npm install --ignore-scripts`, `python3 -m venv .venv && .venv/bin/pip install edge-tts`
- Tests : `python3 tests/test_scenes.py`, `python3 tests/test_voix.py`, `node --test tests/*.mjs`

Les skills `sw-*` sont rédigés en chinois ; réponds et écris toujours en français.
