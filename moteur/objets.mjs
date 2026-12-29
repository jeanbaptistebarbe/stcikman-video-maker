// Objets animés, en blanc sur noir. Coordonnées du décor.
const { sin, cos, PI } = Math
const trace = (c, pts, ferme = false) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); if (ferme) c.closePath() }
const plein = (c, pts, l = 4) => { trace(c, pts, true); c.fillStyle = '#000000'; c.fill(); c.lineWidth = l; c.stroke() }

export function horloge(c, { x, y, r }, minutes) {
  c.save(); c.translate(x, y); c.lineCap = 'round'; c.strokeStyle = '#FFFFFF'
  for (const [tour, longueur, trait] of [[minutes / 720, 0.5, 0.075], [minutes / 60, 0.8, 0.045]]) {
    const a = tour * 2 * PI
    for (const [couleur, marge] of [['#000000', 8], ['#FFFFFF', 0]]) {
      c.strokeStyle = couleur; c.lineWidth = r * trait + marge
      trace(c, [[-sin(a) * r * 0.14, cos(a) * r * 0.14], [sin(a) * r * longueur, -cos(a) * r * longueur]]); c.stroke()
    }
  }
  c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(0, 0, r * 0.07, 0, 2 * PI); c.fill(); c.restore()
}

/** Objets posés dans la scène. */
export const POSES = {
  escabeau(c, o, t, sol) {
    const h = o.hauteur ?? 400, y = sol(o.x), l = 0.24 * h
    c.strokeStyle = '#FFFFFF'; c.lineJoin = 'round'
    for (const s of [1, -1]) plein(c, [[o.x + s * 30, y - h], [o.x + s * 44, y - h], [o.x + s * (l + 20), y], [o.x + s * l, y]], 3)
    for (let k = 1; k < 5; k++) {
      const u = k / 5, yy = y - h + h * u, a = 30 + (l - 30) * u
      plein(c, [[o.x - a - 8, yy - 6], [o.x + a + 8, yy - 6], [o.x + a + 8, yy + 6], [o.x - a - 8, yy + 6]], 3)
    }
    plein(c, [[o.x - 62, y - h], [o.x + 62, y - h], [o.x + 62, y - h + 16], [o.x - 62, y - h + 16]], 4)
  },
  tiroir(c, o, t) {
    const pas = (a, d = 0.5) => { const u = Math.min(1, Math.max(0, (t - a) / d)); return u * u * (3 - 2 * u) }
    const k = pas(o.ouvre) - (o.ferme === undefined ? 0 : pas(o.ferme, 0.3)), l = 150 * k
    c.strokeStyle = '#FFFFFF'
    if (l > 4) for (let i = 0; i < 4; i++) { // liasses de billets
      const x = o.x + 12 + i * 32
      if (x + 26 > o.x + l) break
      plein(c, [[x, o.y - 40], [x + 26, o.y - 44], [x + 26, o.y - 20], [x, o.y - 20]], 2.5)
      trace(c, [[x, o.y - 31], [x + 26, o.y - 35]]); c.stroke()
    }
    plein(c, [[o.x - 6, o.y - 26], [o.x + l, o.y - 26], [o.x + l, o.y + 34], [o.x - 6, o.y + 34]], 4)
    c.fillStyle = '#FFFFFF'; c.fillRect(o.x + l - 2, o.y - 8, 12, 24)
  },
}

/** Objets tenus : origine dans la main, x vers l'avant. */
export const TENUS = {
  lampe(c) { plein(c, [[-10, -8], [34, -8], [48, -15], [48, 15], [34, 8], [-10, 8]], 4) },
  'lampe-eteinte'(c) { TENUS.lampe(c) },
  cle(c) {
    for (const [couleur, l] of [['#000000', 16], ['#FFFFFF', 7]]) {
      c.strokeStyle = couleur; c.lineWidth = l; c.lineCap = 'round'
      c.beginPath(); c.arc(16, 0, 13, 0, 2 * PI); c.stroke()
      trace(c, [[30, 0], [70, 0], [70, 13]]); c.stroke(); trace(c, [[57, 0], [57, 11]]); c.stroke()
    }
  },
  baguette(c) { plein(c, [[-26, -7], [40, -6], [190, -2], [190, 2], [40, 6], [-26, 7]], 4); trace(c, [[40, -6], [40, 6]]); c.stroke() },
  lettre(c) { plein(c, [[-6, -24], [58, -24], [58, 18], [-6, 18]], 4); trace(c, [[-6, -24], [26, 0], [58, -24]]); c.stroke() },
  valise(c) {
    c.lineWidth = 5; c.strokeRect(-16, 0, 32, 16)
    plein(c, [[-56, 16], [56, 16], [56, 92], [-56, 92]], 4)
    for (const x of [-34, 34]) { trace(c, [[x, 16], [x, 92]]); c.stroke() }
  },
  sac(c) { c.lineWidth = 5; c.beginPath(); c.arc(0, 14, 16, PI, 0); c.stroke(); plein(c, [[-38, 14], [38, 14], [46, 84], [-46, 84]], 4) },
}

export function tenir(c, nom, pose) {
  const [x, y] = pose.bras[1][2]
  c.save(); c.translate(x, y); c.scale(pose.sens * pose.e / 1.9, pose.e / 1.9); c.strokeStyle = '#FFFFFF'; c.lineJoin = 'round'
  TENUS[nom](c); c.restore()
}

/** Fenêtre éclairée : lignes serrées, croisillons sombres. */
export function fenetre(c, [x0, y0, x1, y1]) {
  c.fillStyle = '#000000'; c.fillRect(x0, y0, x1 - x0, y1 - y0)
  c.strokeStyle = '#FFFFFF'; c.lineWidth = 4.5; c.beginPath()
  for (let y = y0 + 5; y < y1 - 2; y += 7) { c.moveTo(x0 + 4, y); c.lineTo(x1 - 4, y) }
  c.stroke()
  c.fillStyle = '#000000'; c.fillRect((x0 + x1) / 2 - 5, y0, 10, y1 - y0)
  for (const k of [1 / 3, 2 / 3]) c.fillRect(x0, y0 + (y1 - y0) * k - 4, x1 - x0, 8)
  c.lineWidth = 4; c.strokeRect(x0, y0, x1 - x0, y1 - y0)
}

export function pluie(c, t, x0, x1, h) {
  c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.globalAlpha = 0.5; c.beginPath()
  for (let i = 0; i < 90; i++) {
    const a = (i * 0.754877) % 1, b = (i * 0.569840 + t * (1.3 + a * 0.5)) % 1
    const x = x0 + (x1 - x0) * a, y = h[0] + (h[1] - h[0]) * b
    c.moveTo(x, y); c.lineTo(x - 5, Math.min(h[1], y + 34))
  }
  c.stroke(); c.globalAlpha = 1
}
