#!/usr/bin/env python3
"""Du fait divers aux instructions du moteur vidéo : création, contrôle, export. Python standard."""
import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
FORMATS = ("9:16", "16:9", "1:1")
STATUTS = ("etabli", "allegue", "invente")
MOTEURS = ("code", "video")
OBLIGATOIRES = ("lieu", "moment", "action", "cadrage", "instructions", "raccord")
TEXTES = OBLIGATOIRES + ("narration", "texte_ecran", "sons", "musique")
IMAGE = ("moment", "action", "cadrage", "instructions")
COULEURS = set("""bleu bleue bleus bleues vert verte verts vertes jaune jaunes orange violet violette rose roses
marron brun brune dore doree dores dorees rouge rouges""".split())
DEBIT_CONSEILLE, DEBIT_MAX = 2.5, 3.0  # mots par seconde


class Erreur(Exception):
    pass


def lire_json(chemin):
    try:
        donnees = json.loads(chemin.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise Erreur(f"fichier absent : {chemin}")
    except json.JSONDecodeError as e:
        raise Erreur(f"{chemin.name} illisible, ligne {e.lineno} : {e.msg}")
    if not isinstance(donnees, dict):
        raise Erreur(f"{chemin.name} doit contenir un objet JSON")
    return donnees


def ecrire_json(chemin, donnees):
    chemin.write_text(json.dumps(donnees, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def dossier(racine, film):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", film):
        raise Erreur("nom de film : minuscules sans accent, chiffres et tirets")
    return racine / "projets" / film


def simplifier(texte):
    """Minuscules, sans accents ni ponctuation, pour comparer des noms."""
    t = unicodedata.normalize("NFD", str(texte).lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return " " + " ".join(re.findall(r"\w+", t)) + " "


def compter_mots(texte):
    return len(re.findall(r"[\w'’-]*\w[\w'’-]*", texte))


def nombre(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0


# --- commandes ----------------------------------------------------------------

def nouveau(racine, film):
    d = dossier(racine, film)
    if d.exists():
        raise Erreur(f"{film} existe déjà")
    d.mkdir(parents=True)
    (d / "source.md").write_text("", encoding="utf-8")
    (d / "scenario.md").write_text("", encoding="utf-8")
    ecrire_json(d / "faits.json", {"noms_reels": [], "personnes_reconnaissables": True, "faits": []})
    ecrire_json(d / "scenes.json", {
        "film": {"titre": "", "format": "9:16", "duree_cible": 45,
                 "voix": "fr-FR-YvesNeural", "angle": "", "mention": "", "personnage_suivi": ""},
        "personnages": {}, "lieux": {}, "scenes": []})
    return d


def controler(faits, plan):
    """Renvoie (erreurs, avertissements)."""
    err, avert = [], []
    film = plan.get("film") or {}
    persos, lieux = plan.get("personnages") or {}, plan.get("lieux") or {}
    scenes = plan.get("scenes") or []

    suivi = film.get("personnage_suivi")
    if suivi not in persos:
        err.append("film : personnage_suivi doit désigner un personnage de la liste")

    connus = {}
    for i, f in enumerate(faits.get("faits") or [], 1):
        ident = f.get("id") or f"n° {i}"
        if not f.get("id"):
            err.append(f"fait {ident} : id manquant")
        if ident in connus:
            err.append(f"fait {ident} : id en double")
        connus[ident] = f.get("statut")
        if f.get("statut") not in STATUTS:
            err.append(f"fait {ident} : statut à choisir parmi {', '.join(STATUTS)}")
        if not f.get("texte"):
            err.append(f"fait {ident} : texte manquant")
        if f.get("statut") != "invente" and not f.get("source"):
            err.append(f"fait {ident} : source manquante")
    if not connus:
        err.append("faits.json : aucun fait")
    if faits.get("personnes_reconnaissables") is not False:
        avert.append("des personnes peuvent être reconnues : relecture juridique prudente avant publication")

    for champ in ("titre", "angle", "voix"):
        if not film.get(champ):
            err.append(f"film : {champ} manquant")
    if film.get("format") not in FORMATS:
        err.append(f"film : format à choisir parmi {', '.join(FORMATS)}")
    if not nombre(film.get("duree_cible")):
        err.append("film : duree_cible doit être un nombre positif")
    if not scenes:
        err.append("aucune scène")

    total, vus, faits_utilises, persos_vus, lieux_vus = 0, set(), set(), set(), set()
    for i, s in enumerate(scenes, 1):
        nom = s.get("id") or f"scène n° {i}"
        if s.get("id") != f"S{i:02d}":
            err.append(f"{nom} : id attendu S{i:02d}")
        if nom in vus:
            err.append(f"{nom} : id en double")
        vus.add(nom)
        for champ in OBLIGATOIRES:
            if not s.get(champ):
                err.append(f"{nom} : {champ} manquant")
        if s.get("lieu") and s["lieu"] not in lieux:
            err.append(f"{nom} : lieu inconnu « {s['lieu']} »")
        lieux_vus.add(s.get("lieu"))
        for p in s.get("personnages") or []:
            persos_vus.add(p)
            if p not in persos:
                err.append(f"{nom} : personnage inconnu « {p} »")
        if not s.get("faits"):
            err.append(f"{nom} : aucun fait rattaché")
        for f in s.get("faits") or []:
            faits_utilises.add(f)
            if f not in connus:
                err.append(f"{nom} : fait inconnu « {f} »")
            elif connus[f] == "allegue":
                avert.append(f"{nom} : {f} est allégué, la narration doit l'attribuer")
        v = s.get("valeur")
        if not (isinstance(v, list) and len(v) == 2 and all(v)):
            err.append(f"{nom} : valeur doit être [début, fin]")
        elif simplifier(v[0]) == simplifier(v[1]):
            err.append(f"{nom} : rien ne bascule, valeur identique au début et à la fin")
        if s.get("moteur") and s["moteur"] not in MOTEURS:
            err.append(f"{nom} : moteur à choisir parmi {', '.join(MOTEURS)}")
        if not nombre(s.get("duree")):
            err.append(f"{nom} : duree doit être un nombre positif")
            continue
        total += s["duree"]
        if s.get("moteur") == "video" and not 3 <= s["duree"] <= 15:
            avert.append(f"{nom} : {s['duree']} s, hors des 3 à 15 s conseillées en vidéo")
        debit = compter_mots(s.get("narration") or "") / s["duree"]
        if debit > DEBIT_MAX:
            err.append(f"{nom} : narration trop longue ({debit:.1f} mots/s, maximum {DEBIT_MAX})")
        elif debit > DEBIT_CONSEILLE:
            avert.append(f"{nom} : narration serrée ({debit:.1f} mots/s)")

    for nom, champs in [(f"personnage {k}", v) for k, v in persos.items()] + \
                       [(f"lieu {k}", v) for k, v in lieux.items()] + \
                       [(s.get("id"), " ".join(str(s.get(c) or "") for c in IMAGE)) for s in scenes]:
        for mot in COULEURS & set(simplifier(champs).split()):
            avert.append(f"{nom} : « {mot} », le style n'admet que noir, blanc et le rouge du personnage suivi")

    for p in persos:
        if p not in persos_vus:
            avert.append(f"personnage jamais utilisé : {p}")
    for l in lieux:
        if l not in lieux_vus:
            avert.append(f"lieu jamais utilisé : {l}")
    if any(connus.get(f) == "invente" for f in faits_utilises) and not film.get("mention"):
        err.append("film : mention obligatoire, des éléments sont inventés")
    if scenes and nombre(film.get("duree_cible")) and abs(total - film["duree_cible"]) > film["duree_cible"] * 0.1:
        err.append(f"durée totale {total:g} s, cible {film['duree_cible']:g} s (écart maximum 10 %)")

    # Tout ce qui part vers le moteur ou l'écran, fiches comprises.
    contenu = simplifier(json.dumps(plan, ensure_ascii=False))
    for n in faits.get("noms_reels") or []:
        if simplifier(n).strip() and simplifier(n) in contenu:
            err.append(f"nom réel présent dans scenes.json : {n}")
    return err, avert


def verifier(racine, film):
    d = dossier(racine, film)
    faits, plan = lire_json(d / "faits.json"), lire_json(d / "scenes.json")
    return controler(faits, plan)


def lire_style(racine):
    chemin = racine / "style.md"
    if not chemin.is_file():
        raise Erreur("style.md absent")
    m = re.match(r"---\n(.*?)\n---\n(.*)", chemin.read_text(encoding="utf-8"), re.S)
    if not m:
        raise Erreur("style.md : en-tête manquant")
    entete = dict(re.findall(r"^(\w+):\s*(\S+)", m[1], re.M))
    if entete.get("statut") not in ("a-definir", "defini"):
        raise Erreur("style.md : statut doit être a-definir ou defini")
    if entete.get("moteur") not in MOTEURS:
        raise Erreur(f"style.md : moteur à choisir parmi {', '.join(MOTEURS)}")
    return entete["statut"] == "defini", entete["moteur"], m[2].strip()


def decors(lieux):
    """Une demande d'image par lieu, à coller dans ChatGPT avec l'image de référence."""
    L = ["# Décors à générer", "",
         "Une image par lieu, réutilisée dans toutes ses scènes. Joindre `references/style-reference.webp` "
         "et enregistrer le résultat dans `projets/<film>/decors/<lieu>.png`."]
    for nom, description in lieux.items():
        L += ["", f"## {nom}", "", "```text",
              "Crée un décor en grand format paysage 3:2, dans le style de l'image jointe, sans son personnage rouge.",
              f"Lieu : {description}",
              "Style : carte à gratter réaliste, uniquement des lignes blanches sur fond noir absolu, contours fins, "
              "microdétails, hachures croisées. Proportions, textures et perspective photoréalistes. Ombre et lumière "
              "rendues seulement par la densité des traits. Ciel et zones vides entièrement noirs.",
              "Composition : vue latérale de jeu vidéo 2D, un sol continu et dégagé qui traverse toute la largeur dans "
              "le tiers inférieur, du noir derrière la zone où marcheront les personnages.",
              "Une horloge éventuelle a un cadran sans aiguilles : elles sont animées ensuite.",
              "Interdit : personnage, animal, silhouette, texte, cadre, bordure, couleur, dégradé, flou.", "```"]
    return "\n".join(L) + "\n"


def exporter(racine, film, brouillon=False):
    err, _ = verifier(racine, film)
    if err:
        raise Erreur("scènes à corriger avant l'export :\n- " + "\n- ".join(err))
    defini, defaut, style = lire_style(racine)
    if not defini and not brouillon:
        raise Erreur("le style n'est pas défini (style.md). --brouillon pour relire sans style.")
    d = dossier(racine, film)
    plan = lire_json(d / "scenes.json")
    f, scenes = plan["film"], plan["scenes"]

    L = [f"# {f['titre']}", ""]
    if not defini:
        L += ["> BROUILLON : style non défini, ne pas envoyer en production.", ""]
    L += [f"- Format : {f['format']}", f"- Durée : {sum(s['duree'] for s in scenes):g} s",
          f"- Voix : {f['voix']}", f"- Angle : {f['angle']}"]
    if f.get("mention"):
        L.append(f"- Mention à afficher : {f['mention']}")
    if defini:
        L += ["", style]
    debut = 0
    for s in scenes:
        fin = debut + s["duree"]
        L += ["", f"## {s['id']} · {debut:g} à {fin:g} s · moteur {s.get('moteur') or defaut}", "",
              f"**Lieu** : {plan['lieux'][s['lieu']]} {s['moment']}"]
        for p in s.get("personnages") or []:
            couleur = "ROUGE #FF0000, suivi" if p == f["personnage_suivi"] else "BLANC #FFFFFF"
            L.append(f"**Personnage {p} ({couleur})** : {plan['personnages'][p]}")
        for titre, champ in (("Image", "action"), ("Cadrage", "cadrage"), ("Instructions", "instructions"),
                             ("Narration", "narration"), ("Texte à l'écran", "texte_ecran"),
                             ("Sons", "sons"), ("Musique", "musique"), ("Raccord", "raccord")):
            if s.get(champ):
                L.append(f"**{titre}** : {s[champ]}")
        debut = fin
    sortie = d / "moteur"
    sortie.mkdir(exist_ok=True)
    utilises = list(dict.fromkeys(s["lieu"] for s in scenes))
    (sortie / "decors.md").write_text(decors({k: plan["lieux"][k] for k in utilises}), encoding="utf-8")
    # Une ligne vide entre les champs, sinon Markdown les colle.
    texte = "\n".join(L).replace("\n**", "\n\n**")
    (sortie / "instructions.md").write_text(re.sub(r"\n{3,}", "\n\n", texte) + "\n", encoding="utf-8")
    ecrire_json(sortie / "narration.json", {
        "voice": f["voix"], "rate": "+0%",
        "lines": [{"shot": i, "text": s["narration"], "caption": s["narration"]}
                  for i, s in enumerate(scenes, 1) if s.get("narration")]})
    return sortie


def main(argv=None, racine=RACINE):
    p = argparse.ArgumentParser(description=__doc__)
    sp = p.add_subparsers(dest="cmd", required=True)
    for nom, aide in (("nouveau", "crée le dossier d'un film"), ("verifier", "contrôle faits et scènes"),
                      ("moteur", "écrit les instructions du moteur et la narration")):
        c = sp.add_parser(nom, help=aide)
        c.add_argument("film")
        if nom == "moteur":
            c.add_argument("--brouillon", action="store_true", help="exporter même si le style n'est pas défini")
    a = p.parse_args(argv)
    try:
        if a.cmd == "nouveau":
            print(f"créé : {nouveau(racine, a.film)}")
        elif a.cmd == "verifier":
            err, avert = verifier(racine, a.film)
            for e in err:
                print(f"ERREUR  {e}")
            for w in avert:
                print(f"À VOIR  {w}")
            print("à corriger" if err else "scènes valides")
            return 1 if err else 0
        else:
            print(f"écrit : {exporter(racine, a.film, a.brouillon)}")
    except Erreur as e:
        print(f"erreur : {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
