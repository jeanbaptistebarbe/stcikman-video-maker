#!/usr/bin/env python3
"""Voix française et minutage des sous-titres, scène par scène : .venv/bin/python outils/voix.py <film>

Le texte de la narration est envoyé au service vocal de Microsoft (Edge TTS)."""
import asyncio
import hashlib
import json
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
LARGEUR = 24  # caractères par sous-titre


def lettres(t):
    return len(re.sub(r"\W", "", t))


def sous_titres(texte, mots):
    """Regroupe le texte d'origine, ponctuation comprise, sur les mots minutés par la voix."""
    # La voix regroupe parfois plusieurs mots (« 16 h 10 », « 1 750 signalements ») et en coupe d'autres :
    # on avance des deux côtés jusqu'à retomber sur le même nombre de lettres.
    jetons, i, ecart = [], 0, 0
    for brut in texte.split():
        n = lettres(brut)
        if not n and jetons:  # ponctuation isolée : « ? », « : »
            jetons[-1]["texte"] += "\u00a0" + brut
            continue
        if ecart > 0:
            jetons[-1]["texte"] += "\u00a0" + brut
        else:
            if n and i >= len(mots):
                raise ValueError(f"mot sans minutage : {brut}")
            jetons.append({"texte": brut, "t": mots[i]["t"], "fin": mots[i]["fin"]})
        ecart -= n
        while ecart < 0 and i < len(mots):
            ecart += lettres(mots[i]["mot"])
            jetons[-1]["fin"] = mots[i]["fin"]
            i += 1
    if ecart or i < len(mots):
        raise ValueError("la voix et le texte ne correspondent pas")
    groupes = []
    for j in jetons:
        g = groupes[-1] if groupes else None
        large = LARGEUR + 6 * bool(re.search(r"[.!?…]$", j["texte"]))  # pas de mot seul en fin de phrase
        if g and len(g["texte"]) + 1 + len(j["texte"]) <= large and not re.search(r"[.!?…]$", g["texte"]):
            g["texte"] += " " + j["texte"]
            g["fin"] = j["fin"]
        else:
            groupes.append(dict(j))
    for a, b in zip(groupes, groupes[1:]):  # pas de clignotement entre deux groupes proches
        a["fin"] = b["t"] if b["t"] - a["fin"] < 0.6 else a["fin"] + 0.3
    if groupes:
        groupes[-1]["fin"] += 0.4
    return groupes


async def dire(voix, texte, mp3):
    import edge_tts
    mots, son = [], bytearray()
    async for m in edge_tts.Communicate(texte, voix, rate="-4%", boundary="WordBoundary").stream():
        if m["type"] == "audio":
            son += m["data"]
        elif m["type"] == "WordBoundary":
            t = m["offset"] / 1e7
            mots.append({"mot": m["text"], "t": round(t, 3), "fin": round(t + m["duration"] / 1e7, 3)})
    if not son or not mots:
        raise RuntimeError("le service vocal n'a rien renvoyé")
    mp3.write_bytes(son)
    return mots


async def produire(d):
    import edge_tts
    plan = json.loads((d / "scenes.json").read_text(encoding="utf-8"))
    voix = plan["film"]["voix"]
    # Le service remplace en silence une voix retirée : on refuse plutôt que de changer de narrateur.
    if voix not in {v["ShortName"] for v in await edge_tts.list_voices()}:
        raise RuntimeError(f"voix inconnue : {voix}")
    sortie = d / "voix"
    sortie.mkdir(exist_ok=True)
    for s in plan["scenes"]:
        mp3, fiche = sortie / f"{s['id']}.mp3", sortie / f"{s['id']}.json"
        texte = s.get("narration") or ""
        if not texte:
            mp3.unlink(missing_ok=True)
            fiche.unlink(missing_ok=True)
            continue
        cle = hashlib.sha256(f"{voix}|{texte}".encode()).hexdigest()
        if mp3.exists() and fiche.exists() and json.loads(fiche.read_text(encoding="utf-8"))["cle"] == cle:
            continue
        mots = await dire(voix, texte, mp3)
        fiche.write_text(json.dumps({"cle": cle, "duree": mots[-1]["fin"], "sous_titres": sous_titres(texte, mots)},
                                    ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{s['id']} : {mots[-1]['fin']:.1f} s de voix pour {s['duree']} s")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    try:
        asyncio.run(produire(RACINE / "projets" / sys.argv[1]))
    except Exception as e:
        sys.exit(f"erreur : {e}")
