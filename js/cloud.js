// Friends and challenges. Firebase keeps them while a phone is closed: an account with no sign-in (the browser is it,
// and a password added later lets you open it on another phone or browser too), a name, a friend code, who your friends
// are and the dares you send each other. Nothing else leaves the phone.
// The game never waits for any of this: if it can't connect, friends say so and everything else plays as normal.
import { FIREBASE } from './config.js';
import { KEEP_FOR } from './dares.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const FRIEND_CODE = 6;
const ONLINE_FOR = 100000; // seen this recently: online now
const KEEP = KEEP_FOR; // dares older than this are cleared away (dares.js shows how long each has left)
export const friendHash = (code) => `#friend-${code}`;
export const parseFriend = (hash) => { const m = /^#friend-([a-z0-9]{6})$/i.exec(hash ?? ''); return m ? readFriendCode(m[1]) : null; };
export function readFriendCode(text) {
  const c = String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === FRIEND_CODE && [...c].every((x) => LETTERS.includes(x)) ? c : null;
}
/** A friend code and a password are how a player gets back in on another phone or browser. Firebase wants an email,
 * so the code becomes one at a domain that can never receive mail: nothing is ever sent to it. */
const loginOf = (code) => `${code.toLowerCase()}@players.cluck-stop.invalid`;
export const PASSWORD_MIN = 6;
/** The best score in each mode from both: a new phone starts at zero and must not wipe what you did before. */
/**
 * Bests on a profile. easy/hard/rush/nest were points, and older games still write them, so they stay as they are.
 * Bests in jumps go beside them as j_easy and so on: the leaderboard only ever compares jumps with jumps.
 * `best` is a map the Firestore rules don't look inside, so no rules change is needed.
 */
export const jumpBests = (bests = {}) => Object.fromEntries(Object.entries(bests).filter(([, n]) => typeof n === 'number').map(([m, n]) => [`j_${m}`, n]));
export const jumpBest = (best, mode) => (typeof best?.[`j_${mode}`] === 'number' ? best[`j_${mode}`] : null);
const bestOf = (a = {}, b = {}) => { const r = { ...a }; for (const [k, v] of Object.entries(b ?? {})) if (typeof v === 'number' && !(r[k] >= v)) r[k] = v; return r; };
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(FRIEND_CODE)), (x) => LETTERS[x % LETTERS.length]).join('');

/** Names are shown to friends only, but still: short, plain, and nothing rude. */
const RUDE = /(fuck|shit|cunt|bitch|nigg|fag|rape|porn|sex|dick|cock|pussy|whore|slut|nazi|hitler|kill)/i;
export function cleanName(text) {
  const s = String(text ?? '').replace(/[^\p{L}\p{N} '._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s.length >= 2 && !RUDE.test(s.replace(/[^a-z]/gi, '')) ? s : null;
}
const FIRST = ['Brave', 'Sneaky', 'Fluffy', 'Speedy', 'Lucky', 'Wobbly', 'Golden', 'Daring', 'Cheeky', 'Fuzzy', 'Zippy', 'Plucky'];
const LAST = ['Nugget', 'Feather', 'Beak', 'Drumstick', 'Egg', 'Chick', 'Rooster', 'Waddle', 'Clucker', 'Peep', 'Pecker', 'Wing'];
export const randomName = () => `${FIRST[Math.floor(Math.random() * FIRST.length)]} ${LAST[Math.floor(Math.random() * LAST.length)]}`.replace('Pecker', 'Pip');

export const isOnline = (f, now = Date.now()) => !!f?.seen && now - f.seen < ONLINE_FOR;
/** Did the dare get beaten? Lower wins for a course or the daily, higher for a score. */
export const beats = (c, got) => (c.kind === 'course' || c.kind === 'daily' ? got < c.target : got > c.target);

/**
 * The one door to the outside. `use` picks how: 'firebase' (the real thing), 'fake' (this browser only, for tests: tabs
 * share it through localStorage) or null when there is no way online. Every method is safe to call before it is ready.
 */
export function makeCloud({ use = pick(), on = {} } = {}) {
  let api = null, apiP = null, me = null, starting = null, why = use ? '' : FIREBASE?.apiKey ? 'off' : 'unset';
  const friends = new Map(), dares = new Map(), stops = [];
  const emit = (k, ...a) => on[k]?.(...a);
  const list = () => [...friends.values()].filter((f) => f.name).sort((a, b) => (isOnline(b) - isOnline(a)) || a.name.localeCompare(b.name));
  const getApi = () => apiP ??= (use === 'fake' ? Promise.resolve(fakeApi()) : firebaseApi()).catch((e) => { apiP = null; throw e; });
  const inbox = () => [...dares.values()].filter((d) => !(d.from === me?.uid ? d.goneFrom : d.goneTo)).sort((a, b) => b.at - a.at);

  async function start() {
    if (me) return me;
    if (!use) throw new Error('off');
    return starting ??= (async () => {
      try {
        api = await getApi();
        const uid = await api.signIn();
        let profile = await api.get(`users/${uid}`);
        if (!profile?.code) { // first time: claim a friend code nobody else has
          let code;
          for (let k = 0; k < 6 && !code; k++) { const c = newCode(); if (await api.claim(`codes/${c}`, { uid })) code = c; }
          if (!code) throw new Error('no code');
          profile = { name: '', bird: 'hen', best: {}, ...profile, code };
          await api.set(`users/${uid}`, { ...profile, seen: Date.now() });
        }
        me = { uid, ...profile };
        watch(uid);
        emit('me', me);
        return me;
      } catch (e) { why = e?.message === 'off' ? 'off' : 'down'; starting = null; api = null; throw e; }
    })();
  }
  function watch(uid) {
    const each = new Map(); // a listener for each friend's profile
    stops.push(api.watchList(`users/${uid}/friends`, null, (rows) => {
      const ids = new Set(rows.map((r) => r.id));
      for (const [id, stop] of each) if (!ids.has(id)) { stop(); each.delete(id); friends.delete(id); }
      for (const r of rows) {
        friends.set(r.id, { ...(friends.get(r.id) ?? {}), uid: r.id, w: r.w ?? 0, l: r.l ?? 0 });
        if (!each.has(r.id)) each.set(r.id, api.watchDoc(`users/${r.id}`, (p) => { if (!friends.has(r.id)) return; friends.set(r.id, { ...friends.get(r.id), ...(p ?? {}), uid: r.id }); emit('friends', list()); }));
      }
      emit('friends', list());
    }));
    stops.push(() => { for (const s of each.values()) s(); });
    for (const side of ['to', 'from']) {
      stops.push(api.watchList('challenges', [side, uid], (rows) => {
        for (const [id, d] of dares) if (d[side] === uid && !rows.some((r) => r.id === id)) dares.delete(id);
        const fresh = [];
        for (const r of rows) {
          if (Date.now() - r.at > KEEP) { api.del(`challenges/${r.id}`).catch(() => {}); continue; }
          const was = dares.get(r.id);
          dares.set(r.id, r);
          if (!was || was.state !== r.state) fresh.push(r);
        }
        emit('dares', inbox(), fresh);
      }));
    }
  }
  const need = () => { if (!me) throw new Error('not ready'); return me; };
  return {
    get ready() { return !!me; }, get me() { return me; }, get why() { return why; }, get kind() { return use; },
    /** Has a password, so this profile can be opened on another phone. */
    get secured() { return !!me && !!api?.secured(me.uid); },
    friends: list, inbox, start,
    friend: (uid) => friends.get(uid) ?? null,
    async profile(p) { if (!me) return; if (p.best) p = { ...p, best: bestOf(me.best, p.best) }; Object.assign(me, p); await api.update(`users/${me.uid}`, p); },
    /** Lets this profile be opened elsewhere with your friend code and this password. 'ok', 'short' or 'down'. */
    async secure(password) {
      const u = need();
      if (String(password ?? '').length < PASSWORD_MIN) return 'short';
      try { await api.secure(u.code, password); } catch (e) { if (!/already-linked/.test(e?.code ?? '')) return 'down'; }
      emit('me', me);
      return 'ok';
    },
    /** Opens your profile from another phone or browser: this one switches to it. 'ok', 'bad', 'short', 'wrong', 'busy' or 'down'. */
    async restore(code, password) {
      const c = readFriendCode(code);
      if (!c) return 'bad';
      if (String(password ?? '').length < PASSWORD_MIN) return 'short';
      let a = null;
      try { a = await getApi(); await a.restore(c, password); } catch (e) {
        const k = e?.code ?? '';
        return /too-many/.test(k) ? 'busy' : !a || /network|unavailable/.test(k) ? 'down' : 'wrong';
      }
      for (const s of stops.splice(0)) s();
      friends.clear(); dares.clear(); me = null; starting = null; api = a;
      try { await start(); } catch { return 'down'; }
      emit('friends', list()); emit('dares', inbox(), []);
      return 'ok';
    },
    beat() { if (me) api.update(`users/${me.uid}`, { seen: Date.now() }).catch(() => {}); },
    /** Returns the friend, or a reason: 'bad', 'self', 'nobody', 'already'. */
    async add(code) {
      const u = need();
      code = readFriendCode(code);
      if (!code) return 'bad';
      if (code === u.code) return 'self';
      const hit = await api.get(`codes/${code}`);
      if (!hit?.uid) return 'nobody';
      if (friends.has(hit.uid)) return 'already';
      await api.set(`users/${u.uid}/friends/${hit.uid}`, { at: Date.now(), w: 0, l: 0 });
      await api.set(`users/${hit.uid}/friends/${u.uid}`, { at: Date.now(), w: 0, l: 0, code }); // the code you typed: the rules check it's really theirs
      return (await api.get(`users/${hit.uid}`)) ?? { uid: hit.uid };
    },
    async remove(uid) { const u = need(); await api.del(`users/${u.uid}/friends/${uid}`); await api.del(`users/${uid}/friends/${u.uid}`).catch(() => {}); },
    /** kind: 'score' (seed, style, target), 'course' (course link, target in cm), 'live' (room code, mode). */
    async send(to, dare) {
      const u = need();
      const id = `${u.uid.slice(0, 8)}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const row = { from: u.uid, to, fromName: u.name, fromBird: u.bird, at: Date.now(), state: 'new', ...dare };
      await api.set(`challenges/${id}`, row);
      return id;
    },
    /** The friend who got the dare says how they did. */
    async answer(id, got) { const d = dares.get(id); if (!d || d.to !== me?.uid) return; const won = beats(d, got); await api.update(`challenges/${id}`, { state: 'played', got, won, playedAt: Date.now() }); return won; },
    async seen(id) { const d = dares.get(id); if (d && d.to === me?.uid && d.state === 'new') await api.update(`challenges/${id}`, { state: 'seen' }).catch(() => {}); },
    async dismiss(id) {
      const d = dares.get(id);
      if (!d) return;
      const mine = d.from === me?.uid, other = mine ? d.goneTo : d.goneFrom;
      if (other || d.kind === 'live') { dares.delete(id); await api.del(`challenges/${id}`).catch(() => {}); } else await api.update(`challenges/${id}`, mine ? { goneFrom: true } : { goneTo: true });
      emit('dares', inbox(), []);
    },
    /** Your record against a friend, kept on your own side. */
    async tally(uid, won) { const f = friends.get(uid); if (!f || !me) return; const k = won ? 'w' : 'l'; f[k] = (f[k] ?? 0) + 1; await api.update(`users/${me.uid}/friends/${uid}`, { [k]: f[k] }); },
    stop() { for (const s of stops.splice(0)) s(); },
  };
}

function pick() {
  const q = new URLSearchParams(location.search).get('cloud');
  if (q === 'fake') return 'fake';
  if (q === 'off' || window.claude?.use) return null; // the private Claude page can't reach Firebase
  return FIREBASE?.apiKey ? 'firebase' : null;
}

/* ---------- Firebase ---------- */

/** One Firebase app and sign-in for the page, shared by friends and the race relay. */
let base = null;
const firebaseBase = () => base ??= (async () => {
  const [{ initializeApp }, auth] = await Promise.all([import('../vendor/firebase/firebase-app.js'), import('../vendor/firebase/firebase-auth.js')]);
  const app = initializeApp(FIREBASE);
  return { app, auth, a: auth.getAuth(app) };
})().catch((e) => { base = null; throw e; });

/** For the race relay (relay.js): where the Realtime Database is, and a pass to use it. Signs in quietly if needed. */
export async function relayAccess() {
  if (!FIREBASE?.apiKey || !FIREBASE.databaseURL || window.claude?.use) throw new Error('no relay');
  const { auth, a } = await firebaseBase();
  await a.authStateReady();
  if (!a.currentUser) await auth.signInAnonymously(a);
  return { url: FIREBASE.databaseURL, token: await a.currentUser.getIdToken() };
}

async function firebaseApi() {
  const [{ app, auth, a }, fs] = await Promise.all([firebaseBase(), import('../vendor/firebase/firebase-firestore.js')]);
  const db = fs.initializeFirestore(app, { localCache: fs.memoryLocalCache() });
  const ref = (path) => fs.doc(db, path);
  const row = (d) => ({ id: d.id, ...d.data() });
  return {
    async signIn() {
      await a.authStateReady();
      if (!a.currentUser) await auth.signInAnonymously(a);
      return a.currentUser.uid;
    },
    secured: () => !!a.currentUser?.providerData.some((p) => p.providerId === 'password'),
    secure: (code, password) => auth.linkWithCredential(a.currentUser, auth.EmailAuthProvider.credential(loginOf(code), password)),
    restore: (code, password) => auth.signInWithEmailAndPassword(a, loginOf(code), password),
    async get(path) { const d = await fs.getDoc(ref(path)); return d.exists() ? d.data() : null; },
    set: (path, data) => fs.setDoc(ref(path), data),
    update: (path, data) => fs.setDoc(ref(path), data, { merge: true }),
    del: (path) => fs.deleteDoc(ref(path)),
    /** Write only if nobody has: the rules refuse to overwrite a friend code. */
    async claim(path, data) { try { await fs.setDoc(ref(path), data); return true; } catch { return false; } },
    watchDoc: (path, cb) => fs.onSnapshot(ref(path), (d) => cb(d.exists() ? d.data() : null), () => cb(null)),
    watchList(path, where, cb) {
      const q = where ? fs.query(fs.collection(db, path), fs.where(where[0], '==', where[1]), fs.limit(60)) : fs.collection(db, path);
      return fs.onSnapshot(q, (s) => cb(s.docs.map(row)), () => {}); // a hiccup must not look like an empty list: keep what is shown
    },
  };
}

/* ---------- a stand-in for tests: every tab of this browser shares it, each tab is its own player ---------- */

function fakeApi() {
  const KEY = 'cluckstop.fakecloud/'; // one storage key a record, so two tabs writing at once can't undo each other
  const load = () => { const db = {}; for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); if (key.startsWith(KEY)) try { db[key.slice(KEY.length)] = JSON.parse(localStorage[key]); } catch { /* skip */ } } return db; };
  const put = (path, v) => { if (v == null) localStorage.removeItem(KEY + path); else localStorage[KEY + path] = JSON.stringify(v); tell(); };
  const one = (path) => { try { return JSON.parse(localStorage[KEY + path] ?? 'null'); } catch { return null; } };
  const subs = new Set();
  const tell = () => setTimeout(() => { for (const s of subs) s(); }, 0);
  addEventListener('storage', (e) => { if (!e.key || e.key.startsWith(KEY)) tell(); });
  const under = (db, path) => Object.entries(db).filter(([k]) => k.startsWith(`${path}/`) && !k.slice(path.length + 1).includes('/')).map(([k, v]) => ({ id: k.slice(path.length + 1), ...v }));
  const sub = (fn) => { subs.add(fn); fn(); return () => subs.delete(fn); };
  return {
    async signIn() { const p = new URLSearchParams(location.search).get('player'); return sessionStorage['cluckstop.fakeas'] ?? (p ? `player${p}` : (sessionStorage['cluckstop.fakeuid'] ??= `u${Math.random().toString(36).slice(2, 12)}`)); },
    secured: (uid) => Object.entries(load()).some(([k, v]) => k.startsWith('logins/') && v.uid === uid),
    async secure(code, password) { put(`logins/${code}`, { uid: await this.signIn(), password }); },
    async restore(code, password) { const l = one(`logins/${code}`); if (!l || l.password !== password) throw Object.assign(new Error('wrong'), { code: 'auth/invalid-credential' }); sessionStorage['cluckstop.fakeas'] = l.uid; },
    async get(path) { return one(path); },
    async set(path, data) { put(path, data); },
    async update(path, data) { put(path, { ...(one(path) ?? {}), ...data }); },
    async del(path) { put(path, null); },
    async claim(path, data) { if (one(path)) return false; put(path, data); return true; },
    watchDoc(path, cb) { let last; return sub(() => { const v = JSON.stringify(one(path)); if (v !== last) { last = v; cb(JSON.parse(v)); } }); },
    watchList(path, where, cb) { let last; return sub(() => { const rows = under(load(), path).filter((r) => !where || r[where[0]] === where[1]), v = JSON.stringify(rows); if (v !== last) { last = v; cb(rows); } }); },
  };
}
