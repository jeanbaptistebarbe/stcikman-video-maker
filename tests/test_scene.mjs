// node --test tests/test_scene.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { pose } from '../moteur/bonhomme.mjs'
import { corps } from '../moteur/plans.mjs'
import { etat, pas, preparer } from '../moteur/scene.mjs'

const decor = { l: 2880, terrain: () => 1275, reperes: { porte: 2500, bouton: [900, 940] }, horloge: { x: 1440, y: 470, r: 230 }, fenetres: [[0, 0, 100, 200]] }
const monter = (jeu, duree = 6) => preparer({ id: 'S01', duree, personnages: ['a', 'b'], jeu: { camera: [{ t: 0, x: 1440 }], ...jeu } }, {}, decor)
const seul = (a, reste) => monter({ acteurs: [{ qui: 'a', x: 1000, ...a }], ...reste })

test('la marche arrive au repère, dans le bon sens, avec ses bruits de pas', () => {
  const p = seul({ sens: -1, actions: [{ t: 1, marche: 'porte', fin: 5 }] })
  assert.equal(etat(p, 0.5).acteurs[0].x, 1000)
  const a = etat(p, 6).acteurs[0]
  assert.ok(Math.abs(a.x - 2500) < 1e-6)
  assert.equal(a.pose.sens, 1)
  assert.ok(pas(p).length >= 7 && pas(p).every(t => t >= 1 && t <= 5))
})

test('se retourner après une marche ne déplace pas le personnage', () => {
  const p = seul({ actions: [{ t: 0, marche: 1400, fin: 2 }, { t: 3, tourne: -1 }] })
  assert.equal(etat(p, 4).acteurs[0].x, 1400)
  assert.equal(etat(p, 4).acteurs[0].pose.sens, -1)
})

test('la caméra suit le personnage sans sortir du décor', () => {
  const p = seul({ actions: [{ t: 0, marche: 'porte', fin: 5 }] }, { camera: [{ t: 0, x: 'a' }] })
  assert.equal(etat(p, 0).camera.x, 1000)
  assert.equal(etat(p, 6).camera.x, 2880 - 540)
})

test('la main prend puis lâche', () => {
  const p = seul({ actions: [{ t: 1, main: 'bouton' }, { t: 3, lache: true }] })
  assert.deepEqual([0.5, 2, 4].map(t => etat(p, t).acteurs[0].pose.prise), [0, 1, 0])
})

for (const [nom, a, motif] of [
  ['repère inconnu', { actions: [{ t: 0, marche: 'lune', fin: 3 }] }, /repère inconnu/],
  ['marche trop rapide', { actions: [{ t: 0, marche: 2800, fin: 1 }] }, /pas par seconde/],
  ['marches simultanées', { actions: [{ t: 0, marche: 1300, fin: 3 }, { t: 2, marche: 1000, fin: 5 }] }, /deux marches/],
  ['action inventée', { actions: [{ t: 0, danse: true }] }, /non comprise/],
  ['instant hors scène', { actions: [{ t: 9, salue: true }] }, /hors de la scène/],
  ['personnage absent', { qui: 'z' }, /sans être dans personnages/],
]) test(`refus : ${nom}`, () => assert.throws(() => seul(a), motif))

test('une silhouette dans l’ombre ne se révèle qu’au bon moment', () => {
  const p = seul({ ombre: true, actions: [{ t: 3, revele: true }] })
  assert.deepEqual([0, 2.9, 3, 5].map(t => etat(p, t).acteurs[0].ombre), [true, true, false, false])
})

test('la foule part d’une seule silhouette et ne fait que grandir', () => {
  const p = monter({ foule: { debut: 1, fin: 5 } }), n = t => p.foule.filter(s => t >= s.t).length
  assert.equal(n(0.5), 1)
  assert.ok(n(2) > 1 && n(2) < n(4) && n(4) < n(5))
  assert.equal(n(5), p.foule.length)
})

const dessus = (a, reste) => preparer({ id: 'S01', duree: 6, personnages: ['a'], jeu: { camera: [{ t: 0, x: 'a' }], acteurs: [{ qui: 'a', x: [1000, 700], ...a }], ...reste } }, {}, { ...decor, vue: 'dessus', echelle: 0.42 })
const dos = (a, d = { horizon: 500 }) => preparer({ id: 'S01', duree: 6, personnages: ['a'], jeu: { camera: [{ t: 0, x: 1440 }], acteurs: [{ qui: 'a', vue: 'dos', x: [1440, 1275], ...a }] } }, {}, { ...decor, ...d })

test('vu de dessus, on marche en diagonale, la caméra suit et les pas s’entendent', () => {
  const p = dessus({ actions: [{ t: 1, marche: [1300, 1100], fin: 5 }] }), e = etat(p, 6), a = e.acteurs[0]
  assert.ok(Math.hypot(a.x - 1300, a.y - 1100) < 1e-6)
  assert.ok(Math.abs(a.cap - Math.atan2(400, 300)) < 1e-6)
  assert.ok(Math.abs(e.camera.x - 1300) < 1e-6 && Math.abs(e.camera.y - 960) < 1e-6)
  assert.ok(pas(p).length >= 6)
})

test('de dos, on rapetisse en s’éloignant et on arrive au point demandé', () => {
  const p = dos({ taille: 0.5, actions: [{ t: 0, marche: [1500, 1000], fin: 6 }] }), [de, vers] = [0, 6].map(t => etat(p, t).acteurs[0])
  assert.ok(Math.hypot(vers.x - 1500, vers.y - 1000) < 1e-6)
  assert.ok(Math.abs(vers.e / de.e - 500 / 775) < 1e-6)
})

test('un pied posé ne glisse pas, vu de dessus ou de dos', () => {
  const sol = d => corps(d, 0).jambes[1][2][0] + d
  assert.ok(Math.abs(sol(180) - sol(200)) < 1e-9)
})

test('un acteur suit le sol choisi et n’est visible qu’entre ses deux instants', () => {
  const p = preparer({ id: 'S01', duree: 6, personnages: ['a'], jeu: { camera: [{ t: 0, x: 1440 }], acteurs: [{ qui: 'a', x: 1000, sol: 'marche', visible: [1, 3] }] } }, {}, { ...decor, sols: { marche: () => 800 } })
  assert.deepEqual([0, 1, 2.9, 3].map(t => etat(p, t).acteurs[0].visible), [false, true, true, false])
  assert.equal(etat(p, 2).acteurs[0].pose.terrain(1000), 800)
  assert.throws(() => seul({ sol: 'lune' }), /sol inconnu/)
})

test('dans un insert, le bras entre puis se retire', () => {
  const p = preparer({ id: 'S01', duree: 4, personnages: ['a'], jeu: { camera: [{ t: 0, x: 1440 }], acteurs: [{ qui: 'a', x: [500, 1700], actions: [{ t: 1, main: [1200, 900] }, { t: 3, lache: true }] }] } }, {}, { ...decor, vue: 'insert' })
  assert.deepEqual([0.5, 2, 4].map(t => etat(p, t).acteurs[0].prise), [0, 1, 0])
})

for (const [nom, faire, motif] of [
  ['posture vue de dessus', () => dessus({ actions: [{ t: 0, posture: 'assis' }] }), /impossible en vue/],
  ['objet vu de dessus', () => dessus({}, { objets: [] }), /décor de profil/],
  ['revenir de dos', () => dos({ actions: [{ t: 0, marche: [1440, 1400], fin: 5 }] }), /que s'éloigner/],
  ['marcher de dos sans horizon', () => dos({ actions: [{ t: 0, marche: [1440, 1100], fin: 5 }] }, {}), /horizon/],
  ['vue incompatible', () => dessus({ vue: 'dos' }), /ne va pas/],
]) test(`refus : ${nom}`, () => assert.throws(faire, motif))

test('refus : fenêtre absente du décor', () => assert.throws(() => monter({ fenetres: [{ n: 3, eteint: 1 }] }), /fenêtre 3 inconnue/))

test('reculer garde le visage devant soi, et le bras gauche obéit seul', () => {
  const p = seul({ sens: 1, actions: [{ t: 1, marche: 800, fin: 3, recule: true }, { t: 4, gauche: [900, 1000] }] }), a = etat(p, 5.5).acteurs[0]
  assert.ok(Math.abs(a.x - 800) < 1e-6); assert.equal(a.pose.sens, 1); assert.equal(a.pose.priseGauche, 1); assert.equal(a.pose.prise, 0)
  const q = pose(a.pose).bras[0][2]; assert.ok(Math.hypot(q[0] - 900, q[1] - 1000) < 1)
  assert.throws(() => seul({ sens: 1, actions: [{ t: 1, marche: 1200, fin: 3, recule: true }] }), /recule vers l'avant/)
})

test('assis à même le sol, le bassin touche presque terre', () => {
  const a = etat(seul({ posture: 'assis-sol' }), 1).acteurs[0]
  assert.ok(1275 - pose(a.pose).hanche[1] < 40)
})
