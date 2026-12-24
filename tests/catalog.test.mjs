import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SUBJECTS } from '../site/catalog.js';
import { formatDate } from '../site/render.js';

const root = fileURLToPath(new URL('..', import.meta.url));

const validDate = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate(); // days in the month
  return mo >= 1 && mo <= 12 && d >= 1 && d <= last;
};

test('there are subjects, with ids, titles and colours', () => {
  assert.ok(SUBJECTS.length >= 2);
  for (const s of SUBJECTS) {
    assert.match(s.id, /^[a-z][a-z0-9-]*$/);
    assert.ok(s.title.trim().length > 0, s.id);
    assert.match(s.color, /^#[0-9a-fA-F]{6}$/, s.id);
    assert.ok(Array.isArray(s.units), s.id);
  }
});

test('subject ids are unique, and so are unit ids inside a subject', () => {
  assert.equal(new Set(SUBJECTS.map((s) => s.id)).size, SUBJECTS.length);
  for (const s of SUBJECTS) assert.equal(new Set(s.units.map((u) => u.id)).size, s.units.length, `units of ${s.id}`);
});

test('every unit has a title, a valid date or null, and a folder with an index.html', () => {
  for (const s of SUBJECTS) {
    for (const u of s.units) {
      assert.ok(u.title.trim().length > 0, `${s.id}/${u.id} title`);
      assert.ok(u.date === null || validDate(u.date), `${s.id}/${u.id} date ${u.date}`);
      assert.match(u.path, /^[a-z0-9-]+\/$/, `${s.id}/${u.id} path`);
      assert.ok(existsSync(`${root}subjects/${s.id}/${u.path}index.html`), `missing subjects/${s.id}/${u.path}index.html`);
    }
  }
});

test('every subject has a shell page with its own data-subject and a title', () => {
  for (const s of SUBJECTS) {
    const file = `${root}subjects/${s.id}/index.html`;
    if (!s.units.length) { assert.ok(existsSync(file), `${s.id} page`); continue; }
    const html = readFileSync(file, 'utf8');
    assert.ok(html.includes(`data-subject="${s.id}"`), `${s.id} data-subject`);
    assert.ok(html.includes(`<title>${s.title} – בית הספר של יובל</title>`), `${s.id} <title>`);
  }
});

test('the catalog content the spec fixes', () => {
  const math = SUBJECTS.find((s) => s.id === 'math');
  assert.deepEqual(math.units.map((u) => [u.id, u.title, u.date, u.path]), [
    ['fractions-mixed', 'בוחן 28.12 – שברים ומספרים מעורבים', '2026-12-28', 'fractions-mixed/'],
    ['decimals-tenths', 'בוחן 3.12 – שברים עשרוניים', '2026-12-03', 'decimals-tenths/'],
    ['exam-nov', 'מבחן נובמבר', null, 'exam-nov/'],
  ]);
  assert.equal(math.title, 'מתמטיקה');
});

test('formatDate: string split, no time zone', () => {
  assert.equal(formatDate('2026-12-03'), '3.12.2026');
  assert.equal(formatDate('2026-01-31'), '31.1.2026');
  assert.equal(formatDate('2027-10-09'), '9.10.2027');
  assert.equal(formatDate('bad'), '');
});
