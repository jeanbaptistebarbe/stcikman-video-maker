// Lit la mise en scène (champ `jeu`) et donne l'état du plan à l'instant t. Aucun dessin ici.
import { PAS, borne, doux, melange, pose } from './bonhomme.mjs'
import { perspective, plat } from './plans.mjs'

export const ECHELLE = 1.9 // taille des personnages dans un décor de 1920 de haut
export const [LARGEUR, HAUTEUR] = [1080, 1920]
const POSTURES = {
  debout: {}, voute: { incline: 20 }, penche: { incline: 32 },
  accroupi: { accroupi: 1 }, assis: { assis: 1 }, 'assis-voute': { assis: 1, incline: 30 },
  'assis-sol': { assis: 1, bas: 1 }, 'assis-sol-voute': { assis: 1, bas: 1, incline: 34 }, renverse: { incline: -16 }, tombe: { chute: 1 },
}
const ACTIONS = ['marche', 'tourne', 'posture', 'main', 'lache', 'gauche', 'lacheGauche', 'tient', 'salue', 'revele']
// Ce que chaque angle sait jouer, en dehors du profil qui sait tout.
const PERMIS = { dessus: ['marche', 'tourne', 'revele'], dos: ['marche', 'revele'], insert: ['main', 'lache', 'revele'] }
const GESTE = 0.45 // secondes pour prendre une posture ou tendre la main

export class Erreur extends Error {}

const minutes = h => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(h)
  if (!m) throw new Erreur(`heure illisible : ${h}`)
  return m[1] * 60 + +m[2]
}

/** Prépare une scène : repères résolus, marches chaînées. Lève une Erreur nommant la scène. */
export function preparer(scene, plan, decor) {
  const jeu = scene.jeu
  const faute = m => { throw new Erreur(`${scene.id} : ${m}`) }
  if (!jeu) faute('champ jeu manquant')
  const point = v => {
    if (typeof v === 'number') return [v, null]
    if (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) return v
    const r = decor.reperes?.[v]
    if (!r) faute(`repère inconnu « ${v} »`)
    return Array.isArray(r) ? r : [r, null]
  }
  const instant = a => {
    if (!Number.isFinite(a.t) || a.t < 0 || a.t > scene.duree) faute(`instant hors de la scène : ${JSON.stringify(a)}`)
  }
  const vueDecor = decor.vue ?? 'profil'
  if (!['profil', 'dessus', 'insert'].includes(vueDecor)) faute(`vue de décor inconnue « ${vueDecor} »`)
  if (vueDecor !== 'profil') for (const k of ['objets', 'foule']) if (jeu[k]) faute(`${k} : seulement dans un décor de profil`)
  const acteurs = (jeu.acteurs ?? []).map(a => {
    if (a.visible && !(a.visible.length === 2 && a.visible[0] < a.visible[1])) faute(`« ${a.qui} » : visible attend [début, fin]`)
    if (a.sol && !decor.sols?.[a.sol]) faute(`sol inconnu « ${a.sol} »`)
    const vue = vueDecor === 'profil' ? a.vue ?? 'profil' : vueDecor
    if (a.vue && a.vue !== vue || !['profil', 'dos', 'dessus', 'insert'].includes(vue) || vue === 'dessus' && vueDecor !== vue || vue === 'insert' && vueDecor !== vue) faute(`« ${a.qui} » : la vue « ${a.vue} » ne va pas avec ce décor`)
    if (!scene.personnages.includes(a.qui)) faute(`« ${a.qui} » joue sans être dans personnages`)
    const apparence = plan.apparences?.[a.qui] ?? {}
    const e = ECHELLE * (a.taille ?? apparence.taille ?? 1) * (decor.echelle ?? 1)
    const actions = [...(a.actions ?? [])].sort((p, q) => p.t - q.t)
    if (vue !== 'profil') {
      for (const c of actions) {
        instant(c)
        const noms = Object.keys(c).filter(k => k !== 't' && k !== 'fin')
        if (noms.length !== 1 || !PERMIS[vue].includes(noms[0])) faute(`action impossible en vue « ${vue} » : ${JSON.stringify(c)}`)
      }
      for (const k of ['posture', 'tient', 'hauteur', 'sens']) if (a[k] !== undefined) faute(`« ${a.qui} » : ${k} n'existe pas en vue « ${vue} »`)
      return { ...a, e, vue, apparence, actions, ...parcours(a, vue, e, actions) }
    }
    let x = point(a.x)[0], sens = a.sens ?? 1
    const marches = [], sensAuTemps = [{ t: 0, sens }]
    for (const c of actions) {
      instant(c)
      const noms = Object.keys(c).filter(k => !['t', 'fin', 'recule'].includes(k))
      if (noms.length !== 1 || !ACTIONS.includes(noms[0])) faute(`action non comprise : ${JSON.stringify(c)}`)
      if (c.posture && !POSTURES[c.posture]) faute(`posture inconnue « ${c.posture} »`)
      if (c.tourne) sensAuTemps.push({ t: c.t, sens: sens = Math.sign(c.tourne) })
      if ('marche' in c) {
        const but = point(c.marche)[0], d = Math.abs(but - x)
        if (!(c.fin > c.t && c.fin <= scene.duree)) faute(`marche de « ${a.qui} » : fin manquante ou hors de la scène`)
        if (marches.length && c.t < marches.at(-1).fin) faute(`« ${a.qui} » : deux marches en même temps`)
        const rythme = d / (PAS * e) / (c.fin - c.t)
        if (rythme > 4) faute(`« ${a.qui} » devrait faire ${rythme.toFixed(1)} pas par seconde`)
        if (c.recule) { if (Math.sign(but - x) === sens) faute(`« ${a.qui} » recule vers l'avant`) } else sens = Math.sign(but - x) || sens
        sensAuTemps.push({ t: c.t, sens })
        marches.push({ t: c.t, fin: c.fin, x0: x, d, sens, recule: !!c.recule })
        x = but
      }
    }
    const mains = actions.filter(c => 'main' in c || 'lache' in c).map(c => ({ ...c, but: 'main' in c && c.main !== 'aiguille' ? point(c.main) : null }))
    for (const m of mains) if (m.but && m.but[1] === null) faute(`main de « ${a.qui} » : il faut un point [x, y]`)
    const gauches = actions.filter(c => 'gauche' in c || 'lacheGauche' in c).map(c => 'gauche' in c ? { t: c.t, main: true, but: point(c.gauche) } : { t: c.t, lache: true })
    for (const m of gauches) if (m.but && m.but[1] === null) faute(`main gauche de « ${a.qui} » : il faut un point [x, y]`)
    return { ...a, x: point(a.x)[0], e, apparence, actions, marches, mains, gauches, sensAuTemps }
  })
  // Hors du profil, un personnage se place et se déplace librement sur le sol : points [x, y].
  function parcours(a, vue, e, actions) {
    const lieu = (v, quoi) => {
      const [x, y] = point(v)
      if (y === null && vue !== 'dos') faute(`${quoi} de « ${a.qui} » : il faut un point [x, y]`)
      return [x, y ?? decor.terrain(x)]
    }
    const depart = lieu(a.x, 'place'), marches = [], mains = []
    if (vue === 'insert') {
      for (const c of actions) if (!c.revele) mains.push({ ...c, but: 'main' in c ? lieu(c.main, 'main') : null })
      return { x: depart[0], y: depart[1], marches, mains }
    }
    let proj = plat
    if (vue === 'dos' && decor.horizon !== undefined) {
      proj = perspective(decor.horizon, decor.terrain(depart[0]), decor.fuite ?? decor.l / 2)
      if (depart[1] <= decor.horizon) faute(`« ${a.qui} » est placé au-dessus de l'horizon`)
    }
    let ici = proj.terrain(depart), cap = a.cap === undefined ? null : a.cap * Math.PI / 180
    const caps = []
    for (const c of actions) {
      if ('tourne' in c) caps.push({ t: c.t, cap: c.tourne * Math.PI / 180 })
      if (!('marche' in c)) continue
      if (vue === 'dos' && decor.horizon === undefined) faute('marcher de dos demande `horizon` dans la fiche du décor')
      const but = lieu(c.marche, 'marche')
      if (vue === 'dos' && but[1] <= decor.horizon) faute(`« ${a.qui} » marche au-dessus de l'horizon`)
      const w = proj.terrain(but), v = [w[0] - ici[0], w[1] - ici[1]], d = Math.hypot(...v)
      if (vue === 'dos' && v[1] > 1) faute(`« ${a.qui} » est de dos, il ne peut que s'éloigner`)
      if (!(c.fin > c.t && c.fin <= scene.duree)) faute(`marche de « ${a.qui} » : fin manquante ou hors de la scène`)
      if (marches.length && c.t < marches.at(-1).fin) faute(`« ${a.qui} » : deux marches en même temps`)
      const rythme = d / (PAS * e) / (c.fin - c.t)
      if (rythme > 4) faute(`« ${a.qui} » devrait faire ${rythme.toFixed(1)} pas par seconde`)
      if (d < 1) continue
      caps.push({ t: c.t, cap: Math.atan2(v[1], v[0]) })
      marches.push({ t: c.t, fin: c.fin, d, de: ici, u: v.map(k => k / d) })
      ici = w
    }
    caps.sort((p, q) => p.t - q.t)
    caps.unshift({ t: -9, cap: cap ?? caps[0]?.cap ?? 0 })
    return { x: depart[0], depart: proj.terrain(depart), proj, marches, mains, caps }
  }
  const camera = (jeu.camera ?? []).map(c => {
    instant(c)
    const suivi = acteurs.findIndex(a => a.qui === c.x)
    return { t: c.t, zoom: c.zoom ?? 1, y: c.y ?? null, suivi, x: suivi < 0 ? point(c.x)[0] : null }
  })
  if (camera.some(c => !(c.zoom >= 1))) faute('le zoom de la caméra ne descend pas sous 1')
  if (!camera.length) faute('jeu.camera est vide')
  const horloge = (jeu.horloge ?? []).map(h => ({ t: h.t, m: minutes(h.heure) }))
  const nf = decor.fenetres?.length ?? 0
  for (const f of jeu.fenetres ?? []) {
    if (!(Number.isInteger(f.n) && f.n >= 0 && f.n < nf)) faute(`fenêtre ${f.n} inconnue, le décor en a ${nf}`)
    if (f.eteint !== undefined) instant({ t: f.eteint })
  }
  const lumiere = jeu.lumiere ?? [{ t: 0, niveau: 1 }]
  return { scene, jeu, foule: jeu.foule ? foule(jeu.foule) : [], acteurs, camera, horloge, lumiere, decor }
}

/** Silhouettes immobiles, en rangs jusqu'à l'horizon. Elles apparaissent du centre vers les bords, de plus en plus vite. */
function foule({ debut = 1, fin = 5, rangs = 9 }) {
  let g = 5
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647, L = []
  for (let r = 0; r < rangs; r++) {
    const y = 620 + 700 * 0.8 ** (rangs - 1 - r), e = (y - 620) / 440
    for (let x = 1440 - Math.ceil(1500 / (190 * e)) * 190 * e + (r % 2 ? 0 : 95 * e) * (r < rangs - 1); x < 2940; x += 190 * e) {
      const premier = r === rangs - 1 && Math.abs(x - 1440) < 1
      const d = premier ? -1 : Math.hypot(x - 1440, (y - 1320) * 1.6) * (0.6 + 0.8 * alea())
      L.push({ d, y, pose: pose({ x0: x + (premier ? 0 : (alea() - 0.5) * 50 * e), sens: premier || alea() < 0.5 ? 1 : -1, arret: 1, incline: 2 + alea() * 6, echelle: e * (0.92 + alea() * 0.14), terrain: () => y, bras: [[-15, -6], [13, 24]] }) })
    }
  }
  L.sort((a, b) => a.d - b.d).forEach((s, i) => { s.t = i ? debut + (fin - debut) * Math.sqrt(i / L.length) : 0 })
  return L.sort((a, b) => a.y - b.y)
}

// Trapèze : départ et arrêt progressifs, vitesse constante entre les deux.
function avancee(m, t) {
  const T = m.fin - m.t, r = Math.min(0.35, T / 3), u = Math.min(T, Math.max(0, t - m.t)), v = m.d / (T - r)
  if (u < r) return v * u * u / (2 * r)
  if (u > T - r) return m.d - v * (T - u) ** 2 / (2 * r)
  return v * (u - r / 2)
}

const dernier = (liste, t) => liste.filter(c => c.t <= t).at(-1)

function entreCles(cles, t, lire) {
  const i = cles.findLastIndex(c => c.t <= t)
  if (i < 0) return lire(cles[0])
  if (i === cles.length - 1) return lire(cles[i])
  const u = doux((t - cles[i].t) / (cles[i + 1].t - cles[i].t))
  return lire(cles[i]).map((v, k) => melange(v, lire(cles[i + 1])[k], u))
}

/** Point de la grande aiguille là où une main peut la tenir. */
export function aiguille(horloge, m) {
  const a = m / 60 * 2 * Math.PI
  return [horloge.x + Math.sin(a) * horloge.r * 0.2, horloge.y - Math.cos(a) * horloge.r * 0.2]
}

const repos = (m, t) => m ? Math.max(1 - doux((t - m.t) / 0.25), doux((t - m.fin) / 0.35)) : 1
const vu = (a, t) => !a.visible || (t >= a.visible[0] && t < a.visible[1])
const cache = (a, t) => !!a.ombre && !a.actions.some(c => c.revele && c.t <= t)

/** Main : on tend, on tient, on lâche ; deux gestes enchaînés passent d'un but à l'autre. */
function geste(a, t, but, mains = a.mains) {
  const j = mains.findLastIndex(c => c.t <= t)
  if (j < 0) return [null, 0]
  const c = mains[j], avant = mains[j - 1], u = doux((t - c.t) / GESTE)
  if ('lache' in c) return avant && 'main' in avant ? [but(avant), 1 - u] : [null, 0]
  if (avant && 'main' in avant) { const b = but(avant), n = but(c); return [b.map((v, k) => melange(v, n[k], u)), 1] }
  return [but(c), c.t === 0 ? 1 : u] // à 0, le geste est déjà fait
}

/** Acteur vu de dessus, de dos, ou réduit à son bras. */
function acteurLibre(a, t) {
  const commun = { qui: a.qui, visible: vu(a, t), vue: a.vue, ombre: cache(a, t), accessoire: a.accessoire !== undefined ? a.accessoire : a.apparence.accessoire }
  if (a.vue === 'insert') { const [main, prise] = geste(a, t, c => c.but); return { ...commun, x: a.x, y: a.y, e: a.e, main, prise } }
  const m = dernier(a.marches, t), d = m ? avancee(m, t) : 0
  const [x, y, s] = a.proj.ecran(m ? m.de.map((v, k) => v + m.u[k] * d) : a.depart)
  const i = a.caps.findLastIndex(c => c.t <= t), de = a.caps[Math.max(0, i - 1)].cap, ecart = a.caps[i].cap - de
  return { ...commun, x, y, e: a.e * s, d: d / a.e, arret: repos(m, t), cap: de + Math.atan2(Math.sin(ecart), Math.cos(ecart)) * doux((t - a.caps[i].t) / 0.35) }
}

function acteur(a, t, p, heure) {
  if (a.vue && a.vue !== 'profil') return acteurLibre(a, t)
  const m = dernier(a.marches, t)
  const x0 = m?.x0 ?? a.x, d = m ? avancee(m, t) * (m.recule ? -1 : 1) : 0
  const arret = repos(m, t)
  // Mélange de la posture précédente vers la nouvelle.
  const base = { incline: a.apparence.incline ?? 3, accroupi: 0, assis: 0, bas: 0, chute: 0 }
  const complete = nom => ({ ...base, ...POSTURES[nom] })
  const postures = [{ t: -9, posture: a.posture ?? 'debout' }, ...a.actions.filter(c => c.posture)]
  const i = postures.findLastIndex(c => c.t <= t)
  const de = complete(postures[Math.max(0, i - 1)].posture), vers = complete(postures[i].posture)
  const q = doux((t - postures[i].t) / GESTE)
  const corps = Object.fromEntries(Object.keys(base).map(k => [k, melange(de[k], vers[k], q)]))
  const [main, prise] = geste(a, t, c => c.main === 'aiguille' ? aiguille(p.decor.horloge, heure) : c.but)
  const [gauche, priseGauche] = geste(a, t, c => c.but, a.gauches)
  const s = dernier(a.actions.filter(c => 'salue' in c), t)
  let bras = null
  if (s) {
    const k = doux((t - s.t) / 0.4) * (1 - doux((t - s.t - 1.4) / 0.4))
    if (k > 0) bras = [[-15, -6], [melange(13, 95, k), melange(24, 165, k) + 16 * Math.sin((t - s.t) * 9) * k]]
  }
  const tient = dernier(a.actions.filter(c => 'tient' in c), t)
  const sens = dernier(a.sensAuTemps, t).sens
  const sol = a.sol ? p.decor.sols[a.sol] : p.decor.terrain, h = a.hauteur ?? 0
  return {
    qui: a.qui, visible: vu(a, t), accessoire: a.accessoire !== undefined ? a.accessoire : a.apparence.accessoire,
    ombre: cache(a, t), tient: tient ? tient.tient : a.tient ?? null, vise: a.vise,
    x: x0 + (m?.sens ?? sens) * d,
    // Après un demi-tour sur place, la pose repart de la position atteinte.
    pose: m && sens === m.sens
      ? { x0, d, sens, arret, ...corps, bras, main, prise, gauche, priseGauche, echelle: a.e, terrain: x => sol(x) - h }
      : { x0: x0 + (m?.sens ?? 1) * d, d: 0, sens, arret: 1, ...corps, bras, main, prise, gauche, priseGauche, echelle: a.e, terrain: x => sol(x) - h },
  }
}

export function etat(p, t) {
  const heure = p.horloge.length ? entreCles(p.horloge.map(h => ({ ...h })), t, h => [h.m])[0] : 600
  const acteurs = p.acteurs.map(a => acteur(a, t, p, heure))
  // Chaque repère de caméra est ramené dans le décor avant le mélange, le mouvement reste donc régulier.
  const [x, y, zoom] = entreCles(p.camera, t, c => {
    const l = LARGEUR / c.zoom, h = HAUTEUR / c.zoom
    const x = Math.min(p.decor.l - l / 2, Math.max(l / 2, c.suivi < 0 ? c.x : acteurs[c.suivi].x))
    // Sans hauteur imposée, le sol reste aux deux tiers de l'écran, au-dessus des sous-titres.
    // Vu de dessus, la caméra suit aussi en hauteur ; un insert est centré.
    const libre = (p.decor.vue ?? 'profil') !== 'profil'
    const y = c.y ?? (!libre ? p.decor.terrain(x) - 0.15 * h : c.suivi < 0 ? HAUTEUR / 2 : acteurs[c.suivi].y)
    return [x, Math.min(HAUTEUR - h / 2, Math.max(h / 2, y)), c.zoom]
  })
  const l = p.lumiere.findLastIndex(c => c.t <= t), n = p.lumiere[Math.max(0, l)], avant = p.lumiere[Math.max(0, l - 1)]
  const niveau = n.rampe ? melange(avant.niveau, n.niveau, borne((t - n.t) / n.rampe)) : n.niveau
  return { heure, acteurs, camera: { x, y, zoom }, niveau }
}

/** Instants où un pied se pose, pour les bruits de pas. */
export function pas(p) {
  const L = []
  for (const a of p.acteurs) for (const m of a.marches) {
    let vus = 0
    for (let t = m.t; t <= m.fin; t += 0.01) {
      const n = Math.floor(avancee(m, t) / (PAS * a.e))
      if (n > vus) { L.push(+t.toFixed(2)); vus = n }
    }
  }
  return L.sort((a, b) => a - b)
}
