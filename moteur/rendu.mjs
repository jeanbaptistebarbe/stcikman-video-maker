#!/usr/bin/env node
// Du plan au film : node moteur/rendu.mjs <film> [--scene S03] [--image S03@2.5]
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { BLANC, ROUGE, dessiner, pose, sol } from './bonhomme.mjs'
import { POSES, TENUS, fenetre, horloge, pluie, tenir } from './objets.mjs'
import { dessinerBras, dessinerDessus, dessinerDos } from './plans.mjs'
import { Erreur, HAUTEUR, LARGEUR, etat, pas, preparer } from './scene.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const L = LARGEUR, H = HAUTEUR, IPS = 30
const VOIX = 0.35 // silence avant la voix, en secondes
const POLICE = '"Avenir Next", "Helvetica Neue", Arial, sans-serif'
const lire = f => JSON.parse(readFileSync(f, 'utf8'))

/** Décor au format de travail : 1920 de haut, coordonnées de la fiche adaptées. */
async function chargerDecor(dossier, nom) {
  if (nom === 'noir') { // lieu réservé : fond vide, sans image
    const toile = createCanvas(2880, H), c = toile.getContext('2d')
    c.fillStyle = '#000000'; c.fillRect(0, 0, 2880, H)
    return { image: toile, l: 2880, terrain: sol([[0, 1275], [2880, 1275]]), reperes: {}, vitres: [] }
  }
  const fiche = join(dossier, 'decors', `${nom}.json`), png = join(dossier, 'decors', `${nom}.png`)
  for (const f of [fiche, png]) if (!existsSync(f)) throw new Erreur(`décor « ${nom} » : ${f} manquant`)
  const d = lire(fiche), img = await loadImage(png), e = H / img.height
  if (img.width * e < L) throw new Erreur(`décor « ${nom} » : image trop étroite, il la faut en paysage`)
  if (img.height < 1300) console.warn(`À VOIR  décor « ${nom} » : ${img.height} px de haut, les traits seront un peu flous`)
  const toile = createCanvas(Math.round(img.width * e), H), c = toile.getContext('2d')
  c.imageSmoothingQuality = 'high'
  c.drawImage(img, 0, 0, toile.width, H)
  // Gris neutre et noir franc : la palette ne dépend pas du fichier reçu.
  const px = c.getImageData(0, 0, toile.width, H), p = px.data
  for (let i = 0; i < p.length; i += 4) {
    const v = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]
    p[i] = p[i + 1] = p[i + 2] = v < 16 ? 0 : v
  }
  c.putImageData(px, 0, 0)
  const m = v => Array.isArray(v) ? v.map(k => k * e) : v * e
  return {
    image: toile, l: toile.width, echelle: d.echelle, terrain: sol((d.sol ?? [[0, img.height / 2]]).map(m)), fiche: d,
    sols: Object.fromEntries(Object.entries(d.sols ?? {}).map(([k, v]) => [k, sol(v.map(m))])),
    vue: d.vue, horizon: d.horizon && d.horizon * e, fuite: d.fuite && d.fuite * e, soleil: d.soleil ?? [160, 1.4],
    reperes: Object.fromEntries(Object.entries(d.reperes ?? {}).map(([k, v]) => [k, m(v)])),
    horloge: d.horloge && { x: d.horloge.x * e, y: d.horloge.y * e, r: d.horloge.r * e },
    vitres: (d.vitres ?? []).map(m), fenetres: (d.fenetres ?? []).map(m),
  }
}

function texte(c, t, y, taille, graisse) {
  c.font = `${graisse} ${taille}px ${POLICE}`; c.textAlign = 'center'; c.lineJoin = 'round'
  const lignes = []
  for (const mot of t.split(' ')) {
    const essai = lignes.length ? `${lignes.at(-1)} ${mot}` : mot
    if (lignes.length && c.measureText(essai).width <= 860) lignes[lignes.length - 1] = essai
    else lignes.push(mot)
  }
  lignes.forEach((l, i) => {
    const yy = y + i * taille * 1.2
    c.strokeStyle = '#000000'; c.lineWidth = taille * 0.35; c.strokeText(l, L / 2, yy)
    c.fillStyle = '#FFFFFF'; c.fillText(l, L / 2, yy)
  })
}

function dessinerPlan(c, p, t, plan, voix) {
  const { decor } = p, e = etat(p, t)
  const l = L / e.camera.zoom, h = H / e.camera.zoom
  const { x, y } = e.camera
  const vue = () => c.setTransform(e.camera.zoom, 0, 0, e.camera.zoom, -(x - l / 2) * e.camera.zoom, -(y - h / 2) * e.camera.zoom)
  const fond = niveau => {
    c.globalAlpha = niveau; c.drawImage(decor.image, 0, 0); c.globalAlpha = 1
    if (niveau <= 0) return
    c.globalAlpha = niveau
    if (decor.horloge && p.horloge.length) horloge(c, decor.horloge, e.heure)
    if (p.jeu.meteo === 'pluie') for (const [x0, y0, x1, y1] of decor.vitres) { pluie(c, t, x0, x1, [y0, y1]) }
    c.globalAlpha = 1
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000000'; c.fillRect(0, 0, L, H)
  vue()
  fond(e.niveau)
  const teinte = a => a.qui === plan.film.personnage_suivi ? ROUGE : BLANC
  const vus = e.acteurs.filter(a => a.visible), libres = vus.filter(a => a.vue), poses = vus.filter(a => !a.vue).map(a => ({ ...a, pose: pose(a.pose) }))
  // La lampe révèle le décor dans un rond net : ni flou ni halo.
  for (const a of poses) if (a.tient === 'lampe') {
    const [mx, my] = a.pose.bras[1][2], [vx, vy] = a.vise ?? [330, 90], cx = mx + a.pose.sens * vx, cy = my + vy
    c.save(); c.beginPath(); c.arc(cx, cy, 215, 0, 2 * Math.PI); c.clip()
    c.fillStyle = '#000000'; c.fillRect(cx - 215, cy - 215, 430, 430); fond(1); c.restore()
  }
  for (const f of p.jeu.fenetres ?? []) if (f.eteint === undefined || t < f.eteint) fenetre(c, decor.fenetres[f.n])
  const effets = moment => { for (const f of p.effets) if (f[moment]) { c.save(); f[moment](c, t, { acteurs: [...poses, ...libres], decor, niveau: e.niveau, duree: p.scene.duree }); c.restore() } }
  effets('derriere')
  for (const s of p.foule) if (t >= s.t) dessiner(c, s.pose, BLANC)
  c.save(); c.globalAlpha = Math.max(0.25, e.niveau)
  for (const o of p.jeu.objets ?? []) {
    const r = typeof o.place === 'string' ? decor.reperes[o.place] : o.place
    POSES[o.objet](c, { ...o, x: Array.isArray(r) ? r[0] : r, y: Array.isArray(r) ? r[1] : 0 }, t, decor.terrain)
  }
  c.restore()
  poses.sort((a, b) => (a.qui === plan.film.personnage_suivi) - (b.qui === plan.film.personnage_suivi))
  for (const a of poses) dessiner(c, a.pose, teinte(a), a.accessoire, a.ombre)
  for (const a of poses) if (a.tient) tenir(c, a.tient, a.pose)
  // De dos, le plus proche passe devant : il est le plus bas dans l'image.
  libres.sort((a, b) => a.vue === 'dos' ? a.y - b.y : (teinte(a) === ROUGE) - (teinte(b) === ROUGE))
  for (const a of libres) ({ dessus: dessinerDessus, dos: dessinerDos, insert: dessinerBras })[a.vue](c, a, teinte(a), decor.soleil)
  effets('devant')

  c.setTransform(1, 0, 0, 1, 0, 0)
  const { duree, texte_ecran: titre } = p.scene, { ouverture = 0, fermeture = 0 } = p.jeu
  const noir = Math.max(ouverture ? 1 - t / ouverture : 0, fermeture ? 1 - (duree - t) / fermeture : 0)
  if (noir > 0) { c.globalAlpha = Math.min(1, noir); c.fillStyle = '#000000'; c.fillRect(0, 0, L, H); c.globalAlpha = 1 }
  if (titre) texte(c, titre, 230, titre.length > 40 ? 36 : 44, 500)
  const s = voix?.sous_titres.find(g => t >= g.t + VOIX && t < g.fin + VOIX)
  if (s) texte(c, s.texte, 1470, 68, 700)
}

/** Contrôle tout ce qui peut l'être avant de dessiner la première image. */
async function charger(film) {
  const dossier = join(RACINE, 'projets', film), plan = lire(join(dossier, 'scenes.json')), sons = lire(join(RACINE, 'sons/catalogue.json'))
  if (plan.film.format !== '9:16') throw new Erreur('le moteur ne rend que le format 9:16')
  const decors = {}, scenes = [], f = join(dossier, 'effets.mjs')
  const effets = existsSync(f) ? (await import(pathToFileURL(f))).default : {}
  let debut = 0
  for (const s of plan.scenes) {
    decors[s.lieu] ??= await chargerDecor(dossier, s.lieu)
    const p = preparer(s, plan, decors[s.lieu]), faute = m => { throw new Erreur(`${s.id} : ${m}`) }
    for (const o of p.jeu.objets ?? []) {
      if (!POSES[o.objet]) faute(`objet inconnu « ${o.objet} »`)
      if (typeof o.place === 'string' && !decors[s.lieu].reperes[o.place]) faute(`repère inconnu « ${o.place} »`)
    }
    for (const a of p.acteurs) for (const o of [a.tient, ...a.actions.map(c => c.tient)]) if (o && !TENUS[o]) faute(`objet tenu inconnu « ${o} »`)
    for (const b of [...(p.jeu.sons ?? []), ...(p.jeu.musique ? [p.jeu.musique] : [])]) if (!sons[b.son]) faute(`son inconnu « ${b.son} »`)
    p.effets = (p.jeu.effets ?? []).map(n => effets[n] ?? faute(`effet inconnu « ${n} »`))
    let voix = null
    if (s.narration) {
      const f = join(dossier, 'voix', `${s.id}.json`)
      if (!existsSync(f)) faute('voix manquante, lancer outils/voix.py')
      voix = lire(f)
      const manque = voix.duree + VOIX - s.duree
      if (manque > 0) faute(`la voix dépasse la scène de ${manque.toFixed(1)} s, allonger la scène ou couper la narration`)
    }
    scenes.push({ p, voix, debut })
    debut += s.duree
  }
  return { dossier, plan, sons, scenes, duree: debut }
}

async function images({ plan, scenes }, sortie) {
  const toile = createCanvas(L, H), c = toile.getContext('2d')
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${L}x${H}`, '-r', IPS, '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', sortie], { stdio: ['pipe', 'inherit', 'inherit'] })
  const fini = once(ff, 'close')
  for (const { p, voix } of scenes) {
    for (let k = 0; k < Math.round(p.scene.duree * IPS); k++) {
      dessinerPlan(c, p, k / IPS, plan, voix)
      const px = c.getImageData(0, 0, L, H).data
      if (!ff.stdin.write(Buffer.from(px.buffer, px.byteOffset, px.byteLength))) await once(ff.stdin, 'drain')
    }
    console.log(`${p.scene.id} dessinée`)
  }
  ff.stdin.end()
  if ((await fini)[0]) throw new Erreur('encodage vidéo échoué')
}

function mixer({ dossier, sons, scenes, duree }, video, sortie) {
  const entrees = ['-i', video], filtres = [], pistes = [], credits = new Set()
  const ajouter = (fichier, debut, filtre = 'anull', options = []) => {
    const n = entrees.filter(a => a === '-i').length
    entrees.push(...options, '-i', fichier)
    filtres.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo,${filtre},adelay=${Math.round(debut * 1000)}:all=1[s${n}]`)
    pistes.push(`[s${n}]`)
  }
  const bruit = (nom, debut, volume, boucle, fondu = 0.4) => {
    if (sons[nom].credit) credits.add(sons[nom].credit)
    const v = `volume=${volume}`
    ajouter(join(RACINE, 'sons', sons[nom].fichier), debut,
      boucle ? `atrim=0:${boucle},afade=t=in:d=${fondu},afade=t=out:st=${Math.max(0, boucle - fondu)}:d=${fondu},${v}` : v,
      boucle ? ['-stream_loop', '-1'] : [])
  }
  let tapis = null
  const finir = fin => { if (tapis) bruit(tapis.son, tapis.debut, tapis.volume ?? 0.2, fin - tapis.debut, 0.9); tapis = null }
  for (const { p, debut } of scenes) {
    const { scene, jeu } = p
    if (scene.narration) ajouter(join(dossier, 'voix', `${scene.id}.mp3`), debut + VOIX, 'volume=1.7')
    pas(p).forEach((t, i) => bruit(`pas-${i % 4 + 1}`, debut + t, 0.55))
    for (const s of jeu.sons ?? []) {
      if (s.repete) for (let t = s.t; t < (s.fin ?? scene.duree); t += s.repete) bruit(s.son, debut + t, s.volume ?? 0.6)
      else bruit(s.son, debut + s.t, s.volume ?? 0.6, s.boucle ? (s.fin ?? scene.duree) - s.t : 0)
    }
    if (jeu.musique !== undefined) { finir(debut); if (jeu.musique) tapis = { ...jeu.musique, debut } }
  }
  finir(duree)
  filtres.push(`${pistes.join('')}amix=inputs=${pistes.length}:normalize=0:duration=longest,atrim=0:${duree},apad=whole_dur=${duree},` +
    'loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000[mix]')
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...entrees, '-filter_complex', filtres.join(';'), '-map', '0:v', '-map', '[mix]',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', `${duree}`, '-movflags', '+faststart', sortie], { stdio: 'inherit' })
  if (r.status) throw new Erreur('mixage échoué')
  return [...credits]
}

async function principal([film, option, valeur]) {
  if (!film || (option && !(['--scene', '--image'].includes(option) && valeur))) throw new Erreur('usage : rendu.mjs <film> [--scene S03] [--image S03@2.5]')
  const tout = await charger(film), rendu = join(tout.dossier, 'rendu')
  mkdirSync(rendu, { recursive: true })
  if (option) {
    const [id, t] = valeur.split('@'), s = tout.scenes.find(x => x.p.scene.id === id)
    if (!s) throw new Erreur(`scène inconnue : ${id}`)
    if (option === '--image') {
      const toile = createCanvas(L, H)
      dessinerPlan(toile.getContext('2d'), s.p, Number(t ?? 0), tout.plan, s.voix)
      const f = join(rendu, `${id}@${t ?? 0}.png`)
      writeFileSync(f, toile.toBuffer('image/png'))
      return console.log(f)
    }
    Object.assign(tout, { scenes: [{ ...s, debut: 0 }], duree: s.p.scene.duree })
  }
  const nom = option ? `${film}-${valeur}` : film, muet = join(rendu, 'muet.mp4'), final = join(rendu, `${nom}.mp4`)
  await images(tout, muet)
  const credits = mixer(tout, muet, join(rendu, 'mixe.mp4'))
  renameSync(join(rendu, 'mixe.mp4'), final)
  spawnSync('rm', [muet])
  if (!option) writeFileSync(join(rendu, 'credits.txt'), credits.length ? `Musique et sons à créditer dans la description :\n\n${credits.join('\n\n')}\n` : 'Aucun crédit obligatoire.\n')
  console.log(final)
}

principal(process.argv.slice(2)).catch(e => {
  console.error(e instanceof Erreur || e.code === 'ENOENT' ? `erreur : ${e.message}` : e)
  process.exit(1)
})
