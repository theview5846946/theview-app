import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';

const bd = [[1,1],[2,3],[2,29],[3,15],[4,20],[5,15],[6,2],[7,7],[8,30],[9,12],[10,5],[11,11],[12,31]];
const plush = bd.map(([month, day], i) => ({ id: `p${i}`, name: `P${i}`, month, day, year: 2015 }));
const ids = (n, l = plush) => L.birthdayPlush(l, n).map(p => p.id);

test('Geburtstag: genau die Nacht davor und danach', () => {
  assert.deepEqual(ids('2027-05-13'), []);
  assert.deepEqual(ids('2027-05-14'), ['p5']);
  assert.deepEqual(ids('2027-05-15'), ['p5']);
  assert.deepEqual(ids('2027-05-16'), []);
});
test('Jahreswechsel und 29. Februar', () => {
  assert.deepEqual(ids('2027-12-31'), ['p0', 'p12']);
  assert.deepEqual(ids('2027-02-27'), ['p2']);
  assert.deepEqual(ids('2027-02-28'), ['p2']);
  assert.deepEqual(ids('2028-02-28'), ['p2']);
  assert.deepEqual(ids('2028-02-29'), ['p2']);
});
test('Vor 5 Uhr zählt noch die Nacht des Vortags', () => {
  assert.equal(L.tonight(new Date(2027, 0, 1, 2)), '2026-12-31');
  assert.equal(L.tonight(new Date(2027, 0, 1, 22)), '2027-01-01');
});
test('Tage bleiben über die Zeitumstellung korrekt', () => {
  assert.equal(L.addDays('2027-03-27', 2), '2027-03-29');
  assert.equal(L.daysBetween('2027-03-27', '2027-03-29'), 2);
});

const run = (year, ownChoice) => {
  const nights = {}; let seed = 1;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let k = `${year}-01-01`; k.startsWith(year); k = L.addDays(k, 1)) {
    const b = ids(k), own = rnd() < ownChoice;
    nights[k] = b.length ? b : [own ? plush[Math.floor(rnd() ** 2 * 13)].id : L.suggestions(plush, nights, k)[0].id];
  }
  const c = Object.values(L.counts(plush, nights, year));
  return { c, spread: Math.max(...c) - Math.min(...c), nights };
};
test('Vorschläge ergeben über ein Jahr eine faire Verteilung', () => {
  for (const y of ['2027', '2028', '2029', '2030', '2031']) {
    const r = run(y, 0); console.log(y, 'nur Vorschläge', r.c.join(' '));
    assert.ok(r.spread <= 4, `Spanne ${r.spread}`);
    // p0 ist der Liebling und wird oft von Hand gewählt: die übrigen zwölf müssen trotzdem gleichauf bleiben.
    const q = run(y, 0.3), rest = q.c.slice(1); console.log(y, '30% eigene Wahl mit Liebling', q.c.join(' '));
    assert.ok(Math.max(...rest) - Math.min(...rest) <= 5, `Spanne ${rest}`);
  }
});
test('Kein Stofftier ohne Geburtstag zweimal hintereinander', () => {
  const { nights } = run('2027', 0);
  for (const k in nights) { const n = L.addDays(k, 1); if (nights[n] && !ids(n).length) assert.notEqual(nights[k][0], nights[n][0]); }
});
test('Fehlende Nächte', () => {
  assert.deepEqual(L.missingNights({ '2027-01-01': ['p0'], '2027-01-03': ['p1'] }, '2027-01-05'), ['2027-01-04', '2027-01-02']);
  assert.deepEqual(L.missingNights({}, '2027-01-05'), []);
});
