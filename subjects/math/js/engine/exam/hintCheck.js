// Hint 3 is a worked example on other numbers. A question whose hint 3 repeats the question (all of its numbers),
// or states its own answer next to "=", is asked again with new numbers (see build() in index.js).
const text = (h) => String(h ?? '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
const numbersIn = (s) => [...text(s).matchAll(/(?<![\d,.])\d[\d,]*(?![\d])/g)].map((m) => Number(m[0].replace(/,/g, '')));
const withCommas = (a) => String(a).replace(/\B(?=(\d{3})+(?!\d))/g, ',?');

export function hintRepeatsQuestion(q) {
  if (q.type === 'steps' || q.type === 'multi' || q.type === 'draw') return false;
  const hint = text((q.hints || [])[2]);
  const hintNums = numbersIn(hint);
  const own = [...new Set(numbersIn(q.show).concat(numbersIn(q.prompt)))];
  if (own.length >= 2 && own.every((n) => hintNums.includes(n))) return true;
  const answers = q.type === 'number' ? [q.answer] : q.type === 'pair' ? q.answer : [];
  if (!answers.length) return false;
  const states = answers.every((a) => new RegExp(`(=|התשובה:?|הוא|היא) ?${withCommas(a)}(?![\d,])`).test(hint));
  return states && answers.some((a) => a >= 10 && !own.includes(a)) && own.some((n) => hintNums.includes(n));
}
