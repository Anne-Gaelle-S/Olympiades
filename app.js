import { FIREBASE_CONFIG } from './firebase-config.js?v=8';

export const ADMIN_PASSWORD = 'schrou';
export const TEAM_COLORS = ['#00f0ff', '#ff2bd6', '#ffe600', '#39ff14'];

const ROSTER = [
  ['Angie', 'Ade', 'Loïc', 'Ben'],
  ['Maxime', 'Oriane', 'Alex', 'Elo'],
  ['Hugo', 'AG', 'Nico', 'Lola'],
  ['Julien', 'May', 'Thibaut', 'Robin'],
];

export function defaultState() {
  const teams = {}, people = {};
  let n = 0;
  ROSTER.forEach((names, t) => {
    teams['t' + t] = { name: 'Équipe ' + (t + 1), score: 0 };
    names.forEach((name) => { people['p' + n++] = { name, team: t, score: 0 }; });
  });
  return { teams, people };
}

// Transforme les données brutes (Firebase / local) en listes prêtes à afficher.
export function normalize(raw) {
  const d = defaultState();
  const teams = [0, 1, 2, 3].map((i) => {
    const r = raw?.teams?.['t' + i];
    return {
      id: 't' + i, idx: i, color: TEAM_COLORS[i],
      name: (r?.name ?? '').toString().trim() || d.teams['t' + i].name,
      score: Number(r?.score) || 0,
    };
  });
  const people = Object.keys(d.people).map((id) => {
    const base = d.people[id];
    const own = Number(raw?.people?.[id]?.score) || 0;
    return { id, name: base.name, teamIdx: base.team, own, teamScore: teams[base.team].score, total: own + teams[base.team].score };
  });
  const validations = Object.entries(raw?.validations || {})
    .map(([key, v]) => ({ key, challengeId: v.challengeId, personId: v.personId, pts: Number(v.pts) || 0, ts: Number(v.ts) || 0 }))
    .sort((a, b) => a.ts - b.ts);
  const m = raw?.display?.mode;
  const displayMode = m === 'scores' || m === 'challenges' ? m : 'auto'; // vue de l'écran projeté : scores fixe, défis fixe ou alternance
  // Défis ajoutés depuis l'admin (max : 0 = à l'infini)
  const custom = Object.entries(raw?.customChallenges || {})
    .map(([key, c]) => ({ id: 'x' + key, key, custom: true, text: String(c?.text || '').slice(0, 200), pts: Number(c?.pts) || 0, max: Number(c?.max) > 0 ? Math.round(Number(c.max)) : null, ts: Number(c?.ts) || 0 }))
    .filter((c) => c.text)
    .sort((a, b) => a.ts - b.ts);
  const sec = (v, def) => Math.min(300, Math.max(5, Math.round(Number(v)) || def));
  const scoresSec = sec(raw?.display?.scoresSec, 25), challengesSec = sec(raw?.display?.challengesSec, 15), wantedSec = sec(raw?.display?.wantedSec, 10); // durées de l'alternance
  return { teams, people, validations, displayMode, scoresSec, challengesSec, wantedSec, custom };
}

const hasFirebase = () => /^https:\/\//.test(FIREBASE_CONFIG.databaseURL || '');

// ---------- Backend Firebase (temps réel entre appareils) ----------
async function firebaseBackend() {
  const V = '10.12.2';
  const [{ initializeApp }, db] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`),
  ]);
  const { getDatabase, ref, onValue, set, update, increment } = db;
  const database = getDatabase(initializeApp(FIREBASE_CONFIG));
  const root = ref(database, 'scoring');
  return {
    mode: 'firebase',
    subscribe(cb) {
      onValue(root, (snap) => {
        const v = snap.val();
        if (!v) { set(root, defaultState()); return; }
        cb(v);
      });
    },
    onStatus(cb) { onValue(ref(database, '.info/connected'), (s) => cb(!!s.val())); },
    add: (path, delta) => update(root, { [path]: increment(delta) }),
    set: (path, value) => update(root, { [path]: value }),
    multiSet: (obj) => update(root, obj),
    // Plusieurs écritures en une seule opération atomique : {type:'add',path,delta} | {type:'set',path,value} (value:null = supprimer)
    apply: (ops) => update(root, Object.fromEntries(ops.map((op) => [op.path, op.type === 'add' ? increment(op.delta) : op.value]))),
  };
}

// ---------- Backend local (démo, sans Firebase) ----------
function localBackend() {
  const KEY = 'scoring-local-state';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || defaultState(); } catch { return defaultState(); } };
  const listeners = [];
  const emit = () => { const s = load(); listeners.forEach((f) => f(s)); };
  const setPath = (o, path, val) => {
    const keys = path.split('/');
    let cur = o;
    keys.slice(0, -1).forEach((k) => { cur = cur[k] ??= {}; });
    if (val === null) delete cur[keys.at(-1)]; else cur[keys.at(-1)] = val;
  };
  const getPath = (o, path) => path.split('/').reduce((c, k) => c?.[k], o);
  const save = (s) => { localStorage.setItem(KEY, JSON.stringify(s)); emit(); };
  window.addEventListener('storage', (e) => { if (e.key === KEY) emit(); });
  return {
    mode: 'local',
    subscribe(cb) { listeners.push(cb); cb(load()); },
    onStatus(cb) { cb(true); },
    async add(path, delta) { const s = load(); setPath(s, path, (Number(getPath(s, path)) || 0) + delta); save(s); },
    async set(path, value) { const s = load(); setPath(s, path, value); save(s); },
    async multiSet(obj) { const s = load(); Object.entries(obj).forEach(([p, v]) => setPath(s, p, v)); save(s); },
    async apply(ops) {
      const s = load();
      ops.forEach((op) => setPath(s, op.path, op.type === 'add' ? (Number(getPath(s, op.path)) || 0) + op.delta : op.value));
      save(s);
    },
  };
}

export async function connect() {
  if (hasFirebase() && !location.search.includes('local')) { // ?local : force le mode démo
    try { return await firebaseBackend(); } catch (e) { console.error('Firebase KO, bascule en local', e); }
  }
  return localBackend();
}
