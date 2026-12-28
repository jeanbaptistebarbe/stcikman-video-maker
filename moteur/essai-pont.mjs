// Essai du style sur l'image de référence : node moteur/essai-pont.mjs <sortie.mp4>
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { BLANC, PAS, ROUGE, borne, dessiner, doux, melange, pose, sol } from './bonhomme.mjs'

const sortie = process.argv[2] ?? 'essais/pont.mp4'
const [L, H, IPS, DUREE] = [1920, 1080, 30, 7]
const CADRE = { x: 24, y: 18, l: 1776, h: 999 } // sans la bordure arrondie de la capture
const terrain = sol([[320, 628], [453, 623], [587, 619], [653, 615], [753, 608], [840, 602], [927, 602],
  [1007, 610], [1083, 618], [1190, 632], [1247, 638]])

// Décor en niveaux de gris, personnage d'origine effacé en copiant les pixels voisins.
async function decor() {
  const img = await loadImage('references/style-reference.webp')
  const c = createCanvas(img.width, img.height), x = c.getContext('2d')
  x.drawImage(img, 0, 0)
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, W = c.width
  const rouge = i => p[i] - Math.max(p[i + 1], p[i + 2]) > 25
  const masque = new Uint8Array(W * c.height)
  for (let y = 0; y < c.height; y++) for (let k = 0; k < W; k++) if (rouge((y * W + k) * 4))
    for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) {
      const a = k + u, b = y + v
      if (a >= 0 && a < W && b >= 0 && b < c.height) masque[b * W + a] = 1
    }
  for (let y = 0; y < c.height; y++) for (let k = 0; k < W; k++) {
    const i = (y * W + k) * 4
    let j = i
    if (masque[y * W + k]) {
      let g = k, r = k
      while (masque[y * W + g]) g--
      while (masque[y * W + r]) r++
      const s = k - g < r - k ? 2 * g - k : 2 * r - k // miroir du bord le plus proche
      j = (y * W + (masque[y * W + s] ? g : s)) * 4
    }
    const v = Math.round(0.3 * p[j] + 0.59 * p[j + 1] + 0.11 * p[j + 2])
    p[i] = v < 14 ? 0 : v // le bruit de compression redevient du noir absolu
    p[i + 1] = p[i + 2] = p[i]
  }
  x.putImageData(d, 0, 0)
  return c
}

// Eau : traits fins qui suivent le courant, [départ, arrivée], positions fixées par une suite pseudo-aléatoire.
let graine = 7
const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647
const traits = [
  ...Array.from({ length: 90 }, () => { const u = alea(); return { a: [1590 + 80 * u, 335], b: [1500 + 110 * u, 580], v: 0.55 + alea() * 0.35, o: alea(), l: 0.1 } }),
  ...Array.from({ length: 110 }, () => { const y = 850 + 150 * alea(), x = 640 + 700 * alea(); return { a: [x + 90, y - 6], b: [x - 90, y + 8], v: 0.35 + alea() * 0.3, o: alea(), l: 0.16 } }),
]
function eau(ctx, t) {
  ctx.lineCap = 'round'
  for (const [i, s] of traits.entries()) {
    const q = (s.o + t * s.v) % 1, r = q + s.l
    const pt = k => [melange(s.a[0], s.b[0], k), melange(s.a[1], s.b[1], k)]
    ctx.globalAlpha = 0.75 * Math.sin(Math.PI * q)
    ctx.strokeStyle = i % 3 ? '#FFFFFF' : '#000000'
    ctx.lineWidth = i % 3 ? 1.3 : 2.5
    ctx.beginPath(); ctx.moveTo(...pt(q)); ctx.lineTo(...pt(r)); ctx.stroke()
  }
  ctx.globalAlpha = 1
}

const VITESSE = 150, FIN = 4.2, FREIN = 0.7
const parcours = t => t < FIN - FREIN ? VITESSE * t
  : VITESSE * (FIN - FREIN + (() => { const u = borne((t - FIN + FREIN) / FREIN); return FREIN * (u - u * u / 2) })())

const fond = await decor()
const toile = createCanvas(L, H), ctx = toile.getContext('2d')
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${L}x${H}`, '-r', IPS, '-i', '-',
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sortie],
{ stdio: ['pipe', 'inherit', 'inherit'] })
const fini = once(ff, 'close')
for (let k = 0; k < DUREE * IPS; k++) {
  const t = k / IPS, d = parcours(t)
  const zoom = melange(1, 1.35, doux(t / 6)), l = CADRE.l / zoom, h = CADRE.h / zoom
  const cx = Math.min(CADRE.x + CADRE.l - l / 2, Math.max(CADRE.x + l / 2, melange(912, 1010, doux(t / 6))))
  const cy = melange(CADRE.y + CADRE.h / 2, 545, doux(t / 6)), e = L / l
  ctx.setTransform(e, 0, 0, e, -(cx - l / 2) * e, -(cy - h / 2) * e)
  ctx.drawImage(fond, 0, 0)
  eau(ctx, t)
  const salut = doux((t - 4.9) / 0.4) * (1 - doux((t - 6.3) / 0.4)), onde = 16 * Math.sin((t - 4.9) * 9) * salut
  dessiner(ctx, pose({ x0: 1150, sens: -1, arret: 1, terrain,
    bras: [[-15, -6], [melange(13, 95, salut), melange(24, 165, salut) + onde]] }), BLANC)
  dessiner(ctx, pose({ x0: 400, d, terrain, arret: doux((t - FIN + 0.05) / 0.4) }), ROUGE)
  const px = ctx.getImageData(0, 0, L, H).data
  if (!ff.stdin.write(Buffer.from(px.buffer, px.byteOffset, px.byteLength))) await once(ff.stdin, 'drain')
}
ff.stdin.end()
const [code] = await fini
if (code) process.exit(code)
// Un pied se pose à chaque demi-cycle.
const poses = []
for (let k = 1, avant = 0; k < DUREE * 100; k++) {
  const n = Math.floor(parcours(k / 100) / PAS)
  if (n > avant) { poses.push(k / 100); avant = n }
}
console.log(poses.map(x => x.toFixed(2)).join(' '))
