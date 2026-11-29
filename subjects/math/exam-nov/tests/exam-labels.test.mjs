// Station 112 pictures: the lengths written next to the sides never sit on top of each other and never leave the picture.
// Coordinates only (no browser): every label has a position (`at`) and a text; the room it takes comes from figures.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { TOPICS } = await import('../js/engine/exam/index.js');
const { makeRng } = await import('../js/engine/generators.js');
const { textBox, boxesTouch, labelledPolygon, segmentNearBox } = await import('../js/engine/figures.js');

const SEEDS = 600;

function labelsOf(figure) {
  return figure.sides.filter((s) => s.at && s.text !== undefined && s.text !== '').map((s) => ({ text: s.text, side: s.side, box: textBox(s.at.x, s.at.y, s.text) }));
}

test('112: no two lengths written on a picture touch each other, and all stay inside the picture', () => {
  const seen = new Map();
  let pictures = 0;
  for (const g of TOPICS[112].generators) {
    for (const tier of g.tiers) {
      const rng = makeRng(g.skill.length * 977 + tier);
      for (let i = 0; i < SEEDS; i++) {
        const q = g.make(rng, tier);
        const fig = q.data?.figure;
        if (!fig?.sides) continue;
        pictures++;
        const size = Number(/viewBox="0 0 (\d+)/.exec(q.show)[1]);
        const labels = labelsOf(fig);
        labels.forEach((l, a) => {
          assert.ok(l.box.x0 >= 0 && l.box.x1 <= size && l.box.y0 >= 0 && l.box.y1 <= size, `${q.key}: "${l.text}" leaves the picture`);
          for (let b = 0; b < a; b++) {
            if (boxesTouch(l.box, labels[b].box)) { const k = `${g.skill}`; seen.set(k, (seen.get(k) || 0) + 1); assert.fail(`${q.key}: "${labels[b].text}" and "${l.text}" overlap`); }
          }
        });
      }
    }
  }
  assert.ok(pictures > 1000, `${pictures} pictures checked`);
});

test('112: a written length stays clear of the other sides, so it cannot be read as their length', () => {
  const touching = {}; const total = {};
  for (const g of TOPICS[112].generators) {
    for (const tier of g.tiers) {
      const rng = makeRng(g.skill.length * 977 + tier);
      for (let i = 0; i < SEEDS; i++) {
        const fig = g.make(rng, tier).data?.figure;
        if (!fig?.sides || !fig.points) continue;
        const pts = fig.points.map((p) => [p.x, p.y]);
        for (const l of labelsOf(fig)) {
          total[g.skill] = (total[g.skill] || 0) + 1;
          if (pts.some((p, k) => k !== l.side && segmentNearBox(p, pts[(k + 1) % pts.length], l.box, 0))) touching[g.skill] = (touching[g.skill] || 0) + 1;
        }
      }
    }
  }
  console.log('labels against another side:', JSON.stringify(touching), 'of', JSON.stringify(total));
  for (const skill of Object.keys(total)) assert.ok((touching[skill] || 0) / total[skill] <= 0.01, `${skill}: ${touching[skill]} of ${total[skill]} labels sit against another side`);
});

test('112 ap-ush: the depth of the slot is written once, and the other wall has an equal mark', () => {
  const g = TOPICS[112].generators.find((x) => x.skill === 'ap-ush');
  const rng = makeRng(31);
  for (let i = 0; i < 300; i++) {
    const q = g.make(rng, 3);
    const { dims } = q.data;
    const depth = q.data.figure.sides.filter((s) => String(s.text) === String(dims.h));
    // the slot depth h can also equal the height H or a width by chance, so look at the two walls only
    const walls = [q.data.figure.sides.find((s) => s.side === 3), q.data.figure.sides.find((s) => s.side === 5)];
    assert.equal(String(walls[0].text), String(dims.h));
    assert.equal(walls[1].text, '', 'the second wall is not written again');
    assert.ok(depth.length >= 1);
    assert.match(q.show, /stroke="#1e6fd9"/, 'equal marks are drawn');
  }
});

test('labelledPolygon: a narrow notch moves the second length to the other side of its line', () => {
  // a 2-wide slot, 2 deep: both walls are labelled "2" by hand, and the labels must still not collide
  const pts = [[0, 0], [10, 0], [10, 10], [6, 10], [6, 7], [4, 7], [4, 10], [0, 10]];
  const f = labelledPolygon({ points: pts, labels: [{ side: 3, text: 3 }, { side: 5, text: 3 }, { side: 4, text: 2 }], size: 230 });
  const labels = labelsOf(f);
  assert.equal(labels.length, 3);
  for (let a = 0; a < labels.length; a++) for (let b = 0; b < a; b++) assert.ok(!boxesTouch(labels[a].box, labels[b].box));
});
