'use strict';
/* 美術基礎：著色器共用變數、雜訊貼圖、共用材質。所有素材都是程式現場畫出來的。 */
(() => {
  const T = THREE;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* 全部著色器共用的變數：換海域時只要改這裡 */
  const U = G.U = {
    uTime: { value: 0 }, uNoise: { value: null },
    uDeep: { value: new T.Color() }, uMid: { value: new T.Color() }, uTop: { value: new T.Color() },
    uSkyA: { value: new T.Color() }, uSkyB: { value: new T.Color() }, uSun: { value: new T.Color() },
    uSunDir: { value: new T.Vector3(.32, .86, .4).normalize() },
    uFogC: { value: new T.Color() }, uFogD: { value: .008 },
    uGlow: { value: .2 }, uCau: { value: 1 }, uStars: { value: 0 }, uLit: { value: 1 },
  };

  /* ───────── 雜訊貼圖：R、G 是雲霧狀雜訊，B 是泡沫顆粒，A 是水底光網 ───────── */
  function noiseTexture(N = 256) {
    const R = G.rng(77), data = new Uint8Array(N * N * 4);
    const lattice = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return a; };
    // 一整張疊五層雜訊。每一欄、每一列的格子編號和內插比例只算一次；x、y 為 0..1，邊界會接起來
    const fbm = () => {
      const out = new Float64Array(N * N), L = [4, 8, 16, 32, 64].map(n => [lattice(n), n]), I = new Int32Array(N), J = new Int32Array(N), F = new Float64Array(N); let w = .5;
      for (const [a, n] of L) {
        for (let i = 0; i < N; i++) { const x = i / N * n, k = Math.floor(x), f = x - k; I[i] = k % n; J[i] = (k + 1) % n; F[i] = f * f * (3 - 2 * f); }
        for (let j = 0; j < N; j++) { const p = I[j] * n, q = J[j] * n, fy = F[j], o = j * N; for (let i = 0; i < N; i++) { const u = I[i], v = J[i], fx = F[i]; out[o + i] += ((a[p + u] * (1 - fx) + a[p + v] * fx) * (1 - fy) + (a[q + u] * (1 - fx) + a[q + v] * fx) * fy) * w; } }
        w *= .5;
      }
      for (let i = 0; i < out.length; i++) out[i] /= .97; return out;
    };
    const f1 = fbm(), f2 = fbm(), wx = fbm(), wy = fbm();
    const cells = n => { const p = new Float32Array(n * n * 2); for (let i = 0; i < p.length; i++) p[i] = R(); return p; };
    let d1 = 9, d2 = 9;                                   // 最近與次近的距離（平方），寫在外面就不用每點回傳一個陣列
    const worley = (p, n, x, y) => {
      x *= n; y *= n; const xi = Math.floor(x), yi = Math.floor(y); d1 = d2 = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const k = (((yi + j) % n + n) % n * n + ((xi + i) % n + n) % n) * 2;
        const dx = xi + i + p[k] - x, dy = yi + j + p[k + 1] - y, d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
    };
    const c1 = cells(14), c2 = cells(6);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i / N, y = j / N, q = j * N + i, k = q * 4;
      data[k] = clamp((f1[q] - .5) * 1.7 + .5, 0, 1) * 255;
      data[k + 1] = clamp((f2[q] - .5) * 1.7 + .5, 0, 1) * 255;
      worley(c1, 14, x, y); data[k + 2] = clamp(1 - Math.sqrt(d1) * 1.15, 0, 1) * 255;
      worley(c2, 6, x + (wx[q] - .5) * .16, y + (wy[q] - .5) * .16);
      data[k + 3] = Math.pow(1 - clamp((Math.sqrt(d2) - Math.sqrt(d1)) * 1.55, 0, 1), 3.2) * 255;
    }
    const t = new T.DataTexture(data, N, N, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  }

  function canvas(w, h, draw, o = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    if (!o.data) t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  /* ───────── 共用材質：three 的標準材質，再加上光網、邊緣光、發光與擺動 ─────────
     頂點屬性 fx = (自發光, 光澤, 擺動) */
  function patch(m, o = {}) {
    const uMat = { value: new T.Vector3(o.cau ?? 1.1, o.rim ?? .55, o.plain ? 1 : 0) };                 // 光網、邊緣光的強度、要不要忽略頂點色，都用變數傳，不同材質就能共用同一支著色器
    m.onBeforeCompile = sh => {
      sh.uniforms.uMat = uMat;
      for (const k of ['uTime', 'uNoise', 'uCau', 'uGlow', 'uSun', 'uTop', 'uLit']) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 fx; varying vec3 vFx; varying vec3 vWP; uniform float uTime; uniform vec3 uMat;`)
        .replace('#include <color_vertex>', `vColor = mix(color, vec3(1.), uMat.z);
          #ifdef USE_INSTANCING_COLOR
            vColor *= instanceColor;
          #endif`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vFx = fx;
          { vec3 o_ = vec3(0.);
            #ifdef USE_INSTANCING
              o_ = instanceMatrix[3].xyz;
            #endif
            float ph = o_.x*1.3 + o_.z*.7 + position.y*.9;
            transformed.x += sin(uTime*1.7 + ph)*fx.z;
            transformed.z += cos(uTime*1.3 + ph*1.2)*fx.z*.7; }`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 w_ = vec4(transformed,1.);
            #ifdef USE_INSTANCING
              w_ = instanceMatrix*w_;
            #endif
            vWP = (modelMatrix*w_).xyz; }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vFx; varying vec3 vWP; uniform sampler2D uNoise; uniform float uTime,uCau,uGlow,uLit; uniform vec3 uMat; uniform vec3 uSun,uTop;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, .13, vFx.y);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb*vFx.x*uGlow/(1.+vFx.x*uGlow*.42);`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { vec3 wn = inverseTransformDirection(normal, viewMatrix);
            vec2 cu = vWP.xz*.11 + vWP.y*vec2(.05,.03);
            float c = min(texture2D(uNoise, cu + uTime*vec2(.017,.011)).a, texture2D(uNoise, cu*1.31 - uTime*vec2(.013,.019) + .4).a);
            c = smoothstep(.05,.75,c);
            reflectedLight.directDiffuse += diffuseColor.rgb*uSun*c*uCau*clamp(wn.y*.8+.35,0.,1.)*uMat.x;
            float rim = pow(1.-clamp(dot(normal, geometryViewDir),0.,1.), 3.);
            reflectedLight.directDiffuse += (uTop*.55+diffuseColor.rgb*.5)*rim*uMat.y*clamp(wn.y*.5+.75,0.,1.); }`);
    };
    m.customProgramCacheKey = () => 'uber';
    return m;
  }
  /* 每多一種「有沒有貼圖、有沒有頂點色」的組合，手機第一次開就要多編一支很大的著色器。
     所以全部寫成同一種：沒有貼圖的給一格白色，沒有頂點色的用變數關掉；不透明的用 NoBlending，跟半透明的共用 */
  let white = null; const blank = () => { if (!white) { white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, T.RGBAFormat); white.needsUpdate = true; } return white; };
  const uber = (p = {}, o) => patch(new T.MeshStandardMaterial({ roughness: .78, metalness: 0, blending: p.transparent ? T.NormalBlending : T.NoBlending, ...p, map: p.map || blank(), vertexColors: true }), { ...o, plain: p.vertexColors === false });

  G.paint = { T, TAU, clamp, noiseTexture, canvas, patch, uber, blank };
})();
