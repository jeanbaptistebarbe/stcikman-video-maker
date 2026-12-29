// node --test tests/test_scene.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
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

test('refus : fenêtre absente du décor', () => assert.throws(() => monter({ fenetres: [{ n: 3, eteint: 1 }] }), /fenêtre 3 inconnue/))
