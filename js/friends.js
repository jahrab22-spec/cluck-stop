// The friends screen: your name and code, your friends and whether they're in the game, dares in and out, and who's top.
// It only draws and asks; main.js plays the dares. g: { cloud, store, save, toast, tap, screen, home, play(dare), live(friend),
// share(text), link(hash), modes, courseName(dare), last() }
import { isOnline, cleanName, randomName, readFriendCode, friendHash } from './cloud.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (text, cls, fn) => { const b = el('button', `btn ${cls ?? ''}`, text); b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
const LIVE_FOR = 3 * 60000; // a "play now" invite is good for this long

export function makeFriends(g) {
  let tab = 'list', topMode = 'rush', open = null, inbox = [], seenNow = new Set();
  const mine = (d) => d.from === g.cloud.me?.uid;
  const live = (d) => d.kind === 'live' && Date.now() - d.at < LIVE_FOR;
  const what = (d) => d.kind === 'course' ? `${g.courseName(d)}: ${d.target} cm` : d.kind === 'live' ? g.raceName(d.mode) : `${d.target} on ${g.modes[d.style]?.name ?? 'Easy'}`;
  /** Needs you: a dare to play, a live invite, or how your dare went that you haven't looked at. */
  const waiting = (d) => mine(d) ? d.state === 'played' && !g.store.dareSeen.includes(d.id) : d.kind === 'live' ? live(d) : d.state !== 'played';
  const name = (uid) => g.cloud.friend(uid)?.name ?? 'A friend';

  function count() {
    const n = inbox.filter(waiting).length;
    for (const b of document.querySelectorAll('.fr-badge')) { b.textContent = n || ''; b.hidden = !n; }
    return n;
  }
  let restoring = false, keeping = false; // the "get your profile back" form, the "add a password" box
  function show() {
    const c = g.cloud, ok = c.ready;
    $('fr-why').hidden = ok && !restoring;
    $('fr-restore').hidden = !restoring;
    $('fr-main').hidden = !ok || restoring || !c.me.name;
    $('fr-name').hidden = !ok || restoring || !!c.me.name;
    if (restoring) { $('fr-why').hidden = true; return; }
    if (!ok) { $('fr-why').textContent = c.why === 'unset' ? 'Friends are coming soon. Dares still go out as links from the end of a run.' : c.why === 'off' ? 'Friends need the game’s website or the Android app, and the internet.' : c.why === 'down' ? 'Couldn’t reach the friends service. Check the internet and try again.' : 'Connecting…'; return; }
    if (!c.me.name) { if (!$('fr-name-in').value) $('fr-name-in').value = randomName(); return; }
    $('fr-code').textContent = c.me.code;
    for (const b of $('fr-tabs').children) b.classList.toggle('on', b.dataset.tab === tab);
    $('fr-add').hidden = tab !== 'list';
    const box = $('fr-list');
    box.replaceChildren(...(tab === 'list' ? friendRows() : tab === 'inbox' ? dareRows() : topRows()));
    keepCard();
    count();
  }
  /** Without a password the profile lives in this browser only. Say so kindly, louder once there are friends to lose. */
  function keepCard() {
    const c = g.cloud, safe = c.secured, some = c.friends().length > 0;
    $('fr-keep').classList.toggle('nudge', !safe && some && !keeping);
    $('fr-keep-line').textContent = safe
      ? `Saved. On another phone or browser, tap “Played before?” and use ${c.me.code} with your password.`
      : some ? 'Add a password so you never lose your friends, even on a new phone or browser.' : 'Add a password to keep your friends on any phone or browser.';
    $('fr-keep-user').value = c.me.code;
    $('fr-keep-set').hidden = safe || !keeping;
    $('fr-keep-go').hidden = safe || keeping;
  }

  function friendRows() {
    const list = g.cloud.friends();
    if (!list.length) return [el('p', 'fr-empty', 'No friends yet. Share your code, or type theirs below. Then dare them, or race them live when they’re on.')];
    return list.map((f) => {
      const row = el('div', `fr-row${open === f.uid ? ' open' : ''}`), on = isOnline(f);
      row.append(el('i', `dot${on ? ' on' : ''}`), el('b', '', f.name), el('small', '', on ? 'In the game now' : seen(f.seen)), el('span', 'rec', f.w || f.l ? `${f.w}–${f.l}` : ''));
      row.onclick = () => { g.tap(); open = open === f.uid ? null : f.uid; show(); };
      if (open === f.uid) {
        const acts = el('div', 'acts');
        acts.append(btn(on ? 'Play now' : 'Play now?', 'hot', () => g.live(f)), btn('Dare', '', () => dareLast(f)), btn('Remove', 'quiet', () => remove(f)));
        row.append(acts);
      }
      return row;
    });
  }
  function dareRows() {
    const rows = inbox.filter((d) => d.kind !== 'live' || live(d));
    if (!rows.length) return [el('p', 'fr-empty', 'No dares. Finish a run and tap “Dare a friend”, or open a friend and tap Dare.')];
    return rows.map((d) => {
      const row = el('div', `fr-row dare${waiting(d) ? ' new' : ''}`), them = mine(d) ? name(d.to) : d.fromName || name(d.from);
      let line, acts = [];
      if (d.kind === 'live') { line = `${them} wants a ${g.raceName(d.mode)}, now!`; if (!mine(d)) acts = [btn('Join', 'hot', () => g.play(d))]; else line = `You asked ${them} for a ${g.raceName(d.mode)}`; }
      else if (!mine(d) && d.state !== 'played') { line = `${them} dares you: beat ${what(d)}`; acts = [btn('Play', 'hot', () => g.play(d))]; }
      else if (!mine(d)) { line = d.won ? `You beat ${them}’s ${d.target} with ${d.got}` : `${them}’s ${d.target} held. You got ${d.got}`; acts = [btn(d.won ? 'Dare back' : 'Try again', d.won ? '' : 'hot', () => g.dareBack(d))]; }
      else if (d.state === 'played') { line = d.won ? `${them} beat your ${d.target} with ${d.got}!` : `${them} couldn’t beat your ${d.target} (${d.got})`; acts = [btn(d.won ? 'Get it back' : 'Again', d.won ? 'hot' : '', () => g.play(d))]; }
      else { line = `Sent to ${them}: beat ${what(d)}`; row.classList.add('sent'); }
      if (d.kind === 'course' && !mine(d) && d.state !== 'played') line = `${them} dares you: ${what(d)}`;
      row.append(el('b', '', line), el('small', '', ago(d.playedAt ?? d.at)));
      const x = el('div', 'acts');
      x.append(...acts, btn('✕', 'quiet icon', () => g.cloud.dismiss(d.id)));
      row.append(x);
      if (mine(d) && d.state === 'played') seenNow.add(d.id);
      return row;
    });
  }
  function topRows() {
    const chips = el('div', 'fr-chips');
    for (const m of Object.keys(g.modes)) { const b = el('button', m === topMode ? 'on' : '', g.modes[m].name); b.onclick = () => { g.tap(); topMode = m; show(); }; chips.append(b); }
    const people = [{ name: `${g.cloud.me.name} (you)`, best: g.store.bests, me: true }, ...g.cloud.friends()].map((p) => ({ ...p, n: p.best?.[topMode] ?? 0 })).sort((a, b) => b.n - a.n);
    const rows = people.map((p, k) => { const r = el('div', `fr-row top${p.me ? ' me' : ''}`); r.append(el('span', 'place', `${k + 1}`), el('b', '', p.name), el('span', 'rec', p.n ? String(p.n) : '–')); return r; });
    const lead = people[0], you = people.findIndex((p) => p.me);
    const hint = el('p', 'fr-empty', people.length < 2 ? 'Add friends to see who’s top.' : you === 0 ? 'You’re on top. For now.' : `${lead.name} leads with ${lead.n}. Beat it!`);
    return [chips, ...rows, hint];
  }
  const seen = (t) => !t ? '' : `Seen ${ago(t)}`;
  function ago(t) {
    const s = (Date.now() - (t ?? 0)) / 1000;
    return s < 90 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`;
  }

  function dareLast(f) {
    const last = g.last();
    if (!last) { g.toast('Finish a run first, then dare them to beat it'); return; }
    send(f, last);
  }
  async function send(f, dare) {
    try { await g.cloud.send(f.uid, dare); g.toast(`Dare sent to ${f.name}`); g.sound.goal(); } catch { g.toast('Couldn’t send it. Check the internet'); }
  }
  async function remove(f) {
    if (open !== f.uid) return;
    const b = document.querySelector('.fr-row.open .quiet');
    if (b && b.textContent !== 'Sure?') { b.textContent = 'Sure?'; return; }
    try { await g.cloud.remove(f.uid); open = null; g.toast(`${f.name} removed`); } catch { g.toast('Couldn’t remove them just now'); }
  }
  async function add(text) {
    const code = readFriendCode(text);
    if (!code) { g.toast('A friend code has 6 letters and numbers'); return; }
    try {
      const r = await g.cloud.add(code);
      if (r === 'self') g.toast('That’s your own code');
      else if (r === 'nobody') g.toast('Nobody has that code. Check it');
      else if (r === 'already') g.toast('You’re already friends');
      else if (r) { g.toast(`You and ${r.name || 'your friend'} are friends now`); g.sound.unlock(); $('fr-add-in').value = ''; tab = 'list'; }
    } catch { g.toast('Couldn’t add them. Check the internet'); }
    show();
  }

  // Wiring
  for (const b of $('fr-tabs').children) b.onclick = () => { g.tap(); tab = b.dataset.tab; markSeen(); show(); };
  $('fr-add-go').onclick = () => { g.tap(); add($('fr-add-in').value); };
  $('fr-add-in').onkeydown = (e) => { if (e.key === 'Enter') add($('fr-add-in').value); };
  $('fr-dice').onclick = () => { g.tap(); $('fr-name-in').value = randomName(); };
  const setName = async () => {
    const n = cleanName($('fr-name-in').value);
    if (!n) { g.toast('Pick a name with 2 to 16 letters'); return; }
    g.store.name = n; g.save();
    try { await g.cloud.profile({ name: n, bird: g.store.bird, best: g.store.bests }); } catch { g.toast('Couldn’t save it. Check the internet'); }
    show();
  };
  $('fr-name-ok').onclick = () => { g.tap(); setName(); };
  $('fr-name-in').onkeydown = (e) => { if (e.key === 'Enter') setName(); };
  $('fr-share').onclick = async () => {
    g.tap();
    const r = await g.share(`🐔 Add me on Cluck Stop and dare me: ${g.link(friendHash(g.cloud.me.code))} (my code: ${g.cloud.me.code})`);
    if (r === 'copied') g.toast('Copied. Send it to a friend');
    if (r === 'failed') g.toast(`Tell them your code: ${g.cloud.me.code}`);
  };
  $('fr-rename').onclick = () => { g.tap(); $('fr-name-in').value = g.cloud.me.name; g.cloud.me.name = ''; show(); };

  // Keeping a profile: a password, then the friend code and that password open it on any phone or browser
  const openRestore = () => { restoring = true; $('fr-rs-pw').value = ''; show(); setTimeout(() => $('fr-rs-code').focus(), 50); };
  $('fr-back').onclick = () => { g.tap(); openRestore(); };
  $('fr-other').onclick = () => {
    g.tap();
    const b = $('fr-other'), risky = !g.cloud.secured && g.cloud.friends().length > 0;
    if (risky && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? No password here yet'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Switch profile'; }, 4000); return; }
    b.dataset.sure = ''; b.textContent = 'Switch profile';
    openRestore();
  };
  $('fr-rs-no').onclick = () => { g.tap(); restoring = false; show(); };
  $('fr-restore').onsubmit = async (e) => {
    e.preventDefault();
    g.tap();
    const go = $('fr-rs-go');
    if (go.disabled) return;
    go.disabled = true;
    const r = await g.cloud.restore($('fr-rs-code').value, $('fr-rs-pw').value).catch(() => 'down');
    go.disabled = false;
    if (r === 'ok') {
      restoring = false; tab = 'list';
      const me = g.cloud.me;
      if (me?.name) { g.store.name = me.name; g.save(); }
      g.toast(me?.name ? `Welcome back, ${me.name}!` : 'Welcome back!'); g.sound.unlock();
      $('fr-rs-pw').value = '';
    } else g.toast({ bad: 'A friend code has 6 letters and numbers', short: 'Passwords have 6 or more letters', wrong: 'That code and password don’t match', busy: 'Too many tries. Wait a few minutes and try again' }[r] ?? 'Couldn’t reach the friends service. Check the internet');
    show();
  };
  $('fr-keep-go').onclick = () => { g.tap(); keeping = true; show(); setTimeout(() => $('fr-pw').focus(), 50); };
  $('fr-keep').onsubmit = async (e) => {
    e.preventDefault();
    g.tap();
    const go = $('fr-pw-go');
    if (go.disabled) return;
    go.disabled = true;
    const r = await g.cloud.secure($('fr-pw').value).catch(() => 'down');
    go.disabled = false;
    if (r === 'ok') { keeping = false; $('fr-pw').value = ''; g.toast('Saved. Your friends are safe now'); g.sound.unlock(); }
    else g.toast(r === 'short' ? 'Use 6 or more letters or numbers' : 'Couldn’t save it. Check the internet');
    show();
  };
  function markSeen() {
    if (!seenNow.size) return;
    g.store.dareSeen = [...new Set([...g.store.dareSeen, ...seenNow])].slice(-200);
    seenNow.clear();
    g.save();
  }

  /** The picker for sending a dare from the end of a run or a course. */
  function pick(dare, external) {
    const list = g.cloud.ready ? g.cloud.friends() : [];
    if (!list.length) { external(); return false; }
    $('sd-line').textContent = `Beat ${dare.kind === 'course' ? `${dare.target} cm on ${g.courseName(dare)}` : `${dare.target} on ${g.modes[dare.style]?.name ?? 'Easy'}`}`;
    $('sd-list').replaceChildren(...list.map((f) => { const b = el('button', 'fr-row'); b.append(el('i', `dot${isOnline(f) ? ' on' : ''}`), el('b', '', f.name), el('span', 'rec', '›')); b.onclick = () => { g.tap(); send(f, dare); $('send').classList.remove('show'); }; return b; }));
    $('sd-link').onclick = () => { g.tap(); $('send').classList.remove('show'); external(); };
    $('send').classList.add('show');
    return true;
  }
  $('sd-close').onclick = () => { g.tap(); $('send').classList.remove('show'); };

  return {
    show() { tab = count() && tab === 'list' && inbox.some((d) => !mine(d) && waiting(d)) ? 'inbox' : tab; g.screen('friends'); show(); },
    refresh() { if (document.body.dataset.screen === 'friends') show(); else count(); },
    dares(list) { inbox = list; this.refresh(); },
    leave() { markSeen(); },
    pick, count, add,
  };
}
