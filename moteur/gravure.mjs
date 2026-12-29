// Gravure en lignes blanches sur noir : boîte à outils pour dessiner les décors par code.
// Un « ton » est une fonction (x, y) → 0 à 1 : la lumière. Elle règle l'épaisseur et la densité des traits.
import { writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'

const { PI, sin, cos, hypot, floor, min, max, abs, atan2 } = Math
export const borne = x => min(1, max(0, x))
export const mel = (a, b, t) => a + (b - a) * t

export function gravure(L = 2880, H = 1920, graine = 7) {
  const toile = createCanvas(L, H), c = toile.getContext('2d')
  c.fillStyle = '#000000'; c.fillRect(0, 0, L, H); c.strokeStyle = '#FFFFFF'; c.lineCap = c.lineJoin = 'round'
  let g = graine
  const alea = (a = 0, b = 1) => a + (b - a) * ((g = (g * 16807) % 2147483647) / 2147483647)
  const des = (x, y) => { const s = sin(x * 127.1 + y * 311.7 + graine) * 43758.5453; return s - floor(s) }
  const grain = (x, y) => {
    const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
    return mel(mel(des(i, j), des(i + 1, j), a), mel(des(i, j + 1), des(i + 1, j + 1), a), b)
  }
  /** Bruit lissé, 0 à 1 ; e : taille des taches en pixels. */
  const bruit = (x, y, e = 80) => (grain(x / e, y / e) * 4 + grain(x / e * 2.1, y / e * 2.1) * 2 + grain(x / e * 4.3, y / e * 4.3)) / 7

  // Formes : fonctions qui tracent un chemin.
  const rect = (x, y, l, h) => () => c.rect(x, y, l, h)
  const poly = (...p) => () => { p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath() }
  const arche = (x, y, l, h) => () => { c.moveTo(x, y + h); c.lineTo(x, y + l / 2); c.arc(x + l / 2, y + l / 2, l / 2, PI, 0); c.lineTo(x + l, y + h); c.closePath() }
  const rond = (x, y, r) => () => c.arc(x, y, r, 0, 2 * PI)
  const vider = f => { c.beginPath(); f(); c.fillStyle = '#000000'; c.fill() }
  const contour = (f, l = 3, o = 1) => { c.globalAlpha = o; c.lineWidth = l; c.beginPath(); f(); c.stroke(); c.globalAlpha = 1 }
  const dans = (f, faire) => { c.save(); c.beginPath(); f(); c.clip(); faire(); c.restore() }

  /** Trait à main levée, légèrement courbe. */
  function trait(a, b, l = 2, o = 1) {
    const d = hypot(b[0] - a[0], b[1] - a[1]), k = alea(-1, 1) * min(5, d * 0.03)
    c.globalAlpha = o; c.lineWidth = l; c.beginPath(); c.moveTo(...a)
    c.quadraticCurveTo((a[0] + b[0]) / 2 - (b[1] - a[1]) / d * k, (a[1] + b[1]) / 2 + (b[0] - a[0]) / d * k, ...b)
    c.stroke(); c.globalAlpha = 1
  }
  const suite = (pts, l = 2, o = 1) => { for (let i = 1; i < pts.length; i++) trait(pts[i - 1], pts[i], l, o) }

  /** Coups de pointe libres, orientés par `angle` (degrés, ou fonction). Matière organique. */
  function gratter(f, [x, y, l, h], ton, { angle = 0, dense = 1, long = 16, ep = 2.2 } = {}) {
    dans(f, () => {
      for (let n = l * h * dense / (long * 5); n > 0; n--) {
        const px = alea(x, x + l), py = alea(y, y + h), v = borne(ton(px, py) + alea(-0.12, 0.12))
        if (alea() > v * 1.7) continue
        const a = (typeof angle === 'function' ? angle(px, py) : angle) * PI / 180 + alea(-0.2, 0.2), d = long * alea(0.3, 0.8)
        trait([px - cos(a) * d, py - sin(a) * d], [px + cos(a) * d, py + sin(a) * d], 0.6 + v * ep * alea(0.6, 1.2), 0.25 + 0.75 * v)
      }
    })
  }

  /** Hachures parallèles, pour les surfaces lisses ou construites. */
  function hachurer(f, [x, y, l, h], ton, { angle = 0, pas = 7, force = 3 } = {}) {
    const R = hypot(l, h) / 2, a = angle * PI / 180, u = [cos(a), sin(a)]
    dans(f, () => {
      for (let k = -R; k < R; k += pas) for (let s = -R; s < R;) {
        const d = alea(12, 34), ox = x + l / 2 - u[1] * k, oy = y + h / 2 + u[0] * k, m = s + d / 2
        const v = borne(ton(ox + u[0] * m, oy + u[1] * m) + alea(-0.06, 0.06))
        if (v > 0.05) trait([ox + u[0] * s, oy + u[1] * s], [ox + u[0] * (s + d * 0.92), oy + u[1] * (s + d * 0.92)], 0.4 + v * force, 0.35 + 0.65 * v)
        s += d
      }
    })
  }

  /** Bloc de pierre aux bords usés, arête claire en haut à gauche. */
  function pierre(x, y, l, h, v) {
    const r = min(l, h) * 0.2, j = min(l, h) * 0.05, p = [], angle = alea(-50, 50)
    for (const [a, b, dx, dy] of [[x, y, 1, 1], [x + l, y, -1, 1], [x + l, y + h, -1, -1], [x, y + h, 1, -1]]) {
      const q = [[a, b + dy * r], [a + dx * r * 0.3, b + dy * r * 0.3], [a + dx * r, b]].map(([m, n]) => [m + alea(-j, j), n + alea(-j, j)])
      p.push(...(dx * dy > 0 ? q : q.reverse()))
    }
    const f = poly(...p); vider(f)
    const n = alea(0.7, 1.3)
    gratter(f, [x, y, l, h], (a, b) => v * n * (1.25 - 0.7 * (b - y) / h) * (0.45 + 1.1 * bruit(a, b, 26)), { angle, long: 11, dense: 1.5, ep: 1.8 })
    contour(f, 1.4, borne(0.2 + v * 0.8))
    suite([p[11], p[0], p[1], p[2], p[3], p[4]].slice(1), 2.2, borne(0.3 + v))
  }
  /** Mur de pierres en rangs irréguliers. ton est lu au centre de chaque bloc. */
  function mur(x0, y0, x1, y1, h, l, ton) {
    vider(rect(x0, y0, x1 - x0, y1 - y0))
    dans(rect(x0, y0, x1 - x0, y1 - y0), () => {
      for (let y = y0; y < y1 - 4;) {
        const hr = min(y1 - y, h * alea(0.85, 1.15))
        for (let x = x0 - alea(0, l); x < x1;) { const lr = l * alea(0.6, 1.35); pierre(x + 2.5, y + 2.5, lr - 5, hr - 5, ton(x + lr / 2, y + hr / 2)); x += lr }
        y += hr
      }
    })
  }

  /** Sapin : étages de branches tombantes, plus clairs du côté de la lumière. */
  function sapin(x, y, h, v = 0.7) {
    const l = h * 0.24
    vider(poly([x, y - h], [x + l, y], [x - l, y]))
    for (let k = 0; k < 1; k += 6 / h) {
      const yy = y - h + h * k, r = l * k * (0.62 + 0.38 * abs(sin(k * h / 13)))
      for (const s of [-1, 1]) for (let m = 0; m < 2; m++) {
        const d = r * alea(0.35, 1.05), w = v * (s > 0 ? 1 : 0.6) * alea(0.5, 1.2), a = r * alea(0, 0.3)
        trait([x + s * a, yy], [x + s * (a + d), yy + d * 0.5 + 3], 0.7 + w * 1.3, borne(w))
      }
    }
    trait([x, y - h * 1.04], [x, y - h * 0.9], 1.5, v)
  }
  /** Feuille en amande. */
  function feuille(x, y, a, t, v) {
    const u = [cos(a) * t, sin(a) * t], n = [-u[1] * 0.35, u[0] * 0.35]
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + u[0] / 2 + n[0], y + u[1] / 2 + n[1], x + u[0], y + u[1])
    c.quadraticCurveTo(x + u[0] / 2 - n[0], y + u[1] / 2 - n[1], x, y)
    c.fillStyle = '#000000'; c.fill(); c.globalAlpha = borne(v); c.lineWidth = 1 + v; c.stroke(); c.globalAlpha = 1
    if (v > 0.55) trait([x, y], [x + u[0] * 0.8, y + u[1] * 0.8], 0.9, v * 0.8)
  }
  /** Buisson ou haie : feuilles superposées, éclairées par le haut. */
  function buisson(x, y, rx, ry, v = 0.7, t = 20) {
    vider(() => c.ellipse(x, y, rx, ry, 0, 0, 2 * PI))
    for (let n = rx * ry * 26 / (t * t); n > 0; n--) {
      const a = alea(0, 2 * PI), r = Math.sqrt(alea()), px = x + cos(a) * r * rx, py = y + sin(a) * r * ry
      feuille(px, py, alea(-PI, 0.3), t * alea(0.6, 1.3), v * borne(0.75 - (py - y) / ry * 0.55) * alea(0.4, 1.15))
    }
  }
  function herbe(x0, x1, y, h, v = 0.8, dense = 0.35) {
    for (let n = (x1 - x0) * dense; n > 0; n--) {
      const x = alea(x0, x1), hh = h * alea(0.4, 1.1), p = alea(-0.5, 0.5) * hh
      c.globalAlpha = borne(v * alea(0.4, 1.1)); c.lineWidth = alea(1, 2.6); c.beginPath(); c.moveTo(x, y + alea(0, 8)); c.quadraticCurveTo(x + p * 0.2, y - hh * 0.7, x + p, y - hh); c.stroke()
    }
    c.globalAlpha = 1
  }
  /** Arbre : a, angle de départ (-1.57 vers le haut) ; d, longueur du tronc ; l, épaisseur ; aiguilles ou rameaux nus. */
  function arbre(x, y, a, d, l, v, aiguilles = true) {
    const S = []
    const pousser = (x, y, a, d, l) => {
      const q = [x + cos(a) * d, y + sin(a) * d], k = alea(-0.14, 0.14) * d
      S.push({ p: [x, y], m: [(x + q[0]) / 2 - sin(a) * k, (y + q[1]) / 2 + cos(a) * k], q, a, d, l })
      if (l < 3) return
      const n = l > 12 ? 2 : 3
      for (let i = 0; i < n; i++) {
        const b = a + mel(-0.55, 0.55, n === 2 ? i : i / 2) + alea(-0.25, 0.25)
        pousser(...q, b - 0.16 * (b + PI / 2), d * alea(0.62, 0.86), l * (i === 0 ? 0.72 : 0.58)) // les branches remontent vers la lumière
      }
    }
    pousser(x, y, a, d, l)
    const passe = (s, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(...s.p); c.quadraticCurveTo(...s.m, ...s.q); c.stroke() }
    // Contours, puis cœurs noirs : les jonctions restent ouvertes.
    const gris = Math.round(255 * borne(v)); c.strokeStyle = `rgb(${gris},${gris},${gris})`
    for (const s of S) passe(s, s.l + 3.5)
    c.strokeStyle = '#000000'; for (const s of S) if (s.l > 2.5) passe(s, s.l)
    c.strokeStyle = '#FFFFFF'
    for (const { p, m, q, a, d, l } of S) {
      const sur = t => [0, 1].map(i => mel(mel(p[i], m[i], t), mel(m[i], q[i], t), t))
      if (l > 7) for (let n = d * l / 34; n > 0; n--) {
        const b = sur(alea()), o = alea(-0.46, 0.46) * l, e = alea(5, 20), w = v * borne(0.55 + o / l), da = a + alea(-0.25, 0.25)
        trait([b[0] - sin(a) * o, b[1] + cos(a) * o], [b[0] - sin(a) * o + cos(da) * e, b[1] + cos(a) * o + sin(da) * e], 0.8 + w * 1.6, borne(w + 0.1))
      }
      if (l < 5 && aiguilles) for (let n = 0; n < 15; n++) {
        const b = sur(alea(0.1, 1)), o = a + alea(-1.1, 1.1), e = alea(12, 30)
        trait(b, [b[0] + cos(o) * e, b[1] + sin(o) * e], 1.1, borne(v * alea(0.25, 0.95)))
      }
    }
  }

  /** Sol en perspective : rangs de dalles jusqu'au bas de l'image. fuite : x du point de fuite. */
  function dalles(sol, ton, { fuite = L / 2, largeur = 190, rangs = [0, 26, 62, 112, 180, 270, 386, 530, 700], lisse = false } = {}) {
    vider(rect(0, sol, L, H - sol))
    const X = (k, y) => fuite + k * largeur * (1 + (y - sol) / 520), N = Math.ceil(L / largeur / 1.4)
    for (let r = 0; r + 1 < rangs.length; r++) for (let k = -N; k < N; k++) {
      const a = sol + rangs[r], b = sol + rangs[r + 1], m = lisse ? 0 : 3
      const p = [[X(k, a) + m, a + m], [X(k + 1, a) - m, a + m], [X(k + 1, b) - m, b - m], [X(k, b) + m, b - m]].map(([x, y]) => [x + alea(-m, m), y + alea(-m, m) / 2])
      if (max(...p.map(q => q[0])) < 0 || min(...p.map(q => q[0])) > L) continue
      const n = alea(0.6, 1.3), f = poly(...p), bx = min(p[0][0], p[3][0]), bl = max(p[1][0], p[2][0]) - bx
      gratter(f, [bx, a, bl, b - a], (x, y) => ton(x, y) * n * (lisse ? 1 : 0.5 + bruit(x, y, 60)), { angle: lisse ? 0 : alea(-14, 14), long: 18 + r * 2, dense: 0.9 - r * 0.06, ep: 1.6 + r * 0.12 })
      const v = ton((p[0][0] + p[1][0]) / 2, a)
      contour(f, 1.2 + r * 0.15, borne(0.15 + v * 0.7)); trait(p[0], p[1], 1.6 + r * 0.2, borne(0.25 + v))
    }
  }

  /** Ombre portée noire, bordée d'un trait clair discret : f décalée de (dx, dy). */
  function ombre(f, dx, dy) {
    c.save(); c.translate(dx, dy); contour(f, 3, 0.4); vider(f); c.restore()
  }
  /** Voiture vue du ciel. a : direction de l'avant, en radians ; l : longueur ; [dx, dy] : décalage de l'ombre. */
  function voitureDessus(x, y, a, l = 420, v = 0.7, [dx, dy] = [0, 0]) {
    const w = l * 0.4, h = w / 2, X = k => k * l
    const caisse = () => { c.moveTo(X(-0.47), -h * 0.8); c.quadraticCurveTo(X(-0.5), 0, X(-0.47), h * 0.8); c.quadraticCurveTo(X(-0.44), h, X(-0.36), h); c.lineTo(X(0.34), h); c.quadraticCurveTo(X(0.46), h * 0.95, X(0.48), h * 0.6); c.quadraticCurveTo(X(0.51), 0, X(0.48), -h * 0.6); c.quadraticCurveTo(X(0.46), -h * 0.95, X(0.34), -h); c.lineTo(X(-0.36), -h); c.quadraticCurveTo(X(-0.44), -h, X(-0.47), -h * 0.8) }
    const poser = faire => { c.save(); c.translate(x, y); c.rotate(a); faire(); c.restore() }
    if (dx || dy) for (let k = 1; k >= 0.25; k -= 0.25) { c.save(); c.translate(dx * k, dy * k); poser(() => { if (k === 1) contour(caisse, 3, 0.4); vider(caisse) }); c.restore() }
    poser(() => {
      for (const s of [-1, 1]) { const r = poly([X(0.13), s * h], [X(0.16), s * (h + w * 0.13)], [X(0.11), s * (h + w * 0.13)], [X(0.09), s * h]); vider(r); contour(r, 2.4, 0.9) }
      vider(caisse)
      hachurer(caisse, [X(-0.5), -h, l, w], (p, q) => v * (0.75 - 0.35 * (q / h) * cos(a) - 0.3 * abs(q / h) ** 3), { pas: 5, force: 2.4 })
      const vitres = [
        poly([X(0.2), -h * 0.76], [X(0.235), 0], [X(0.2), h * 0.76], [X(0.08), h * 0.62], [X(0.095), 0], [X(0.08), -h * 0.62]),
        poly([X(-0.34), -h * 0.68], [X(-0.36), 0], [X(-0.34), h * 0.68], [X(-0.25), h * 0.6], [X(-0.26), 0], [X(-0.25), -h * 0.6]),
        ...[-1, 1].flatMap(s => [poly([X(0.15), s * h * 0.84], [X(0.05), s * h * 0.7], [X(-0.07), s * h * 0.7], [X(-0.07), s * h * 0.86]), poly([X(-0.09), s * h * 0.86], [X(-0.09), s * h * 0.7], [X(-0.23), s * h * 0.7], [X(-0.3), s * h * 0.84])])]
      for (const f of vitres) { vider(f); contour(f, 2.6, 0.95) }
      dans(vitres[0], () => { for (let k = 0; k < 5; k++) trait([X(0.09), -h * 0.5 + k * 9], [X(0.23), -h * 0.2 + k * 9], 1.2, 0.5) })
      for (const s of [-1, 1]) { trait([X(0.22), s * h * 0.62], [X(0.46), s * h * 0.44], 1.6, 0.6); const f = poly([X(0.42), s * h * 0.88], [X(0.475), s * h * 0.55], [X(0.45), s * h * 0.5], [X(0.38), s * h * 0.86]); vider(f); contour(f, 2, 0.9) }
      trait([X(-0.4), -h * 0.7], [X(-0.4), h * 0.7], 1.6, 0.6)
      contour(caisse, 3.6, 1)
    })
  }
  /** Arbre vu du ciel : dôme de feuillage, plus clair du côté opposé à l'ombre. */
  function arbreDessus(x, y, r, v = 0.8, [dx, dy] = [0, 0]) {
    const bord = Array.from({ length: 40 }, () => alea(0.86, 1.04)), tour = k => () => bord.forEach((b, i) => { const a = i / 40 * 2 * PI; c[i ? 'lineTo' : 'moveTo'](x + cos(a) * r * b * k, y + sin(a) * r * b * k) })
    if (dx || dy) ombre(() => { tour(1)(); c.closePath() }, dx, dy)
    // Touffes superposées, du bord vers le sommet, chacune éclairée du côté de la lumière.
    const lum = dx || dy ? atan2(-dy, -dx) : -PI / 4, touffes = []
    for (let k = 0; k < 34; k++) { const q = Math.sqrt((k + 0.5) / 34), a = k * 2.4; touffes.push([x + cos(a) * q * r * 0.76, y + sin(a) * q * r * 0.76, r * alea(0.22, 0.32), q]) }
    for (const [tx, ty, tr, q] of touffes.sort((m, n) => n[3] - m[3])) {
      vider(rond(tx, ty, tr))
      for (let n = tr * tr / 14; n > 0; n--) {
        const a = alea(0, 2 * PI), p = Math.sqrt(alea()), face = 0.42 + 0.5 * cos(a - lum) * p
        feuille(tx + cos(a) * p * tr, ty + sin(a) * p * tr, a + alea(-0.7, 0.7), r * alea(0.04, 0.075), v * borne(face) * (1.15 - 0.4 * q) * alea(0.6, 1.2))
      }
    }
  }
  /** Haie vue du ciel, de x0 à x1 ou en rond : feuilles dans tous les sens. */
  function haieDessus(x, y, l, h, v = 0.7, t = 18, [dx, dy] = [0, 0]) {
    if (dx || dy) ombre(rect(x, y, l, h), dx, dy)
    vider(rect(x, y, l, h))
    for (let n = l * h * 7 / (t * t); n > 0; n--) feuille(alea(x, x + l), alea(y, y + h), alea(0, 2 * PI), t * alea(0.6, 1.3), v * alea(0.3, 1.15))
  }

  /** Planches : veines, joints noirs, arête claire. debout : planches verticales. */
  function planches(x, y, l, h, pas, ton, debout = false) {
    vider(rect(x, y, l, h))
    dans(rect(x, y, l, h), () => {
      for (let k = 0; k < (debout ? l : h); k += pas) {
        const n = alea(0.6, 1.25), [px, py, pl, ph] = debout ? [x + k, y, pas, h] : [x, y + k, l, pas], g = alea(0, 999)
        for (let q = 5; q < pas - 2; q += alea(5, 9)) for (let s = -alea(0, 90); s < (debout ? ph : pl);) {
          const d = alea(50, 190), o = w => (bruit(s + w + g, q * 9 + g, 120) - 0.5) * 9, a = debout ? [px + q + o(0), py + s] : [px + s, py + q + o(0)], b = debout ? [px + q + o(d), py + s + d] : [px + s + d, py + q + o(d)]
          const v = borne(ton((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) * n * alea(0.5, 1.2)); if (v > 0.06) trait(a, b, 0.7 + v * 1.6, 0.25 + 0.75 * v); s += d + alea(4, 30)
        }
        const v = borne(0.2 + ton(px + pl / 2, py + ph / 2)); debout ? trait([px + 1, y], [px + 1, y + h], 1.8, v) : trait([x, py + 1], [x + l, py + 1], 1.8, v)
      }
    })
  }

  /** Enregistre l'image et sa fiche de repères à côté du script. */
  function enregistrer(url, nom, fiche) {
    writeFileSync(new URL(`${nom}.png`, url), toile.toBuffer('image/png'))
    writeFileSync(new URL(`${nom}.json`, url), JSON.stringify(fiche, null, 2) + '\n')
  }
  return { c, L, H, alea, bruit, rect, poly, arche, rond, vider, contour, dans, trait, suite, gratter, hachurer, pierre, mur, sapin, feuille, buisson, herbe, arbre, dalles, ombre, voitureDessus, arbreDessus, haieDessus, planches, enregistrer }
}
