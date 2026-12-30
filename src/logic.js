// Reine Logik ohne Oberfläche. Eine Nacht wird nach dem Abend benannt, an dem sie beginnt ("2027-05-14").
const pad = n => String(n).padStart(2, '0');
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);

// Vor 5 Uhr früh gilt noch die Nacht des Vortags.
export const tonight = (now = new Date()) => {
  const d = new Date(now);
  if (d.getHours() < 5) d.setDate(d.getDate() - 1);
  return key(d);
};

const isLeap = y => new Date(y, 1, 29).getMonth() === 1;
export const birthdayIn = (p, year) => {
  const d = p.month === 2 && p.day === 29 && !isLeap(year) ? 28 : p.day;
  return `${year}-${pad(p.month)}-${pad(d)}`;
};
export const isBirthday = (p, k) => birthdayIn(p, +k.slice(0, 4)) === k;
export const nextBirthday = (p, from) => {
  const y = +from.slice(0, 4), b = birthdayIn(p, y);
  return b >= from ? b : birthdayIn(p, y + 1);
};
export const ageOn = (p, k) => (p.year ? +k.slice(0, 4) - p.year : null);

// Nacht vor dem Geburtstag und Nacht nach dem Geburtstag.
export const birthdayPlush = (plush, night) =>
  plush.filter(p => isBirthday(p, night) || isBirthday(p, addDays(night, 1)));

export const counts = (plush, nights, year) => {
  const c = Object.fromEntries(plush.map(p => [p.id, 0]));
  for (const [k, ids] of Object.entries(nights))
    if (k.startsWith(`${year}-`)) for (const id of ids) if (id in c) c[id]++;
  return c;
};

export const lastNight = (nights, id, before) =>
  Object.keys(nights).filter(k => k < before && nights[k].includes(id)).sort().pop() || null;

// Fairness-Stand: bisherige Nächte plus die Geburtstagsnächte, die dieses Jahr noch sicher kommen.
export const scores = (plush, nights, night) => {
  const year = night.slice(0, 4), c = counts(plush, nights, year);
  for (const p of plush) {
    const candidates = new Set();
    for (const y of [+year, +year + 1]) {
      const b = birthdayIn(p, y);
      candidates.add(b); candidates.add(addDays(b, -1));
    }
    for (const k of candidates) if (k > night && k.startsWith(year) && !nights[k]) c[p.id]++;
  }
  return c;
};

// Zufallszahl in (0,1), die auf beiden iPhones gleich ist.
const rand = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (((h ^ (h >>> 16)) >>> 0) + 0.5) / 4294967296;
};

// Reihenfolge der Vorschläge: zufällig, aber jede Nacht Vorsprung viertelt die Chance.
// Wer letzte Nacht dran war, kommt zuletzt.
export const suggestions = (plush, nights, night) => {
  const s = scores(plush, nights, night), min = Math.min(...Object.values(s));
  const previous = nights[addDays(night, -1)] || [];
  return plush
    .map(p => ({ p, late: previous.includes(p.id), r: -Math.log(rand(`${night}|${p.id}`)) * 4 ** (s[p.id] - min) }))
    .sort((a, b) => a.late - b.late || a.r - b.r)
    .map(x => x.p);
};

// Nicht eingetragene Nächte der letzten 30 Tage, frühestens ab dem ersten Eintrag.
export const missingNights = (nights, night) => {
  const first = Object.keys(nights).sort()[0], out = [];
  if (!first) return out;
  for (let k = addDays(night, -1), i = 0; k > first && i < 30; k = addDays(k, -1), i++) if (!nights[k]) out.push(k);
  return out;
};
