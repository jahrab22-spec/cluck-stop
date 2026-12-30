// The friends screen: your name and code, your friends and whether they're in the game, dares in and out, and who's top.
// It only draws and asks; main.js plays the dares. g: { cloud, store, save, toast, tap, screen, home, play(dare), live(friend),
// share(text), link(hash), modes, courseName(dare), last(), dareBack(dare), open() (the friends screen),
// place() (Together's place on screen), room() (hosting a room open for more), invite(friend), said(uid) (what their invite is doing) }
import { isOnline, cleanName, randomName, readFriendCode, friendHash, jumpBests, jumpBest } from './cloud.js';
import { groupDares, historyText, levelName, needCount, finished, scoreText, unreadIds } from './dares.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (text, cls, fn) => { const b = el('button', `btn ${cls ?? ''}`, text); b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
const KEEP_IN_THREAD = 6; // dares kept in one card's history: older ones are tidied away

export function makeFriends(g) {
  let tab = 'list', topMode = 'rush', open = null, inbox = [], seenNow = new Set(), clearing = null;
  const me = () => g.cloud.me?.uid;
  const mine = (d) => d.from === me();
  const name = (uid) => g.cloud.friend(uid)?.name ?? 'A friend';
  const level = (d) => levelName(d, { modeName: (s) => g.modes[s]?.name ?? 'Easy', courseName: g.courseName });
  const grouped = () => groupDares(inbox, me(), { seen: new Set(g.store.dareSeen) });

  function count() {
    const n = me() ? needCount(grouped(), me()) : 0;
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
  /** One card per friend and level: its name, who holds it with what, the back-and-forth, and one thing to do. */
  function dareRows() {
    const { cards, live } = grouped();
    if (!cards.length && !live.length) return [el('p', 'fr-empty', 'No dares yet. Finish a run and tap “Dare a friend”, or open a friend and tap Dare.')];
    const out = live.map(liveRow), done = cards.filter(finished);
    for (const c of cards) out.push(cardRow(c));
    if (done.length > 1) out.push(btn(`Clear ${done.length} finished`, 'quiet fr-clear', () => clearCards(done)));
    tidy(cards);
    return out;
  }
  function liveRow(d) {
    const row = el('div', 'fr-row dare live new'), them = mine(d) ? name(d.to) : d.fromName || name(d.from);
    const head = el('div', 'dt-head');
    head.append(el('span', 'dt-kind', 'Live now'), el('span', 'dt-when', ago(d.at)));
    row.append(head, el('b', 'dt-level', mine(d) ? `You asked ${them} for a ${g.raceName(d.mode)}` : `${them} wants a ${g.raceName(d.mode)}, now!`));
    const x = el('div', 'acts');
    if (!mine(d)) x.append(btn('Join', 'hot', () => g.play(d)));
    const no = btn('✕', 'quiet icon', () => g.cloud.dismiss(d.id));
    no.setAttribute('aria-label', 'Clear');
    x.append(no);
    row.append(x);
    return row;
  }
  function cardRow(c) {
    const d = c.latest, them = mine(d) ? name(d.to) : d.fromName || name(d.from), s = (n) => scoreText(d, n);
    const row = el('div', `fr-row dare${c.needs ? ' new' : ''}${c.unread ? ' unread' : ''}${c.needs ? '' : ' sent'}`);
    const head = el('div', 'dt-head');
    head.append(el('span', 'dt-kind', c.kind === 'course' ? 'Close Call' : `vs ${them}`), el('span', 'dt-when', ago(c.at)));
    if (c.kind === 'course') head.firstChild.textContent = `Close Call · vs ${them}`;
    if (c.unread) head.append(el('i', 'dt-new', 'New'));
    const line = {
      play: `${them} dares you to beat ${s(c.toBeat)}`,
      waiting: `Sent. ${them} has to beat ${s(c.toBeat)}`,
      won: `You beat ${them}! Yours now: ${s(c.toBeat)}`,
      lost: `${them}’s ${s(c.toBeat)} held. You got ${s(d.got)}`,
      beaten: `${them} beat yours with ${s(c.toBeat)}!`,
      held: `${them} couldn’t beat your ${s(c.toBeat)} (got ${s(d.got)})`,
    }[c.status];
    row.append(head, el('b', 'dt-level', level(d)), el('p', 'dt-line', line));
    if (c.steps.length > 1) row.append(el('small', 'dt-hist', historyText(c, them)));
    const act = {
      play: ['Play', 'hot', () => g.play(d)],
      won: ['Dare back', 'hot', () => g.dareBack(d)],
      lost: ['Try again', 'hot', () => g.dareBack(d)],
      beaten: ['Get it back', 'hot', () => g.play(d)],
      held: ['Raise the bar', '', () => g.play({ ...d, got: d.target })], // play it again, and a better score goes to them
    }[c.status];
    const x = el('div', 'acts');
    x.append(act ? btn(...act) : el('span', 'dt-wait', 'Their turn'));
    const sure = clearing === c.key;
    const clear = btn(sure ? 'Clear?' : '✕', `quiet${sure ? '' : ' icon'}`, () => {
      if (!sure && c.status === 'play') { clearing = c.key; show(); setTimeout(() => { if (clearing === c.key) { clearing = null; show(); } }, 3500); return; }
      clearing = null; clearCards([c]);
    });
    clear.setAttribute('aria-label', `Clear ${level(d)} with ${them}`);
    x.append(clear);
    row.append(x);
    for (const k of c.dares) for (const id of unreadIds(k, me())) seenNow.add(id);
    return row;
  }
  async function clearCards(cards) {
    g.tap();
    for (const c of cards) for (const d of c.dares) await g.cloud.dismiss(d.id).catch(() => {});
    g.toast(cards.length > 1 ? `Cleared ${cards.length} dares` : 'Cleared');
  }
  /** A long back-and-forth keeps its last few dares; older ones are cleared on this side (and deleted once both have). */
  const tidied = new Set();
  function tidy(cards) {
    for (const c of cards) for (const d of c.dares.slice(0, -KEEP_IN_THREAD)) if (!tidied.has(d.id)) { tidied.add(d.id); g.cloud.dismiss(d.id).catch(() => {}); }
  }
  function topRows() {
    const chips = el('div', 'fr-chips');
    for (const m of Object.keys(g.modes)) { const b = el('button', m === topMode ? 'on' : '', g.modes[m].name); b.onclick = () => { g.tap(); topMode = m; show(); }; chips.append(b); }
    // Jumps only: a friend whose game still counts points has no jump best yet, so they show – until they update and play.
    const people = [{ name: `${g.cloud.me.name} (you)`, n: g.store.bests[topMode] ?? 0, me: true }, ...g.cloud.friends().map((p) => ({ ...p, n: jumpBest(p.best, topMode) ?? 0 }))].sort((a, b) => b.n - a.n);
    const rows = people.map((p, k) => { const r = el('div', `fr-row top${p.me ? ' me' : ''}`); r.append(el('span', 'place', `${k + 1}`), el('b', '', p.name), el('span', 'rec', p.n ? String(p.n) : '–')); return r; });
    const lead = people[0], you = people.findIndex((p) => p.me);
    const hint = el('p', 'fr-empty', people.length < 2 ? 'Add friends to see who’s top.' : you === 0 ? 'You’re on top. For now.' : `${lead.name} leads with ${lead.n} ${lead.n === 1 ? 'jump' : 'jumps'}. Beat it!`);
    const unit = el('p', 'fr-empty', 'Most jumps in one run');
    return [chips, unit, ...rows, hint];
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
    try { await g.cloud.profile({ name: n, bird: g.store.bird, best: jumpBests(g.store.bests) }); } catch { g.toast('Couldn’t save it. Check the internet'); }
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
    $('sd-line').textContent = `Beat ${scoreText(dare, dare.target)} on ${level(dare)}`;
    $('sd-list').replaceChildren(...list.map((f) => { const b = el('button', 'fr-row'); b.append(el('i', `dot${isOnline(f) ? ' on' : ''}`), el('b', '', f.name), el('span', 'rec', '›')); b.onclick = () => { g.tap(); send(f, dare); $('send').classList.remove('show'); }; return b; }));
    $('sd-link').onclick = () => { g.tap(); $('send').classList.remove('show'); external(); };
    $('send').classList.add('show');
    return true;
  }
  $('sd-close').onclick = () => { g.tap(); $('send').classList.remove('show'); };

  /**
   * Your friends, online first, each a tap from a live invite: on Together's online setup (#n-friends, with your code to
   * share), and in the room you host (#n-ask), where you can ask several into the same room and see what each one said.
   */
  function online() {
    room();
    const box = $('n-friends');
    if (!box) return;
    const c = g.cloud;
    box.hidden = g.place?.() !== 'online';
    if (box.hidden) return;
    const list = el('div', 'nf-list'), head = el('div', 'nf-head');
    head.append(el('h3', '', 'Friends'));
    if (c.ready && c.me.name) {
      const code = el('span', 'nf-code');
      code.append('Your code ', el('b', '', c.me.code));
      head.append(code, btn('Share', 'nf-share', () => { g.tap(); $('fr-share').click(); }));
    }
    const friends = c.ready ? c.friends() : [];
    if (!c.ready || !c.me.name) {
      list.append(el('p', 'fr-empty', c.ready || g.store.cloud ? 'Pick your name in Friends, then invite them here in one tap.' : 'Add friends to invite them here in one tap, and see when they’re on.'));
      list.append(btn(c.ready || g.store.cloud ? 'Open Friends' : 'Add friends', 'nf-more', () => g.open()));
    } else if (!friends.length) {
      list.append(el('p', 'fr-empty', 'No friends yet. Share your code above, or type theirs in Friends.'));
      list.append(btn('Add a friend', 'nf-more', () => g.open('list')));
    } else {
      const most = 4, inviting = g.inviting?.();
      for (const f of friends.slice(0, most)) {
        const on = isOnline(f), row = el('div', `fr-row nf-row${inviting === f.uid ? ' me' : ''}`);
        row.append(el('i', `dot${on ? ' on' : ''}`), el('b', '', f.name), el('small', '', on ? 'In the game now' : seen(f.seen) || 'Not on right now'));
        const go = btn(on ? 'Play now' : 'Invite', on ? 'hot' : '', () => { g.tap(); g.live(f); $('n-invite').click(); });
        go.setAttribute('aria-label', `${on ? 'Play now with' : 'Invite'} ${f.name}`);
        row.append(go);
        list.append(row);
      }
      if (friends.length > most) list.append(btn(`All ${friends.length} friends`, 'nf-more', () => g.open('list')));
    }
    box.replaceChildren(head, list);
  }
  const SAID = { here: 'In the room', sent: 'Invited, waiting…', coming: 'Said yes, on the way…', no: 'Not now', quiet: 'No answer' };
  /** In the host's room: every friend, and what their invite is doing. One tap asks another one into the same room. */
  function room() {
    const box = $('n-ask'), c = g.cloud;
    if (!box) return;
    const friends = c.ready && c.me.name ? c.friends() : [];
    box.hidden = !g.room?.() || !friends.length;
    if (box.hidden) return;
    const head = el('div', 'nf-head'), list = el('div', 'nf-list');
    head.append(el('h3', '', 'Your friends'), el('span', 'nf-code', 'Up to 4 in a room'));
    for (const f of friends) {
      const on = isOnline(f), said = g.said?.(f.uid), row = el('div', `fr-row nf-row${said ? ` ${said}` : ''}`);
      row.append(el('i', `dot${on ? ' on' : ''}`), el('b', '', f.name), el('small', '', SAID[said] ?? (on ? 'In the game now' : seen(f.seen) || 'Not on right now')));
      if (said !== 'here') {
        const asked = said === 'sent' || said === 'coming', go = btn(asked ? 'Invited' : said ? 'Ask again' : 'Invite', asked ? 'quiet' : on ? 'hot' : '', () => { g.tap(); g.invite(f); });
        go.setAttribute('aria-label', `${asked ? 'Invited' : 'Invite'} ${f.name}`);
        row.append(go);
      }
      list.append(row);
    }
    box.replaceChildren(head, list);
  }

  return {
    show(to) {
      const c = me() ? grouped() : null;
      tab = to ?? (c && tab === 'list' && (c.cards.some((k) => k.status === 'play' || k.unread) || c.live.some((d) => !mine(d))) ? 'inbox' : tab);
      g.screen('friends'); show();
    },
    refresh() { if (document.body.dataset.screen === 'friends') show(); else count(); online(); },
    dares(list) { inbox = list; this.refresh(); },
    leave() { markSeen(); },
    pick, count, add, online, level,
  };
}
