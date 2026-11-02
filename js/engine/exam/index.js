// The exam world's questions. One file per topic, one line in TOPICS below.
//
// ADDING A TOPIC (station 102-113)
//   1. Copy js/engine/exam/placeValue.js to a new file and write the questions (see the contract).
//   2. Import it below and add one line to TOPICS: its station id -> the module.
//   The station name, colour, picture and prizes already exist in EXAM_STATIONS (js/data/stations.js);
//   the map, the reminder card, the profile and the mock exam (114) pick the topic up by themselves.
//
// A TOPIC MODULE exports
//   learn: { text, figure? }    the reminder card shown when the station opens: short definition (HTML)
//                               and an optional function that returns a picture (HTML or SVG string)
//   generators: [{ skill, name, tiers, make }]
//       skill  unique id, e.g. 'pv-compose' (a prefix per topic); name  its Hebrew name for the profile
//       tiers  which difficulty levels it can make: 1 easy, 2 regular, 3 challenge
//       make(rng, tier) returns one question
//   tips (optional): { tag: text }, added to TAG_TIPS, explaining this topic's mistake tags
//
// THE QUESTION CONTRACT. make() returns an object with
//   key       what the question IS, independent of how it is drawn: 'pv-compose|40307', 'dg-count|6'.
//             Must start with the skill id and a '|', at most 60 characters. The game remembers the keys she
//             got (state.exam.seen, as short hashes) and does not repeat them until the pool is used up.
//   type      'number'  answer: a number
//             'choice'  options: [{ label?, pic?, tag? }]   answer: index of the right option
//             'multi'   options as above                    answer: sorted indexes of all right options
//             'pair'    labels: [a, b]                      answer: [number, number] (for example quotient, remainder)
//             'steps'   steps: [{ prompt, type: 'number' | 'choice', options? }]   answer: one entry per step
//   prompt    the question (HTML).     show   something shown under it: a number, a picture (HTML, may be '')
//   hints     exactly 3: a nudge, a visual aid, a worked example.     solution   the worked answer (HTML)
//   misses    optional [{ value, tag }]: wrong answers worth naming. value has the shape of the answer
//             (for 'pair' and 'steps' an array). A choice or multi option may carry a tag instead.
//   data      anything else the checks or a test need (free form, JSON-friendly).
// The engine adds station, skill and tier. Tags are explained in TAG_TIPS (js/engine/diagnose.js).
//
// Rounds: 3 questions of tier 1, 4 of tier 2 and 1 of tier 3, none whose key is in `seen`. When the pool
// of a tier is used up, the question she saw longest ago comes back.
import { SKILL_NAMES, MOCK_STATION } from '../../data/stations.js';
import { pick } from './kit.js';
import { seenHash } from '../../seenHash.js';
import { rtlSafeQuestion, glueUnits } from './rtl.js';
import { hintRepeatsQuestion } from './hintCheck.js';
import { registerExam } from '../generators.js';
import { TAG_TIPS } from '../diagnose.js';
import * as placeValue from './placeValue.js';
import * as diagonals from './diagonals.js';
import * as parallelPerp from './parallelPerp.js';
import * as angles from './angles.js';
import * as areaPerimeter from './areaPerimeter.js';
import * as operations from './operations.js';
import * as orderOfOps from './orderOfOps.js';
import * as unknown from './unknown.js';
import * as numberLine from './numberLine.js';
import * as primes from './primes.js';
import * as estimation from './estimation.js';
import * as fractions from './fractions.js';
import * as wordProblems from './wordProblems.js';

// station id -> topic module. THE REGISTRY: one line per topic.
export const TOPICS = {
  101: placeValue,
  102: numberLine,
  103: parallelPerp,
  104: primes,
  105: operations,
  106: orderOfOps,
  107: angles,
  108: unknown,
  109: estimation,
  110: diagonals,
  112: areaPerimeter,
  111: fractions,
  113: wordProblems,
};

export const TIER_PLAN = [1, 1, 1, 2, 2, 2, 2, 3];
const ATTEMPTS = 200;
const MAX_KEY = 60;

// Skills that no longer have a generator. A round saved before they were removed may still hold one of their questions;
// it is played to the end (roundStore.js accepts it because its name is known), and no new question of it is made.
export const RETIRED_SKILLS = { 'ap-lst': 'שטח של צורה מורכבת בשלבים' };
Object.assign(SKILL_NAMES, RETIRED_SKILLS);

for (const t of Object.values(TOPICS)) {
  for (const g of t.generators) SKILL_NAMES[g.skill] = g.name;
  Object.assign(TAG_TIPS, t.tips);
}

export const isBuilt = (id) => (id === MOCK_STATION ? Object.keys(TOPICS).length > 0 : Boolean(TOPICS[id]));
// The reminder card; a number and its word stay on one line, as in the questions.
const gluedCards = new Map();
export const learnOf = (id) => {
  const learn = TOPICS[id]?.learn;
  if (!learn) return null;
  if (!gluedCards.has(id)) gluedCards.set(id, { ...learn, text: glueUnits(learn.text) });
  return gluedCards.get(id);
};
export const skillsOf = (id) => (TOPICS[id]?.generators || []).map((g) => g.skill);
// How many questions a round of this station has.
export const roundLength = (id) => (id === MOCK_STATION ? Object.keys(TOPICS).length : TIER_PLAN.length);

function build(spec, station, rng, tier, topic) {
  let q = spec.make(rng, tier);
  // hint 3 must be an example on other numbers: ask again (a few times) when it repeats the question
  for (let again = 0; again < 20 && hintRepeatsQuestion(q); again++) q = spec.make(rng, tier);
  if (typeof q.key !== 'string' || !q.key.startsWith(spec.skill + '|') || q.key.length > MAX_KEY) throw new Error(`bad question key "${q.key}" from ${spec.skill}`);
  q.station = station;
  q.skill = spec.skill;
  q.tier = tier;
  if (topic !== undefined) q.topic = topic;
  return q;
}

const isDraw = (g) => g.draw === true;
// Questions are plain data: a JSON round trip drops undefined fields, so what is saved equals what is played.
// Arithmetic in the Hebrew text is also put in left-to-right boxes here (rtl.js), so every topic gets it.
const plain = (q) => rtlSafeQuestion(JSON.parse(JSON.stringify(q)));

// One question of the given tier that is not in `taken` (keys already in this round) and, if possible,
// not in `seen` (oldest first). `usedSkills` makes a round prefer a variety of kinds; `wantDraw` asks for
// a drawing question when the topic has one at this tier.
function pickQuestion(topicId, station, rng, tier, seen, taken, usedSkills, wantDraw = false) {
  let specs = TOPICS[topicId].generators.filter((g) => g.tiers.includes(tier));
  if (wantDraw && specs.some(isDraw)) specs = specs.filter(isDraw);
  const fresh = specs.filter((g) => !usedSkills.has(g.skill));
  const seenSet = new Set(seen);
  const pool = new Map();
  for (let i = 0; i < ATTEMPTS; i++) {
    const spec = pick(rng, i < ATTEMPTS / 2 && fresh.length ? fresh : specs);
    const q = build(spec, station, rng, tier, station === MOCK_STATION ? topicId : undefined);
    if (taken.has(q.key)) continue;
    if (!seenSet.has(seenHash(q.key))) return plain(q);
    if (!pool.has(q.key)) pool.set(q.key, q);
  }
  // Everything this tier can make was seen: bring back the one seen longest ago.
  const rank = (q) => seen.indexOf(seenHash(q.key));
  const left = [...pool.values()];
  if (!left.length) throw new Error(`no question for tier ${tier} of station ${station}`);
  return plain(left.reduce((best, q) => (rank(q) < rank(best) ? q : best)));
}

// Rounds with drawing questions have at least two of them, in the first tier-1 slot and the second tier-2 slot.
const DRAW_SLOTS = [2, 5];

export function makeExamRound(station, rng = Math.random, seen = []) {
  const taken = new Set();
  const used = new Set();
  const add = (q) => { taken.add(q.key); used.add(q.skill); return q; };
  if (station === MOCK_STATION) {
    // The mock exam: one regular question from every topic that is registered.
    return Object.keys(TOPICS).map(Number).sort((a, b) => a - b).map((id) => add(pickQuestion(id, station, rng, 2, seen, taken, new Set(), rng() < 0.5)));
  }
  if (!TOPICS[station]) throw new Error(`station ${station} has no topic yet`);
  return TIER_PLAN.map((tier, slot) => add(pickQuestion(station, station, rng, tier, seen, taken, used, DRAW_SLOTS.includes(slot))));
}

// A fresh question of the same kind (same skill and tier when possible), used after a worked example.
export function makeExamSimilar(q, rng = Math.random) {
  const topicId = q.topic ?? q.station;
  const specs = TOPICS[topicId].generators;
  const spec = specs.find((g) => g.skill === q.skill) || pick(rng, specs);
  const tier = spec.tiers.includes(q.tier) ? q.tier : spec.tiers[0];
  for (let i = 0; i < ATTEMPTS; i++) {
    const next = build(spec, q.station, rng, tier, q.topic);
    if (next.key !== q.key) return plain(next);
  }
  return plain(build(spec, q.station, rng, tier, q.topic));
}

registerExam({ makeRound: makeExamRound, makeSimilar: makeExamSimilar });
