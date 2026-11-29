// צלילים קצרים בלי קבצים (WebAudio)
let ctx = null;
let muted = localStorage.getItem('tq-muted') === '1';

export const isMuted = () => muted;
export const setMuted = (m) => { muted = m; localStorage.setItem('tq-muted', m ? '1' : '0'); };

const NOTES = {
  tap: [[660, 0.05]],
  good: [[660, 0.08], [880, 0.12]],
  bad: [[220, 0.15]],
  coin: [[988, 0.06], [1319, 0.15]],
  win: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]],
};

export function sfx(name) {
  if (muted || !NOTES[name]) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    let t = ctx.currentTime;
    for (const [f, d] of NOTES[name]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = name === 'bad' ? 'square' : 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + d);
      t += d * 0.9;
    }
  } catch { /* בלי צליל זה בסדר */ }
}
