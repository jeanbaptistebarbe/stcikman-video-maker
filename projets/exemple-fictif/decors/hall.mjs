// Décor provisoire du hall, gravé par code en attendant une image de ChatGPT.
import { writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'

const [L, H, SOL] = [2880, 1920, 1240]
const toile = createCanvas(L, H), c = toile.getContext('2d')
c.fillStyle = '#000000'; c.fillRect(0, 0, L, H); c.strokeStyle = '#FFFFFF'; c.lineCap = 'round'
let g = 11
const alea = () => (g = (g * 16807) % 2147483647) / 2147483647
const borne = x => Math.min(1, Math.max(0, x))

const rect = (x, y, l, h) => () => c.rect(x, y, l, h)
const poly = (...p) => () => { p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath() }
const arche = (x, y, l, h) => () => { c.moveTo(x, y + h); c.lineTo(x, y + l / 2); c.arc(x + l / 2, y + l / 2, l / 2, Math.PI, 0); c.lineTo(x + l, y + h); c.closePath() }
const rond = (x, y, r) => () => c.arc(x, y, r, 0, 2 * Math.PI)
const contour = (f, l = 3) => { c.lineWidth = l; c.beginPath(); f(); c.stroke() }
const trait = (a, b, l = 2) => { c.lineWidth = l; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke() }
const vider = f => { c.beginPath(); f(); c.fillStyle = '#000000'; c.fill() }

/** Hachures dont l'épaisseur suit la lumière : c'est elle, et elle seule, qui fait le volume. */
function hachurer(f, boite, ton, { angle = 0, pas = 7, force = 4 } = {}) {
  const [x, y, l, h] = boite, R = Math.hypot(l, h) / 2, a = angle * Math.PI / 180, u = [Math.cos(a), Math.sin(a)]
  c.save(); c.beginPath(); f(); c.clip()
  for (let k = -R; k < R; k += pas) for (let s = -R; s < R;) {
    const d = 9 + alea() * 16, ox = x + l / 2 - u[1] * k, oy = y + h / 2 + u[0] * k, m = s + d / 2
    const v = borne(ton(ox + u[0] * m, oy + u[1] * m) + (alea() - 0.5) * 0.12)
    if (v > 0.06) trait([ox + u[0] * s, oy + u[1] * s + alea()], [ox + u[0] * (s + d * 0.9), oy + u[1] * (s + d * 0.9) + alea()], 0.4 + v * force)
    s += d
  }
  c.restore()
}

// Lumière générale : deux appliques et la porte ; le mur reste sombre là où passent les personnages.
const lampes = [[900, 560], [1980, 560]]
const lueur = (x, y) => lampes.reduce((s, [a, b]) => s + 0.62 * Math.exp(-(((x - a) / 230) ** 2 + ((y - b) / 260) ** 2)), 0)
const mur = (x, y) => (0.05 + lueur(x, y)) * (y > 860 ? 0.55 : 1)

// Mur de pierre
for (let r = 0, y = 130; y < 1010; y += 80, r++) for (let x = r % 2 ? -90 : 0; x < L; x += 180) {
  const n = 0.75 + alea() * 0.5
  hachurer(rect(x + 5, y + 5, 170, 70), [x, y, 180, 80], (a, b) => mur(a, b) * n, { angle: -18 + alea() * 36, pas: 7 })
  c.globalAlpha = borne(0.25 + mur(x + 90, y + 40) * 1.3); contour(rect(x + 5, y + 5, 170, 70), 1.6); c.globalAlpha = 1
}
// Corniche et poutres
for (const [y, h] of [[60, 34], [100, 18]]) { vider(rect(0, y, L, h)); hachurer(rect(0, y, L, h), [0, y, L, h], (a, b) => 0.75 - (b - y) / h * 0.6, { pas: 5 }); contour(rect(-5, y, L + 10, h), 3) }
for (let x = 80; x < L; x += 400) { const f = poly([x, 0], [x + 90, 0], [x + 70, 60], [x + 20, 60]); hachurer(f, [x, 0, 90, 60], (a) => 0.7 - (a - x) / 90 * 0.6, { angle: 90, pas: 6 }); contour(f) }
// Lambris bas
for (let x = 0; x < L; x += 120) { vider(rect(x, 1010, 120, 200)); hachurer(rect(x + 14, 1030, 92, 160), [x + 14, 1030, 92, 160], (a, b) => 0.12 + mur(a, 820) * 0.6 - (b - 1030) / 900, { angle: 90, pas: 8 }); contour(rect(x + 14, 1030, 92, 160), 2) }
for (const [y, h] of [[1000, 16], [1206, 34]]) { vider(rect(0, y, L, h)); hachurer(rect(0, y, L, h), [0, y, L, h], () => 0.4, { pas: 6 }); contour(rect(-5, y, L + 10, h), 2.5) }

// Fenêtres hautes
for (const x of [1000, 1760]) {
  vider(arche(x - 26, 214, 172, 476)); contour(arche(x - 26, 214, 172, 476), 4); contour(arche(x, 240, 120, 440), 3)
  hachurer(() => { arche(x - 26, 214, 172, 476)(); }, [x - 26, 214, 172, 476], (a, b) => (a < x || a > x + 120 || b < 262) ? 0.7 : 0, { angle: 0, pas: 6 })
  for (const k of [40, 80]) trait([x + k, 250], [x + k, 680], 3)
  for (let y = 340; y < 680; y += 85) trait([x, y], [x + 120, y], 3)
  for (let i = 0; i < 5; i++) trait([x + 8 + i * 22, 420 + i * 12], [x + 26 + i * 22, 380 + i * 12], 1.5)
}
// Appliques
for (const [x, y] of lampes) {
  const f = poly([x - 46, y], [x + 46, y], [x + 28, y - 70], [x - 28, y - 70])
  vider(f); hachurer(f, [x - 46, y - 70, 92, 70], (a, b) => 0.5 + (b - y + 70) / 140, { angle: 90, pas: 5 }); contour(f, 4)
  trait([x, y - 70], [x, y - 110], 6); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x, y + 8, 18, 0, Math.PI); c.fill()
}

// Grande horloge, sans aiguilles : le moteur les anime
const [HX, HY, HR] = [1440, 470, 230]
vider(rond(HX, HY, HR + 42))
for (let r = HR + 6; r < HR + 42; r += 6) for (let a = 0; a < 6.283; a += 0.05) { c.lineWidth = 1.2 + 2.8 * borne(0.5 - Math.sin(a + 0.7) * 0.6); c.beginPath(); c.arc(HX, HY, r, a, a + 0.045); c.stroke() }
contour(rond(HX, HY, HR + 42), 4); contour(rond(HX, HY, HR + 4), 5)
for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, p = r => [HX + Math.sin(a) * r, HY - Math.cos(a) * r]; trait(p(HR - 6), p(HR - (i % 5 ? 14 : 36)), i % 5 ? 2 : 8) }
{ const f = poly([HX - 60, HY + HR + 40], [HX + 60, HY + HR + 40], [HX + 24, HY + HR + 96], [HX - 24, HY + HR + 96]); vider(f); hachurer(f, [HX - 60, HY + HR + 40, 120, 56], a => 0.7 - (a - HX + 60) / 200, { angle: 90, pas: 5 }); contour(f, 3) }

// Guichet, à gauche
{
  const [x, l] = [300, 520]
  vider(rect(x, 430, l, 810))
  hachurer(rect(x, 430, l, 60), [x, 430, l, 60], (a, b) => 0.8 - (b - 430) / 90, { pas: 6 }); contour(rect(x - 16, 430, l + 32, 60), 4)
  for (const k of [0, l - 50]) { hachurer(rect(x + k, 490, 50, 460), [x + k, 490, 50, 460], a => 0.65 - (a - x - k) / 90, { angle: 90, pas: 6 }); contour(rect(x + k, 490, 50, 460), 3) }
  for (let a = x + 84; a < x + l - 60; a += 34) { trait([a, 490], [a, 850], 4); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(a, 670, 7, 0, 7); c.fill() }
  trait([x + 50, 670], [x + l - 50, 670], 4); contour(arche(x + 180, 790, 160, 160), 5); vider(arche(x + 184, 794, 152, 156))
  vider(rect(x - 24, 950, l + 48, 30)); hachurer(rect(x - 24, 950, l + 48, 30), [x - 24, 950, l + 48, 30], () => 0.8, { pas: 5 }); contour(rect(x - 24, 950, l + 48, 30), 4)
  for (let k = 0; k < 4; k++) { const a = x + 14 + k * 126; hachurer(rect(a, 1000, 112, 220), [a, 1000, 112, 220], (p, q) => 0.5 - (q - 1000) / 480 + k * 0.05, { angle: 90, pas: 6 }); contour(rect(a, 1000, 112, 220), 3); contour(rect(a + 16, 1018, 80, 184), 2) }
  contour(rect(x, 980, l, 260), 4)
}
// Interrupteur
vider(rect(858, 912, 44, 62)); contour(rect(858, 912, 44, 62), 5); contour(rect(873, 928, 14, 30), 4)
// Tableau des départs, fiches illisibles
vider(rect(2040, 600, 220, 300)); contour(rect(2040, 600, 220, 300), 5); contour(rect(2052, 612, 196, 276), 2)
for (let y = 640; y < 870; y += 26) for (let x = 2068; x < 2220;) { const l = 14 + alea() * 40; trait([x, y], [Math.min(2232, x + l), y], 5); x += l + 14 }
// Banc
{
  const [x, l] = [1880, 420]
  for (const y of [1020, 1052]) { vider(rect(x, y, l, 22)); hachurer(rect(x, y, l, 22), [x, y, l, 22], () => 0.55, { pas: 6 }); contour(rect(x, y, l, 22), 3) }
  vider(rect(x - 10, 1118, l + 20, 24)); hachurer(rect(x - 10, 1118, l + 20, 24), [x - 10, 1118, l + 20, 24], () => 0.85, { pas: 5 }); contour(rect(x - 10, 1118, l + 20, 24), 3)
  for (const k of [16, l - 40]) { vider(rect(x + k, 1142, 24, 98)); hachurer(rect(x + k, 1142, 24, 98), [x + k, 1142, 24, 98], () => 0.45, { angle: 90, pas: 6 }); contour(rect(x + k, 1142, 24, 98), 3) }
}
// Porte vitrée, à droite
{
  const [x, l] = [2420, 330]
  vider(arche(x, 420, l, 820)); hachurer(arche(x, 420, l, 820), [x, 420, l, 820], (a, b) => 0.75 - (a - x) / l * 0.4, { angle: 90, pas: 6 }); contour(arche(x, 420, l, 820), 5)
  vider(arche(x + 40, 462, l - 80, 778)); contour(arche(x + 40, 462, l - 80, 778), 4)
  trait([x + l / 2, 470], [x + l / 2, 1240], 10); for (const y of [640, 860, 1080]) trait([x + 40, y], [x + l - 40, y], 7)
  hachurer(rect(x + 44, 1084, l - 88, 150), [x + 44, 1084, l - 88, 150], () => 0.4, { angle: 45, pas: 8 })
  for (const s of [-1, 1]) contour(rond(x + l / 2 + s * 26, 980, 9), 5)
}
// Sol de dalles en perspective
const lignes = [0, 26, 62, 112, 180, 270, 386, 530, 700].map(k => SOL + k)
const fuite = (k, y) => 1440 + (k * 190) * (1 + (y - SOL) / 520)
for (let r = 0; r + 1 < lignes.length; r++) for (let k = -9; k < 9; k++) {
  const [a, b] = [lignes[r], lignes[r + 1]], f = poly([fuite(k, a), a], [fuite(k + 1, a), a], [fuite(k + 1, b), b], [fuite(k, b), b])
  const n = ((r + k) & 1 ? 0.5 : 0.14) * (0.7 + alea() * 0.5), x = Math.min(fuite(k, a), fuite(k, b)), l = Math.max(fuite(k + 1, a), fuite(k + 1, b)) - x
  hachurer(f, [x, a, l, b - a], (p, q) => n * (1.1 - (q - SOL) / 900), { angle: (r + k) & 1 ? 0 : 12, pas: 5 + r * 0.7 })
  c.globalAlpha = 0.6; contour(f, 1.4 + r * 0.25); c.globalAlpha = 1
}
trait([0, SOL], [L, SOL], 5)

const ici = new URL('.', import.meta.url)
writeFileSync(new URL('hall.png', ici), toile.toBuffer('image/png'))
writeFileSync(new URL('hall.json', ici), JSON.stringify({
  sol: [[0, 1275], [L, 1275]],
  horloge: { x: HX, y: HY, r: HR },
  vitres: [[2466, 640, 2700, 1076], [1002, 300, 1118, 676], [1762, 300, 1878, 676]],
  reperes: { guichet: 940, tiroir: [820, 1050], interrupteur: [880, 940], horloge: 1440, banc: 2090, porte: 2585 },
}, null, 2) + '\n')
