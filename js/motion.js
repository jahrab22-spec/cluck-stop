// Springs: movement that can change its mind at any moment without a jolt.

/** pull: how briskly it goes there. give: 1 settles without swinging past, less overshoots and rocks back. */
export function spring(x = 0, pull = 10, give = 1) {
  const s = {
    x, v: 0,
    to(goal, dt, w = pull) {
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; // small steps, so it moves the same on every phone
      for (let k = 0; k < n; k++) { s.v += ((goal - s.x) * w * w - 2 * give * w * s.v) * h; s.x += s.v * h; }
      return s.x;
    },
    kick(v) { s.v += v; },
    set(at) { s.x = at; s.v = 0; return at; },
  };
  return s;
}
