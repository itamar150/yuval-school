import { CAMPS, LEVITES, FAMILIES, ITEMS, IMPURE, RINGS, QUESTIONS, TOPICS } from './content.js';
import { h, shuffle, bubble, campBoard, ringsBoard, binsBoard, placeGame, quiz, scaleGame, lotteryGame } from './games.js';
import { sfx, isMuted, setMuted } from './sound.js';

const app = document.getElementById('app');
const KEY = 'tq-v1';
const state = JSON.parse(localStorage.getItem(KEY) || 'null') || { stars: {}, exam: null };
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
window.__tq = { state, current: null };

const DIR_NAME = Object.fromEntries(CAMPS.map((c) => [c.dir, c.name]));
const qs = (topic) => QUESTIONS.filter((q) => q.topic === topic);
const confetti = () => window.confetti?.({ particleCount: 120, spread: 80, origin: { y: 0.6 } });

// ---------- כרטיסי לימוד ----------
const learnCamp = () => h('div', { class: 'learn' },
  bubble('שלום יובל! אני <b>גמליאל הגמל</b> 🐪 ואני אלווה אותך במסע במדבר.<br>במדבר, בני ישראל לא חנו סתם ככה. ה\' ציווה: <b>"איש על דגלו באֹתֹת לבית אבֹתם יחנו בני ישראל, מנגד סביב לאהל מועד יחנו"</b> (ב:ב).'),
  h('p', { html: 'באמצע: <b>המשכן</b>. מסביבו, הכי קרוב: <b>הלוויים</b>. ומסביב להם: <b>12 השבטים</b>, בארבעה מחנות של שלושה שבטים. לכל מחנה יש שבט <b>מוביל</b> שהדגל על שמו.' }),
  campBoard(Object.fromEntries([
    ...CAMPS.map((c) => [`camp-${c.dir}`, [c.leader, ...c.tribes]]),
    ...LEVITES.map((l) => [`lev-${l.dir}`, [l.short]]),
  ])),
  h('table', { class: 'facts' },
    h('tr', {}, h('th', {}, 'צד'), h('th', {}, 'מחנה (המוביל)'), h('th', {}, 'עוד שבטים'), h('th', {}, 'לוויים')),
    CAMPS.map((c) => h('tr', {}, h('td', {}, `${c.name}`, h('br'), h('small', {}, c.torah)), h('td', {}, h('b', {}, `דגל מחנה ${c.leader}`)), h('td', {}, c.tribes.join(', ')), h('td', {}, LEVITES.find((l) => l.dir === c.dir).name)))),
  h('div', { class: 'tip' }, '💡 טריק לזכור: ', h('b', {}, '"יהודה ראה אפרים דן"'), ' = מזרח, דרום, מערב, צפון (עם כיוון השעון, מתחילים מהפתח של המשכן שבמזרח). וגם זה סדר הנסיעה: יהודה נוסע ראשון, דן נוסע אחרון.'),
  h('div', { class: 'tip' }, '💡 הלוויים: ', h('b', {}, 'משה ואהרן'), ' מול הפתח במזרח. ', h('b', {}, 'קהת'), ' בדרום, ', h('b', {}, 'גרשון'), ' במערב, ', h('b', {}, 'מררי'), ' בצפון. טריק: ', h('b', {}, '"משה קהת גרשון מררי"'), ' באותו סדר: מזרח, דרום, מערב, צפון.'),
  h('div', { class: 'tip' }, '💡 ', h('b', {}, 'יֶרֶךְ הַמִּשְׁכָּן = צד המשכן.'), ' "אחרי המשכן יחנו ', h('b', {}, 'ימה'), '" = גרשון (ג:כג). "יחנו על ירך המשכן ', h('b', {}, 'תימנה'), '" = קהת (ג:כט). "על ירך המשכן יחנו ', h('b', {}, 'צפונה'), '" = מררי (ג:לה).'),
  h('div', { class: 'card' }, h('h3', {}, '🏘️ מי חנה ליד מי? השכנים לפי רש"י'),
    h('ul', {},
      h('li', {}, h('b', {}, 'קהת'), ' חנו בדרום, ליד ', h('b', {}, 'מחנה ראובן'), '. ', h('b', {}, '"אוי לרשע אוי לשכנו"'), ': קרח (מבני קהת) משך את דתן ואבירם משבט ראובן למחלוקת (רש"י ג:כט).'),
      h('li', {}, h('b', {}, 'משה ואהרן'), ' חנו במזרח, ליד ', h('b', {}, 'יהודה, יששכר וזבולון'), '. ', h('b', {}, '"טוב לצדיק טוב לשכנו"'), ': השכנים של משה, שעסק בתורה, נעשו גדולים בתורה (רש"י ג:לח).'),
      h('li', {}, h('b', {}, 'גרשון'), ' במערב, ליד מחנה ', h('b', {}, 'אפרים'), '. ', h('b', {}, 'מררי'), ' בצפון, ליד מחנה ', h('b', {}, 'דן'), '.')),
    h('p', {}, '👉 הכלל: לשכנים יש השפעה, לפעמים לטובה ולפעמים לרעה.')),
);

const learnRoles = () => h('div', { class: 'learn' },
  bubble('מה היה תפקיד הלוויים באופן כללי? שני דברים גדולים: לעבוד במשכן כשהוא עומד, ולשאת אותו כשנוסעים.'),
  h('div', { class: 'card' }, h('h3', {}, '⛺ כשהמשכן עומד'),
    h('ul', {},
      h('li', {}, 'לשרת את ', h('b', {}, 'אהרן והכוהנים'), ' ולעזור להם ("והעמדת אותו לפני אהרן הכהן ושרתו אותו", ג:ו).'),
      h('li', {}, h('b', {}, 'לשמור על המשכן'), ' שלא יתקרב אליו זר (רש"י ג:ו).'),
      h('li', {}, h('b', {}, 'לשיר'), ' במצלתיים ובכינורות בזמן הקורבנות. רש"י קורא לזה "עבודת עבודה" (רש"י ד:מז).'))),
  h('div', { class: 'card' }, h('h3', {}, '🐫 בזמן ההליכה במדבר'),
    h('p', {}, 'הלוויים ', h('b', {}, 'מפרקים'), ' את המשכן, ', h('b', {}, 'נושאים'), ' אותו, ו', h('b', {}, 'מקימים'), ' אותו מחדש (א:נא). עובדים במשא מגיל ', h('b', {}, '30 עד 50'), '. כל משפחה נושאת משהו אחר:'),
    h('ul', {}, FAMILIES.map((f) => h('li', {}, h('b', {}, `בני ${f.name}: `), f.what, '.'))),
    h('p', {}, '⚠️ את כלי הקודש ', h('b', {}, 'אהרן ובניו מכסים קודם'), ', ורק אחר כך בני קהת נושאים, בלי לגעת בקודש (ד:טו).')),
  h('div', { class: 'tip' }, '💡 שלושה מפקדים, שלושה גילאים: ', h('b', {}, 'בני ישראל מגיל 20'), ' ("כל יצא צבא", א:ג). ', h('b', {}, 'כל הלוויים מגיל חודש'), ' (ג:טו). ', h('b', {}, 'נושאי המשא מגיל 30 עד 50'), ' (ד:ג).'),
  h('div', { class: 'tip' }, '💡 טריק לזכור: ', h('b', {}, 'קהת = קודש'), ' (כלים יקרים). ', h('b', {}, 'גרשון = גוללים יריעות'), ' (היריעות, המכסים, המסכים והקלעים של המשכן והחצר). ', h('b', {}, 'מררי = מבנה'), ' (קרשים, עמודים, יתדות, כמו מבנה הבית).'),
);

const learnBechor = () => h('div', { class: 'learn' },
  bubble('למה דווקא הלוויים עובדים במשכן? בואי נשמע סיפור 📖'),
  h('ol', { class: 'story' },
    h('li', {}, '🇪🇬 במכת בכורות במצרים, ה\' הציל את הבכורות של ישראל ו', h('b', {}, 'הקדיש אותם לעצמו'), ' (ג:יג). העבודה במשכן הייתה אמורה להיות שלהם.'),
    h('li', {}, '🐮 אבל ב', h('b', {}, 'חטא העגל'), ' הבכורות חטאו, ולכן ', h('b', {}, 'נפסלו'), '.'),
    h('li', {}, '💙 הלוויים ', h('b', {}, 'לא חטאו בעגל'), ', ולכן ה\' בחר בהם ', h('b', {}, 'במקום הבכורות'), ' (רש"י ג:יב).'),
    h('li', {}, '🔢 ספרו: ', h('b', {}, '22,000 לוויים'), ' ו-', h('b', {}, '22,273 בכורות'), ' (מגיל חודש). כל לוי מחליף בכור אחד.'),
    h('li', {}, '💰 נשארו ', h('b', {}, '273 בכורות "עודפים"'), '. כל אחד ', h('b', {}, 'פדה את עצמו ב-5 שקלים'), ', והכסף ניתן ', h('b', {}, 'לאהרן ולבניו'), ' (ג:מו-נא).')),
  h('div', { class: 'tip' }, '💡 ', h('b', {}, 'מתי הייתה ההחלפה?'), ' לא במצרים! במכת בכורות ה\' רק ', h('b', {}, 'הקדיש'), ' את הבכורות. ההחלפה הייתה ', h('b', {}, 'במדבר, אחרי חטא העגל'), ', כשהבכורות נפסלו (רש"י ג:יב).'),
);

const learnRings = () => h('div', { class: 'learn' },
  bubble('בפרק ה\' ה\' מצווה: <b>"וישלחו מן המחנה כל צרוע וכל זב וכל טמא לנפש"</b> (ה:ב), <b>"ולא יטמאו את מחניהם אשר אני שוכן בתוכם"</b> (ה:ג).'),
  h('p', {}, 'שלוש הטומאות שנזכרו בפסוק: ', h('b', {}, 'צרוע'), ', ', h('b', {}, 'זב'), ' ו', h('b', {}, 'טמא לנפש'), ' (מי שנטמא ממת, "טמא מת").'),
  h('p', {}, 'רש"י מסביר שהיו ', h('b', {}, 'שלושה מחנות'), ', כמו שלושה עיגולים זה בתוך זה:'),
  h('ul', { class: 'rings-list' }, RINGS.slice(0, 3).map((r) => h('li', { class: `rl-${r.id}` }, h('b', {}, r.name), ': ', r.where))),
  h('table', { class: 'facts' },
    h('tr', {}, h('th', {}, 'הטמא'), h('th', {}, 'יוצא מ...'), h('th', {}, 'מותר לו להיות')),
    h('tr', {}, h('td', {}, '🤒 מצורע'), h('td', {}, h('b', {}, '3 מחנות'), ': שכינה, לוויה וישראל'), h('td', {}, 'רק מחוץ לכל המחנות')),
    h('tr', {}, h('td', {}, '🤧 זב'), h('td', {}, h('b', {}, '2 מחנות'), ': שכינה ולוויה'), h('td', {}, 'במחנה ישראל')),
    h('tr', {}, h('td', {}, '⚰️ טמא מת'), h('td', {}, h('b', {}, 'מחנה אחד'), ': רק שכינה'), h('td', {}, 'במחנה לוויה ובמחנה ישראל'))),
  h('div', { class: 'tip' }, '💡 טריק לזכור: ', h('b', {}, '3-2-1!'), ' מצורע יוצא מ-3, זב מ-2, טמא מת מ-1. בסדר שבו הם כתובים בפסוק: "כל צרוע וכל זב וכל טמא לנפש".'),
);

// ---------- התחנות ----------
const STATIONS = [
  { id: 1, icon: '⛺', title: 'סדר החנייה', sub: 'איפה כל שבט חנה', steps: [
    { kind: 'learn', render: learnCamp },
    { kind: 'game', render: (done) => placeGame({ title: 'מי מוביל כל מחנה?', intro: 'גררי (או הקישי ואז הקישי על המקום) כל שבט מוביל לצד שבו הדגל שלו חנה.',
      board: campBoard(), chips: CAMPS.map((c) => ({ label: c.leader, target: `camp-${c.dir}`, hint: `דגל מחנה ${c.leader} חנה ב${c.name}.`, ok: `נכון! דגל מחנה ${c.leader} ב${c.name} (${c.torah}).` })), onDone: done }) },
    { kind: 'game', render: (done) => placeGame({ title: 'מי חנה עם מי?', intro: 'המובילים כבר במקום. עכשיו כל שבט הולך למחנה שלו!',
      board: campBoard(Object.fromEntries(CAMPS.map((c) => [`camp-${c.dir}`, [c.leader]]))),
      chips: CAMPS.flatMap((c) => c.tribes.map((t) => ({ label: t, target: `camp-${c.dir}`, hint: `${t} חנה עם ${c.leader}.` }))), onDone: done }) },
    { kind: 'game', render: (done) => placeGame({ title: 'איפה חנו הלוויים?', intro: 'הלוויים חונים בטבעת הפנימית, צמוד למשכן. מי חונה בכל צד?',
      board: campBoard(Object.fromEntries(CAMPS.map((c) => [`camp-${c.dir}`, [c.leader, ...c.tribes]]))),
      chips: LEVITES.map((l) => ({ label: l.short, target: `lev-${l.dir}`, hint: `${l.name} חנו ב${DIR_NAME[l.dir]} (${l.src}).` })), onDone: done }) },
    { kind: 'game', render: (done) => quiz({ title: 'חידון: סדר החנייה', questions: shuffle(qs('camp')).slice(0, 8), onDone: done }) },
    { kind: 'game', render: (done) => placeGame({ title: '🏆 אתגר: המפה מהזיכרון', intro: 'הלוח ריק! מקמי את כל 12 השבטים ואת הלוויים. (את המובילים שימי ראשונים, אבל אפשר בכל סדר.)',
      board: campBoard(), chips: [...CAMPS.flatMap((c) => [c.leader, ...c.tribes].map((t) => ({ label: t, target: `camp-${c.dir}`, hint: `${t} שייך לדגל מחנה ${c.leader}.` }))),
        ...LEVITES.map((l) => ({ label: l.short, target: `lev-${l.dir}`, hint: `${l.name} חנו ב${DIR_NAME[l.dir]}.` }))], onDone: done }) },
  ] },
  { id: 2, icon: '🐫', title: 'תפקיד הלוויים', sub: 'מי נושא מה', steps: [
    { kind: 'learn', render: learnRoles },
    { kind: 'game', render: (done) => placeGame({ title: 'מי נושא את זה?', intro: 'המחנה נוסע! שלחי כל חפץ למשפחה שנושאת אותו.', oneAtATime: true,
      board: binsBoard(FAMILIES), chips: ITEMS.map((it) => ({ label: it.name, icon: it.icon, target: it.fam, hint: FAMILIES.find((f) => f.id === it.fam).what.replace(/^/, `בני ${FAMILIES.find((f) => f.id === it.fam).name} נושאים: `) })), onDone: done }) },
    { kind: 'game', render: (done) => quiz({ title: 'חידון: תפקיד הלוויים', questions: shuffle(qs('roles')).slice(0, 8), onDone: done }) },
  ] },
  { id: 3, icon: '⚖️', title: 'הלוויים במקום הבכורות', sub: 'למה ואיך', steps: [
    { kind: 'learn', render: learnBechor },
    { kind: 'game', render: (done) => scaleGame({ onDone: done }) },
    { kind: 'game', render: (done) => lotteryGame({ onDone: done }) },
    { kind: 'game', render: (done) => quiz({ title: 'חידון: הבכורות', questions: shuffle(qs('bechor')).slice(0, 8), onDone: done }) },
  ] },
  { id: 4, icon: '⭕', title: 'שלושת המחנות', sub: 'יציאת הטמאים', steps: [
    { kind: 'learn', render: learnRings },
    { kind: 'game', render: (done) => placeGame({ title: 'לאן מותר לו?', intro: 'גררי כל טמא <b>למקום הכי קרוב למשכן שמותר לו להיות בו</b>.',
      board: ringsBoard(), chips: IMPURE.map((p) => ({ label: p.name, icon: p.icon, target: p.may, hint: p.explain, ok: `נכון! ${p.explain}` })), onDone: done }) },
    { kind: 'game', render: (done) => quiz({ title: 'חידון: שלושת המחנות', questions: shuffle(qs('tumah')).slice(0, 8), onDone: done }) },
  ] },
];

const starsFor = (m) => (m <= 2 ? 3 : m <= 6 ? 2 : 1);

// ---------- מסכים ----------
function topBar(back) {
  return h('div', { class: 'topbar' },
    back ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה למפה', onclick: () => go('') }, '🗺️ מפה') : h('span', {}),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'צליל', onclick: (e) => { setMuted(!isMuted()); e.currentTarget.textContent = isMuted() ? '🔇' : '🔊'; } }, isMuted() ? '🔇' : '🔊'));
}

function mapScreen() {
  const total = Object.values(state.stars).reduce((a, b) => a + b, 0);
  const nodes = [...STATIONS.map((s) => ({ ...s, stars: state.stars[s.id] || 0, route: `s${s.id}` })),
    { id: 5, icon: '📝', title: 'מבחן ניסיון', sub: state.exam ? `ציון אחרון: ${state.exam.score}` : '16 שאלות מכל הנושאים', stars: 0, route: 'exam' }];
  app.replaceChildren(topBar(false), h('div', { class: 'map-screen' },
    h('h1', {}, 'מסע במדבר'), h('p', { class: 'subtitle' }, 'חזרה למבחן בתורה · פרשת במדבר'),
    h('div', { class: 'total' }, `⭐ ${total} / 12`),
    h('div', { class: 'path' }, nodes.map((n, i) => h('button', { class: `node ${n.stars ? 'done' : ''} ${i % 2 ? 'odd' : ''}`, type: 'button', 'data-route': n.route,
      onclick: () => { sfx('tap'); go(n.route); } },
      h('span', { class: 'node-icon' }, n.icon),
      h('span', { class: 'node-text' }, h('b', {}, `${n.id}. ${n.title}`), h('small', {}, n.sub)),
      n.id < 5 ? h('span', { class: 'node-stars' }, '★'.repeat(n.stars) + '☆'.repeat(3 - n.stars)) : ''))),
    h('div', { class: 'map-foot' },
      h('button', { class: 'btn', type: 'button', onclick: () => go('summary') }, '📄 דף סיכום להדפסה'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => { if (confirm('למחוק את כל ההתקדמות ולהתחיל מחדש?')) { localStorage.removeItem(KEY); location.hash = ''; location.reload(); } } }, 'התחלה מחדש'))));
}

function stationScreen(st) {
  let i = 0, mistakes = 0;
  const host = h('div', { class: 'station' });
  const dots = h('div', { class: 'dots' });
  app.replaceChildren(topBar(true), h('div', { class: 'station-head' }, h('span', { class: 'st-icon' }, st.icon), h('h1', {}, st.title)), dots, host);
  const show = () => {
    dots.replaceChildren(...st.steps.map((_, k) => h('span', { class: `dot ${k < i ? 'past' : k === i ? 'now' : ''}` })));
    const step = st.steps[i];
    window.scrollTo({ top: 0 });
    if (step.kind === 'learn') {
      host.replaceChildren(step.render(), h('button', { class: 'btn primary next', type: 'button', onclick: advance }, 'הבנתי, יוצאים לדרך! ←'));
    } else host.replaceChildren(step.render((m) => { mistakes += m; advance(); }));
  };
  const advance = () => {
    i++;
    if (i < st.steps.length) return show();
    const stars = starsFor(mistakes);
    state.stars[st.id] = Math.max(state.stars[st.id] || 0, stars);
    save();
    confetti(); sfx('win');
    dots.replaceChildren();
    host.replaceChildren(h('div', { class: 'finish' },
      h('div', { class: 'big-stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars)),
      h('h2', {}, `סיימת את תחנה ${st.id}!`),
      bubble(stars === 3 ? 'מדהים! את ממש יודעת את זה 🌟' : 'כל הכבוד! אפשר לחזור לתחנה ולשפר כוכבים 💪', 'good'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => go('') }, 'חזרה למפה')));
  };
  show();
}

function examScreen() {
  const pick = Object.keys(TOPICS).flatMap((t) => shuffle(qs(t)).slice(0, 4));
  const wrongBy = {}, firstTry = new Set();
  const host = h('div', { class: 'station' });
  app.replaceChildren(topBar(true), h('div', { class: 'station-head' }, h('span', { class: 'st-icon' }, '📝'), h('h1', {}, 'מבחן ניסיון')), host);
  host.append(bubble('16 שאלות מכל הנושאים, כמו במבחן. אם טועים, השאלה חוזרת בסוף. בהצלחה! 🍀'),
    h('button', { class: 'btn primary next', type: 'button', id: 'exam-go', onclick: start }, 'מתחילות! ←'));
  function start() {
    host.replaceChildren(quiz({ title: 'מבחן ניסיון', questions: shuffle(pick),
      onAnswer: (item, ok) => { if (!item.retry) { if (ok) firstTry.add(item.q); else wrongBy[item.topic] = (wrongBy[item.topic] || 0) + 1; } },
      onDone: () => {
        const score = Math.round((firstTry.size / pick.length) * 100);
        state.exam = { score, at: Date.now() }; save();
        if (score >= 85) confetti();
        const weak = Object.entries(wrongBy).sort((a, b) => b[1] - a[1]);
        host.replaceChildren(h('div', { class: 'finish' },
          h('div', { class: 'score' }, score), h('h2', {}, 'הציון שלך (בניסיון הראשון)'),
          bubble(score >= 90 ? 'וואו! את מוכנה למבחן! 🏆' : score >= 70 ? 'יפה מאוד! עוד חזרה קטנה וזה מושלם 💪' : 'כדאי לחזור על התחנות ולנסות שוב 🙂', 'good'),
          weak.length ? h('div', { class: 'card' }, h('h3', {}, 'כדאי לחזור על:'), h('ul', {}, weak.map(([t, n]) => h('li', {}, h('a', { href: `#s${TOPICS[t].station}` }, `${TOPICS[t].name}`), ` (${n} טעויות)`)))) : '',
          h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => examScreen() }, 'מבחן חדש'), h('button', { class: 'btn', type: 'button', onclick: () => go('') }, 'מפה'))));
      } }));
  }
}

function summaryScreen() {
  app.replaceChildren(topBar(true), h('div', { class: 'summary' },
    h('div', { class: 'no-print row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, '🖨️ הדפסה')),
    h('h1', {}, 'סיכום למבחן: פרשת במדבר'),
    h('h2', {}, '1. סדר החנייה'),
    campBoard(Object.fromEntries([...CAMPS.map((c) => [`camp-${c.dir}`, [c.leader, ...c.tribes]]), ...LEVITES.map((l) => [`lev-${l.dir}`, [l.short]])])),
    h('table', { class: 'facts' }, h('tr', {}, h('th', {}, 'צד'), h('th', {}, 'דגל מחנה'), h('th', {}, 'עוד שבטים'), h('th', {}, 'לוויים'), h('th', {}, 'סדר נסיעה')),
      CAMPS.map((c) => h('tr', {}, h('td', {}, `${c.name} (${c.torah})`), h('td', {}, h('b', {}, c.leader)), h('td', {}, c.tribes.join(', ')), h('td', {}, LEVITES.find((l) => l.dir === c.dir).name), h('td', {}, c.order)))),
    h('ul', {},
      h('li', {}, 'באמצע המשכן. ', h('b', {}, 'הלוויים חנו הכי קרוב למשכן'), ', ו-12 השבטים מסביבם (א:נג).'),
      h('li', {}, 'קדם = מזרח. תימן = דרום. ים = מערב (הים התיכון נמצא במערב).'),
      h('li', {}, h('b', {}, 'ירך המשכן = צד המשכן. '), '"אחרי המשכן יחנו ימה" = גרשון. "יחנו על ירך המשכן תימנה" = קהת. "על ירך המשכן יחנו צפונה" = מררי.')),
    h('p', {}, h('b', {}, 'מי חנה ליד מי (רש"י): '), 'קהת ליד ראובן (דרום), משה ואהרן ליד יהודה, יששכר וזבולון (מזרח), גרשון ליד אפרים (מערב), מררי ליד דן (צפון).'),
    h('ul', {},
      h('li', {}, h('b', {}, '"אוי לרשע אוי לשכנו": '), 'קרח (מבני קהת) משך את דתן ואבירם משבט ראובן למחלוקת (רש"י ג:כט).'),
      h('li', {}, h('b', {}, '"טוב לצדיק טוב לשכנו": '), 'יהודה, יששכר וזבולון, השכנים של משה שעסק בתורה, נעשו גדולים בתורה (רש"י ג:לח).')),
    h('h2', {}, '2. תפקיד הלוויים'),
    h('p', {}, h('b', {}, 'באופן כללי: '), 'לשרת את אהרן והכוהנים, לשמור על המשכן שלא יתקרב זר (רש"י ג:ו), ולשיר במצלתיים ובכינורות, "עבודת עבודה" (רש"י ד:מז).'),
    h('p', {}, h('b', {}, 'בהליכה: '), 'מפרקים, נושאים ומקימים את המשכן (א:נא). במשא עובדים מגיל 30 עד 50. אהרן ובניו מכסים את כלי הקודש לפני שבני קהת נושאים (ד:טו).'),
    h('table', { class: 'facts' }, h('tr', {}, h('th', {}, 'משפחה'), h('th', {}, 'חונה ב...'), h('th', {}, 'נושאת')),
      FAMILIES.map((f) => h('tr', {}, h('td', {}, h('b', {}, `בני ${f.name}`)), h('td', {}, DIR_NAME[LEVITES.find((l) => l.short === f.name).dir]), h('td', {}, ITEMS.filter((it) => it.fam === f.id).map((it) => it.name).join(', '))))),
    h('p', {}, h('b', {}, 'שלושה מפקדים: '), 'בני ישראל מגיל 20 ("כל יצא צבא", א:ג). כל הלוויים מגיל חודש (ג:טו). נושאי המשא מגיל 30 עד 50 (ד:ג).'),
    h('h2', {}, '3. הלוויים במקום הבכורות'),
    h('ul', {}, h('li', {}, 'במכת בכורות ה\' הקדיש את הבכורות (ג:יג).'), h('li', {}, 'הבכורות חטאו בעגל ונפסלו. הלוויים לא חטאו ונבחרו במקומם (רש"י ג:יב).'),
      h('li', {}, h('b', {}, 'מתי הייתה ההחלפה? '), 'במדבר, אחרי חטא העגל. (במכת בכורות רק הקדיש, עוד לא החליף.)'),
      h('li', {}, '22,000 לוויים, 22,273 בכורות. 273 בכורות עודפים.'), h('li', {}, 'כל עודף פדה את עצמו ב-5 שקלים. סך הכול 1,365 שקלים, ניתנו לאהרן ולבניו (ג:מז-נא).'),
      h('li', {}, 'מי ישלם? בגורל: 22,000 פתקים "בן לוי" ו-273 פתקים "5 שקלים" (רש"י ג:נ).')),
    h('h2', {}, '4. שלושת המחנות ויציאת הטמאים (פרק ה)'),
    h('p', {}, h('b', {}, 'שלוש הטומאות שנזכרו: '), '"כל צרוע וכל זב וכל טמא לנפש" (ה:ב). טמא לנפש = מי שנטמא ממת (טמא מת).'),
    h('p', {}, h('b', {}, 'שלושת המחנות, מבפנים החוצה: '), 'מחנה שכינה (בתוך החצר, בתוך הקלעים), מחנה לוויה (סביב המשכן, איפה שחנו הלוויים), מחנה ישראל (כל השבטים).'),
    h('table', { class: 'facts' }, h('tr', {}, h('th', {}, 'טמא'), h('th', {}, 'יוצא מ...'), h('th', {}, 'מותר לו')),
      h('tr', {}, h('td', {}, 'מצורע'), h('td', {}, '3 מחנות'), h('td', {}, 'רק מחוץ למחנה')),
      h('tr', {}, h('td', {}, 'זב'), h('td', {}, '2: שכינה ולוויה'), h('td', {}, 'מחנה ישראל')),
      h('tr', {}, h('td', {}, 'טמא מת'), h('td', {}, '1: רק שכינה'), h('td', {}, 'מחנה לוויה ומחנה ישראל'))),
    h('p', {}, 'הסיבה: "ולא יטמאו את מחניהם אשר אני שוכן בתוכם" (ה:ג).')));
}

// ---------- ניתוב ----------
function go(route) { location.hash = route; }
function render() {
  const r = location.hash.slice(1);
  const st = STATIONS.find((s) => `s${s.id}` === r);
  if (st) stationScreen(st);
  else if (r === 'exam') examScreen();
  else if (r === 'summary') summaryScreen();
  else mapScreen();
  window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', render);
render();
