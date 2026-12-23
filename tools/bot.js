// 自動駕駛：複製規則往前想像，挑最安全的操作。node 和瀏覽器都能用
globalThis.BOT = (() => {
  const A = [null, 'left', 'right', 'jump', 'roll'], STEP = 1 / 60;
  const bad = (c, b) => c.dead || c.shell !== b.shell || c.hp < b.hp || c.bump > b.bump + .5 || c.pow.bubble === 0 && b.pow.bubble > .1 && c.pow.bubble !== b.pow.bubble && c.inv > .8;
  function sim(r, plan, H, gap) {
    const c = r.clone(), b = { shell: r.shell, hp: r.hp, bump: r.bump, pow: { bubble: r.pow.bubble } }; let t = 0, k = 0;
    while (t < H) { if (k < plan.length && t >= k * gap) { const a = plan[k++]; if (a) c.input(a); } c.update(STEP); t += STEP;
      const left = c.seg.len - c.s; if (!c.commit && c.seg.exits.length && left < c.v * .55) c.input(c.autoDir() < 0 ? 'left' : 'right');
      if (c.inv > 0 && r.inv <= 0 && bad(c, b) || bad(c, b)) return t; }
    return H;
  }
  function decide(r) {
    // 滑軌上：進了重疊的地方就換過去，空檔耍一次花招
    if (r.rail) { const n = r.rail.parts[r.railN + 1]; if (n && r.s > n.s0 + 1) return r.trick > 0 ? null : n.lane < r.lane ? 'left' : 'right'; return !r.trick && (!n || n.s0 - r.s > r.v * .6) ? 'jump' : null; }
    const left = r.seg.len - r.s; if (!r.commit && left < r.v * .6 && !r.dash) return r.autoDir() < 0 ? 'left' : 'right';
    if (r.commit) { if (sim(r, [null], .9, .1) >= .9) return null; }
    const H = 1.5; let best = sim(r, [null], H, .1), act = null; if (best >= H) return null;
    for (const gap of [.12, .26, .42]) for (const a of A) for (const b of A) { const t = sim(r, [a, b], H, gap); if (t > best + .01) { best = t; act = a; if (best >= H) return act; } }
    if (best < .9) for (const gap of [.1, .2]) for (const a of A) for (const b of A) for (const c of A) { const t = sim(r, [a, b, c], H, gap); if (t > best + .01) { best = t; act = a; if (best >= H) return act; } }
    return act;
  }
  return { decide, tick(r, dt) { r._bt = (r._bt || 0) - dt; if (r._bt > 0 || r.dead || r.won) return null; r._bt = .05; const a = decide(r); if (a) r.input(a); return a; } };
})();
