# Travailler sur des faits réels

## Statut de chaque fait

| Statut | Sens | Dans la narration |
|---|---|---|
| `etabli` | jugement, document officiel, ou plusieurs sources concordantes | affirmé |
| `allegue` | une version, un soupçon, une enquête en cours | attribué : « selon l'enquête », « il est soupçonné de » |
| `invente` | ajouté pour l'histoire | jamais un élément qui accuse, ni une date, un chiffre ou une citation |

Une source unique ne suffit pas à rendre `etabli` un fait qui accuse quelqu'un.

## Personnes

- Par défaut, **anonymise** : prénom changé, ville floutée, détails reconnaissables retirés. Inscris les vrais noms dans `noms_reels` : le contrôleur refuse leur présence dans le film. Changer le nom ne suffit pas si le reste permet de reconnaître la personne.
- Garde un nom réel seulement si l'utilisateur le demande et que la personne est publique ou l'affaire définitivement jugée et largement connue.
- Un mineur ou une victime d'infraction sexuelle n'est jamais identifiable.
- Personne n'est présenté comme coupable avant une condamnation définitive.
- Mets `personnes_reconnaissables` à `true` au moindre doute, et signale à l'utilisateur qu'une relecture juridique est prudente avant publication.

## Récit

- Pas de violence montrée en détail : l'avant, l'après, un objet, un son suffisent, et passent mieux sur les plateformes.
- Suicide : ni méthode, ni lieu précis, ni cause unique, ni image de l'acte.
- Ne recopie pas l'article : les faits sont libres, sa rédaction ne l'est pas.
- Si une scène repose sur de l'inventé, `mention` contient une phrase affichée au spectateur, par exemple « Inspiré de faits réels. Certains éléments ont été modifiés. »
