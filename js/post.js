'use strict';
/* 後製：先畫到 HDR 緩衝，再做泛光、速度模糊、暗角，以及被浪捲走時的水中效果 */
(() => {
  const { T } = G.paint;
  const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  class Post {
    constructor(renderer, opt) {
      this.r = renderer; this.levels = 5;
      const rt = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, magFilter: T.LinearFilter, minFilter: T.LinearFilter, depthBuffer: false, ...o });
      this.main = rt({ depthBuffer: true, samples: opt.phone ? 2 : 4 });
      this.chain = Array.from({ length: this.levels }, () => rt());
      this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new T.Scene();
      this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
      const mk = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
      this.down = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th;
        vec3 s(vec2 o){ return min(texture2D(t, vUv+o*px).rgb, vec3(12.)); }
        void main(){ vec3 c=s(vec2(0.))*4.+s(vec2(-1.))+s(vec2(1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.)); c/=8.;
          if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th,th*2.1,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, th: { value: 0 } });
      this.up = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
        void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.); c+=texture2D(t,vUv+d*px).rgb*2.; vec2 e=i<2?vec2(i==0?-2.:2.,0.):vec2(0.,i==2?-2.:2.); c+=texture2D(t,vUv+e*px).rgb; }
          gl_FragColor=vec4(c/12.,1.); }`, { t: { value: null }, px: { value: new T.Vector2() } });
      this.up.blending = T.AdditiveBlending; this.up.transparent = true;
      const U = this.u = { t: { value: null }, b: { value: null }, uTime: G.U.uTime, uNoise: G.U.uNoise, uMid: G.U.uMid, uDeep: G.U.uDeep, uTop: G.U.uTop, uSun: G.U.uSun, uGlow: G.U.uGlow,
        bloom: { value: .5 }, speed: { value: 0 }, water: { value: 0 }, danger: { value: 0 }, foam: { value: 0 }, asp: { value: 1 }, dark: { value: 0 } };
      this.comp = mk(`varying vec2 vUv; uniform sampler2D t,b,uNoise; uniform float uTime,bloom,speed,water,danger,foam,asp,dark; uniform vec3 uMid,uDeep,uTop,uSun; uniform float uGlow;
        // 浪從後面撲上來：先淹下緣和兩側，最後才到上方中間；退的時候順序相反，上方先露出來
        float froth(vec2 q){ float t=uTime; return texture2D(uNoise,q*vec2(.85,.30)-vec2(0.,t*.80)).r*.52 + texture2D(uNoise,q*vec2(2.1,.75)+vec2(.3,-t*1.35)).g*.30 + texture2D(uNoise,q*vec2(3.4,1.9)+vec2(.1,-t*2.2)).b*.18; }
        vec3 surge(vec3 col, vec2 uv){
          float side=abs(uv.x-.5)*2., t=uTime; vec2 q=vec2((uv.x-.5)*asp*(1.-.30*uv.y), uv.y); q.x+=.05*sin(uv.y*5.-t*7.);
          float h=froth(q), dx=froth(q+vec2(.018,0.))-h, dy=froth(q+vec2(0.,.030))-h;
          float k=foam*1.55-.27-(uv.y-side*side*.5+.5)/1.5+(h-.5)*.62;                     // >0 就是被淹到的地方，數字是離水頭多遠
          float lit=clamp(.60-dy*2.4+dx*1.6+(h-.5)*1.5, 0., 1.), br=clamp(dot(uSun,vec3(.36)),.42,1.);
          vec3 wh=vec3(1.75,1.95,1.90)*br+uTop*uGlow*.35, mint=mix(uTop,wh,.34)*.82, deep=uMid*.62+uTop*.22;
          // 三層：縫隙裡的青綠、受光的白、最前面快速往上衝的水花團
          vec3 f=mix(mint, wh, smoothstep(.36,.80,lit)); f=mix(f, deep, smoothstep(.46,.24,h)*.80);
          float puff=texture2D(uNoise,q*vec2(.62,.26)+vec2(.5,-t*1.25)).g, fine=texture2D(uNoise,q*vec2(4.6,2.6)+vec2(.3,-t*3.1)).b;
          f=mix(f, mix(mix(mint,wh,.42), wh, smoothstep(.22,.62,fine+(puff-.5)*.9)), smoothstep(.48,.76,puff+(h-.5)*.35)*.92);
          f+=wh*.7*smoothstep(.10,.0,k)*smoothstep(-.01,.02,k)+uGlow*vec3(.02,.30,.42)*smoothstep(.55,.25,h);
          float bead=smoothstep(.80,.90,texture2D(uNoise,q*vec2(2.3,1.7)+vec2(.6,-t*1.9)).b)*smoothstep(-.24,-.02,k);   // 水頭前面噴出的水珠
          return mix(col, mix(wh,f,step(0.,k)), clamp(max(smoothstep(0.,.035,k), bead),0.,1.));
        }
        void main(){
          vec2 uv=vUv, c=uv-.5; float tm=uTime;
          uv+=water*vec2(sin(uv.y*13.+tm*2.6)*.012+sin(uv.y*31.-tm*3.7)*.004, cos(uv.x*11.+tm*2.1)*.010);
          // 鏡頭上的水珠：浪靠近時才有
          float wet=max(danger*.8,water*.5); vec2 g=vec2(uv.x*asp,uv.y)*9.; g.y+=tm*.25; vec2 id=floor(g), f=fract(g)-.5; float r=fract(sin(dot(id,vec2(41.3,289.1)))*43758.5);
          vec2 o=(vec2(fract(r*17.),fract(r*61.))-.5)*.5; float d=length((f-o)*vec2(1.,.8)), rad=.05+.17*fract(r*7.), k=smoothstep(rad,rad*.4,d)*step(1.-.30*wet,r)*step(.02,wet);
          uv+=(f-o)*k*.09;
          vec3 col=texture2D(t,uv).rgb;
          if(speed>.001){ vec3 s=col; for(int i=1;i<8;i++) s+=texture2D(t, uv-(uv-.5)*speed*float(i)*.012*smoothstep(.12,.6,length(c))).rgb; col=s/8.; }
          col+=texture2D(b,uv).rgb*bloom;
          col+=uTop*k*.10;
          float v=smoothstep(.95,.28,length(c*vec2(.92,1.05)));
          col*=mix(.62,1.,v);
          col=mix(col, uDeep*.6, danger*.55*smoothstep(.34,.78,length(c)));
          // 水中
          float ca=min(texture2D(uNoise,uv*vec2(asp,1.)*1.1+tm*.03).a, texture2D(uNoise,uv*vec2(asp,1.)*1.6-tm*.025+.3).a);
          vec3 w=mix(uDeep,uMid,uv.y*.9+.1)*1.05+uTop*ca*.55*uv.y; col=mix(col, col*uTop*.35+w*.72, water);
          if(foam>.001) col=surge(col, vUv);
          col*=1.-dark;
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`, U);
    }
    size(w, h) { this.main.setSize(w, h); let a = w, b = h; for (const c of this.chain) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); c.setSize(a, b); } this.u.asp.value = w / h; }
    pass(mat, src, dst, clear = true) { const u = mat.uniforms; if (src) { u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); } this.quad.material = mat; this.r.setRenderTarget(dst); this.r.autoClear = clear; this.r.render(this.scene, this.cam); }
    render(scene, cam) {
      const r = this.r; r.autoClear = true; r.setRenderTarget(this.main); if (!this.hot) { this.hot = true; r.compile(scene, cam); } r.render(scene, cam);   // 第一格先把著色器一次全部送去編譯
      const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      let s = this.main; this.chain.forEach((c, i) => { this.down.uniforms.th.value = i ? 0 : .95; this.pass(this.down, s, c); s = c; });
      for (let i = this.levels - 1; i > 0; i--) this.pass(this.up, this.chain[i], this.chain[i - 1], false);
      this.u.t.value = this.main.texture; this.u.b.value = this.chain[0].texture;
      this.quad.material = this.comp; r.setRenderTarget(null); r.autoClear = true; r.render(this.scene, this.cam);
      r.shadowMap.autoUpdate = sh;
    }
  }
  G.Post = Post;
})();
