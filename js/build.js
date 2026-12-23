'use strict';
/* 幾何工具：把小零件併成模型、沿曲線掃管子、旋轉成形、參數曲面、鰭片 */
(() => {
  const { T, TAU } = G.paint;
  const _c = new T.Color(), _v = new T.Vector3(), _n = new T.Vector3(), _m3 = new T.Matrix3(), UP = new T.Vector3(0, 1, 0), _f = new Float32Array(3), _b = new Int32Array(_f.buffer);

  class Build {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.f = []; this.i = []; }

    /* o.c：顏色字串、[下, 上] 漸層，或 (位置, 法線, uv) => Color；o.face：整片三角形同色，邊界俐落
       o.p／o.r／o.s：位置、旋轉、縮放；o.m：直接給矩陣；o.two：正反兩面都畫
       o.glow／o.gloss／o.sway：發光、光澤、擺動；o.warp：變形函式；o.flat：稜角分明 */
    add(geo, o = {}) {
      const raw = geo.attributes, bent = o.warp || o.flat ? bend(geo, o) : null;
      const P = bent ? bent.P : raw.position.array, N = bent ? bent.N : raw.normal.array, Q = bent ? bent.Q : raw.uv && raw.uv.array, I = bent ? bent.I : geo.index && geo.index.array;
      const m = o.m || new T.Matrix4().compose(new T.Vector3(...(o.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))), Array.isArray(o.s) ? new T.Vector3(...o.s) : new T.Vector3().setScalar(o.s ?? 1));
      const nv = P.length / 3, nc = I ? I.length : nv;
      let y0 = 1e9, y1 = -1e9; for (let k = 0; k < nc; k++) { const y = P[(I ? I[k] : k) * 3 + 1]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const grad = Array.isArray(o.c) ? o.c.map(x => new T.Color(x)) : null, one = typeof o.c === 'string' ? new T.Color(o.c) : null;
      const paint = uv => {
        if (one) return one;
        if (grad) { const t = (_v.y - y0) / (y1 - y0 || 1) * (grad.length - 1), i = Math.max(0, Math.min(grad.length - 2, t | 0)); return _c.lerpColors(grad[i], grad[i + 1], t - i); }
        return o.c ? o.c(_v, _n, uv) : _c.setRGB(1, 1, 1);
      };
      _m3.getNormalMatrix(m);
      const val = x => typeof x === 'function' ? x(_v) : x || 0, flip = m.determinant() < 0, { p, n, c, u, f, i: out } = this;
      /* 同一個頂點只存一次、用索引共用：畫面一模一樣，顯示卡要算的頂點少三、四倍。
         來源有索引就照它共用；每個三角形各自上色的、沒有索引的，算完再比對有沒有一樣的 */
      const share = I && !o.face, front = share ? new Int32Array(nv).fill(-1) : null, back = share && o.two ? new Int32Array(nv).fill(-1) : null, table = share ? null : new Int32Array(1 << Math.ceil(Math.log2(nc * (o.two ? 4 : 2) + 2))).fill(-1);
      const put = (i, sg, fc) => {
        const memo = sg > 0 ? front : back; if (memo && memo[i] >= 0) { out.push(memo[i]); return; }
        const k = i * 3; _v.set(P[k], P[k + 1], P[k + 2]); _n.set(N[k], N[k + 1], N[k + 2]);
        const uu = Q ? Q[i * 2] : 0, w = Q ? Q[i * 2 + 1] : 0, q = fc || paint([uu, w]), r = q.r, g = q.g, b = q.b, glow = val(o.glow), gloss = o.gloss || 0, sway = val(o.sway);
        _v.applyMatrix4(m); _n.applyMatrix3(_m3).normalize(); const nx = _n.x * sg, ny = _n.y * sg, nz = _n.z * sg, id = p.length / 3;
        if (table) {
          _f[0] = _v.x; _f[1] = _v.y; _f[2] = _v.z; const mask = table.length - 1; let h = Math.imul(_b[0], 73856093) ^ Math.imul(_b[1], 19349663) ^ Math.imul(_b[2], 83492791); h = (h ^ h >>> 15) & mask;
          for (let e; (e = table[h]) >= 0; h = h + 1 & mask) { const j = e * 3; if (p[j] === _v.x && p[j + 1] === _v.y && p[j + 2] === _v.z && n[j] === nx && n[j + 1] === ny && n[j + 2] === nz && c[j] === r && c[j + 1] === g && c[j + 2] === b && f[j] === glow && f[j + 2] === sway && u[e * 2] === uu && u[e * 2 + 1] === w) { out.push(e); return; } }
          table[h] = id;
        } else memo[i] = id;
        p.push(_v.x, _v.y, _v.z); n.push(nx, ny, nz); c.push(r, g, b); u.push(uu, w); f.push(glow, gloss, sway); out.push(id);
      };
      const e = (i, j, k) => P[j * 3 + k] - P[i * 3 + k];
      for (let t = 0; t < nc; t += 3) {
        const i = I ? I[t] : t, j = I ? I[t + 1] : t + 1, k = I ? I[t + 2] : t + 2;
        const nx = e(i, j, 1) * e(i, k, 2) - e(i, j, 2) * e(i, k, 1), ny = e(i, j, 2) * e(i, k, 0) - e(i, j, 0) * e(i, k, 2), nz = e(i, j, 0) * e(i, k, 1) - e(i, j, 1) * e(i, k, 0);
        if (nx * nx + ny * ny + nz * nz < 1e-14) continue;                     // 縮成一點的三角形不用畫
        let fc = null; const a = flip ? k : j, b = flip ? j : k;
        if (o.face) {
          for (const [q, s] of [[_v, P], [_n, N]]) q.set((s[i * 3] + s[j * 3] + s[k * 3]) / 3, (s[i * 3 + 1] + s[j * 3 + 1] + s[k * 3 + 1]) / 3, (s[i * 3 + 2] + s[j * 3 + 2] + s[k * 3 + 2]) / 3);
          fc = paint(Q ? [(Q[i * 2] + Q[j * 2] + Q[k * 2]) / 3, (Q[i * 2 + 1] + Q[j * 2 + 1] + Q[k * 2 + 1]) / 3] : [0, 0]).clone();
        }
        put(i, 1, fc); put(a, 1, fc); put(b, 1, fc);
        if (o.two) { put(i, -1, fc); put(b, -1, fc); put(a, -1, fc); }
      }
      return this;
    }

    done() {
      const g = new T.BufferGeometry();
      for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2], ['fx', this.f, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
      g.setIndex(this.i);
      g.computeBoundingSphere(); g.computeBoundingBox();
      return g;
    }
  }

  // 平滑法線：同位置的頂點取平均（用在沒有索引的幾何）
  function smooth(g) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, ids = new Int32Array(n), map = new Map(), sum = [];
    for (let i = 0; i < n; i++) {
      const k = ((Math.round(P[i * 3] * 400) + 65536) * 131072 + Math.round(P[i * 3 + 1] * 400) + 65536) * 131072 + Math.round(P[i * 3 + 2] * 400) + 65536;
      let id = map.get(k); if (id === undefined) { map.set(k, id = sum.length / 3); sum.push(0, 0, 0); }
      ids[i] = id; for (let j = 0; j < 3; j++) sum[id * 3 + j] += N[i * 3 + j];
    }
    for (let i = 0; i < n; i++) { const k = ids[i] * 3, l = Math.hypot(sum[k], sum[k + 1], sum[k + 2]) || 1; for (let j = 0; j < 3; j++) N[i * 3 + j] = sum[k + j] / l; }
  }

  // 有索引的版本：先算每個面的法線，再把同位置的加起來平均。結果跟展開後再 smooth 一樣，但只處理一次頂點
  function soften(P, I) {
    const nv = P.length / 3, ids = new Int32Array(nv), map = new Map(), sum = [], N = new Float32Array(P.length), c = new Float32Array(3);
    for (let i = 0; i < nv; i++) {
      const k = ((Math.round(P[i * 3] * 400) + 65536) * 131072 + Math.round(P[i * 3 + 1] * 400) + 65536) * 131072 + Math.round(P[i * 3 + 2] * 400) + 65536;
      let id = map.get(k); if (id === undefined) { map.set(k, id = sum.length); sum.push(0, 0, 0); } ids[i] = id;
    }
    for (let t = 0; t < I.length; t += 3) { face(P, I[t] * 3, I[t + 1] * 3, I[t + 2] * 3, c); for (let q = 0; q < 3; q++) { const k = ids[I[t + q]]; sum[k] += c[0]; sum[k + 1] += c[1]; sum[k + 2] += c[2]; } }
    for (let i = 0; i < nv; i++) { const k = ids[i], l = Math.hypot(sum[k], sum[k + 1], sum[k + 2]) || 1; for (let j = 0; j < 3; j++) N[i * 3 + j] = sum[k + j] / l; }
    return N;
  }
  function face(P, a, b, d, c) {
    const x = P[d] - P[b], y = P[d + 1] - P[b + 1], z = P[d + 2] - P[b + 2], u = P[a] - P[b], v = P[a + 1] - P[b + 1], w = P[a + 2] - P[b + 2];
    c[0] = y * w - z * v; c[1] = z * u - x * w; c[2] = x * v - y * u; const l = 1 / (Math.sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]) || 1); c[0] *= l; c[1] *= l; c[2] *= l;
  }
  // 變形後重算法線；稜角分明的要把三角形拆開，其他的照舊共用頂點
  function bend(geo, o) {
    let P = geo.attributes.position.array.slice(), Q = geo.attributes.uv && geo.attributes.uv.array, I = geo.index && geo.index.array;
    if (o.warp) for (let i = 0; i < P.length; i += 3) { o.warp(_v.set(P[i], P[i + 1], P[i + 2])); P[i] = _v.x; P[i + 1] = _v.y; P[i + 2] = _v.z; }
    if (!o.flat) { I = I || Uint32Array.from({ length: P.length / 3 }, (_, i) => i); return { P, Q, I: geo.index ? I : null, N: soften(P, I) }; }
    if (I) { const n = I.length, p = new Float32Array(n * 3), q = Q && new Float32Array(n * 2); for (let t = 0; t < n; t++) { const k = I[t]; p[t * 3] = P[k * 3]; p[t * 3 + 1] = P[k * 3 + 1]; p[t * 3 + 2] = P[k * 3 + 2]; if (q) { q[t * 2] = Q[k * 2]; q[t * 2 + 1] = Q[k * 2 + 1]; } } P = p; Q = q; }
    const N = new Float32Array(P.length), c = new Float32Array(3); for (let i = 0; i < P.length; i += 9) { face(P, i, i + 3, i + 6, c); N.set(c, i); N.set(c, i + 3); N.set(c, i + 6); }
    return { P, N, Q, I: null };
  }

  /* 沿曲線掃出一條粗細會變的管子。cap：true 兩端平蓋、'end' 尾端圓頭、'tip' 尾端收尖、false 不封 */
  function sweep(pts, rad, seg = 16, radial = 8, cap = true) {
    const curve = new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new T.Vector3(...p))); curve.arcLengthDivisions = Math.max(12, seg * 3);
    const fr = curve.computeFrenetFrames(seg, false), r = typeof rad === 'function' ? rad : () => rad, pos = [], idx = [], uv = [], w = radial + 1;
    const ring = (c, q, i, t) => {
      const N = fr.normals[i], B = fr.binormals[i];
      for (let j = 0; j <= radial; j++) { const a = j / radial * TAU, x = Math.cos(a) * q, y = Math.sin(a) * q; pos.push(c.x + N.x * x + B.x * y, c.y + N.y * x + B.y * y, c.z + N.z * x + B.z * y); uv.push(j / radial, t); }
    };
    const fan = (c, i, back) => { const k = pos.length / 3; pos.push(c.x, c.y, c.z); uv.push(.5, back ? 0 : 1); for (let j = 0; j < radial; j++) { const a = i * w + j; back ? idx.push(k, a + 1, a) : idx.push(k, a, a + 1); } };
    let rows = seg + 1; const end = curve.getPointAt(1), q = r(1), d = fr.tangents[seg];
    for (let i = 0; i <= seg; i++) ring(curve.getPointAt(i / seg), r(i / seg), i, i / seg);
    if (cap === 'end') { ring(end.clone().addScaledVector(d, q * .62), q * .76, seg, 1); rows++; }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < radial; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    if (cap === true) { fan(curve.getPointAt(0), 0, true); fan(end, seg); } else if (cap) fan(end.clone().addScaledVector(d, q * (cap === 'end' ? 1 : .6)), rows - 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const N = g.attributes.normal;                                             // 接縫處法線對齊
    for (let i = 0; i < rows; i++) { const a = i * w, b = a + radial, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
    return g;
  }

  /* 參數曲面 fn(u, v) → Vector3（u 繞圈、v 沿長度），自動判斷裡外並平滑 */
  function skin(fn, nu, nv) {
    const pos = [], uv = [], idx = [], w = nu + 1, m = [0, 0, 0];
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const p = fn(j / nu, i / nv); pos.push(p.x, p.y, p.z); uv.push(j / nu, i / nv); m[0] += p.x; m[1] += p.y; m[2] += p.z; }
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const q = (i, k) => pos[idx[i] * 3 + k] - m[k] / (w * (nv + 1)); let vol = 0;
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = (k + 1) % 3, b = (k + 2) % 3; vol += q(i, k) * (q(i + 1, a) * q(i + 2, b) - q(i + 1, b) * q(i + 2, a)); }
    if (vol < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.setAttribute('normal', new T.Float32BufferAttribute(soften(g.attributes.position.array, idx), 3)); return g;
  }
  /* 放樣：把一圈圈截面接起來。每圈 { p 中心, u 橫向半徑, v 上半徑, w 下半徑 } 都是向量 */
  const loft = (rings, m = 12) => skin((u, v) => {
    const r = rings[Math.round(v * (rings.length - 1))], c = Math.cos(u * TAU), s = Math.sin(u * TAU), q = s < 0 && r.w ? r.w : r.v;
    return new T.Vector3(r.p[0] + r.u[0] * c + q[0] * s, r.p[1] + r.u[1] * c + q[1] * s, r.p[2] + r.u[2] * c + q[2] * s);
  }, m, rings.length - 1);
  // 鰭片：沿 path 走，chord 是半弦長、thick 是半厚
  function blade(path, chord, thick, dir = [0, 0, 1], up = [0, 1, 0], n = 8, m = 8) {
    const c = new T.CatmullRomCurve3(path.map(p => new T.Vector3(...p)));
    return loft(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = c.getPoint(t), a = chord(t), b = thick(t); return { p: [p.x, p.y, p.z], u: dir.map(k => k * a), v: up.map(k => k * b) }; }), m);
  }
  // 依表格平滑內插：rows = [[t, a, b, …], …]，回傳 t → [a, b, …]
  function table(rows) {
    const cs = rows[0].slice(1).map((_, k) => new T.SplineCurve(rows.map(r => new T.Vector2(r[0], r[k + 1])))), n = rows.length - 1;
    return x => { let i = 0; while (i < n - 1 && x > rows[i + 1][0]) i++; const f = Math.min(1, Math.max(0, (x - rows[i][0]) / (rows[i + 1][0] - rows[i][0]))); return cs.map(c => c.getPoint((i + f) / n).y); };
  }
  // 曲面上的一點與朝外的法線（core 是曲面內側的參考點）
  function onSurface(fn, u, v, core) {
    const e = .004, p = fn(u, v), n = fn(u + e, v).sub(p).cross(fn(u, v + e).sub(p)).normalize();
    if (n.dot(_v.copy(p).sub(core)) < 0) n.negate(); return { p, n };
  }
  // 讓模型的 +Y 對齊法線，貼在表面上
  const stick = (p, n, s = 1, spin = 0) => new T.Matrix4().compose(p, new T.Quaternion().setFromUnitVectors(UP, n).multiply(new T.Quaternion().setFromAxisAngle(UP, spin)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3().setScalar(s));

  // 折線旋轉成形；vessel 會先把輪廓補成平滑曲線
  const lathe = (pts, seg = 32) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  const vessel = (pts, seg = 32, n = 40) => lathe(new T.SplineCurve(pts.map(p => new T.Vector2(p[0], p[1]))).getPoints(n).map(p => [Math.max(0, p.x), p.y]), seg);

  Object.assign(G.paint, { Build, smooth, sweep, skin, loft, blade, table, onSurface, stick, lathe, vessel });
})();
