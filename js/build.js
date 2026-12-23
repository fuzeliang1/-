'use strict';
/* 幾何工具：把小零件併成模型、沿曲線掃管子、旋轉成形、參數曲面、鰭片 */
(() => {
  const { T, TAU } = G.paint;
  const _c = new T.Color(), _v = new T.Vector3(), _n = new T.Vector3(), _m3 = new T.Matrix3(), UP = new T.Vector3(0, 1, 0);

  class Build {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.f = []; }

    /* o.c：顏色字串、[下, 上] 漸層，或 (位置, 法線, uv) => Color；o.face：整片三角形同色，邊界俐落
       o.p／o.r／o.s：位置、旋轉、縮放；o.m：直接給矩陣；o.two：正反兩面都畫
       o.glow／o.gloss／o.sway：發光、光澤、擺動；o.warp：變形函式；o.flat：稜角分明 */
    add(geo, o = {}) {
      let g = geo.index ? geo.toNonIndexed() : geo;
      if (o.warp || o.flat) {
        if (g === geo) g = geo.clone();
        const a = g.attributes.position;
        if (o.warp) for (let i = 0; i < a.count; i++) { o.warp(_v.fromBufferAttribute(a, i)); a.setXYZ(i, _v.x, _v.y, _v.z); }
        g.computeVertexNormals(); if (!o.flat) smooth(g);
      }
      const m = o.m || new T.Matrix4().compose(new T.Vector3(...(o.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))), Array.isArray(o.s) ? new T.Vector3(...o.s) : new T.Vector3().setScalar(o.s ?? 1));
      const P = g.attributes.position.array, N = g.attributes.normal.array, Q = g.attributes.uv && g.attributes.uv.array;
      let y0 = 1e9, y1 = -1e9; for (let i = 1; i < P.length; i += 3) { if (P[i] < y0) y0 = P[i]; if (P[i] > y1) y1 = P[i]; }
      const grad = Array.isArray(o.c) ? o.c.map(x => new T.Color(x)) : null, one = typeof o.c === 'string' ? new T.Color(o.c) : null;
      const paint = uv => {
        if (one) return one;
        if (grad) { const t = (_v.y - y0) / (y1 - y0 || 1) * (grad.length - 1), i = Math.max(0, Math.min(grad.length - 2, t | 0)); return _c.lerpColors(grad[i], grad[i + 1], t - i); }
        return o.c ? o.c(_v, _n, uv) : _c.setRGB(1, 1, 1);
      };
      _m3.getNormalMatrix(m);
      const val = x => typeof x === 'function' ? x(_v) : x || 0, flip = m.determinant() < 0;
      const put = (i, sg, fc) => {
        _v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); _n.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
        const u = Q ? Q[i * 2] : 0, w = Q ? Q[i * 2 + 1] : 0, c = fc || paint([u, w]);
        this.c.push(c.r, c.g, c.b); this.u.push(u, w); this.f.push(val(o.glow), o.gloss || 0, val(o.sway));
        _v.applyMatrix4(m); _n.applyMatrix3(_m3).normalize();
        this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x * sg, _n.y * sg, _n.z * sg);
      };
      const e = (i, j, k) => P[(i + j) * 3 + k] - P[i * 3 + k];
      for (let i = 0; i < P.length / 3; i += 3) {
        const nx = e(i, 1, 1) * e(i, 2, 2) - e(i, 1, 2) * e(i, 2, 1), ny = e(i, 1, 2) * e(i, 2, 0) - e(i, 1, 0) * e(i, 2, 2), nz = e(i, 1, 0) * e(i, 2, 1) - e(i, 1, 1) * e(i, 2, 0);
        if (nx * nx + ny * ny + nz * nz < 1e-14) continue;                     // 縮成一點的三角形不用畫
        let fc = null; const a = i + (flip ? 2 : 1), b = i + (flip ? 1 : 2);
        if (o.face) {
          const k = i * 3; for (const [t, s] of [[_v, P], [_n, N]]) t.set((s[k] + s[k + 3] + s[k + 6]) / 3, (s[k + 1] + s[k + 4] + s[k + 7]) / 3, (s[k + 2] + s[k + 5] + s[k + 8]) / 3);
          fc = paint(Q ? [(Q[i * 2] + Q[i * 2 + 2] + Q[i * 2 + 4]) / 3, (Q[i * 2 + 1] + Q[i * 2 + 3] + Q[i * 2 + 5]) / 3] : [0, 0]).clone();
        }
        put(i, 1, fc); put(a, 1, fc); put(b, 1, fc);
        if (o.two) { put(i, -1, fc); put(b, -1, fc); put(a, -1, fc); }
      }
      return this;
    }

    done() {
      const g = new T.BufferGeometry();
      for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2], ['fx', this.f, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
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
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g = g.toNonIndexed(); g.computeVertexNormals(); smooth(g); return g;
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
