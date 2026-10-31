// Cloud copy of the journey, so the same 4-digit code continues the game on any device.
// Uses the Firestore REST API directly (no SDK). The local save stays the source of truth
// while offline; every sync merges both copies, so progress from either device is kept.
import { merge, sanitize } from './state.js';

const PROJECT = 'masa-hamisparim-b4vcv';
// A Firebase web API key is public by design; access is limited by firestore.rules.
const API_KEY = 'AIzaSyBtu8j9l0fyRYQT3jIcrsD_OWt6iCBCtdo';
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/journeys`;
const PUSH_DELAY_MS = 1500;
const CREATE_TRIES = 25;

export const isCode = (code) => /^\d{4}$/.test(code);

const toDoc = (state) => ({ fields: { data: { stringValue: JSON.stringify(state) }, updatedAt: { integerValue: String(state.updatedAt || 0) } } });

async function request(url, init) {
  const res = await fetch(url, { ...init, headers: { 'content-type': 'application/json' } });
  if (res.ok) return res.json();
  const err = new Error(`cloud ${res.status}`);
  err.status = res.status;
  throw err;
}

// Returns the saved journey, or null when no journey has this code.
export async function fetchJourney(code) {
  try {
    const doc = await request(`${DOCS}/${code}?key=${API_KEY}`);
    let saved = null;
    try { saved = JSON.parse(doc.fields?.data?.stringValue); } catch { saved = null; }
    return sanitize(saved); // a damaged cloud copy counts as empty; the next write replaces it
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

// Claims a new random code. The server refuses a code that is already taken, so codes never repeat.
export async function createJourney(state) {
  for (let i = 0; i < CREATE_TRIES; i++) {
    const code = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    try {
      await request(`${DOCS}?documentId=${code}&key=${API_KEY}`, { method: 'POST', body: JSON.stringify(toDoc({ ...state, code })) });
      return code;
    } catch (err) {
      if (err.status !== 409) throw err;
    }
  }
  throw new Error('no free journey code found');
}

async function writeJourney(code, state) {
  await request(`${DOCS}/${code}?currentDocument.exists=true&key=${API_KEY}`, { method: 'PATCH', body: JSON.stringify(toDoc(state)) });
}

// Keeps the local game and its cloud copy in step. `status` is 'off' | 'saving' | 'saved' | 'offline'.
export function createSync(store, { onRemoteChange = () => {}, onStatus = () => {} } = {}) {
  const { state } = store;
  let timer = null;
  let running = null;
  let again = false;      // a change arrived while a sync was running
  let generation = 0;     // bumped by forget(); results of older syncs are dropped
  let status = 'off';
  const setStatus = (s) => { status = s; onStatus(s); };

  // What the player can see change; used to decide whether a screen must be redrawn.
  const visible = (st) => JSON.stringify([st.character, st.stage, st.items.slice().sort(),
    Object.entries(st.stations).map(([id, r]) => [id, r.best]).sort(), Object.entries(st.skills).map(([k, v]) => [k, v.answered]).sort(),
    st.exam.stage, st.exam.items.slice().sort(), Object.entries(st.exam.stations).map(([id, r]) => [id, r.best]).sort()]);

  function adopt(merged) {
    const before = visible(state);
    Object.assign(state, merged);
    store.saveLocal();
    return visible(state) !== before;
  }

  async function syncNow() {
    if (!state.character) return;
    const gen = generation;
    const stale = () => gen !== generation;
    setStatus('saving');
    try {
      if (!state.code) {
        const code = await createJourney(state);
        if (stale()) return;
        state.code = code;
        store.saveLocal();
      } else {
        const code = state.code;
        const remote = await fetchJourney(code);
        if (stale() || state.code !== code) return;
        if (remote && adopt(merge(state, remote))) onRemoteChange();
        if (remote) await writeJourney(code, state);
        else {
          const fresh = await createJourney(state); // the cloud copy is gone: start a new one
          if (stale()) return;
          state.code = fresh;
        }
        store.saveLocal();
      }
      setStatus('saved');
    } catch (err) {
      console.warn('cloud sync failed, will retry', err);
      setStatus('offline');
    }
  }

  function run() {
    if (running) { again = true; return running; }
    running = syncNow().finally(() => {
      running = null;
      if (again) { again = false; run(); }
    });
    return running;
  }

  return {
    get status() { return status; },
    run,
    schedule() {
      clearTimeout(timer);
      timer = setTimeout(run, PUSH_DELAY_MS);
    },
    // Stop using the current journey (before a reset), so no sync in flight brings it back.
    forget() {
      generation += 1;
      clearTimeout(timer);
      again = false;
    },
    // Continue a journey from another device. Progress made here without a code joins it;
    // progress that belongs to another code is pushed to that code first, then replaced.
    async join(code) {
      const remote = await fetchJourney(code);
      if (!remote) return false;
      const other = state.code && state.code !== code;
      if (other) { await run(); generation += 1; }
      adopt(other ? remote : merge({ ...state, code }, remote));
      state.code = code;
      store.saveLocal();
      await run();
      return true;
    },
  };
}
