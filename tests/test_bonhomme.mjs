// node --test tests/test_bonhomme.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { pose, sol } from '../moteur/bonhomme.mjs'

const terrain = sol([[0, 600], [500, 570], [1000, 610]])
const talon = (d, i, sens) => pose({ x0: 500, d, sens, terrain }).jambes[i].points[2]

for (const sens of [1, -1]) test(`marche, sens ${sens}`, () => {
  let contacts = 0
  for (let d = 0; d < 400; d++) {
    const p = pose({ x0: 500, d, sens, terrain })
    let poses = 0
    for (const [i, { points: [h, g, c] }] of p.jambes.entries()) {
      assert.ok(Math.abs(Math.hypot(g[0] - h[0], g[1] - h[1]) - 58) < 0.1, 'cuisse étirée')
      assert.ok(Math.abs(Math.hypot(c[0] - g[0], c[1] - g[1]) - 58) < 0.1, 'tibia étiré')
      const auSol = q => Math.abs(q[1] + 9 - terrain(q[0])) < 0.01
      assert.ok(c[1] + 9 <= terrain(c[0]) + 0.01, 'pied sous le sol')
      if (!auSol(c)) continue
      poses++
      const suite = talon(d + 1, i, sens)
      if (auSol(suite)) { assert.ok(Math.abs(suite[0] - c[0]) < 0.01, 'pied qui glisse'); contacts++ }
    }
    assert.ok(poses >= 1, 'aucun pied au sol')
  }
  assert.ok(contacts > 300)
})

test('arrêt : les deux pieds au sol', () => {
  for (const { points } of pose({ x0: 500, d: 123, arret: 1, terrain }).jambes)
    assert.ok(Math.abs(points[2][1] + 9 - terrain(points[2][0])) < 0.01)
})
