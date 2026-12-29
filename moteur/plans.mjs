// Autres angles que le profil : un corps en volume, vu de dessus ou de dos, et le bras seul des inserts.
import { PAS, melange, pli } from './bonhomme.mjs'
const { sin, cos, PI, floor, max, min, sqrt } = Math
const APPUI = 0.6, TRAIT = 18, TETE = 29
const FOCALE = 1800 // en pixels, règle la vitesse à laquelle un personnage de dos rapetisse

/**
 * Corps en marche, à l'échelle 1 : [avant, droite, hauteur], origine au sol sous le bassin.
 * Comme de profil, les appuis ne dépendent que de la distance d : un pied posé ne glisse pas.
 */
export function corps(d, arret) {
  const cycle = 2 * PAS, phase = d / cycle + 0.5
  const pieds = [0, 1].map(i => {
    const c = phase + i / 2, n = floor(c), u = c - n, plante = k => (k + APPUI / 2 - 0.5 - i / 2) * cycle - d
    const q = max(0, (u - APPUI) / (1 - APPUI)), a = melange(plante(n), plante(n + 1), q * q * (3 - 2 * q))
    return [a * (1 - arret), (i ? 1 : -1) * 15, TRAIT / 2 + 20 * sin(PI * q) * (1 - arret)]
  })
  const bassin = min(...pieds.map(([a, , z]) => sqrt(max(1, 115 ** 2 - a * a)) + z)), epaules = bassin + 68, b = 32 * cos(2 * PI * phase) * (1 - arret) * PI / 180
  return {
    tronc: [[0, 0, bassin], [2, 0, epaules], [4, 0, epaules + 44]],
    jambes: pieds.map(p => {
      const g = pli([0, -bassin], [p[0], -p[2]], 58, 58, 1)
      return [[0, 0, bassin], [g[0], p[1] * 0.75, -g[1]], p, [p[0] + 20, p[1] * 1.25, p[2]]]
    }),
    bras: [-1, 1].map(s => [[2, 0, epaules], [2 + 46 * sin(s * b), s * 27, epaules - 40 * cos(b)], [6 + 90 * sin(s * b), s * 33, epaules - 84 * cos(b)]]),
  }
}

/** Sol vu en perspective : passe de l'écran au terrain et retour. À hauteur `sol`, l'échelle vaut 1. */
export function perspective(horizon, sol, fuite) {
  return {
    terrain: ([x, y]) => { const z = (sol - horizon) / (y - horizon); return [(x - fuite) * z, -z * FOCALE] },
    ecran: ([x, p]) => { const z = -p / FOCALE; return [fuite + x / z, horizon + (sol - horizon) / z, 1 / z] },
  }
}
export const plat = { terrain: p => p, ecran: p => [...p, 1] }

// Accessoires dans le repère de la tête, rayon 29. De dos, y vers le bas ; de dessus, x vers l'avant.
const rond = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 2 * PI) }
const visiere = c => { c.moveTo(18, -27); c.quadraticCurveTo(62, 0, 18, 27); c.closePath() }
const ACCESSOIRES = {
  dos: {
    casquette: [c => { c.moveTo(-33, -5); c.bezierCurveTo(-33, -52, 33, -52, 33, -5); c.closePath() }, c => { c.moveTo(-34, -3); c.lineTo(34, -3) }],
    kepi: [c => { c.moveTo(-30, -10); c.lineTo(-27, -47); c.lineTo(27, -47); c.lineTo(30, -10); c.closePath() }, c => { c.moveTo(-31, -8); c.lineTo(31, -8) }],
    chignon: [c => rond(c, 0, -30, 15), c => c.arc(0, -30, 16, 0.3, PI - 0.3)],
  },
  dessus: {
    casquette: [visiere, c => c.arc(0, 0, 29, -0.9, 0.9)],
    kepi: [visiere, c => { c.arc(0, 0, 29, -0.9, 0.9); rond(c, 0, 0, 17) }],
    chignon: [c => rond(c, -30, 0, 14), c => c.arc(-30, 0, 15, -1.2, 1.2)],
  },
}

function silhouette(c, lignes, tete, e, couleur, cache, accessoire, angle) {
  c.lineCap = c.lineJoin = 'round'
  // Les liserés suivent la taille : un personnage minuscule n'est pas mangé par son contour.
  const m = min(1.4, max(0.5, e / 1.9))
  for (const [teinte, marge] of cache ? [['#000000', 14 * m], ['#FFFFFF', 5 * m], ['#000000', 0]] : [['#000000', 9 * m], [couleur, 0]]) {
    c.strokeStyle = c.fillStyle = teinte; c.lineWidth = TRAIT * e + marge
    for (const l of lignes) { c.beginPath(); l.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke() }
    if (!tete) continue
    c.beginPath(); c.arc(...tete, TETE * e + marge / 2, 0, 2 * PI); c.fill()
    if (!accessoire) continue
    c.save(); c.translate(...tete); c.rotate(angle); c.scale(e, e)
    c.beginPath(); accessoire[0](c); c.fill(); c.lineWidth = marge / e
    if (marge) c.stroke()
    else { c.beginPath(); accessoire[1](c); c.strokeStyle = cache ? '#FFFFFF' : '#000000'; c.lineWidth = 4; c.stroke() }
    c.restore()
  }
}

const lignes = (k, projeter) => [k.tronc, ...k.jambes, ...k.bras].map(l => l.map(projeter))

/** a : {x, y, e, d, arret, cap}, cap en radians. soleil : [direction de l'ombre en degrés, longueur]. */
export function dessinerDessus(c, a, couleur, soleil) {
  const k = corps(a.d, a.arret), [u, v] = [cos(a.cap), sin(a.cap)], s = soleil[0] * PI / 180
  const au = ([f, l]) => [a.x + a.e * (f * u - l * v), a.y + a.e * (f * v + l * u)]
  const porte = p => { const [x, y] = au(p), z = p[2] * soleil[1] * a.e; return [x + cos(s) * z, y + sin(s) * z] }
  // Ombre portée : silhouette noire et fin contour clair, elle se lit sur un sol gravé.
  const o = lignes(k, porte), t = porte(k.tronc[2])
  c.lineCap = c.lineJoin = 'round'
  for (const [teinte, marge] of [['#8C8C8C', 3], ['#000000', 0]]) {
    c.strokeStyle = c.fillStyle = teinte; c.lineWidth = TRAIT * a.e + marge
    for (const l of o) { c.beginPath(); l.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke() }
    c.beginPath(); c.ellipse(...t, TETE * a.e * max(1, soleil[1] * 0.8) + marge / 2, TETE * a.e + marge / 2, s, 0, 2 * PI); c.fill()
  }
  // Le corps d'abord, puis la tête cernée de noir, sinon elle se fond dans les épaules.
  silhouette(c, lignes(k, au), null, a.e, couleur, a.ombre)
  silhouette(c, [], au(k.tronc[2]), a.e, couleur, a.ombre, ACCESSOIRES.dessus[a.accessoire], a.cap)
}

export function dessinerDos(c, a, couleur) {
  const k = corps(a.d, a.arret), roulis = 3 * sin(2 * PI * (a.d / (2 * PAS) + 0.5)) * (1 - a.arret)
  const au = ([f, l, z]) => [a.x + a.e * (l + roulis * min(1, z / 150)), a.y - a.e * (z + f * 0.14)]
  silhouette(c, lignes(k, au), au(k.tronc[2]), a.e, couleur, a.ombre, ACCESSOIRES.dos[a.accessoire], 0)
}

/** Insert : le bras entre dans le cadre, bout arrondi, sans main dessinée. */
export function dessinerBras(c, a, couleur) {
  if (a.prise > 0) silhouette(c, [[[a.x, a.y], [melange(a.x, a.main[0], a.prise), melange(a.y, a.main[1], a.prise)]]], null, a.e, couleur, a.ombre)
}
