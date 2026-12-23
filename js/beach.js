'use strict';
/* 上岸之後的兩個區：金沙灘、夕陽碼頭。
   做法：天空、海平面跟著鏡頭走（世界方向固定）；沙地則是每段路各鋪一大塊，
   高低用世界座標算，前後兩段互相疊到也只看得到比較高的那一塊，不會閃也不會露洞。 */
(() => {
  const { T, TAU, clamp, canvas, uber } = G.paint, P = G.paint, M = G.models, U = G.U, C = G.CFG, W = C.W, L_ = G.LAND = {};
  const V = (x, y, z) => new T.Vector3(x, y, z), C3 = h => new T.Color(h), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = V(0, 0, 0), _s = V(0, 0, 0);
  const place = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new T.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? _s.set(...s) : _s.setScalar(s));
  const isLand = z => !!G.ZONES[z].land, SEA = -.8;                                   // 海平面比路低一點，路才像架在沙灘上

  // 只有岸上用的變數：uLand 0→1 是上岸的程度，uDusk 是夕陽的程度，uSunV 是天上看得到的太陽（打光的角度另外算，影子才不會太長）
  const X = L_.uniforms = { uLand: { value: 0 }, uDusk: { value: 0 }, uSunV: { value: V(.32, .5, -.8).normalize() }, uPx: { value: 800 }, uParty: { value: 0 }, uFlock: { value: V(0, -1, 9) } };   // uParty：狂潮、騎鯨魚、過關時煙火放得更多；uFlock：上岸那一刻飛過頭頂的海鷗（前進方向 x、z，進度）
  const SUN = { sea: V(.32, .86, .4).normalize(), beach: V(-.42, .84, -.34).normalize(), dusk: V(.36, .46, -.81).normalize() }, VIS = { beach: V(-.42, .46, -.78).normalize(), dusk: V(.30, .105, -.95).normalize() };

  /* ───────── 著色器 ───────── */
  const HEAD = /* glsl */`
    uniform float uTime, uFogD, uGlow, uStars, uLand, uDusk; uniform sampler2D uNoise;
    uniform vec3 uDeep, uMid, uTop, uSkyA, uSkyB, uSun, uSunDir, uSunV, uFogC;
  `, SEAFN = /* glsl */`
    float fogL(float d){ return 1. - exp(-uFogD*uFogD*d*d); }
    vec3 farSea(){ return mix(mix(uDeep,uMid,mix(.30,.55,uDusk))*(.75+.25*uLand), mix(uFogC,uSkyB,.4), mix(.24,.46,uDusk)); }
    // 海面：sh 是有多淺（0 深海 → 1 岸邊）。雜訊的頻率都是 .0011 的倍數，世界搬回原點時接得起來
    vec3 seaCol(vec3 w, vec3 cam, float sh){
      vec2 p=w.xz; vec3 V=cam-w; float d=length(V), t=uTime; V/=d; float lod=smoothstep(130.,12.,d);
      vec4 a=texture2D(uNoise, p*.0143+t*vec2(.0021,.0034)), b=texture2D(uNoise, p*vec2(.0550,.0770)-t*vec2(.006,.009));
      #ifdef LOW
        vec4 e=a.gbra;
      #else
        vec4 e=texture2D(uNoise, p*vec2(.198,.231)+t*vec2(.017,.021));
      #endif
      vec2 g=(a.rg-.5)*.25+(b.rg-.5)*.42*mix(.35,1.,lod)+(e.rg-.5)*.34*lod;
      g*=1.-.45*uDusk; vec3 N=normalize(vec3(g.x,1.,g.y)); float fr=pow(1.-clamp(dot(N,V),0.,1.),4.);
      vec3 c=mix(uDeep, uMid, .42+.24*smoothstep(.2,.85,a.r*.75+b.g*.25));                // 深淺慢慢變，一塊一塊的反差不能太大
      c=mix(c, mix(uMid,uTop,.78), sh);
      c*=.91+.19*smoothstep(.30,.75,b.r*.5+e.g*.5);
      vec3 R=reflect(-V,N); R.y=abs(R.y);
      c=mix(c, mix(uSkyB,uSkyA,smoothstep(-.05,1.1,R.y)*mix(.8,.55,uDusk)), fr*mix(.50,.66,uDusk));
      // 波光：太陽那個方向碎成一片亮點
      float s=max(dot(R,uSunV),0.), tw=smoothstep(.60,.86,e.b*.55+b.b*.55);
      c+=uSun*(pow(s,42.)*mix(.30,.75,uDusk)+pow(s,14.)*tw*mix(.9,1.5,uDusk));
      return mix(c, farSea(), smoothstep(45.,260.,d)*.94);
    }
    vec3 foamL(){ return mix(vec3(1.), uSun, .18+.35*uDusk)*(.62+.42*min(1.,dot(uSun,vec3(.4)))); }
  `, OUT = /* glsl */`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  `;
  const shader = (vs, fs, o = {}) => { const { uniforms, ...r } = o; return new T.ShaderMaterial({ uniforms: { ...U, ...X, ...uniforms }, vertexShader: HEAD + vs, fragmentShader: HEAD + SEAFN + fs, ...r }); };
  // 天空那一層：不管多遠都貼在最後面
  const FAR = 'vec4 q_=projectionMatrix*mat4(mat3(viewMatrix))*vec4(p,1.); gl_Position=q_.xyww;';

  function materials(low) {
    const m = {}, defines = low ? { LOW: 1 } : {};
    m.sea = shader('varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      `varying vec3 vW; void main(){ gl_FragColor=vec4(seaCol(vW,cameraPosition,0.),1.); ${OUT} }`, { defines });

    /* 天空：漸層、積雲（畫好的貼圖，R 亮度、G 濃度）、太陽；夕陽時是一顆大大的落日 */
    m.sky = shader(`varying vec3 vP; void main(){ vec3 p=position; vP=p; ${FAR} }`, /* glsl */`
      varying vec3 vP; uniform sampler2D uCloud;
      void main(){
        vec3 d=normalize(vP); float h=d.y, s=max(dot(d,uSunV),0.), t=uTime;
        vec3 c=mix(uSkyB, uSkyA, pow(smoothstep(-.01,.58,h),.62));
        vec3 warm=mix(vec3(1.,.96,.80), vec3(1.25,.62,.26), uDusk);
        c=mix(c, mix(uSkyB*1.08,vec3(1.15,.52,.20),uDusk), pow(s,5.)*mix(.18,.62,uDusk)*smoothstep(.75,.0,h));
        // 星星只在夕陽另一側的高處
        if(uStars>.02){ vec2 sp=d.xz/(d.y+.25)*44., g=floor(sp); float r=fract(sin(dot(g,vec2(12.99,78.23)))*43758.5), r2=fract(r*91.7), rs=.10+.24*r2*r2;
          c+=uStars*step(.90,r)*smoothstep(rs,rs*.15,length(fract(sp)-.5-(vec2(r2,fract(r*37.))-.5)*.4))*(.55+.45*sin(t*1.6+r*300.))*(.5+1.4*r2)*smoothstep(.22,.6,h)*(1.-pow(s,3.))*vec3(1.,.95,1.1); }
        float ds=acos(clamp(dot(d,uSunV),-1.,1.)), R=mix(.050,.105,uDusk);
        vec3 disc=mix(vec3(3.4,3.1,2.5), mix(vec3(1.35,.30,.07),vec3(1.9,.98,.26),smoothstep(-.10,.09,h-uSunV.y)), uDusk);
        c+=warm*(exp(-ds*ds*mix(90.,22.,uDusk))*mix(.55,.30,uDusk)); c=mix(c, disc, smoothstep(R,R*.93,ds));
        // 積雲：兩層，遠的低、近的高，慢慢飄
        float u=atan(d.x,d.z)*.15915+.5; vec3 lit=mix(vec3(1.10,1.09,1.05), vec3(1.34,.80,.62), uDusk), sh=mix(mix(uSkyB,uSkyA,.42)*.98, mix(uSkyA,vec3(.80,.42,.52),.45), uDusk);
        for(int i=0;i<2;i++){ float q=float(i); vec2 uv=vec2(fract(u*(1.+q)+q*.37+t*(.00035+.0005*q)), (h+.004-q*.015)/(.40+.16*q)); if(uv.y<0.||uv.y>1.) continue;
          vec4 k=texture2D(uCloud,uv); float a=k.g*mix(1.,.55,q); vec3 cl=mix(sh,lit,clamp(k.r+pow(s,6.)*.35,0.,1.)); cl=mix(cl, mix(uSkyB,uFogC,.5), smoothstep(.12,.0,h)*.30); c=mix(c,cl,a*mix(.96,.80,uDusk)); }
        c=mix(c, mix(uFogC,uSkyB,.4), smoothstep(.075,.0,h)*.55);
        c=mix(farSea(), c, smoothstep(-.0025,.0015,h));
        gl_FragColor=vec4(c,uLand);
        ${OUT}
      }`, { side: T.BackSide, depthWrite: false, transparent: true, uniforms: { uCloud: { value: cloudTexture(low) } } });

    /* 海平線上的小島、燈塔、帆船：畫在天空那一層，靠鏡頭再近也追不到 */
    m.far = shader(`attribute vec3 color, fx; varying vec3 vC; varying float vK; void main(){ vec3 p=position; p.y+=fx.z*sin(uTime*.9+position.x)*.35; float l=.55+.55*clamp(dot(normalize(normal),uSunV)*.5+.5,0.,1.); vC=color*l*(uSun*.42+uSkyB*.42)+color*fx.x*uGlow; vK=clamp(p.y/22.,0.,1.); ${FAR} }`,
      `varying vec3 vC; varying float vK; void main(){ gl_FragColor=vec4(mix(vC, mix(uFogC,uSkyB,.4), mix(.66,.42,vK)), uLand); ${OUT} }`, { side: T.DoubleSide, depthWrite: true, transparent: true });

    /* 沙地＋淺灘：同一張網格，aS.x 是離岸線幾公尺（正的在岸上），負的就畫成海水 */
    const sand = L_.w.mats.sand, g = m.ground = uber({ vertexColors: false, map: sand.map, roughness: .96, color: '#fffaf0', envMapIntensity: .55, fog: false }, { rim: .10, cau: 0 }), old = g.onBeforeCompile;
    g.onBeforeCompile = sh => {
      old(sh); for (const k of ['uFogD', 'uFogC', 'uDeep', 'uMid', 'uSkyA', 'uSkyB', 'uStars', 'uSunDir']) sh.uniforms[k] = U[k]; Object.assign(sh.uniforms, X); if (low) sh.fragmentShader = '#define LOW\n' + sh.fragmentShader;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; varying vec4 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vS; float gE, gWet, gN;`)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\nuniform float uFogD, uStars, uLand, uDusk; uniform vec3 uDeep, uMid, uSkyA, uSkyB, uSunDir, uSunV, uFogC;\n${SEAFN}`)
        .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
          { vec2 p=vWP.xz; vec4 a=texture2D(uNoise,p*.0121), b=texture2D(uNoise,p*.0594+.3);
            float rr=length(vS.yz); if(rr<5.98+(b.r-.5)*.7) discard;                      // 轉角的瓷盤露出來，邊緣被沙蓋住一點
            gN=b.g; float far=smoothstep(14.,60.,vViewPosition.z);
            diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.80,.62,.36), far*.75);           // 遠處不要看到重複的沙紋
            diffuseColor.rgb*=mix(vec3(.98,.95,.90), vec3(1.16,1.13,1.08), a.r)*(.92+.17*b.g);
            diffuseColor.rgb*=.86+.14*vS.w;
            gE=vS.x + sin(uTime*.85+a.g*19.+p.x*.02)*.75 + (b.r-.5)*2.4;                  // 浪一來一回，岸線跟著進退
            gWet=smoothstep(3.6,.3,gE)*step(-1.,-vS.x+90.);
            diffuseColor.rgb=mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.60,.55,.52), gWet*.85); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,gWet);')
        .replace('#include <opaque_fragment>', /* glsl */`
          { float dv=vViewPosition.z;
            if(gE<.6){ vec2 p=vWP.xz; float dd=max(-gE,0.), t=uTime;
              vec4 n1=texture2D(uNoise, p*.0253+t*vec2(.002,.003)), n2=texture2D(uNoise, p*.143-t*vec2(.012,.009));
              float sh=exp(-dd*.105)*smoothstep(24.,13.,dd); vec3 sea=seaCol(vWP,cameraPosition,sh);
              sea=mix(outgoingLight*mix(vec3(1.),uTop,.55)*1.12, sea, smoothstep(-.1,3.4,dd)*.78+.20);      // 岸邊透得到底下的沙
              // 一道道往岸上推的白浪：前緣利落，後面拖著碎沫
              float ph=dd/6.2+t*.155+n1.g*1.9, f=fract(ph), on=smoothstep(.4,1.8,dd)*smoothstep(19.,8.,dd)*smoothstep(.20,.42,n1.r+.10);
              float cr=smoothstep(.0,.03,f)*exp(-f*3.6), lace=smoothstep(.34,.66,n2.b*.62+n2.r*.45);
              sea+=uTop*.16*smoothstep(.74,.99,f)*on;
              float foam=clamp(cr*2.3*on*(.42+.75*lace)-.08,0.,1.);
              float edge=smoothstep(.0,.05,dd)*exp(-dd*.95)*(.60+.75*lace); foam=max(foam, clamp(edge*1.5,0.,1.));
              foam=max(foam, smoothstep(.62,.78,n2.b*.55+n2.g*.5)*exp(-dd*.42)*.55);
              sea=mix(sea, foamL(), foam*.95);
              outgoingLight=mix(outgoingLight, sea, smoothstep(.05,-.12,gE));
              outgoingLight=mix(outgoingLight, foamL(), smoothstep(.10,.0,abs(gE-.42-.25*n2.r))*.38*lace);    // 退下去的那一道殘沫
            }
            outgoingLight=mix(outgoingLight, mix(uFogC,uSkyB,.25), fogL(dv)*mix(1.,.0,smoothstep(.6,-3.,gE))); }
          #include <opaque_fragment>`);
    };
    g.customProgramCacheKey = () => 'uber-land' + (low ? 'L' : '');

    /* 路面：原來的瓷磚曬得更亮，風把沙吹上來，蓋住一塊一塊的；車道線的地方少蓋一點 */
    const drift = (mt, col, amt) => { const o = mt.onBeforeCompile, uSand = { value: new T.Vector4(...col, amt) }; mt.onBeforeCompile = sh => { o(sh); sh.uniforms.uSand = uSand; sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform vec4 uSand;').replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
        { vec2 p=vWP.xz; float x=vMapUv.x, gr=texture2D(uNoise,p*1.21).b, n=texture2D(uNoise,p*.0385).r*.62+texture2D(uNoise,p*.121+.2).g*.30+gr*.08, e=smoothstep(.16,.02,min(x,1.-x));
          float ln=min(abs(x-.35),abs(x-.65)), q=n+e*.28-.035, lk=mix(.06,1.,smoothstep(.016,.034,ln)); diffuseColor.rgb*=1.-.22*smoothstep(.60,.655,q)*lk; float k=smoothstep(.645,.675,q)*lk; diffuseColor.rgb=mix(diffuseColor.rgb, uSand.rgb*(.86+.30*gr), k*uSand.a); }      // 沙的邊緣先暗一圈，看起來有厚度`); }; mt.customProgramCacheKey = () => 'uber-road'; return mt; };
    const road = L_.w.mats.road;
    m.road = { beach: drift(uber({ vertexColors: false, map: road.map, roughnessMap: road.roughnessMap, roughness: 1, color: '#f2ebdf', envMapIntensity: .6 }, { rim: .1, cau: 0 }), [.80, .64, .40], .96),
      dusk: drift(uber({ vertexColors: false, map: plankTexture(low ? 512 : 1024), roughnessMap: P.blank(), roughness: .72, color: '#ffffff', envMapIntensity: .6 }, { rim: .12, cau: 0 }), [.72, .52, .34], .80) };      // 給一格白的粗糙度貼圖，兩種路面就能共用著色器

    // 分開的海水兩側：跟海底的水牆同一套，但一定不透明（後面沒有深海背景）
    const wall = m.wall = L_.w.sea.wall.clone(); Object.assign(wall.uniforms, U, { uSolid: { value: 1 } });
    m.bank = shader('varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', `varying vec3 vW; void main(){ gl_FragColor=vec4(seaCol(vW,cameraPosition,.35),1.); ${OUT} }`, { side: T.DoubleSide, defines });
    return m;
  }

  /* 積雲長條圖：一團團圓球堆起來，上面亮、底下暗。左右接得起來 */
  function cloudTexture(low) {
    const w = low ? 1024 : 2048, h = w / 4, R = G.rng(41), out = new Uint16Array(w * h), one = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }, g = one(), a = one();
    g.fillStyle = '#888'; g.fillRect(0, 0, w, h);
    const puff = (x, y, r, k) => { for (const o of [0, -w, w]) { if (x + o + r < 0 || x + o - r > w) continue;
      let q = a.createRadialGradient(x + o, y, r * .55, x + o, y, r); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); a.fillStyle = q; a.beginPath(); a.arc(x + o, y, r, 0, TAU); a.fill();
      const l = c => { const v = Math.round(clamp(k + c, 0, 1) * 255); return `rgb(${v},${v},${v})`; }; q = g.createRadialGradient(x + o - r * .28, y - r * .42, r * .05, x + o, y, r); q.addColorStop(0, l(.26)); q.addColorStop(.55, l(.05)); q.addColorStop(1, l(-.16).replace('rgb', 'rgba').replace(')', ',0)')); g.fillStyle = q; g.beginPath(); g.arc(x + o, y, r, 0, TAU); g.fill(); } };
    const cloud = (cx, base, wd, ht) => { // 底部平、上面一團比一團小
      const n = 14 + wd / h * 26 | 0, list = [];
      for (let i = 0; i < n; i++) { const u = (R() * 2 - 1), top = Math.pow(1 - u * u, .8) * (.45 + .55 * Math.abs(Math.sin(u * 4.1 + cx))), v = R(), r = ht * (.18 + .20 * R()) * (.6 + .5 * (1 - Math.abs(u))); list.push([cx + u * wd / 2, base - v * top * ht, r, .42 + .56 * v * top + .05 * R()]); }
      list.sort((p, q) => q[1] - p[1]).reverse(); for (const [x, y, r, k] of list) puff(x, y, r, k);
    };
    for (let i = 0; i < 9; i++) cloud((i + .2 + R() * .6) * w / 9, h * (.93 - R() * .10), w * (.055 + R() * .09), h * (.13 + R() * .22));     // 海平線上一排
    for (let i = 0; i < 6; i++) cloud((i + R()) * w / 6, h * (.56 - R() * .30), w * (.04 + R() * .05), h * (.07 + R() * .08));
    // 只用到兩個通道（亮度、遮罩），存成 RG：上傳和佔的顯示記憶體都少一半
    const C32 = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer), A32 = new Uint32Array(a.getImageData(0, 0, w, h).data.buffer);
    for (let y = 0; y < h; y++) for (let x = 0, s = y * w, d = (h - 1 - y) * w; x < w; x++, s++, d++) out[d] = C32[s] & 255 | A32[s] >>> 24 << 8;
    const t = new T.DataTexture(new Uint8Array(out.buffer), w, h, T.RGFormat); t.wrapS = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
  }

  /* 碼頭的木棧板：一塊塊橫放，車道線是白漆，跟瓷磚路一樣 8 × 7.2 公尺一張 */
  function plankTexture(S) {
    return canvas(S, S, g => {
      const R = G.rng(17), px = S / 8, py = S / 7.2, n = 16, hh = S / n;
      for (let i = 0; i < n; i++) {
        let x = -R() * 2 * px; while (x < S) {
          const w = (1.6 + R() * 2.2) * px, h = 27 + R() * 8, s = 38 + R() * 14, l = 60 + R() * 12; g.fillStyle = `hsl(${h},${s}%,${l}%)`; g.fillRect(x, i * hh, w, hh);
          for (let k = 0; k < 7; k++) { g.strokeStyle = `rgba(${R() < .5 ? '96,56,26' : '255,232,190'},${.10 + R() * .14})`; g.lineWidth = 1 + R() * S / 500; g.beginPath(); const y = (i + .1 + R() * .8) * hh; for (let q = 0; q <= 8; q++) g.lineTo(x + w * q / 8, y + Math.sin(q * 1.3 + k * 2 + i) * hh * .07); g.stroke(); }
          g.fillStyle = 'rgba(60,32,16,.55)'; g.fillRect(x - S / 700, i * hh, S / 350, hh); g.fillStyle = 'rgba(70,44,28,.75)'; for (const q of [.22, .78]) for (const e of [.10, w / px - .10]) { g.beginPath(); g.arc(x + e * px, (i + q) * hh, px * .028, 0, TAU); g.fill(); }
          x += w;
        }
        g.fillStyle = 'rgba(48,24,14,.62)'; g.fillRect(0, i * hh - S / 512, S, S / 256); g.fillStyle = 'rgba(255,236,200,.28)'; g.fillRect(0, i * hh + S / 300, S, S / 420);
      }
      // 白漆圖案：燈籠、魚、浪，每條車道輪流
      const ink = 'rgba(255,246,224,.55)'; g.lineCap = g.lineJoin = 'round';
      for (let lane = 0; lane < 3; lane++) for (let b = 0; b < 3; b++) { const k = (lane + b * 2) % 3; if (k === 1) continue; g.save(); g.translate((.4 + lane * 2.4 + 1.2) * px, (b * 2.4 + 1.2) * py); g.scale(px, py); g.strokeStyle = ink; g.lineWidth = .06;
        if (k === 0) { for (const q of [.86, .70]) { g.beginPath(); g.arc(0, 0, q, 0, TAU); g.stroke(); } for (let j = 0; j < 3; j++) for (const q of [.34, .20]) { g.beginPath(); g.arc((j - 1) * .40, .24, q * .62, Math.PI, TAU); g.stroke(); } g.beginPath(); g.arc(0, -.22, .15, 0, TAU); g.stroke(); }
        else { g.beginPath(); g.moveTo(-.55, 0); g.quadraticCurveTo(0, -.42, .5, 0); g.quadraticCurveTo(0, .42, -.55, 0); g.moveTo(-.5, 0); g.lineTo(-.82, -.26); g.lineTo(-.82, .26); g.closePath(); g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(.24, -.05, .05, 0, TAU); g.fill(); }
        g.restore(); }
      // 車道線與兩側的邊條：深藍底、奶油色點，跟瓷磚路同一套記號
      for (const x of [.4, 2.8, 5.2, 7.6]) { g.fillStyle = 'rgba(24,58,104,.92)'; g.fillRect((x - .085) * px, 0, .17 * px, S); g.fillStyle = '#fff3d6'; for (let y = 0; y < 36; y++) { g.beginPath(); g.arc(x * px, (y + .5) * S / 36, px * .036, 0, TAU); g.fill(); } }
      for (const [a, b] of [[0, .33], [7.67, 8]]) { g.fillStyle = '#1d4a7c'; g.fillRect(a * px, 0, (b - a) * px, S); }
    });
  }

  /* ───────── 地形：一段路自己的沙地 ─────────
     sd 是離岸線幾公尺，y 是高度。x 橫向、s 前進，跟 track.js 同一套座標；起伏用世界座標算，兩段接得起來 */
  const wob = (x, z) => Math.sin(x * .043 + z * .021 + 1.3) * .5 + Math.sin(z * .061 - x * .017) * .35 + Math.sin(x * .11 + z * .09 + 2) * .15;
  const dune = (x, z) => 1.15 * (.5 + .5 * Math.sin(x * .13 + z * .05 + 1.5 * Math.sin(z * .07 + 1))) + .75 * (.5 + .5 * Math.sin(z * .19 - x * .07)) + .12 * Math.sin(x * .53 + z * .37);
  function terrain(view) {
    const { seg, w, first } = view, L = seg.len, dirs = seg.exits.map(e => e.dir), S = seg.inDir ? -seg.inDir : -dirs[0];   // S：海在哪一側（轉角的外側）
    const prev = [...w.views.values()].map(v => v.seg).find(q => q.exits.some(e => e.seg === seg)) || null;
    const from = first ? (G.ZONES[seg.zone].id === 'beach' ? 31 : 4) : prev && !isLand(prev.zone) ? 31 : null, to = seg.exits.some(e => e.seg && !isLand(e.seg.zone)) ? L - 36 : null;   // from：從海裡上岸，岸線橫過路面的位置
    const pits = seg.gaps.filter(g => g.full), pools = [];
    for (const o of seg.obs) if (o.type === 'flyfish') for (const sd of [-1, 1]) pools.push([sd * 8.3, (o.s0 + o.s1) / 2]);       // 飛魚從路邊的潮池跳出來
    const sd = (x, s) => {
      const X = seg.wx(x, s), Z = seg.wz(x, s), ax = Math.abs(x), n = wob(X, Z), over = Math.max(s - L, first ? 0 : -s - 2, 0);
      let ws = x * S > 0 ? 13 + 3.2 * n : 44 + 9 * n; if (dirs.some(d => d * x > 0)) ws = lerp(ws, Math.min(ws, 25), smooth(L - 60, L - 24, s));
      const wo = 15 + 2 * n, u = ax / ws, v = over / wo, r = Math.hypot(u, v), we = r > 1e-4 ? (u * u * ws + v * v * wo) / (r * r) : ws; let d = (1 - r) * we;
      const cut = q => { q += -4 * wob(X * 1.7, Z * 1.7) - Math.max(0, ax - 8) * (x * S > 0 ? .5 : .22); d = Math.max(Math.min(d, q), Math.min(8.6 - ax + n, q + 30)); };
      if (from !== null) cut(s - from); if (to !== null) cut(to - s); return d;
    };
    const near = (x, s) => { let c = 99; for (const d of dirs) if (x * d > 0) c = Math.min(c, Math.abs(s - L)); if (!first && x * seg.inDir > 0) c = Math.min(c, Math.abs(s)); return c; };   // 離前後段的路面多近
    const y = (x, s, d = sd(x, s)) => {
      if (d <= 0) return SEA - Math.min(.3, -d * .014);
      const X = seg.wx(x, s), Z = seg.wz(x, s), ax = Math.abs(x), q = Math.max(ax, s - L, first ? 0 : -s), rc = Math.hypot(x, s - L), k = smooth(6, 10, rc) * (first ? 1 : smooth(6, 10, Math.hypot(x, s)));
      let h = SEA * (1 - smooth(0, 6, d)) - .03 * (1 - smooth(3.95, 4.7, ax)) + .05 * (1 - k);
      h += smooth(4.1, 6.3, q) * k * smooth(1.5, 6, d) * (.24 + .16 * M.lump(X * .33, 1, Z * .33));
      h += smooth(8, 20, d) * smooth(8.5, 19, q) * (dune(X, Z) + 1.3 * smooth(24, 42, q));
      h = Math.min(h, .05 + .15 * Math.max(0, near(x, s) - W));                          // 前後段的路旁邊要壓低，不能擋住別人的路
      for (const g of pits) { const e = Math.hypot(Math.max(0, g.s0 - s, s - g.s1), Math.max(0, ax - 6.7)); if (e < 2.6) h = lerp(.012, h, smooth(0, 2.6, e)); }
      for (const [px, ps] of pools) { const e = Math.hypot((x - px) / 1.5, (s - ps) / 1.9); if (e < 1.7) h = lerp(.06, h, smooth(1, 1.7, e)); }
      return h;
    };
    const wet = (x, s, d) => { for (const [px, ps] of pools) d = Math.min(d, (Math.hypot((x - px) / 1.5, (s - ps) / 1.9) - 1) * 1.7); return d; };
    return { S, sd, y, wet, near, pits, pools, from, to, prev, dirs, L };
  }

  function groundMesh(view, t) {
    const { seg, first, w } = view, { L, S, pits, pools } = t, low = w.opt.low;
    const sea = [6.2, 6.7, 7.6, 8.8, 10, 11.5, 13, 14.5, 16.5, 19, 23, 28, 36], land = [6.2, 6.7, 7.6, 9, 11, 13.5, 16.5, 20, 24, 29, 35, 41, 48, 56, 70], edge = [3.95, 4.4, 5, 5.6];
    const side = sd => [...edge, ...(sd === S ? sea : land)].map(x => x * sd), xs = [...side(-1), 0, ...side(1)].sort((a, b) => a - b);
    const a = first ? -60 : -24, b = L + 38, marks = new Set([a, b, -W, W, L - W, L + W]); for (const g of pits) for (const s of [g.s0 - 1.2, g.s0, g.s1, g.s1 + 1.2]) marks.add(s); for (const [, s] of pools) for (const q of [-2.8, -1.7, 0, 1.7, 2.8]) marks.add(s + q);
    const M_ = [...marks].filter(s => s >= a && s <= b).sort((p, q) => p - q), ss = []; M_.forEach((s, i) => { if (i && s - ss[ss.length - 1] < .15 && ![-W, W, L - W, L + W].includes(s) && !pits.some(g => g.s0 === s || g.s1 === s)) return; const e = M_[i + 1]; ss.push(s); if (e !== undefined) { const n = Math.ceil((e - s) / (low ? 3.2 : 2.2)); for (let j = 1; j < n; j++) ss.push(s + (e - s) * j / n); } });
    const nx = xs.length, ns = ss.length, nn = nx * ns, H = new Float32Array(nn), D = new Float32Array(nn), pos = new Float32Array(nn * 3), nor = new Float32Array(nn * 3), uv = new Float32Array(nn * 2), aS = new Float32Array(nn * 4), idx = [], plug = [];
    for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, d = t.sd(xs[i], ss[j]); D[k] = d; H[k] = t.y(xs[i], ss[j], d); }
    for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = xs[i], s = ss[j], i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(ns - 1, j + 1), a = H[j * nx + i1], b = H[j * nx + i0], c = H[j1 * nx + i], d = H[j0 * nx + i];
      const gx = (a - b) / (xs[i1] - xs[i0]), gs = (c - d) / (ss[j1] - ss[j0]), l = Math.sqrt(gx * gx + 1 + gs * gs), hol = (a + b + c + d) / 4 - H[k], p = k * 3, q = k * 4;
      pos[p] = x; pos[p + 1] = H[k]; pos[p + 2] = -s; nor[p] = -gx / l; nor[p + 1] = 1 / l; nor[p + 2] = gs / l; uv[k * 2] = seg.wx(x, s) * .16; uv[k * 2 + 1] = seg.wz(x, s) * .16; aS[q] = pools.length ? t.wet(x, s, D[k]) : D[k]; aS[q + 1] = x; aS[q + 2] = s - L; aS[q + 3] = clamp(1 - hol * 5, 0, 1.6);
    }
    for (let j = 0; j < ns - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const x = (xs[i] + xs[i + 1]) / 2, s = (ss[j] + ss[j + 1]) / 2, ax = Math.abs(x), k = j * nx + i, q = k + nx; let list = idx;
      if (Math.max(D[k], D[k + 1], D[q], D[q + 1]) < -23) continue;                      // 夠深了，交給跟著鏡頭的海平面
      if (ax < 3.95 && s > view.s0 && s < L - W) continue;                               // 路面
      if (pits.some(g => ax < 6.7 && s > g.s0 && s < g.s1)) continue;                      // 潮溝
      if (Math.abs(s - L) < W && t.dirs.some(d => x * d > W)) continue;                    // 下一段路
      if (first ? ax < 3.95 && s < view.s0 : Math.abs(s) < W && (x * seg.inDir > -W) || s < W && ax < W) list = plug;           // 上一段路：它拆掉之後才補上
      list.push(k, k + 1, q, q, k + 1, q + 1);
    }
    const attr = [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aS', aS, 4]].map(([n, v, c]) => [n, new T.BufferAttribute(v, c)]), make = id => { const g = new T.BufferGeometry(); for (const [n, v] of attr) g.setAttribute(n, v); g.setIndex(id); g.computeBoundingSphere(); return g; };
    view.mesh(make(idx), L_.mat.ground, { recv: true, own: true });
    if (plug.length) { const m = view.mesh(make(plug), L_.mat.ground, { recv: true, own: true }), old = t.prev; if (old) view.live.push({ tick: () => { m.visible = !w.views.has(old); } }); m.visible = !old; }
  }

  /* 從海裡衝上岸：兩側的水牆一路矮下去、往外攤開；外面接一片斜斜的水面。pf(s) 是牆還剩幾成高 */
  function banks(view, a, b, pf, o = {}) {
    const { seg, w } = view, off = seg.seed % 300;
    for (const sd of [-1, 1]) {
      const lo = o.lo ? o.lo(sd) : a, hi = o.hi ? o.hi(sd) : b, g = G.sea.wallGeo(sd, lo, hi, off + sd * 50, !!(o.in0 && o.in0(sd)), !!(o.in1 && o.in1(sd)), false), A = g.attributes, Q = A.position, open = s => (1 - pf(s)) * 6.5;
      for (let i = 0; i < Q.count; i++) { const s = -Q.getZ(i), k = pf(s); Q.setX(i, Q.getX(i) + sd * open(s)); Q.setY(i, (Q.getY(i) + .35) * k - .35 - (1 - k) * .9); A.aP.setW(i, A.aP.getW(i) * k); A.aK.setX(i, A.aK.getX(i) * k); }
      const m = view.mesh(g, L_.mat.wall, { own: true, order: 2 }); view.walls.push({ m, x: sd * W, a: lo, b: hi });
      const pos = [], idx = [], N = 7, n = Math.ceil((hi - lo) / 4); for (let j = 0; j <= n; j++) { const s = lo + (hi - lo) * j / n, k = pf(s); for (let i = 0; i <= N; i++) { const u = i / N, x = W + open(s) - 1.0 * k + u * u * 52; pos.push(sd * x, SEA - .25 + (C.WALL_H * k * .90 + .1) * Math.pow(1 - u, 1.7) * (1 + .08 * Math.sin(s * .4 + i)), -s); if (i && j) { const q = j * (N + 1) + i; idx.push(q, q - 1, q - N - 1, q - N - 1, q - 1, q - N - 2); } } }
      const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeBoundingSphere(); view.mesh(h, L_.mat.bank, { own: true });
    }
  }

  L_.build = view => {
    const { seg, w } = view, t = view.land_ = terrain(view), { L } = t;
    groundMesh(view, t); view.hill = (ax, s, sd) => t.y(sd * ax, s);
    const D = 8.5, in0 = sd => !view.first && seg.inDir === sd, in1 = sd => seg.exits.length > 1 || seg.exits[0].dir === sd; void D;
    if (view.first) t.from > 10 ? banks(view, -46, 46, s => 1 - smooth(5, 42, s)) : banks(view, -46, 10, s => 1 - smooth(-12, 8, s));
    else if (t.from !== null) banks(view, W, 46, s => 1 - smooth(9, 44, s), { lo: sd => in0(sd) ? W : seg.fork ? 0 : -W - 1.6, in0 });
    if (t.to !== null) banks(view, L - 58, L, s => smooth(L - 56, L - 12, s), { hi: sd => in1(sd) ? L - W : L + W + 1.6, in1 });
    if (L_.scatter) L_.scatter(view, t);
  };

  /* ───────── 跟著鏡頭的背景 ───────── */
  // 大浪：岸上看得到兩邊，要做寬一點，往外慢慢矮下去
  function wideWave() {
    const nx = 104, ny = 90, w = 46, pos = [], aP = [], aN = [], idx = [], pts = G.sea.WAVE.pts(ny);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      const u = i / nx * 2 - 1, x = (u * .34 + u * u * u * .66) * w, a = pts[Math.max(0, j - 1)], b = pts[Math.min(ny, j + 1)], tz = b.z - a.z, ty = b.y - a.y, l = Math.hypot(tz, ty) || 1, k = lerp(1, .28, smooth(9, 44, Math.abs(x)));
      pos.push(x, pts[j].y * k, pts[j].z * lerp(1, k, .5) + smooth(8, 46, Math.abs(x)) * 7); aP.push(x, j / ny); aN.push(-ty / l, tz / l);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = i * (ny + 1) + j, b = a + ny + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new T.Float32BufferAttribute(aP, 2)); g.setAttribute('aN', new T.Float32BufferAttribute(aN, 2)); g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius += 5; return g;
  }
  // 反射用的環境：上半是天空，下半是被太陽曬亮的沙
  function bakeEnv(w) {
    const pm = new T.PMREMGenerator(w.renderer), sc = new T.Scene(), u = { a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() }, s: { value: new T.Color() }, d: { value: V(0, 1, 0) } };
    const mt = new T.ShaderMaterial({ side: T.BackSide, uniforms: u, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 v; uniform vec3 a,b,c,s,d; void main(){ vec3 n=normalize(v), k=n.y<0. ? mix(c*.55+b*.2, vec3(.72,.58,.38)*(.3+.5*s), smoothstep(0.,-.35,n.y)) : mix(b,a,pow(n.y,.7)); k+=s*pow(max(dot(n,d),0.),40.)*3.; gl_FragColor=vec4(k*.74,1.); }' });
    const ball = new T.Mesh(new T.SphereGeometry(5, 32, 20), mt); sc.add(ball);
    w.zones.forEach((z, i) => { if (!z.land) return; u.a.value.copy(z.skyA); u.b.value.copy(z.skyB); u.c.value.copy(z.mid); u.s.value.copy(z.sun); u.d.value.copy(SUN[z.id] || SUN.beach); w.envs[i] = pm.fromScene(sc, .03).texture; });
    pm.dispose(); mt.dispose(); ball.geometry.dispose();
  }

  // 材質可以先建好（好讓著色器提早送去編譯），沒有先建就在 init 補
  L_.prep = w => { if (L_.w === w) return; L_.w = w; L_.mat = materials(w.opt.low); L_.mat.pals = palFriends(); };
  L_.init = w => {
    L_.prep(w); const low = w.opt.low, m = L_.mat; L_.road = m.road; L_.sand = new T.MeshBasicMaterial({ visible: false });   // 路邊那一小條沙岸併進整片沙地，不另外畫
    bakeEnv(w); L_.waveGeo = [w.wave.geometry, wideWave()];
    const add = (g, mt, order, o = {}) => { const q = new T.Mesh(g, mt); q.frustumCulled = false; q.renderOrder = order; q.visible = false; w.scene.add(q); return Object.assign(q, o); };
    L_.sky = add(new T.SphereGeometry(50, 32, 24), m.sky, -9);
    const disc = new T.RingGeometry(.5, 312, low ? 32 : 56, 5).rotateX(-Math.PI / 2); L_.disc = add(disc, m.sea, .5);
    if (L_.backdrop) L_.backdrop(w, add);
  };

  const ease3 = (v, a, k) => v.lerp(a, k).normalize();
  L_.update = (w, dt, run, cam) => {
    const z = G.ZONES[w.goalI], on = !!z.land, k = 1 - Math.exp(-dt * 1.1), snap = L_.seen !== run; L_.seen = run;   // 換一局就直接到位，不用慢慢變
    const go = (u, v) => { u.value = snap ? v : u.value + (v - u.value) * k; }; go(X.uLand, on ? 1 : 0); go(X.uDusk, z.id === 'dusk' ? 1 : 0); if (X.uLand.value < .004) X.uLand.value = 0; if (X.uLand.value > .996) X.uLand.value = 1;
    const sun = SUN[z.id] || SUN.sea; ease3(U.uSunDir.value, sun, snap ? 1 : k); ease3(X.uSunV.value, VIS[z.id] || VIS.beach, snap ? 1 : k);
    let any = L_.force || on; for (const v of w.views.values()) if (v.land_) any = true;
    L_.disc.visible = any; L_.sky.visible = X.uLand.value > 0 || !!L_.force; w.sky.visible = X.uLand.value < 1; L_.disc.position.set(cam.position.x, SEA - .13, cam.position.z);
    // 岸上：大浪換成寬的，腳邊的碎浪也往兩旁攤開，水裡的浮游光點收起來
    w.wave.geometry = L_.waveGeo[on ? 1 : 0]; w.wash.scale.x = on ? 2.1 : 1; w.motes.visible = X.uLand.value < .5;
    if (L_.live) L_.live(w, dt, run, cam, any);
  };
  L_.warm = (w, on) => {
    L_.force = on; if (!on) { if (L_.tmp) { w.scene.remove(L_.tmp); L_.tmp = null; } L_.seen = null; return; }
    const g = L_.tmp = new T.Group(), q = new T.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), n = q.attributes.position.count; q.setAttribute('aS', new T.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 === 0 ? i - 8 : 9), 4));
    for (const m of [L_.mat.ground, L_.road.beach, L_.road.dusk, L_.mat.bank]) { const o = new T.Mesh(q, m); o.receiveShadow = true; o.position.set(0, 1, -20); g.add(o); }
    const pal = new T.Mesh(troupe([[L_.pals.crab[0], 0, 0, -18, 0, 1, .5]]), L_.mat.pals); pal.frustumCulled = false; g.add(pal);
    g.add(new T.Mesh(G.sea.wallGeo(1, 0, 8, 0, false, false, false), L_.mat.wall)); w.scene.add(g);
  };

  /* ═════════ 模型 ═════════ */
  const { Build, sweep, lathe, vessel } = P, { lump, star } = M;
  const sph = (r = 1, w = 12, h = 8) => new T.SphereGeometry(r, w, h), dome = (r = 1, w = 14, h = 4, k = .5) => new T.SphereGeometry(r, w, h, 0, TAU, 0, Math.PI * k);
  const cyl = (a, b, h, s = 10, open = false, hs = 1) => new T.CylinderGeometry(a, b, h, s, hs, open), cone = (r, h, s = 8) => new T.ConeGeometry(r, h, s), box = (x, y, z) => new T.BoxGeometry(x, y, z), disc = (r, s = 12) => new T.CircleGeometry(r, s), tor = (R, r, a = 6, b = 20) => new T.TorusGeometry(R, r, a, b);
  const mix = (a, b, t) => new T.Color().lerpColors(a, b, clamp(t, 0, 1)), one = f => { const b = new Build(); f(b); return b.done(); };
  const K = Object.fromEntries(Object.entries({ cream: '#fff1d2', white: '#ffffff', red: '#ee3f26', teal: '#12a89d', navy: '#17394a', yel: '#ffc21a', sandD: '#a06a34', sandM: '#dca45e', sandL: '#ffdf9e', wood: '#a8652f', woodD: '#5a2f14', woodL: '#e0aa66', bam: '#e3b95c', bamD: '#a5772c', dark: '#241a22' }).map(([k, v]) => [k, C3(v)]));
  const SAND = ['#c79a5c', '#f7dfae'], RED = '#ee3f26', CREAM = '#fff3dc';
  const plank = (v, n) => mix(K.wood, K.woodL, .45 + .4 * lump(v.x * 2.3, v.y * 2.3, v.z * 2.3) + n.y * .2), bamboo = v => (Math.abs((v.y * 2.1 + 40) % 1 - .5) > .46 ? K.bamD : K.bam);
  const mound = (b, x, y, z, p = [0, 0, 0], c = SAND, w = 16) => b.add(dome(1, w, 3), { p, s: [x, y, z], c });
  // 紅白斜紋橫桿：跟海底的限高門同一個記號，看到就是「要低頭」
  const cane = (b, y, L, o = {}) => { const r = o.r || .1; for (let k = 0; k < 4; k++) b.add(new T.CylinderGeometry(r, r, L, 3, Math.ceil(L * 3.4), true, k * TAU / 4, TAU / 4), { p: [0, y, o.z || 0], r: [0, 0, Math.PI / 2], c: k % 2 ? CREAM : RED, glow: .4, gloss: .3, warp: v => { const a = v.y * 2.6, x = v.x * Math.cos(a) - v.z * Math.sin(a); v.z = v.x * Math.sin(a) + v.z * Math.cos(a); v.x = x; } }); for (const s of [-1, 1]) b.add(sph(r * 1.35, 10, 7), { p: [s * L / 2, y, o.z || 0], c: RED, gloss: .4 }); };
  const cloth = (b, p, w, h, c, o = {}) => { const g = new T.PlaneGeometry(w, h, o.nx || 1, 2), A = g.attributes.position; if (o.point) for (let i = 0; i < A.count; i++) A.setX(i, A.getX(i) * (.5 + A.getY(i) / h)); g.translate(0, -h / 2, 0); b.add(g, { p, r: o.r, c, two: true, glow: o.glow ?? .15, sway: v => -v.y * (o.sway ?? .07) }); };
  // 紙燈籠
  const lantern = (b, p, s = 1, c = '#ff5a2a', n = 9) => { const a = C3(c), h = C3('#ffe2a0'); b.add(sph(.34 * s, n, n > 8 ? 6 : 4), { p, s: [1, .84, 1], c: v => mix(h, a, Math.abs(v.y) / s * 3 + .1), glow: 1.7 }); for (const q of [1, -1]) b.add(cyl(.14 * s, .14 * s, .09 * s, n > 8 ? 7 : 5, n < 9), { p: [p[0], p[1] + q * .29 * s, p[2]], c: '#4a2412' }); b.add(cyl(.012, .012, .3 * s, 3, true), { p: [p[0], p[1] + .46 * s, p[2]], c: '#4a2412' }); };
  // 分色的圓面：沙灘傘、沙灘球、遮陽棚都是一瓣一瓣的
  const wedge = (n, cs) => (v, nn, uv) => cs[(uv[0] * n | 0) % cs.length];
  // 傘面：外緣一瓣瓣垂下來。加在 b 上，o 給位置和角度
  const canopy = (b, r, cs, o) => { const g = new T.PlaneGeometry(1, 1, 16, 4), A = g.attributes.position; for (let i = 0; i < A.count; i++) { const u = A.getX(i) + .5, t = .5 - A.getY(i), a = u * TAU, q = r * t * (1 - .035 * (t > .9) * (Math.round(u * 16) & 1)); A.setXYZ(i, Math.sin(a) * q, r * (.40 * (1 - t * t * .75) - .10) - (t > .9 ? .02 * r : 0), Math.cos(a) * q); } g.computeVertexNormals();
    b.add(g, { ...o, face: true, two: true, gloss: .15, glow: .12, c: wedge(8, cs.map(C3)) }); };
  // 棕櫚葉：中間一條脈，兩邊鋸齒狀的小葉
  const frond = (b, m, len, droop, o = {}) => {
    const n = o.n || 6, p = [], uv = [], at = t => V(0, (Math.sin(t * 1.9) * .30 - t * t * droop) * len, t * len * (1 - .14 * t * droop)), wd = t => len * .27 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .88 + .10)), .6);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = at(i / n), c = at((i + 1) / n), t = (i + .8) / n, e = at(Math.min(1, t + .09)); e.x += s * wd(t); e.y -= wd(t) * .42; const q = s > 0 ? [a, c, e] : [c, a, e]; for (const k of q) { p.push(k.x, k.y, k.z); uv.push(k === e ? 1 : 0, i / n); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const A = C3(o.a || '#1f7a3c'), B = C3(o.c || '#a8d640'); b.add(g, { m, two: true, sway: v => v.z * .035, c: (v, nn, q) => mix(A, B, q[1] * .55 + q[0] * .35) });
  };
  const crown = (b, p, len, n, R, o = {}) => { for (let i = 0; i < n; i++) { const a = i * 2.39996, up = i < 3 ? .9 : i < n * .6 ? .45 : -.05; frond(b, new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(-up, a, 0, 'YXZ')), V(1, 1, 1)), len * (.86 + R() * .28), (o.droop || .55) + R() * .2, i >= n - 2 ? { ...o, a: '#8a6a2a', c: '#d9b95a' } : o); } for (let i = 0; i < 4; i++) { const a = i * 1.7; b.add(sph(.17 * (o.k || 1), 7, 5), { p: [p[0] + Math.cos(a) * .24, p[1] - .16, p[2] + Math.sin(a) * .24], c: ['#5a3216', '#a86a34'] }); } };
  const trunk = (b, pts, r = .22, seg = 10) => b.add(sweep(pts, t => r * (1.25 - .62 * Math.min(1, t * 1.6)) * (1 + .07 * Math.sin(t * seg * 6.2)), seg, 7, false), { c: (v, n, uv) => mix(K.woodD, C3('#c99a66'), .5 + .45 * Math.sin(uv[1] * seg * 6.2) + n.y * .2) });
  const blade = (h, w, tw, n = 4) => { const g = new T.PlaneGeometry(w, h, 1, n), A = g.attributes.position; for (let i = 0; i < A.count; i++) { const y = A.getY(i) + h / 2, t = y / h, x = A.getX(i) * (1 - t * .85); A.setXYZ(i, Math.cos(tw) * x + Math.cos(tw * 1.7) * t * t * h * .34, y * (1 - t * .12), Math.sin(tw) * x + Math.sin(tw * 1.7) * t * t * h * .34); } g.computeVertexNormals(); return g; };
  const flagOn = (b, x, y, z, h, c, s = 1) => { b.add(cyl(.016, .016, h, 4, true), { p: [x, y + h / 2, z], c: '#fff3dc' }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, -.17 * s, 0, .30 * s, -.085 * s, 0], 3)); g.computeVertexNormals(); b.add(g, { p: [x, y + h, z], c, two: true, glow: .5, sway: v => v.x * .2 }); };

  /* ───────── 障礙：外觀對齊 track.js 的碰撞盒 ───────── */
  const obMore = M.obstaclesMore; M.obstaclesMore = () => {
    const g = obMore ? obMore() : {}, wetSand = (v, n) => mix(mix(K.sandD, K.sandM, v.y * 1.5 + .5), K.sandL, smooth(.5, .95, n.y) * .75 + lump(v.x * 9, v.y * 9, v.z * 9) * .10);
    // 沙堡：矮矮一座，四角圓塔加垛口，插彩色小旗
    g.sandcastle = [0, 1].map(k => one(b => {
      const crest = (x, z, r, y, n) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; b.add(box(r * .5, .10, r * .34), { p: [x + Math.sin(a) * r * .86, y + .045, z + Math.cos(a) * r * .86], r: [0, a, 0], c: wetSand }); } };
      const tower = (x, z, r, h, n = 6) => { b.add(cyl(r * .92, r * 1.12, h, 14, false, 3), { p: [x, h / 2, z], c: v => mix(K.sandD, K.sandM, (v.y / h + .5) * .9 + .1 + lump(x + v.x * 9, v.y * 9, v.z * 9) * .1) }).add(cyl(r * 1.08, r * 1.0, .07, 14), { p: [x, h, z], c: wetSand }); crest(x, z, r, h + .02, n); };
      mound(b, 1.04, .16, .72, [0, 0, 0], ['#a8763c', '#ecc282'], 18); b.add(box(1.5, .44, .66), { p: [0, .24, 0], c: wetSand }); for (let i = 0; i < 7; i++) b.add(box(.13, .10, .12), { p: [-.60 + i * .20, .50, .30], c: wetSand });
      for (const s of [-1, 1]) { tower(s * .76, .20, .235, s * (k ? -1 : 1) > 0 ? .66 : .56); tower(s * .70, -.26, .19, .5, 5); } tower(k ? .16 : -.14, -.06, .27, .74, 7);
      b.add(sph(1, 12, 7), { p: [k ? .16 : -.14, .24, .335], s: [.15, .24, .03], c: '#5e3516' });
      for (let i = 0; i < 5; i++) b.add(dome(.055, 7, 3), { p: [-.46 + i * .23, .36, .335], r: [Math.PI / 2, 0, 0], c: ['#ff8fb0', '#ffffff', '#6fe0d8'][i % 3] });
      const f = [['#ee3f26', '#12a89d', '#ffc21a'], ['#1c6fe0', '#ffc21a', '#ee3f26']][k]; flagOn(b, k ? .16 : -.14, .76, -.06, .34, f[0], 1.25); flagOn(b, -.76, .60, .20, .26, f[1]); flagOn(b, .76, .60, .20, .26, f[2]);
      star(b, [k ? -.42 : .44, .30, .36], [Math.PI / 2, .3, 0], .15, '#ff5a3c');
      const bx = k ? .62 : -.62; b.add(cyl(.15, .115, .22, 14), { p: [bx, .15, .58], r: [.2, 0, .12], c: k ? '#ffc21a' : '#1c8fe0', gloss: .6 }).add(tor(.15, .02, 5, 14), { p: [bx - .01, .26, .60], r: [Math.PI / 2 + .2, 0, 0], c: '#fff3dc', gloss: .5 });
    }));
    // 排球網：竹竿、粗網、上下兩條帶子，最下面是紅白桿。[單車道, 三車道]
    g.netbar = [1, 3].map(n => one(b => {
      const L = n === 1 ? 2.02 : 8.5, X_ = L / 2, y0 = 1.23, y1 = 2.55;
      cane(b, y0, L, { r: .115 }); b.add(box(L - .06, .24, .06), { p: [0, y1, 0], c: '#fff6e2', glow: .3 }); for (let i = 0, m = Math.round(L / .58); i < m; i++) b.add(box(.29, .245, .066), { p: [-X_ + (i + .5) * L / m, y1, 0], c: RED, glow: .35 });
      if (n === 3) for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) cloth(b, [(i - 1) * 2.75 - .56 + j * .28, y1 - .02, .05], .285, 1.0, j & 1 ? '#fffaf0' : ['#ff7a2e', '#12a89d', '#ffb81a'][i], { sway: .03, glow: .3 });      // 掛幾條大毛巾，遠遠就看得到
      const m = Math.round(L / .29); for (let i = 0; i <= m; i++) b.add(box(.044, y1 - y0, .034), { p: [-X_ + .04 + (L - .08) * i / m, (y0 + y1) / 2, 0], c: '#17394a' }); for (let j = 1; j < 5; j++) b.add(box(L - .06, .044, .034), { p: [0, y0 + (y1 - y0) * j / 5, 0], c: '#17394a' });
      for (const s of [-1, 1]) { const x = s * (X_ + .05); b.add(cyl(.085, .10, 3.1, 9, false, 6), { p: [x, 1.42, 0], c: bamboo, gloss: .25 }).add(sph(.13, 10, 7), { p: [x, 3.0, 0], c: '#ffc21a', gloss: .4, glow: .3 }); mound(b, .42, .20, .42, [x, 0, 0], SAND, 10); for (const y of [y0, y1]) b.add(tor(.11, .035, 5, 10), { p: [x, y, 0], r: [Math.PI / 2, 0, 0], c: '#e2ae5c' }); }
      const balls = n === 1 ? [[.42, 1.95]] : [[-1.38, 1.85], [3.9, 1.95]]; for (const [x, y] of balls) b.add(sph(.25, 16, 10), { p: [x, y, .12], r: [.6, .4, .3], face: true, c: wedge(16, [K.white, K.white, K.yel, K.yel, K.white, K.white, C3('#1c6fe0'), C3('#1c6fe0')]), gloss: .4 });
    }));
    // 沙灘傘：傘面整個歪向跑過來的人，像一面大盾牌；腳下是沙堆、泳圈、小桶
    g.parasol = [['#12a89d', '#fff6e2'], ['#ff8a1c', '#fff6e2'], ['#1c6fe0', '#ffd23a']].map((cs, k) => one(b => {
      const tl = (k - 1) * .16; mound(b, .99, .50, .78, [0, 0, -.05], ['#b98a4c', '#f7dfae'], 18); b.add(cyl(.045, .055, 1.75, 8), { p: [0, 1.0, -.28], c: '#fff3dc', gloss: .4 }).add(sph(.085, 8, 6), { p: [0, 1.86, -.28], c: '#c9ced0', gloss: .7 });
      const m = { p: [0, 1.80, -.05], r: [1.02, 0, tl] }; canopy(b, 1.03, cs, m); b.add(sph(.08, 9, 6), { p: [0, 1.80 + .36 * Math.cos(1.02), -.05 + .36 * Math.sin(1.02)], c: '#fff3dc', gloss: .5 });
      b.add(tor(.33, .115, 9, 24), { p: [k === 1 ? -.5 : .5, .50, .52], r: [-.42, k === 1 ? .3 : -.3, 0], face: true, c: wedge(8, [K.red, K.cream]), gloss: .4 });
      const s = k === 1 ? 1 : -1; b.add(cyl(.19, .145, .28, 14), { p: [s * .52, .38, .50], r: [.15, 0, s * -.15], c: cs[1] === '#ffd23a' ? '#ee3f26' : '#ffc21a', gloss: .6 }).add(sph(.17, 12, 5), { p: [s * .53, .50, .52], s: [1, .5, 1], c: SAND }); star(b, [0, .47, .52], [.9, .2, 0], .19, '#ff5a3c');
    }));
    // 冰桶、西瓜：矮矮一排
    g.cooler = [0, 1].map(k => one(b => {
      const s = k ? -1 : 1, X_ = s * -.42, body = ['#1c8fc9', '#0f9a8e'][k]; b.add(box(1.08, .56, .72), { p: [X_, .30, 0], c: [k ? '#0a6e68' : '#0f5f94', body], gloss: .5 }).add(box(1.12, .10, .76), { p: [X_, .53, 0], c: '#fff6e2', gloss: .5 }).add(box(1.12, .06, .76), { p: [X_, .05, 0], c: '#fff6e2', gloss: .5 });
      b.add(box(1.14, .17, .78), { p: [X_, .74, -.10], r: [-.30, 0, 0], c: ['#e8edf0', '#ffffff'], gloss: .6 }).add(box(.36, .10, .05), { p: [X_, .33, .375], c: '#ffc21a', gloss: .5 }).add(sweep([[X_ - .44, .42, .38], [X_ - .44, .22, .50], [X_ + .44, .22, .50], [X_ + .44, .42, .38]], .03, 12, 5), { c: '#fff6e2', gloss: .4 });
      for (let i = 0; i < 6; i++) b.add(box(.15, .15, .15), { p: [X_ - .40 + i * .16, .60 + (i % 2) * .03, .20 + (i % 3) * .03], r: [i, i * 2, i], c: ['#bfeaff', '#ffffff'], gloss: .9, glow: .2 }); for (const [i, c] of [[-.24, '#17a05a'], [.10, '#c8461c'], [.34, '#17a05a']]) b.add(vessel([[.02, 0], [.075, .01], [.078, .22], [.03, .32], [.03, .40], [.036, .42]], 10, 10), { p: [X_ + i, .52, .22], r: [.25, 0, i], c, gloss: .9 });
      const rind = (v, n, uv) => Math.abs(Math.sin(uv[0] * TAU * 5 + Math.sin(uv[1] * 22) * .35)) < .42 ? C3('#0f4a26') : C3('#4fb04a'); b.add(sph(.40, 26, 14), { p: [s * .60, .40, -.08], r: [0, .4, s * 1.35], s: [1, 1.10, 1], face: true, c: rind, gloss: .6 });
      b.add(dome(.30, 20, 5), { p: [s * .26, .29, .42], r: [-Math.PI / 2, 0, 0], c: '#2f8f3e', gloss: .5 }).add(disc(.30, 20), { p: [s * .26, .29, .425], c: '#f2f7d0' }).add(disc(.265, 20), { p: [s * .26, .29, .437], c: '#ff3f4a', glow: .2 }); for (let i = 0; i < 7; i++) b.add(sph(.022, 5, 4), { p: [s * .26 + Math.cos(i * .9) * .15, .29 + Math.sin(i * .9) * .15, .442], s: [1, 1.6, .5], c: '#241a22' });
    }));
    // 布簾橫桿：一條條紅白布垂下來，桿上掛燈籠。[單車道, 三車道]
    g.bunting = [1, 3].map(n => one(b => {
      const L = n === 1 ? 2.02 : 8.5, X_ = L / 2, top = 2.72, m = n === 1 ? 4 : 16, dw = L / m;
      b.add(cyl(.07, .07, L + .5, 9, false, 8), { p: [0, top, 0], r: [0, 0, Math.PI / 2], c: bamboo, gloss: .25 }); cane(b, 1.225, L, { r: .085, z: -.02 });
      for (let i = 0; i < m; i++) cloth(b, [-X_ + (i + .5) * dw, top - .02, .05], dw * .95, 1.36, i & 1 ? ['#ffe9bd', '#fffaf0'] : ['#c8200e', '#ff5a34'], { sway: .035, glow: .42 });
      for (let i = 0; i < m; i += 2) for (const q of [.20, .125]) b.add(tor(q, .018, 4, 16), { p: [-X_ + (i + .5) * dw, 2.08, .085], c: '#fff3dc', glow: .5 });      // 紅布上印一圈圈漩渦
      for (const s of [-1, 1]) { const x = s * (X_ + .06); b.add(cyl(.085, .11, 3.35, 9, false, 6), { p: [x, 1.55, 0], c: plank }).add(cone(.17, .22, 8), { p: [x, 3.32, 0], c: '#c8200e' }); mound(b, .34, .13, .34, [x, 0, 0], ['#8a5a30', '#d8a262'], 10); lantern(b, [x, 2.34, .30], .78, '#ff7a1e'); }
      for (let i = 0; i < (n === 1 ? 1 : 5); i++) lantern(b, [n === 1 ? 0 : -3 + i * 1.5, 3.12, 0], .72, i & 1 ? '#ffc21a' : '#ff5a2a');
    }));
    // 冰淇淋推車：整台堵住一條車道，頂上一支大甜筒
    g.icecart = [0, 1].map(k => one(b => {
      const A = k ? '#12a89d' : '#ff7fa8', Ad = k ? '#0a6e68' : '#d8467a', cs = ['#ffffff', k ? '#12a89d' : '#ff5a86'];
      b.add(box(1.78, .92, 1.06), { p: [0, .84, 0], c: [Ad, A], gloss: .5 }).add(box(1.86, .10, 1.16), { p: [0, 1.33, 0], c: '#fff6e2', gloss: .6 }).add(box(1.84, .08, 1.12), { p: [0, .40, 0], c: '#fff6e2', gloss: .5 });
      for (const s of [-1, 1]) { b.add(tor(.36, .06, 7, 22), { p: [s * .60, .37, .60], c: '#3a2430', gloss: .3 }).add(disc(.10, 10), { p: [s * .60, .37, .64], c: '#ffc21a' }); for (let i = 0; i < 4; i++) b.add(box(.035, .68, .03), { p: [s * .60, .37, .60], r: [0, 0, i * Math.PI / 4], c: '#fff3dc' }); b.add(box(.07, 1.1, .07), { p: [s * .84, 1.88, -.42], c: '#fff6e2' }).add(box(.07, 1.1, .07), { p: [s * .84, 1.88, .42], c: '#fff6e2' }); }
      for (let i = 0; i < 3; i++) { const x = -.52 + i * .52, c = ['#ff9ac0', '#fff0c0', '#8fe0c4'][i]; b.add(cone(.115, .32, 9), { p: [x, .82, .555], r: [Math.PI, 0, 0], c: '#d9943e' }).add(sph(.135, 10, 7), { p: [x, 1.05, .555], c, gloss: .4 }); }
      const N = 8; for (let i = 0; i < N; i++) { const x = -.94 + (i + .5) * 1.88 / N, c = cs[i & 1]; b.add(box(1.88 / N, .05, 1.0), { p: [x, 2.50, .22], r: [.24, 0, 0], c, gloss: .2, glow: .15 }).add(box(1.88 / N, .05, .5), { p: [x, 2.56, -.46], r: [-.36, 0, 0], c, gloss: .2, glow: .15 }).add(disc(1.88 / N / 2, 8), { p: [x, 2.375, .715], s: [1, 1.1, 1], c, two: true, glow: .15 }); }
      const y = 2.62; b.add(lathe([[0, -.02], [.05, .02], [.27, .56], [.27, .60], [0, .60]], 14), { p: [0, y - .10, .05], face: true, c: (v, n, uv) => ((uv[0] * 14 | 0) + (v.y * 9 | 0)) & 1 ? C3('#c97f2e') : C3('#f0b45e') }); b.add(sph(.31, 14, 9), { p: [0, y + .62, .05], c: ['#ff8fb4', '#ffd0de'], gloss: .4, glow: .25 }).add(sph(.24, 13, 8), { p: [.05, y + .94, .05], c: ['#f7e6b0', '#fffaf0'], gloss: .4, glow: .25 }).add(sph(.085, 9, 6), { p: [.07, y + 1.2, .05], c: '#e0201c', gloss: .9 });
      lantern(b, [-.86, 1.98, .60], .62, '#ff7a1e'); lantern(b, [.86, 1.98, .60], .62, '#ffc21a'); b.add(sweep([[-.6, 1.2, -.56], [-.6, 1.3, -.92], [.6, 1.3, -.92], [.6, 1.2, -.56]], .035, 12, 5), { c: '#c9ced0', gloss: .8 });
    }));
    return g;
  };
  const tilt = o => o.r * 7 % 1 - .5, still = (type, turn) => ({ w, o, add, pick }) => { add(pick(w.models[type]), w.mats.matte, { r: [0, tilt(o) * turn, 0] }); }, wide = type => ({ w, o, add }) => { add(w.models[type][o.b - o.a >= 2 ? 1 : 0], w.mats.matte); };
  G.OB_VIEW = Object.assign(G.OB_VIEW || {}, { sandcastle: still('sandcastle', .3), parasol: still('parasol', .3), cooler: still('cooler', .24), icecart: still('icecart', .14), netbar: wide('netbar'), bunting: wide('bunting') });
  Object.assign(M.shardColors, { sandcastle: ['#dca45e', '#ffdf9e', '#a06a34', '#ee3f26'], netbar: ['#ee3f26', '#fff3dc', '#17394a', '#e3b95c'], parasol: ['#12a89d', '#fff6e2', '#ff8a1c', '#ffd23a'], cooler: ['#1c8fc9', '#fff6e2', '#ff3f4a', '#4fb04a'], bunting: ['#ee3f26', '#fff3dc', '#ffc21a', '#a8652f'], icecart: ['#ff7fa8', '#fff6e2', '#12a89d', '#f0b45e'] });

  /* ───────── 路邊小佈景：一次上百個，面數要省 ───────── */
  const dcMore = M.decorMore; M.decorMore = () => {
    const d = dcMore ? dcMore() : {}, R = G.rng(515);
    // 海燕麥草：細長的葉，頂上一串穗
    d.oats = one(b => { for (let i = 0; i < 8; i++) { const a = i * 2.4, r = .08 + .05 * (i % 4), h = .55 + R() * .55; b.add(blade(h, .085, a, 2), { p: [Math.cos(a) * r, -.03, Math.sin(a) * r], c: ['#6f8f3a', '#d8dc8a'], sway: v => v.y * .10, two: true }); } for (let i = 0; i < 3; i++) { const a = i * 2.1 + .5, h = 1.0 + R() * .4; b.add(sweep([[0, 0, 0], [Math.cos(a) * .10, h * .6, Math.sin(a) * .10], [Math.cos(a) * .34, h, Math.sin(a) * .34]], .013, 2, 3, false), { c: '#c9b45e', sway: v => v.y * .10 }).add(sph(1, 4, 3), { p: [Math.cos(a) * .36, h - .06, Math.sin(a) * .36], r: [Math.sin(a) * .7, 0, -Math.cos(a) * .7], s: [.05, .17, .05], c: ['#b88a3a', '#f2d68a'], sway: h * .10 }); } });
    // 扇貝與螺：放大成看得清楚的紀念品
    d.shells = one(b => {
      const fan = (p, r, s, A, B) => { const g = new T.PlaneGeometry(1, 1, 8, 2), Q = g.attributes.position; for (let i = 0; i < Q.count; i++) { const u = Q.getX(i) * 2, t = .5 + Q.getY(i), a = u * 1.25, rr = t * (1 - .10 * u * u), k = Math.round((u + 1) * 4) & 1; Q.setXYZ(i, Math.sin(a) * rr, Math.sin(t * Math.PI * .8) * .30 + k * .055 * t, -Math.cos(a) * rr); } g.computeVertexNormals(); const a = C3(A), c = C3(B); b.add(g, { p, r, s, two: true, face: true, gloss: .3, c: (v, n, uv) => mix(a, c, ((uv[0] * 8 | 0) & 1 ? .25 : .75) * (.4 + uv[1] * .6)) }); };
      fan([-.22, .04, .16], [.35, .5, 0], .42, '#ff7a5a', '#ffe6d0'); fan([.30, .03, -.05], [.2, -.7, .15], .30, '#c88ae0', '#fff0fb'); fan([.05, .02, .36], [.1, 2.6, 0], .20, '#ffb02e', '#fff3d2');
      b.add(lathe([[0, 0], [.10, .03], [.15, .10], [.115, .15], [.125, .20], [.085, .26], [.09, .30], [0, .46]], 7), { p: [.02, .08, -.24], r: [1.1, .4, .5], c: ['#fff0d2', '#e0854a'], gloss: .4 });
    });
    d.ball = one(b => b.add(sph(.40, 15, 9), { p: [0, .37, 0], r: [.5, .3, .5], face: true, gloss: .5, c: wedge(15, ['#ee3f26', '#ee3f26', '#ee3f26', '#fff6e2', '#fff6e2', '#ffc21a', '#ffc21a', '#ffc21a', '#fff6e2', '#fff6e2', '#1c8fe0', '#1c8fe0', '#1c8fe0', '#fff6e2', '#fff6e2'].map(C3)) }));
    // 救生圈：斜靠在小木樁上
    d.ring = one(b => b.add(tor(.36, .125, 6, 16), { p: [0, .42, .10], r: [-.35, 0, 0], face: true, gloss: .4, c: wedge(8, [K.red, K.cream]) }).add(cyl(.07, .085, .95, 7), { p: [.0, .42, -.16], r: [.06, 0, .05], c: plank }).add(sph(.09, 8, 5), { p: [-.025, .90, -.13], c: '#fff3dc' }));
    // 衝浪板：插在沙裡，兩塊不同花色
    d.surf = one(b => { const board = (x, z, h, ry, rz, A, B, st) => { const a = C3(A), c = C3(B), o = { p: [x, h * .47, z], r: [-.10, ry, rz], gloss: .6 }; b.add(sph(1, 10, 9), { ...o, s: [.30, h * .53, .05], face: true, c: (v, n, uv) => { const q = uv[1] * 9 | 0; return q > 5 || q < 2 ? c : a; } }).add(sph(1, 4, 8), { ...o, s: [.075, h * .52, .066], c: st }); }; board(-.22, 0, 2.25, .25, .07, '#ffc21a', '#ee3f26', '#fff6e2'); board(.34, -.16, 1.95, -.2, -.10, '#38c8c0', '#fff6e2', '#1c6fe0'); mound(b, .72, .20, .42, [0, -.02, 0], SAND, 10); });
    d.castlet = one(b => { mound(b, .52, .10, .44, [0, 0, 0], ['#a8763c', '#ecc282'], 10); for (const [x, z, r, h] of [[-.20, .08, .13, .34], [.18, .10, .12, .28], [.02, -.14, .15, .46]]) b.add(cyl(r * .78, r, h, 9), { p: [x, h / 2 + .03, z], c: ['#a87038', '#f0c680'] }).add(cone(r * .8, .16, 9), { p: [x, h + .10, z], c: ['#dca45e', '#ffe0a4'] }); flagOn(b, .02, .60, -.14, .20, '#ee3f26', .9); });
    d.drift = one(b => { const w = v => mix(C3('#7d6a58'), C3('#e2d2b8'), .5 + .5 * lump(v.x * 4, v.y * 9, v.z * 9)); b.add(sweep([[-.85, .10, .10], [-.3, .17, -.05], [.3, .14, .06], [.9, .30, -.12]], t => .115 * (1 - .45 * t), 9, 7, 'tip'), { c: w }).add(sweep([[.05, .16, 0], [.22, .42, .12], [.20, .66, .26]], t => .055 * (1 - .6 * t), 4, 5, 'tip'), { c: w }).add(sweep([[-.35, .16, -.02], [-.55, .34, -.20]], t => .045 * (1 - .6 * t), 2, 5, 'tip'), { c: w }); });
    /* 碼頭區：木樁、漁網、立燈 */
    d.pile = one(b => { for (const [x, z, h] of [[-.18, 0, 1.05], [.20, .10, .78], [.04, -.24, .62]]) b.add(cyl(.145, .16, h, 7, true), { p: [x, h / 2 - .06, z], c: ['#3f2314', '#a8703c'] }).add(disc(.15, 7), { p: [x, h - .06, z], r: [-Math.PI / 2, 0, 0], c: '#e8d9b8' }); for (const y of [.54, .66]) b.add(tor(.175, .045, 4, 8), { p: [-.18, y, 0], r: [Math.PI / 2 + .08, 0, 0], c: '#e8c27a' }); b.add(sweep([[-.05, .58, .14], [.05, .30, .34], [.30, .05, .42], [.52, .05, .22]], .034, 4, 4, false), { c: '#e8c27a' }); });
    d.net = one(b => { b.add(dome(1, 12, 4), { s: [.62, .38, .50], warp: v => v.multiplyScalar(1 + lump(v.x * 5, v.y * 5, v.z * 5) * .16), c: v => Math.abs(Math.sin(v.x * 26 + v.y * 9)) < .35 || Math.abs(Math.sin(v.z * 26 - v.y * 9)) < .35 ? C3('#7fd0c0') : C3('#0f5a5c') }); for (let i = 0; i < 6; i++) { const a = i * 1.1; b.add(sph(.105, 6, 3), { p: [Math.cos(a) * .50, .17 + (i % 3) * .06, Math.sin(a) * .42], c: ['#ffc21a', '#ee3f26', '#fff6e2'][i % 3], gloss: .5, glow: .15 }); } });
    d.stand = one(b => { b.add(cyl(.05, .07, 1.25, 7), { p: [0, .60, 0], c: plank }).add(box(.52, .05, .05), { p: [.16, 1.20, 0], c: '#5a2f14' }); lantern(b, [.36, .90, 0], .92, '#ff6a24', 8); mound(b, .28, .10, .28, [0, 0, 0], ['#8a5a30', '#d8a262'], 8); });

    /* 頭頂的大型佈景：路面上方 8 公尺以下都是空的 */
    d.palmgate = one(b => { // 兩棵椰子樹彎過來搭成一道拱門
      for (const s of [-1, 1]) { const z = s * .9; trunk(b, [[s * 7.4, -1.6, z], [s * 7.2, 3.0, z], [s * 5.6, 7.4, z * .8], [s * 2.6, 11.1, z * .6]], .27, 13); crown(b, [s * 2.6, 11.2, z * .6], 3.4, 12, R, { droop: .42, k: 1.15 }); mound(b, 1.5, .55, 1.4, [s * 7.4, -.1, z], SAND, 12); }
    });
    d.pennants = one(b => { // 竹竿之間拉兩條三角旗
      for (const s of [-1, 1]) b.add(sweep([[s * 7.0, -1.4, 0], [s * 7.1, 5, 0], [s * 7.5, 10.4, 0]], t => .13 - .05 * t, 8, 7), { c: (v, n, uv) => Math.abs(uv[1] * 15 % 1 - .5) > .45 ? K.bamD : K.bam }).add(sph(.17, 9, 6), { p: [s * 7.5, 10.5, 0], c: '#ffc21a', glow: .3 });
      for (const [z, y0, sag, ph] of [[-.1, 10.0, 1.1, 0], [.35, 10.3, .85, 2]]) { const at = x => y0 - sag * (1 - (x / 7.4) ** 2), pts = []; for (let i = 0; i <= 8; i++) { const x = -7.4 + i * 1.85; pts.push([x, at(x), z]); } b.add(sweep(pts, .025, 14, 3, false), { c: '#fff3dc' }); for (let i = 0; i < 17; i++) { const x = -6.6 + i * .825; cloth(b, [x, at(x) - .02, z], .55, .62, ['#ee3f26', '#ffc21a', '#12a89d', '#fff6e2', '#1c6fe0'][(i + ph) % 5], { point: true, sway: .16, glow: .3 }); } }
    });
    d.lightgate = one(b => { // 碼頭的木門架：粗木樁、纜繩、一排燈籠
      for (const s of [-1, 1]) { b.add(cyl(.26, .33, 12.0, 9, false, 4), { p: [s * 6.9, 4.6, 0], c: plank }).add(cyl(.29, .29, .22, 9), { p: [s * 6.9, 10.6, 0], c: '#fff3dc' }).add(box(2.3, .20, .24), { p: [s * 5.95, 8.95, 0], r: [0, 0, s * .72], c: plank }); for (const y of [1.6, 1.78, 1.96, 9.55, 9.75]) b.add(tor(.32, .06, 4, 9), { p: [s * 6.9, y, 0], r: [Math.PI / 2, 0, 0], c: '#e8c27a' }); lantern(b, [s * 6.9, 5.2, .55], 1.35, '#ff5a2a', 10); }
      b.add(cyl(.21, .21, 15.6, 8, false, 6), { p: [0, 9.86, 0], r: [0, 0, Math.PI / 2], c: (v, n) => mix(K.wood, K.woodL, .3 + .5 * lump(v.x * 2, v.y * 2, v.z * 2) + n.y * .2) }).add(tor(.52, .15, 6, 16), { p: [0, 9.86, .24], face: true, c: wedge(8, [K.red, K.cream]) });
      for (let i = 0; i < 9; i++) lantern(b, [-5.4 + i * 1.35, 8.86 - .22 * Math.cos((i - 4) * .38), 0], .95, i & 1 ? '#ffc21a' : '#ff5a2a', 9);
    });
    d.lightweb = one(b => { // 交叉的燈串
      for (const s of [-1, 1]) for (const z of [-2.4, 2.4]) b.add(cyl(.08, .12, 11.4, 7), { p: [s * 7.0, 4.2, z], c: ['#3f2314', '#a8703c'] });
      for (const [z0, z1] of [[-2.4, 2.4], [2.4, -2.4], [-2.4, -2.4], [2.4, 2.4]]) { const at = t => [-7 + 14 * t, 9.8 - 1.2 * Math.sin(t * Math.PI), z0 + (z1 - z0) * t], pts = []; for (let i = 0; i <= 7; i++) pts.push(at(i / 7)); b.add(sweep(pts, .022, 12, 3, false), { c: '#2a1a16' }); for (let i = 1; i < 14; i++) { const p = at(i / 14); b.add(new T.OctahedronGeometry(.13), { p: [p[0], p[1] - .12, p[2]], c: ['#ffe08a', '#ffc24a', '#fff0c0'][i % 3], glow: 3 }); } }
    });
    return d;
  };
  const NO = { fish: [], beasts: [] };
  G.DECOR_MORE = Object.assign(G.DECOR_MORE || {}, {
    beach: { ...NO, side: [['oats', 5, .8, 1.35], ['shells', 2.8, .8, 1.25], ['star', 1.7, .8, 1.2], ['drift', 1.2, .8, 1.15], ['castlet', 1.2, .85, 1.15], ['ball', 1, .85, 1.1], ['ring', .9, .85, 1.1], ['surf', .9, .9, 1.1]], over: ['palmgate', 'pennants', 'palmgate'], n: .5 },
    dusk: { ...NO, side: [['oats', 4, .8, 1.3], ['stand', 2.4, .95, 1.2], ['pile', 2.2, .85, 1.2], ['net', 1.8, .85, 1.15], ['shells', 2.2, .8, 1.2]], over: ['lightweb', 'lightgate', 'lightweb'], n: .5 },
  });

  /* ───────── 中景：路外面 7～40 公尺 ───────── */
  function props() {
    const g = {}, R = G.rng(2024);
    g.palmA = one(b => { trunk(b, [[0, -.6, 0], [.15, 2.2, 0], [.75, 4.8, .1], [1.8, 7.0, .2]], .21, 9); crown(b, [1.8, 7.05, .2], 2.9, 11, R); });
    g.palmB = one(b => { trunk(b, [[0, -.6, 0], [-.25, 1.6, 0], [-.35, 3.4, .2], [-.1, 5.0, .4]], .20, 7); crown(b, [-.1, 5.05, .4], 2.6, 10, R); trunk(b, [[.2, -.6, .2], [.8, 1.2, .5], [1.7, 2.7, .9]], .17, 5); crown(b, [1.7, 2.75, .9], 2.1, 9, R); });
    g.grass = one(b => { for (let i = 0; i < 13; i++) { const a = i * 2.4, r = .14 * Math.sqrt(i); b.add(blade(.8 + R() * .8, .10, a, 2), { p: [Math.cos(a) * r, -.08, Math.sin(a) * r], c: ['#5f8a3a', '#dfe08e'], sway: v => v.y * .10, two: true }); } });
    // 小帆船：漂在近海
    const hull = (b, L, w, h, A, B) => { b.add(P.skin((u, v) => { const a = u * Math.PI, q = v * 2 - 1, e = Math.pow(Math.abs(q), 2.6), ww = w * Math.sqrt(Math.max(.01, 1 - e)); return V(-Math.cos(a) * ww, h * (1 + .35 * q * q) - Math.sin(a) * h * (1 - .25 * e), q * L); }, 10, 12), { two: true, c: v => v.y > h * .82 ? C3(B) : C3(A) }); for (const z of [-.4, .35]) b.add(box(w * 1.7, .06, .26), { p: [0, h * .72, z * L], c: '#e0aa66' }); };
    g.sail = [['#ee4a30', '#fff6e2'], ['#ffc21a', '#ff8a3c'], ['#fff6e2', '#2fb8c8']].map(([A, B]) => one(b => { hull(b, 1.9, .70, .55, '#fff6e2', A); b.add(cyl(.04, .055, 4.6, 6), { p: [0, 2.5, -.25], c: '#c98f52' }); const tri = (p, c) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); b.add(q, { c, two: true, glow: .2 }); }; const N = 4; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, y = t => 1.0 + 3.6 * t, x = t => .55 * Math.sin((1 - t) * 1.6) * (1 - t), z = t => -.2 + 1.85 * (1 - t); tri([0, y(t0), -.2, x(t0), y(t0), z(t0), 0, y(t1), -.2, x(t0), y(t0), z(t0), x(t1), y(t1), z(t1), 0, y(t1), -.2], i & 1 ? B : A); } tri([0, 4.3, -.32, 0, .8, -.42, .25, .85, -1.75], B); }));
    // 碼頭的棧橋：從路邊伸進海裡，盡頭一間茅草亭
    g.jetty = one(b => { for (let i = 0; i < 17; i++) b.add(box(1.06, .09, 2.1), { p: [i * 1.1, .34, 0], c: i % 3 ? ['#a87a48', '#dcb27a'] : ['#8a5f36', '#c99a62'] }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.add(cyl(.11, .13, 3.2, 6), { p: [1.2 + i * 3.3, -.55, s * 1.05], c: ['#4a2c18', '#b08250'] }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.add(sweep([[1.2 + i * 3.3, .92, s * 1.05], [2.85 + i * 3.3, .68, s * 1.05], [4.5 + i * 3.3, .92, s * 1.05]], .03, 4, 3, false), { c: '#f0dcb0' });
      b.add(box(4.2, .10, 4.2), { p: [19.6, .34, 0], c: '#c99a62' }); for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) b.add(cyl(.09, .10, 4.6, 6), { p: [19.6 + x, .8, z], c: '#a8703c' }); b.add(cone(3.1, 1.7, 9), { p: [19.6, 3.75, 0], c: ['#8a6a2c', '#ecc878'] }).add(cone(3.3, .5, 9), { p: [19.6, 3.0, 0], c: ['#7a5a24', '#c9a050'] }); for (const x of [-1.2, 1.2]) lantern(b, [19.6 + x, 2.3, 1.6], .9, '#ff6a24', 8); });
    // 小攤子：條紋棚、檯面、一排小燈籠
    g.stall = [['#ee3f26', '#fff6e2'], ['#1c6fa8', '#fff6e2'], ['#ffb81a', '#c8341c']].map((cs, k) => one(b => {
      b.add(box(2.7, .86, 1.0), { p: [0, .43, .25], c: ['#5a2f14', '#a8652f'] }).add(box(2.9, .09, 1.2), { p: [0, .90, .25], c: '#e0aa66' }).add(box(2.6, 1.5, .08), { p: [0, 1.65, -1.0], c: ['#6a3418', '#c98345'], glow: .25 }); for (const x of [-1.32, 1.32]) for (const [z, h] of [[-1, 2.7], [.8, 2.4]]) b.add(cyl(.055, .06, h, 6), { p: [x, h / 2, z], c: '#7d4a26' });
      const N = 8; for (let i = 0; i < N; i++) { const x = -1.5 + (i + .5) * 3 / N; b.add(box(3 / N, .05, 2.4), { p: [x, 2.62, .05], r: [.17, 0, 0], c: cs[i & 1], glow: .35 }).add(disc(3 / N / 2, 7), { p: [x, 2.40, 1.24], c: cs[i & 1], two: true, glow: .45 }); } for (let i = 0; i < 4; i++) lantern(b, [-1.12 + i * .75, 2.02, .98], .66, ['#ff5a2a', '#ffc21a'][i & 1], 7);
      for (let i = 0; i < 6; i++) { const x = -1.05 + i * .42; if (k === 0) b.add(cyl(.10, .08, .16, 8), { p: [x, 1.02, .5], c: '#fff6e2' }).add(sph(.10, 8, 5), { p: [x, 1.13, .5], c: ['#ff8fb4', '#ffe08a', '#8fe0c4'][i % 3], glow: .4 }); else if (k === 1) b.add(sph(1, 8, 5), { p: [x, 1.02, .45], s: [.07, .08, .24], c: ['#5b93ff', '#ff9a5a'][i & 1], gloss: .5, glow: .2 }); else b.add(cyl(.012, .012, .5, 3, true), { p: [x, 1.15, .5], c: '#e0aa66' }).add(sph(.10, 8, 6), { p: [x, 1.42, .5], c: '#ee2a1c', gloss: .9, glow: .4 }); }
    }));
    // 沿路的燈串：一根柱子加一段垂下來的燈泡，每 11 公尺接一段
    g.lamp = one(b => { b.add(cyl(.065, .09, 4.1, 7), { p: [0, 1.75, 0], c: ['#3a2012', '#b0743e'] }).add(sph(.11, 7, 5), { p: [0, 3.84, 0], c: '#ffc21a', glow: .6 }); const at = t => [0, 3.65 - 1.0 * Math.sin(t * Math.PI), -11 * t], pts = []; for (let i = 0; i <= 5; i++) pts.push(at(i / 5)); b.add(sweep(pts, .02, 7, 3, false), { c: '#2a1a16' }); for (let i = 1; i < 9; i++) { const p = at(i / 9); b.add(new T.OctahedronGeometry(.14), { p: [p[0], p[1] - .13, p[2]], c: ['#ffe08a', '#ffb84a', '#fff0c0'][i % 3], glow: 3 }); } });
    return g;
  }

  L_.scatter = (view, t) => {
    const { seg, w } = view, Q = L_.props, R = G.rng(seg.seed ^ 0x5a17), { S, L } = t, dusk = G.ZONES[seg.zone].id === 'dusk', low = w.opt.low, sets = new Map(), few = low ? .55 : 1;
    // 只放在自己的沙地上：離前後段的路、潮溝、潮池都要有一段距離
    const clear = (x, s, r) => t.near(x, s) > W + r && !t.pits.some(g => s > g.s0 - r - .6 && s < g.s1 + r + .6 && Math.abs(x) < 8 + r) && !t.pools.some(([px, ps]) => Math.hypot(x - px, s - ps) < 3 + r) && !(view.first && s < (t.from > 10 ? 40 : 12));
    const add = (geo, m) => { if (!sets.has(geo)) sets.set(geo, []); sets.get(geo).push(m); };
    const put = (geo, x, s, sc, ry, o = {}) => { const d = t.sd(x, s); if (o.sea ? d < -(o.min || 5) && clear(x, s, 1) : d >= (o.min ?? 1.5) && clear(x, s, o.r ?? 1)) add(geo, place(x, o.sea ? SEA - .10 : t.y(x, s, d), -s, ry, sc)); };
    const stall = Q.stall[seg.seed % 3], sail = Q.sail[seg.seed % 3], palm = () => (dusk ? seg.seed & 1 : R() < .55) ? Q.palmA : Q.palmB, a = view.first ? 6 : -4, along = (step, f) => { for (let s = a + R() * step; s < L + 6; s += step * (.65 + R() * .7) / few) f(s); };

    // 陸地那一側：中排椰子樹，沙丘上一叢叢草；海那一側疏疏幾棵，不擋海
    along(9, s => put(palm(), -S * (9.5 + R() * 18), s, .85 + R() * .4, R() * TAU, { r: 1.6, min: 5 }));
    along(4.2, s => put(Q.grass, -S * (8 + R() * R() * 30), s, .8 + R() * .8, R() * TAU, { r: .6, min: 5 }));
    along(34, s => put(palm(), S * (7.8 + R() * 1.6), s, .8 + R() * .25, S > 0 ? R() * 1.2 : Math.PI + R() * 1.2, { r: 1.2, min: 2.6 }));
    if (dusk) {
      along(17, s => put(stall, -S * (8.7 + R() * .8), s, 1.05, S > 0 ? Math.PI / 2 : -Math.PI / 2, { r: 1.6 }));
      for (const sd of [-1, 1]) for (let s = view.first ? 12 : 9; s + 11 < L - 7; s += 11) { const x = sd * 7.0; if (t.near(x, s) > W + 1 && t.near(x, s + 11) > W) add(Q.lamp, place(x, Math.max(-.3, t.y(x, s)), -s)); }
      if (L > 90) { const s = L * (.36 + R() * .2); if (clear(S * 8, s, 2)) add(Q.jetty, place(S * 7.4, 0, -s, S > 0 ? 0 : Math.PI)); }
    }
    along(24, s => put(sail, S * (24 + R() * 24), s, 1.05 + R() * .4, R() * TAU, { sea: true, min: 8 }));
    // 轉角外面：兩旁各一叢椰子樹，正中央留給海
    for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) put(palm(), sd * (8.2 + i * 3.4), L + 8.4 + R() * 2, 1, R() * TAU, { r: .6, min: 1.6 });
    L_.cheer(view, t, clear, G.rng(seg.seed ^ 0x71c3));
    for (const [geo, list] of sets) view.inst(geo, w.mats.matte, list, { recv: !low, cast: !w.opt.phone && geo !== Q.grass && geo !== sail && geo !== Q.lamp && geo !== Q.jetty });
  };

  /* ───────── 路邊的小配角：加油的小螃蟹、海獅、放風箏的、噴水玩具 ─────────
     一段路合成一張網格，只多一個 draw call；揮鉗、跳、噴水都在著色器裡算，每格不花 CPU。
     aI 是站的位置和面向，aA 是 (動作, 權重, 大小, 節拍) */
  function friends(low) {
    const f = {}, col = (a, b) => (v, n) => mix(C3(a), C3(b), n.y * .5 + .5);
    const join = (...ks) => { const o = { n: 0, pos: [], nor: [], col: [], pt: [], w: [], idx: [] }; for (const k of ks) { for (const i of k.idx) o.idx.push(i + o.n); for (const q of ['pos', 'nor', 'col', 'pt', 'w']) for (const v of k[q]) o[q].push(v); o.n += k.n; } for (const q of ['pos', 'nor', 'col']) o[q] = new Float32Array(o[q]); return o; };
    const kind = list => join(...list.map(([part, fn, w]) => { const g = one(fn), A = g.attributes, n = A.position.count, p = A.position.array; return { n, idx: g.index.array, pos: p, nor: A.normal.array, col: A.color.array, pt: new Array(n).fill(part), w: Array.from({ length: n }, (_, i) => typeof w === 'function' ? w(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]) : w || 0) }; }));
    const shade = r => [7, b => b.add(disc(r, 9), { p: [0, .035, 0], r: [-Math.PI / 2, 0, 0], c: '#a98a58' })];
    const crab = (A, B, hold) => kind([shade(.40),
      [0, b => { b.add(sph(1, 10, 6), { p: [0, .27, 0], s: [.33, .20, .25], c: col(A, B) }).add(sph(1, 8, 3), { p: [0, .20, .10], s: [.24, .12, .17], c: '#ffe6cc' }); for (const s of [-1, 1]) b.add(cyl(.022, .028, .18, 5, true), { p: [s * .11, .50, .08], c: B }).add(sph(.075, 7, 5), { p: [s * .11, .60, .08], c: '#ffffff' }).add(sph(.042, 6, 4), { p: [s * .11, .605, .135], c: '#1c1420' }); }],
      [2, b => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(cone(.035, .30, 4), { p: [s * .36, .12, -.12 + i * .11], r: [0, 0, s * 2.45], c: B }); }],
      [1, b => { for (const s of [-1, 1]) { b.add(cyl(.035, .045, .26, 5, true), { p: [s * .37, .42, .08], r: [0, 0, s * -.35], c: B }).add(sph(1, 7, 5), { p: [s * .43, .60, .08], s: [.115, .10, .08], c: col(A, B) }).add(cone(.05, .20, 5), { p: [s * .39, .73, .08], r: [0, 0, s * .25], c: B }).add(cone(.05, .20, 5), { p: [s * .50, .72, .08], r: [0, 0, s * -.35], c: B }); }
        if (hold === 'flag') b.add(cyl(.012, .012, .55, 3, true), { p: [.44, .98, .08], c: '#fff3dc' }).add(box(.34, .22, .012), { p: [.61, 1.14, .08], c: '#ffc21a' }); if (hold === 'glow') for (const s of [-1, 1]) b.add(cyl(.03, .03, .42, 5), { p: [s * .44, .92, .08], c: () => C3(s > 0 ? '#ffe27a' : '#7affe0').multiplyScalar(2.2) }); }]]);
    f.crab = [crab('#d8301c', '#ff7a4a'), crab('#1c7fc0', '#5fd0f0', 'flag'), crab('#e08a1a', '#ffd24a')]; f.night = [crab('#d8301c', '#ff8a5a', 'glow'), crab('#7a4ac0', '#c08af0', 'glow'), crab('#e08a1a', '#ffd24a', 'glow')];
    // 海獅：趴著曬太陽，不時抬頭、拍拍前鰭；戴一副墨鏡
    const up = (x, y, z) => smooth(-.25, .75, z);
    f.seal = kind([shade(.75), [3, b => { b.add(sweep([[0, .14, -1.15], [0, .22, -.6], [0, .33, 0], [0, .52, .48], [0, .86, .66], [0, 1.02, .82]], t => .33 * Math.sin(Math.PI * (.10 + t * .80)) ** .7 * (1 - .36 * t) + .02, 12, 9), { c: (v, n) => mix(C3('#4a3a3a'), C3('#a88a74'), n.y * .4 + .35 + (v.z > .4 && n.z > .3 ? .35 : 0)) }).add(sph(1, 9, 6), { p: [0, 1.04, .88], s: [.19, .17, .22], c: '#7d6558' }).add(sph(1, 7, 4), { p: [0, .98, 1.06], s: [.12, .085, .09], c: '#d8c0a8' }).add(sph(.04, 5, 4), { p: [0, 1.03, 1.145], c: '#1c1420' }); for (const s of [-1, 1]) b.add(sph(1, 7, 4), { p: [s * .085, 1.10, 1.03], s: [.08, .058, .035], c: '#141018' }).add(sph(1, 6, 4), { p: [s * .20, .07, -1.28], s: [.20, .04, .16], r: [0, s * -.5, 0], c: '#4a3a3a' }); }, up],
      [8, b => { for (const s of [-1, 1]) b.add(sph(1, 7, 4), { p: [s * .46, .16, .36], r: [0, s * -.4, s * -.35], s: [.28, .045, .13], c: '#5a4744' }); }]]);
    // 放風箏：線從小螃蟹的鉗子拉上去，風箏在天上繞 8 字
    const K0 = [-2.2, 8.6, -5.5], C0 = [.43, .72, .08];
    const kite = (A, B) => { const k = kind([[4, b => { const g = new T.BufferGeometry(), p = [[0, .95, 0], [-.72, .15, -.12], [0, .15, .14], [0, .95, 0], [0, .15, .14], [.72, .15, -.12], [0, -1.05, 0], [0, .15, .14], [-.72, .15, -.12], [0, -1.05, 0], [.72, .15, -.12], [0, .15, .14]]; g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); g.computeVertexNormals(); let i = 0; const cs = [A, A, A, B, B, B, B, B, B, A, A, A].map(C3); b.add(g, { p: K0, r: [.5, .35, 0], c: () => cs[i++ % 12] }); }, 1],
      [4, b => { const n = 9, p = []; for (let i = 0; i < n; i++) { const q = t => C0.map((c, j) => lerp(c, K0[j], t) - (j === 1 ? Math.sin(t * Math.PI) * .7 : 0)), a = q(i / n), c = q((i + 1) / n), e = .016; p.push(a[0] - e, a[1], a[2], a[0] + e, a[1], a[2], c[0] + e, c[1], c[2], a[0] - e, a[1], a[2], c[0] + e, c[1], c[2], c[0] - e, c[1], c[2]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); b.add(g, { c: '#fff6e2' }); }, (x, y) => clamp((y - C0[1]) / (K0[1] - C0[1]), 0, 1)],
      [5, b => { for (let i = 0; i < 7; i++) { const s = i & 1 ? B : A; for (const q of [-1, 1]) b.add(cone(.10, .20, 3), { p: [K0[0] + q * .10, K0[1] - 1.35 - i * .36, K0[2] - .5 - i * .10], r: [0, 0, q * Math.PI / 2], c: s }); } }, (x, y) => clamp((K0[1] - 1.1 - y) / 2.4, 0, 1)]]), c = f.crab[2]; return join(c, k); };
    f.kite = [kite('#ee3f26', '#ffc21a'), kite('#12a89d', '#fff6e2'), kite('#1c6fe0', '#ff8fb4')];
    // 噴水的小鯨魚玩具：水珠一顆顆拋上去再落下
    f.toy = kind([shade(.62), [0, b => { b.add(sph(1, 12, 7), { p: [0, .34, 0], s: [.50, .36, .62], c: v => v.y < .24 ? C3('#fff6e2') : mix(C3('#1c7fd0'), C3('#6fd0f8'), v.y * 1.3) }).add(cyl(.07, .10, .12, 7), { p: [0, .72, -.02], c: '#ffc21a' }).add(sweep([[0, .34, -.5], [0, .50, -.86], [0, .80, -.98]], t => .13 * (1 - .4 * t), 4, 6), { c: '#3aa0e0' }); for (const s of [-1, 1]) b.add(sph(1, 7, 4), { p: [s * .19, .86, -1.0], r: [0, 0, s * .5], s: [.22, .05, .13], c: '#3aa0e0' }).add(sph(.065, 6, 4), { p: [s * .30, .42, .46], c: '#ffffff' }).add(sph(.036, 5, 3), { p: [s * .315, .43, .515], c: '#1c1420' }); }],
      ...Array.from({ length: low ? 12 : 26 }, (_, i) => [6, b => b.add(new T.OctahedronGeometry(.075 + .05 * (i % 3) / 2), { c: i % 3 ? '#e8fbff' : '#8fe4ff' }), (i + .5) / (low ? 12 : 26)])]);
    return f;
  }
  const palFriends = () => shader(/* glsl */`attribute vec3 color; attribute vec4 aI, aA; varying vec3 vC; varying float vD;
    void main(){ vec3 p=position, n=normal; float k=aA.x, w=aA.y, ph=aA.w, t=uTime*mix(1.,.0,float(CALM));
      float s=sin(aI.w), c=cos(aI.w); vec3 o=(modelMatrix*vec4(aI.xyz,1.)).xyz; float d=length(o-cameraPosition), go=smoothstep(46.,14.,d);       // 你跑近了才開始瘋狂加油
      float b=t*(5.6+fract(ph*3.7)*1.6)+ph*6.283, hop=k<2.5&&w<.5 ? 1. : 0.;
      if(k<2.5){ if(k>.5&&k<1.5){ float sd=sign(p.x), a=sd*(sin(b*1.0+sd*.6)*mix(.12,.55,go)-.12); vec2 q=p.xy-vec2(sd*.33,.32); p.xy=vec2(sd*.33,.32)+vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a)); } if(k>1.5) p.y+=max(0.,sin(b*2.+p.z*22.))*.05;
        p.x+=sin(t*.55+ph*6.283)*.28*(1.-go*.5); p.y+=abs(sin(b*.5))*.30*go*hop*step(.02,ph); }                     // ph=0 的是玩具，不跳
      else if(k<3.5){ float a=w*(sin(t*.8+ph*6.283)*.10-.06*go+sin(b)*.05*go); vec2 q=p.yz-vec2(.3,-.1); p.yz=vec2(.3,-.1)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); }
      else if(k<4.5){ vec3 v=vec3(sin(t*.7+ph*6.283)*1.5,sin(t*1.4+ph*6.283)*.7,cos(t*.5+ph*9.)*.5); p+=v*w; }
      else if(k<5.5){ vec3 v=vec3(sin(t*.7+ph*6.283)*1.5,sin(t*1.4+ph*6.283)*.7,cos(t*.5+ph*9.)*.5); p+=v; p.x+=sin(t*3.6-w*7.+ph*6.)*.38*w; p.z+=cos(t*2.9-w*6.)*.2*w; }
      else if(k<6.5){ float q=fract(t*.62+w*7.31), a=w*39.7; p=p*(1.2-.5*q)+vec3(cos(a)*q*.85, .82+q*7.4-q*q*8.4, sin(a)*q*.85); if(p.y<.05) p*=0.; }
      else if(k>7.5) p.y+=max(0.,sin(b*1.3))*.16*go*smoothstep(.25,.6,abs(p.x));
      p*=aA.z; p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);
      vec4 wp=modelMatrix*vec4(p+aI.xyz,1.); vec3 N=normalize(mat3(modelMatrix)*n), V=normalize(cameraPosition-wp.xyz); if(k>3.5&&k<5.5) N*=sign(dot(N,V));
      vC=color*(uSun*(.72*max(dot(N,uSunDir),0.)+.10)+mix(vec3(.36,.30,.22),uSkyB*.55,N.y*.5+.5))+uSkyB*.16*pow(1.-max(dot(N,V),0.),3.); if(k>5.5&&k<6.5) vC=color*(uSun*.55+uSkyB*.4);
      if(max(color.r,color.g)>1.3) vC=color*(.5+uGlow*.8);                                                // 螢光棒
      vec4 mv=viewMatrix*wp; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    `varying vec3 vC; varying float vD; void main(){ gl_FragColor=vec4(mix(vC,uFogC,fogL(vD)),1.); ${OUT} }`, { side: T.DoubleSide, defines: { CALM: G.fx && G.fx.calm || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0 } });
  // 一批角色合成一張網格。list：[模型, x, y, z, 面向, 大小, 節拍]
  function troupe(list) {
    const n = list.reduce((a, q) => a + q[0].n, 0), ni = list.reduce((a, q) => a + q[0].idx.length, 0), g = new T.BufferGeometry(), P_ = new Float32Array(n * 3), N_ = new Float32Array(n * 3), C_ = new Float32Array(n * 3), I = new Float32Array(n * 4), A = new Float32Array(n * 4), X_ = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let k = 0, e = 0;
    for (const [m, x, y, z, ry, sc, ph] of list) { P_.set(m.pos, k * 3); N_.set(m.nor, k * 3); C_.set(m.col, k * 3); const { pt, w, idx } = m; for (let i = 0, j = k * 4; i < m.n; i++, j += 4) { I[j] = x; I[j + 1] = y; I[j + 2] = z; I[j + 3] = ry; A[j] = pt[i]; A[j + 1] = w[i]; A[j + 2] = sc; A[j + 3] = ph; } for (let i = 0; i < idx.length; i++) X_[e++] = idx[i] + k; k += m.n; }
    for (const [name, a, c] of [['position', P_, 3], ['normal', N_, 3], ['color', C_, 3], ['aI', I, 4], ['aA', A, 4]]) g.setAttribute(name, new T.BufferAttribute(a, c)); g.setIndex(new T.BufferAttribute(X_, 1)); return g;
  }
  L_.cheer = (view, t, clear, R) => {
    const { seg, w } = view, F = L_.pals, { S, L } = t, dusk = G.ZONES[seg.zone].id === 'dusk', low = w.opt.low, list = [], set = dusk ? F.night : F.crab;
    const add = (m, x, s, sc, turn, r, ph) => { const d = t.sd(x, s); if (d < 1.4 || !clear(x, s, r)) return false; list.push([m, x, t.y(x, s, d) - .02, -s, Math.sign(-x) * turn, sc, ph]); return true; };
    const step = low ? 34 : 19; let i = seg.seed & 3;
    for (let s = (view.first ? (t.from > 10 ? 42 : 14) : 13) + R() * 8; s < L - 8; s += step * (.7 + R() * .6), i++) {
      const sd = i & 1 ? 1 : -1, sea = sd === S, x = sd * (6.5 + R() * .5), k = i % 5;
      if (!dusk && k === 2) { if (add(F.seal, sd * (sea ? 8.6 : 7.9), s, 1.15, .75, 1.3, .1 + R() * .9)) continue; }
      if (!dusk && k === 4) { if (add(F.toy, sd * 7.5, s, 1.15, .7, 1, 0)) { add(set[0], sd * 8.7, s + 1.3, 1.15, .9, .6, .1 + R() * .9); continue; } }
      if (k === 1 && add(F.kite[(seg.seed + i) % 3], sd * 7.6, s, 1.3, .35, 1, .1 + R() * .9)) continue;
      for (let j = 0, n = 2 + (R() * 2.4 | 0); j < n; j++) add(set[(i + j) % 3], x + sd * (j % 2) * 1.15, s + j * 1.15, 1.05 + R() * .45, .75 + R() * .3, .6, .1 + R() * .9);
    }
    if (!list.length) return; const g = troupe(list); g.boundingSphere = new T.Sphere(V(0, 4, -L / 2), L / 2 + 22); view.mesh(g, L_.mat.pals, { own: true });
  };

  /* ───────── 遠景：小島、帆船、海鷗、煙火 ───────── */
  L_.backdrop = (w, add) => {
    L_.props = props(); L_.pals = friends(w.opt.low); const R = G.rng(88), low = w.opt.low, b = new Build(), at = (az, r = 100) => [Math.sin(az) * r, -Math.cos(az) * r];
    const isle = (az, s, tall, palms) => { const [x, z] = at(az), m = new T.Matrix4().compose(V(x, -.4, z), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -az), V(s, s, s)), rk = (v, n) => mix(mix(C3('#4a5a4e'), C3('#5f9a4a'), n.y * .9 + .2), C3('#e8d2a0'), smooth(.12, .02, v.y)), T_ = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
      for (const [px, h, wd] of [[0, tall, 7], [5.5, tall * .55, 5], [-5, tall * .42, 4.4]]) b.add(sph(1, 14, 8), { m: m.clone().multiply(T_(px, 0, 0)).multiply(new T.Matrix4().makeScale(wd, h, 3)), warp: v => v.multiplyScalar(1 + lump(v.x * 2 + px, v.y * 2, v.z * 2) * .16), c: rk });
      for (let i = 0; i < palms; i++) { const px = -5 + i * 2.4 + R(), y = tall * .5; b.add(sweep([[0, 0, 0], [.2, 1.2, 0], [.6, 2.2, 0]], .09, 3, 3, false), { m: m.clone().multiply(T_(px, y, 1.5)), c: '#6a4a30' }); for (let k = 0; k < 6; k++) frond(b, m.clone().multiply(T_(px + .6, y + 2.2, 1.5)).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-.35, k * 1.05, 0, 'YXZ'))), 1.35, .6, { n: 3 }); } };
    isle(-.72, .62, 6.5, 4); isle(.62, .5, 4.4, 3); isle(1.75, .7, 7.5, 5); isle(-2.2, .6, 5, 4); isle(3.0, .75, 6, 5);
    const boat = (az, s, c) => { const [x, z] = at(az), q = new T.BufferGeometry(), m = new T.Matrix4().compose(V(x, -.1, z), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -az), V(s, s, s)); q.setAttribute('position', new T.Float32BufferAttribute([.1, .5, 0, 1.5, .5, 0, .1, 3.4, 0, -.1, .7, 0, -.1, 3.0, 0, -1.1, .7, 0], 3)); q.computeVertexNormals(); b.add(q, { m, c, two: true, sway: .5 }).add(sph(1, 8, 5), { m: m.clone().multiply(new T.Matrix4().makeTranslation(.1, .2, 0)).multiply(new T.Matrix4().makeScale(1.4, .35, .4)), c: '#7d4a26', sway: .5 }); };
    [[-.28, .8, '#ffffff'], [.14, .6, '#ff8a5a'], [.36, .95, '#ffffff'], [-1.2, .8, '#ffd84a'], [1.3, .75, '#ffffff'], [2.5, .8, '#ff8a5a'], [-2.8, .7, '#ffffff'], [-1.62, .6, '#8fe0e8']].forEach(q => boat(...q));
    L_.far = add(b.done(), L_.mat.far, -8);

    // 海鷗：一小群繞著飛，翅膀由著色器拍
    const gb = one(q => { q.add(sph(1, 7, 5), { s: [.10, .10, .34], c: '#ffffff' }).add(sph(.09, 6, 4), { p: [0, .06, -.34], c: '#ffffff' }).add(cone(.035, .13, 5), { p: [0, .05, -.47], r: [-Math.PI / 2, 0, 0], c: '#ff9a2e' }); for (const s of [-1, 1]) { const p = [[0, .03, -.14], [.45, .05, -.20], [.02, .03, .12], [.45, .05, -.20], [.42, .05, .06], [.02, .03, .12], [.45, .05, -.20], [1.0, .02, .04], [.42, .05, .06]].map(([x, y, z]) => [x * s, y, z]), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); g.computeVertexNormals(); q.add(g, { two: true, c: v => mix(C3('#f4f8fa'), C3('#5a6672'), smooth(.55, .95, Math.abs(v.x))) }); } });
    const n = 9, fl = low ? 8 : 16, ig = new T.InstancedBufferGeometry(); ig.setIndex(gb.index); for (const k of ['position', 'normal', 'color']) ig.setAttribute(k, gb.attributes[k]); const A = new Float32Array((n + fl) * 4); for (let i = 0; i < n; i++) A.set([R() * TAU, 13 + R() * 26, 8 + R() * 8, .8 + R() * .5], i * 4);
    for (let i = 0; i < fl; i++) A.set([R() * TAU, -1 - R() * 14, (R() - .5) * 2, 1 + R() * .5], (n + i) * 4);     // y 是負的：上岸時從背後飛過頭頂的那一群
    ig.setAttribute('aA', new T.InstancedBufferAttribute(A, 4)); ig.instanceCount = n + fl;
    L_.gulls = add(ig, shader(/* glsl */`uniform vec3 uFlock; attribute vec4 aA; attribute vec3 color; varying vec3 vC; varying float vD;
      void main(){ float t=uTime, sp=(fract(aA.x*7.)>.5?1.:-1.)*(.16+.10*fract(aA.x*3.)), a=aA.x+t*sp, dr=sign(sp); vec3 p=position; float fl=sin(t*(6.+aA.w*2.)+aA.x*9.)*smoothstep(-.35,.25,sin(t*.7+aA.x*5.)); p.y+=abs(p.x)*(.16+fl*.60); p.x*=1.-.12*abs(fl);
        vec3 f=vec3(-sin(a),0.,cos(a))*dr, r=vec3(-f.z,0.,f.x); vec2 b=vec2(p.x+p.y*dr*.35, p.y-p.x*dr*.35); vec3 c=vec3(cos(a),0.,sin(a))*aA.y+vec3(0.,aA.z+sin(t*.5+aA.x)*1.4,0.);
        if(aA.y<0.){ if(uFlock.z>1.) p*=0.; f=normalize(vec3(uFlock.x,.13,uFlock.y)); r=normalize(vec3(-f.z,0.,f.x)); p*=2.1; b=p.xy; float q=uFlock.z*150.-8.+aA.y*1.4; c=f*q+r*(aA.z*(5.5+max(q,0.)*.16)+sin(t*1.3+aA.x)*.5)+vec3(0.,7.4+fract(aA.x*5.)*3.4+max(q,0.)*.045+sin(t*1.7+aA.x)*.3,0.); }
        vec3 w=modelMatrix[3].xyz+c+(r*b.x+vec3(0.,1.,0.)*b.y-f*p.z)*aA.w*1.15; vC=color*(.62+.45*clamp(normal.y,0.,1.))*(uSun*.5+uSkyB*.45); vec4 mv=viewMatrix*vec4(w,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
      `varying vec3 vC; varying float vD; void main(){ gl_FragColor=vec4(mix(vC,uFogC,fogL(vD)),1.); ${OUT} }`, { side: T.DoubleSide }), .6);

    // 煙火：八發輪流升空、炸開、往下墜，全部在著色器裡算
    const N0 = low ? 5 : 8, N = N0 + (low ? 5 : 12), K_ = low ? 46 : 84, pos = new Float32Array(N * K_ * 3), aF = new Float32Array(N * K_ * 4);
    for (let i = 0; i < N; i++) for (let k = 0; k < K_; k++) { const kind = i % 3, j = i * K_ + k, u = 1 - 2 * (k + .5) / K_, a = k * 2.39996, r = Math.sqrt(1 - u * u), v = kind === 1 ? .62 + .38 * (k & 1) : .92 + .16 * R(); pos.set(kind === 2 ? [Math.cos(a) * v, u * .18, Math.sin(a) * v] : [r * Math.cos(a) * v, u * v, r * Math.sin(a) * v], j * 3); aF.set([i, R(), i * .413 % 1, k / K_], j * 4); }
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(pos, 3)); fg.setAttribute('aF', new T.BufferAttribute(aF, 4));
    const fire = L_.fire = new T.Points(fg, shader(/* glsl */`attribute vec4 aF; uniform float uPx, uParty; varying vec4 vC;
      void main(){ float ex=step(${N0}.-.5,aF.x), T0=mix(6.4,3.9,ex), q=uTime/T0+aF.z, n=floor(q), f=fract(q)*T0, h=fract(sin((aF.x+n*7.)*12.9898)*43758.5), h2=fract(h*57.3), h3=fract(h*131.7);
        float az=mix(-.75+1.9*h, 6.283*h, ex*step(.6,h2)), up=.24+.20*h2+ex*.10*h3, e=max(f-1.05,0.); vec3 o=vec3(sin(az),up,-cos(az))*100.; float grow=1.-exp(-e*2.7), sz=(9.+8.*h3)*(1.+.35*ex);
        vec3 p=o+position*sz*grow-vec3(0.,1.,0.)*e*e*1.5; if(f<1.05){ float k=f/1.05-aF.w*.16; p=vec3(o.x, mix(1.,o.y,1.-pow(1.-clamp(k,0.,1.),2.)), o.z); }
        float life=f<1.05 ? .55*step(aF.w,.16) : smoothstep(2.9,.6,e)*(.7+.3*sin(uTime*24.+aF.y*50.)*smoothstep(.8,1.8,e));
        vec3 A=.5+.5*cos(6.283*(h2+vec3(0.,.33,.67))), B=mix(vec3(1.,.82,.40),A,step(.5,fract(aF.w*82.))*.8+.2); vC=vec4(mix(vec3(1.6,1.4,1.1),B*2.1,smoothstep(0.,.35,e)), life*uDusk*mix(1.,uParty,ex));
        ${FAR} gl_PointSize=uPx*(.0085+.005*aF.y)*(1.2-.5*smoothstep(.5,2.6,e)); }`, `varying vec4 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC.rgb*smoothstep(1.,.0,r)*(1.+2.*smoothstep(.35,.0,r))*vC.a,1.); }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    fire.frustumCulled = false; fire.renderOrder = -7; fire.visible = false; w.scene.add(fire);
  };
  L_.live = (w, dt, run, cam) => {
    // 狂潮、騎鯨魚、過關：煙火多放一倍以上；上岸時一群海鷗從背後飛過頭頂，用跑的距離推進，暫停時牠們也跟著停
    const party = run && !(G.fx && G.fx.calm) && (run.fever > 0 || run.ride > 0 || run.won) ? 1 : 0, F_ = X.uFlock.value; X.uParty.value += (party - X.uParty.value) * (1 - Math.exp(-dt * (party ? 3 : 1)));
    const sg = run && run.seg, vw = sg && w.views.get(sg); if (vw && vw.first && vw.land_ && vw.land_.from > 10) F_.set(sg.wx(0, 1) - sg.wx(0, 0), sg.wz(0, 1) - sg.wz(0, 0), run.s / 72); else F_.z = 9;
    const v = X.uLand.value > 0 || !!L_.force; L_.far.visible = v; L_.gulls.visible = !!L_.force || v && X.uDusk.value < .6; L_.gulls.position.set(cam.position.x, 0, cam.position.z); L_.fire.visible = !!L_.force || v && X.uDusk.value > .3; X.uPx.value = w.renderer.domElement.height;
  };
})();
