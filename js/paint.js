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
    const value = (a, n, x, y) => {                      // x、y 為 0..1，邊界會接起來
      x *= n; y *= n;
      const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const at = (i, j) => a[((j % n + n) % n) * n + (i % n + n) % n];
      return (at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx) * (1 - fy) + (at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx) * fy;
    };
    const fbm = () => { const l = [4, 8, 16, 32, 64].map(n => [lattice(n), n]); return (x, y) => { let s = 0, w = .5; for (const [a, n] of l) { s += value(a, n, x, y) * w; w *= .5; } return s / .97; }; };
    const f1 = fbm(), f2 = fbm(), wx = fbm(), wy = fbm();
    const cells = n => { const p = new Float32Array(n * n * 2); for (let i = 0; i < p.length; i++) p[i] = R(); return p; };
    const worley = (p, n, x, y) => {
      x *= n; y *= n; const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const k = (((yi + j) % n + n) % n * n + ((xi + i) % n + n) % n) * 2;
        const dx = xi + i + p[k] - x, dy = yi + j + p[k + 1] - y, d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      return [Math.sqrt(d1), Math.sqrt(d2)];
    };
    const c1 = cells(14), c2 = cells(6);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i / N, y = j / N, k = (j * N + i) * 4;
      data[k] = clamp((f1(x, y) - .5) * 1.7 + .5, 0, 1) * 255;
      data[k + 1] = clamp((f2(x, y) - .5) * 1.7 + .5, 0, 1) * 255;
      data[k + 2] = clamp(1 - worley(c1, 14, x, y)[0] * 1.15, 0, 1) * 255;
      const [a, b] = worley(c2, 6, x + (wx(x, y) - .5) * .16, y + (wy(x, y) - .5) * .16);
      data[k + 3] = Math.pow(1 - clamp((b - a) * 1.55, 0, 1), 3.2) * 255;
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
    const uMat = { value: new T.Vector2(o.cau ?? 1.1, o.rim ?? .55) };                 // 光網、邊緣光的強度用變數傳，不同材質就能共用同一支著色器
    m.onBeforeCompile = sh => {
      sh.uniforms.uMat = uMat;
      for (const k of ['uTime', 'uNoise', 'uCau', 'uGlow', 'uSun', 'uTop', 'uLit']) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 fx; varying vec3 vFx; varying vec3 vWP; uniform float uTime;`)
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
          varying vec3 vFx; varying vec3 vWP; uniform sampler2D uNoise; uniform float uTime,uCau,uGlow,uLit; uniform vec2 uMat; uniform vec3 uSun,uTop;`)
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
  const uber = (p = {}, o) => patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0, ...p }), o);

  G.paint = { T, TAU, clamp, noiseTexture, canvas, patch, uber };
})();
