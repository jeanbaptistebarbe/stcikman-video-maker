// Bonhomme bâton : postures, marche et dessin. Unités en pixels du décor, y vers le bas.
export const ROUGE = '#FF0000', BLANC = '#FFFFFF'
export const PAS = 88 // distance entre deux appuis, à l'échelle 1
const CORPS = { cuisse: 58, tibia: 58, tronc: 68, cou: 44, tete: 29, bras: 46, avant: 44, trait: 18, pied: 24 }
const APPUI = 0.6 // part du cycle où le pied reste au sol
const { sin, cos, PI, hypot, sqrt, min, max, floor } = Math

export const borne = x => min(1, max(0, x))
export const doux = x => (x = borne(x), x * x * (3 - 2 * x))
export const melange = (a, b, t) => a + (b - a) * t

/** Sol défini par des points [x, y], interpolé en ligne droite. */
export function sol(points) {
  return x => {
    if (x <= points[0][0]) return points[0][1]
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i]
      if (x <= x1) return melange(y0, y1, (x - x0) / (x1 - x0))
    }
    return points.at(-1)[1]
  }
}

// Articulation entre a et b ; cote = 1 plie vers la droite quand b est sous a.
export function pli(a, b, l1, l2, cote) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const d = min(hypot(dx, dy), l1 + l2 - 0.01) || 0.01
  const u = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = sqrt(max(0, l1 * l1 - u * u)) * cote
  return [a[0] + (dx * u + dy * h) / d, a[1] + (dy * u - dx * h) / d]
}

/**
 * Pose de marche. x0 : départ ; d : distance déjà parcourue ; arret : 0 en marche, 1 pieds rassemblés.
 * incline : degrés vers l'avant ; accroupi, assis, bas (assis à même le sol), chute : 0 à 1 ; main, gauche : point visé, atteint quand prise vaut 1.
 * Les appuis ne dépendent que de la distance, un pied posé ne glisse donc jamais.
 */
export function pose({ x0, d = 0, sens = 1, arret = 0, terrain, echelle: e = 1, bras = null, incline = 5,
  accroupi = 0, assis = 0, bas = 0, chute = 0, main = null, prise = 0, gauche = null, priseGauche = 0 }) {
  const cycle = 2 * PAS * e, x = x0 + sens * d
  const pieds = [0, 1].map(i => {
    const c = d / cycle + 0.5 + i / 2, n = floor(c), u = c - n
    const plante = k => x0 + sens * (k + APPUI / 2 - 0.5 - i / 2) * cycle
    let px = plante(n), lever = 0, angle = 0
    if (u > APPUI) {
      const q = (u - APPUI) / (1 - APPUI)
      px = melange(px, plante(n + 1), doux(q))
      lever = 17 * e * sin(PI * q)
      angle = melange(35, -18, q) * sin(PI * q)
    }
    // Rassemblement : seul un pied éloigné de sa place de repos se soulève.
    const repos = x + sens * ((i ? 17 : -17) + 42 * assis + 32 * bas) * e, ecart = min(1, Math.abs(repos - px) / (30 * e))
    lever = melange(lever, 0, arret) + 10 * e * sin(PI * arret) * ecart
    px = melange(px, repos, arret)
    return { p: [px, terrain(px) - CORPS.trait * e / 2 - lever], angle: angle * (1 - arret) }
  })
  const jambe = (CORPS.cuisse + CORPS.tibia) * e
  const haut = min(...pieds.map(({ p }) => sqrt(max(1, (jambe * melange(0.985, 0.998, arret)) ** 2 - (p[0] - x) ** 2)) - p[1]))
  const debout = -haut + 46 * accroupi * e
  const hanche = [x, melange(debout, terrain(x) - melange(62, 13, bas) * e, assis)]
  const vers = (p, l, deg) => [p[0] + sens * l * e * sin(deg * PI / 180), p[1] + l * e * cos(deg * PI / 180)]
  const penche = incline + 22 * accroupi
  const epaule = vers(hanche, CORPS.tronc, 180 - penche), tete = vers(epaule, CORPS.cou, 180 - penche)
  const balance = 32 * cos(2 * PI * (d / cycle + 0.5)) * (1 - arret) // bras opposés aux jambes
  const angles = bras ?? [[-balance - 15 * arret, -balance + melange(20, -6, arret)], [balance + 13 * arret, balance + melange(20, 24, arret)]]
  // Assis par terre, les mains reposent sur les genoux au lieu de traverser le sol.
  const poses = angles.map((v, i) => v.map((w, k) => melange(w, [[38, 72], [48, 84]][i][k], bas)))
  const membres = poses.map(([a, b]) => { const c = vers(epaule, CORPS.bras, a); return [epaule, c, vers(c, CORPS.avant, b)] })
  for (const [i, vise, p] of [[1, main, prise], [0, gauche, priseGauche]]) if (vise && p > 0) {
    const repos = membres[i][2], portee = (CORPS.bras + CORPS.avant) * e * 0.995
    let but = [melange(repos[0], vise[0], p), melange(repos[1], vise[1], p)]
    const loin = hypot(but[0] - epaule[0], but[1] - epaule[1])
    if (loin > portee) but = epaule.map((v, k) => v + (but[k] - v) * portee / loin)
    membres[i] = [epaule, pli(epaule, but, CORPS.bras * e, CORPS.avant * e, -sens), but]
  }
  // Chute en arrière : toute la silhouette pivote autour des pieds.
  const pivot = [x - sens * 17 * e, terrain(x) - CORPS.trait * e / 2], w = -sens * chute * PI / 2
  const tourner = ([a, b]) => chute ? [pivot[0] + (a - pivot[0]) * cos(w) - (b - pivot[1]) * sin(w),
    pivot[1] + (a - pivot[0]) * sin(w) + (b - pivot[1]) * cos(w)] : [a, b]
  return {
    sens, e, inclinaison: sens * penche * PI / 180 + w, epaule: tourner(epaule), tete: tourner(tete), hanche: tourner(hanche),
    jambes: pieds.map(({ p, angle }) => ({
      points: [hanche, pli(hanche, p, CORPS.cuisse * e, CORPS.tibia * e, sens), p].map(tourner),
      pointe: tourner([p[0] + sens * CORPS.pied * e * cos(angle * PI / 180), p[1] + CORPS.pied * e * sin(angle * PI / 180)]),
    })),
    bras: membres.map(m => m.map(tourner)),
  }
}

// Repère de la tête, tournée vers la droite, rayon 29. Un trait noir sépare l'accessoire de la tête.
const forme = (ctx, contour, tracer, separation) => {
  ctx.beginPath(); tracer(); ctx.fill()
  if (contour) return ctx.stroke()
  if (separation) { ctx.beginPath(); separation(); ctx.strokeStyle = '#000000'; ctx.lineWidth = 4; ctx.stroke() }
}
const ACCESSOIRES = {
  casquette: (c, bord) => forme(c, bord, () => { c.moveTo(-32, -9); c.quadraticCurveTo(-28, -42, 4, -41); c.quadraticCurveTo(26, -38, 31, -14); c.lineTo(54, -8); c.lineTo(50, -3); c.closePath() },
    () => { c.moveTo(-30, -6); c.lineTo(52, -2) }),
  kepi: (c, bord) => forme(c, bord, () => { c.moveTo(-27, -12); c.lineTo(-24, -47); c.lineTo(28, -47); c.lineTo(29, -14); c.lineTo(50, -7); c.lineTo(46, -3); c.closePath() },
    () => { c.moveTo(-28, -10); c.lineTo(48, -4) }),
  chignon: (c, bord) => forme(c, bord, () => c.arc(-27, -22, 14, 0, 2 * PI), () => c.arc(-27, -22, 15, -0.9, 2.3)),
}

/** Dessine la silhouette, d'abord en noir et plus large pour la détacher du décor. */
export function dessiner(ctx, p, couleur, accessoire = null, ombre = false) {
  if (accessoire && !ACCESSOIRES[accessoire]) throw new Error(`accessoire inconnu : ${accessoire}`)
  ctx.lineCap = ctx.lineJoin = 'round'
  // Dans l'ombre : seul le contour se voit, l'identité (rouge ou blanc) reste cachée.
  for (const [teinte, marge] of ombre ? [['#000000', 14], ['#FFFFFF', 5], ['#000000', 0]] : [['#000000', 9], [couleur, 0]]) {
    ctx.strokeStyle = ctx.fillStyle = teinte
    ctx.lineWidth = CORPS.trait * p.e + marge
    const lignes = [[p.hanche, p.epaule, p.tete], ...p.jambes.map(j => [...j.points, j.pointe]), ...p.bras]
    for (const l of lignes) {
      ctx.beginPath(); l.forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.stroke()
    }
    ctx.beginPath(); ctx.arc(...p.tete, CORPS.tete * p.e + marge / 2, 0, 2 * PI); ctx.fill()
    if (accessoire) {
      ctx.save()
      ctx.translate(...p.tete); ctx.rotate(p.inclinaison); ctx.scale(p.sens * p.e, p.e)
      ctx.lineWidth = marge / p.e
      ACCESSOIRES[accessoire](ctx, marge > 0)
      ctx.restore()
    }
  }
}
