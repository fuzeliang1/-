'use strict';
/* 介面：所有 DOM 都在這裡處理，main.js 只呼叫方法、接回呼。 */
(() => {
  const $ = id => document.getElementById(id);
  const num = n => Math.max(0, Math.floor(n || 0)).toLocaleString('en-US');
  const svg = (w, h, s) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${s}</svg>`;
  const line = d => svg(24, 24, `<path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`);

  const ICON = {
    left: line('M20 12H5M11 5l-7 7 7 7'), right: line('M4 12h15M13 5l7 7-7 7'), up: line('M12 20V5M5 11l7-7 7 7'), down: line('M12 4v15M5 13l7 7 7-7'),
    pause: svg(24, 24, '<rect x="5" y="4" width="5" height="16" rx="1.8" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.8" fill="currentColor"/>'),
    close: line('M6 6l12 12M18 6 6 18'), home: line('M4 11.5 12 4l8 7.5M6.5 10v9.5h11V10'), share: line('M12 15V3.5M7 8l5-5 5 5M4.5 13v7h15v-7'),
    sound: svg(24, 24, '<path d="M3 9.5h4l5-4.5v14l-5-4.5H3z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
    muted: svg(24, 24, '<path d="M3 9.5h4l5-4.5v14l-5-4.5H3z" fill="currentColor"/><path d="m16 9.5 5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
    pearl: svg(24, 24, '<circle cx="12" cy="12" r="10" fill="#ffc65a"/><path d="M3.2 16.5a10 10 0 0 0 17.6 0c-5 3-12.6 3-17.6 0z" fill="#e88a2c"/><circle cx="8.8" cy="8.3" r="3" fill="#fff6dc"/>'),
    wave: svg(32, 25, '<path d="M1 24C1 10 9 2 19 2c7 0 12 4 12 9.5 0 4.5-5 6.5-8 4-2.2-1.9-1-5 1.6-4.8C21.5 6.5 14 9 14 15.5c0 4 2.5 7 7 8.5z" fill="#5fe0cf" stroke="#0a3f4c" stroke-width="2"/><path d="M4 17C6 9 12 4.5 19 4.5c4 0 7 1.5 8.5 4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'),
    crab: svg(32, 25, '<path d="m8 16-6 1-1 6M24 16l6 1 1 6M9 19l-4 4M23 19l4 4M11 14 9 5M21 14l2-9" fill="none" stroke="#ff5b2e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="16" cy="16.5" rx="9" ry="6.5" fill="#ff5b2e"/><circle cx="9" cy="4.5" r="3.6" fill="#fff"/><circle cx="23" cy="4.5" r="3.6" fill="#fff"/><circle cx="9.5" cy="4.8" r="1.9" fill="#1a1420"/><circle cx="22.5" cy="4.8" r="1.9" fill="#1a1420"/>'),
  };

  /* 3D 縮圖還沒畫好之前的替代圖 */
  const ART = {
    teapot: svg(64, 64, '<path d="M50 27c13-4 14 16 1 17" fill="none" stroke="#fff1dc" stroke-width="5"/><path d="M14 37c-7-1-5-10-10-14" fill="none" stroke="#2353d6" stroke-width="7" stroke-linecap="round"/><ellipse cx="32" cy="39" rx="21" ry="18" fill="#2353d6"/><path d="M20 22h24l-5-7H25z" fill="#2353d6"/><path d="M19 23h26" stroke="#fff1dc" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="12" r="4.5" fill="#ff6a3c"/><g fill="#fff1dc"><circle cx="32" cy="32.5" r="4"/><circle cx="38" cy="37" r="4"/><circle cx="35.7" cy="44" r="4"/><circle cx="28.3" cy="44" r="4"/><circle cx="26" cy="37" r="4"/></g><circle cx="32" cy="39" r="3.2" fill="#ff6a3c"/>'),
    conch: svg(64, 64, '<path d="M8 34C8 18 22 8 36 12c14 3 22 14 20 26-2 14-16 20-28 16C16 51 8 46 8 34z" fill="#ffd9c2"/><path d="M54 22c4-6 6-10 7-16-6 2-11 4-16 9z" fill="#ff9a86"/><path d="M42 50C28 50 20 42 21 33c1-8 9-13 17-11 6 2 9 8 7 13-2 4-7 6-10 3" fill="none" stroke="#e4604f" stroke-width="4.5" stroke-linecap="round"/><path d="M12 42c6 9 16 14 27 12" fill="none" stroke="#ff9a86" stroke-width="4" stroke-linecap="round"/>'),
    float: svg(64, 64, '<circle cx="32" cy="35" r="24" fill="#6fd8bf"/><circle cx="23" cy="25" r="6" fill="#e9fffa"/><g fill="none" stroke="#e0b878" stroke-width="3.4"><circle cx="32" cy="35" r="24"/><ellipse cx="32" cy="35" rx="11" ry="24"/><path d="M9 28c14 7 32 7 46 0M9 43c14 7 32 7 46 0"/></g><circle cx="32" cy="8" r="4.5" fill="none" stroke="#e0b878" stroke-width="3.4"/>'),
    bell: svg(64, 64, '<circle cx="32" cy="9" r="5" fill="none" stroke="#c08a3a" stroke-width="4"/><path d="M32 13c12 0 15 9 15 20 0 7 3 12 9 17H8c6-5 9-10 9-17 0-11 3-20 15-20z" fill="#d99f3e"/><path d="M18 33h28M12 46h40" stroke="#ffe39a" stroke-width="3.4" stroke-linecap="round"/><circle cx="32" cy="55" r="5" fill="#8c5a24"/><path d="M24 20c-2 4-2.5 8-2.5 12" stroke="#ffeebc" stroke-width="3" stroke-linecap="round" fill="none"/>'),
    can: svg(64, 64, '<g transform="rotate(14 32 32)"><rect x="15" y="8" width="34" height="48" rx="6" fill="#dfe6ea"/><path d="M14 14h36v36H14z" fill="#ffcf33"/><path d="M14 42c6-5 12 5 18 0s12 5 18 0v8H14z" fill="#0f8f96"/><circle cx="32" cy="28" r="10" fill="#f0502e"/><circle cx="29" cy="30" r="2.6" fill="#fff"/><circle cx="35" cy="26" r="3.4" fill="#fff"/></g>'),
    bare: svg(64, 64, '<path d="M20 48C8 44 8 26 20 18c12-7 28-2 32 10 3 10-4 20-14 20-8 0-13-7-10-13 2-4 8-5 10-1" fill="none" stroke="#ffd9c8" stroke-width="10" stroke-linecap="round"/><path d="m20 34 3.5 7.5 8 1-6 5.5 1.7 8-7.2-4-7.2 4 1.7-8-6-5.5 8-1z" fill="#ffd257" stroke="#fff6dc" stroke-width="2" stroke-linejoin="round"/>'),
  };

  const CAUSE = {
    J: '腳沒抬高，絆了一大跤', R: '忘了縮頭，撞個正著', X: '一頭撞上去，眼冒金星', L: '跟船底硬碰硬，船底贏了',
    gap: '一腳踩空，掉進海溝', wall: '忘了轉彎，一路衝回海裡', bump: '左搖右晃，被大浪追上',
  };

  // 手勢示意：手指往某個方向滑
  const swipe = dir => {
    const a = { left: 180, right: 0, up: -90, down: 90 }[dir];
    return `<span class="swipe">${svg(52, 46, `<g transform="rotate(${a} 26 23)"><path d="M6 23h34M31 12l12 11-12 11" fill="none" stroke="#ec471b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="${{ left: 40, right: 12, up: 26, down: 26 }[dir]}" cy="${{ left: 23, right: 23, up: 36, down: 10 }[dir]}" r="9" fill="#05343f"/>`)}</span>`;
  };

  G.UI = class {
    constructor(on = {}) {
      this.on = on; this.name = 'load'; this.icons = {}; this.save = { pearls: 0, owned: ['teapot'], sel: 'teapot', muted: false }; this.last = {}; this.p = 0;
      this.app = $('app');
      const call = (k, ...a) => { if (this.on[k]) this.on[k](...a); };
      // 只有按鈕所在的畫面正開著才算數，避免跟鍵盤操作重複觸發
      // 結算剛跳出來的那一瞬間不收點擊，免得還在拚命滑就按到
      const bind = (id, scr, fn) => $(id).addEventListener('click', () => { if (this.name !== scr || performance.now() < this.armed) return; call('click'); fn(); });
      bind('b-start', 'title', () => call('start')); bind('b-shop', 'title', () => call('shop'));
      bind('b-pause', 'run', () => call('pause'));
      bind('b-resume', 'pause', () => call('resume')); bind('b-redo', 'pause', () => call('again')); bind('b-home1', 'pause', () => call('home'));
      bind('b-again', 'over', () => call('again')); bind('b-shop2', 'over', () => call('shop')); bind('b-home2', 'over', () => call('home'));
      bind('b-close', 'shop', () => call('closeShop'));
      this.mutes = [...document.querySelectorAll('.mute')];
      for (const b of this.mutes) b.addEventListener('click', () => { this.setMuted(!this.save.muted); call('mute', this.save.muted); call('click'); });

      for (const k of document.querySelectorAll('[data-i]')) k.innerHTML = ICON[k.dataset.i];
      for (const p of document.querySelectorAll('.pi')) p.innerHTML = ICON.pearl;
      $('b-pause').innerHTML = ICON.pause; $('b-close').innerHTML = ICON.close; $('b-home2').innerHTML = ICON.home; $('b-share').innerHTML = ICON.share;
      $('chase').innerHTML = ICON.wave.replace('<svg', '<svg class="wave"') + ICON.crab.replace('<svg', '<svg class="crab"');
      this.screens = ['title', 'run', 'pause', 'over', 'shop'].map(n => [n, $('s-' + n)]);
      this.buildShop();

      // 說明文字跟著玩家實際用的裝置走
      addEventListener('pointerdown', e => { this.keys = false; this.app.dataset.input = e.pointerType === 'mouse' ? 'key' : 'touch'; }, true);
      addEventListener('keydown', () => { this.keys = true; this.app.dataset.input = 'key'; }, true);
      this.setMuted(false); this.setSave(this.save); this.show('load');
    }

    show(name) {
      const was = this.name; this.name = name; this.app.dataset.screen = name; if (was !== name) this.armed = name === 'over' && was === 'run' ? performance.now() + 500 : 0;
      const open = { load: ['title'], title: ['title'], run: ['run'], pause: ['pause'], over: ['over'], shop: ['shop'] }[name] || [];
      for (const [n, el] of this.screens) el.inert = !open.includes(n);
      if (name === 'run') { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (was !== 'pause') { this.last = {}; this.hint(null); $('pops').textContent = ''; $('toast').className = ''; } return; }
      // 從殼鋪回來時焦點回到原本的按鈕；結算晚半秒才給焦點，死前連按的空白鍵不會直接重來
      const f = was === 'shop' && { title: 'b-shop', over: 'b-shop2' }[name] || { title: 'b-start', pause: 'b-resume', over: 'b-again', shop: 'b-close' }[name];
      clearTimeout(this.focusT);
      if (f) this.focusT = setTimeout(() => { if (this.name === name) $(f).focus({ preventScroll: true, focusVisible: !!this.keys }); }, name === 'over' && was !== 'shop' ? 500 : 0);
    }

    // 前三分之一是下載程式，之後是主程式在畫貼圖、蓋場景
    load(p) { this.p = Math.max(this.p, Math.min(1, p)); this.app.style.setProperty('--p', .34 + this.p * .66); }
    fail(msg) { this.show('load'); $('loading').className = 'bad'; $('loadmsg').textContent = msg; }

    /* 殼的圖：有 3D 縮圖就用，沒有就用替代圖 */
    art(type) {
      if (this.icons[type]) { const i = new Image(); i.src = this.icons[type]; i.alt = ''; i.draggable = false; return i; }
      const t = document.createElement('template'); t.innerHTML = ART[type] || ART.teapot; return t.content.firstChild;
    }
    setIcons(map) { this.icons = { ...this.icons, ...map }; for (const t in G.SHELLS) this.cards[t].art.replaceChildren(this.art(t)); $('sel-art').replaceChildren(this.art(this.save.sel)); this.last.shell = undefined; }

    buildShop() {
      this.cards = {};
      for (const [type, s] of Object.entries(G.SHELLS)) {
        const li = document.createElement('li'), mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
        const art = mk('span', 'art'), head = mk('div', 'name'), btn = mk('button', 'btn'); btn.id = 'shell-' + type;
        art.append(this.art(type)); head.append(mk('h3', '', s.name), mk('em', '', s.tag)); li.append(art, head, mk('p', '', s.desc), btn); $('shells').append(li);
        btn.addEventListener('click', () => {
          if (this.name !== 'shop') return;
          const own = this.save.owned.includes(type);
          if (own && this.save.sel === type) return;
          if (!own && this.save.pearls < s.price) { btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); return; }
          if (this.on.click) this.on.click();
          const f = this.on[own ? 'pick' : 'buy']; if (f) f(type);
        });
        this.cards[type] = { li, art, btn };
      }
    }

    setSave(s) {
      const v = this.save = { ...this.save, ...s };
      $('record').hidden = !(v.best > 0 || v.pearls > 0); $('rec-pearls').textContent = num(v.pearls); $('rec-score').textContent = num(v.best); $('rec-dist').textContent = num(v.bestDist);
      $('s-pearls').textContent = num(v.pearls); if (this.total) this.total.textContent = `共 ${num(v.pearls)} 顆`; $('sel-art').replaceChildren(this.art(v.sel)); this.setMuted(!!v.muted);
      for (const [type, c] of Object.entries(this.cards)) {
        const own = v.owned.includes(type), sel = v.sel === type, info = G.SHELLS[type], short = info.price - v.pearls;
        c.li.className = sel ? 'sel' : !own && short > 0 ? 'lock' : '';
        c.btn.className = 'btn' + (sel ? ' on' : own ? '' : short > 0 ? ' poor' : ' go');
        c.btn.setAttribute('aria-disabled', sel || (!own && short > 0));
        if (sel) c.btn.textContent = '正背著';
        else if (own) c.btn.textContent = '換這個';
        else if (short > 0) c.btn.textContent = `還差 ${num(short)} 顆`;
        else { c.btn.innerHTML = ICON.pearl; c.btn.append(num(info.price)); }
        c.btn.setAttribute('aria-label', sel ? `${info.name}，正背著` : own ? `換成${info.name}` : short > 0 ? `${info.name}要 ${info.price} 顆珍珠，還差 ${short} 顆` : `用 ${info.price} 顆珍珠買${info.name}`);
      }
    }
    setMuted(m) { this.save.muted = m; for (const b of this.mutes) { b.innerHTML = m ? ICON.muted : ICON.sound; b.setAttribute('aria-label', m ? '開啟聲音' : '關閉聲音'); } }

    /* 每格都會呼叫，只有變了才動 DOM */
    hud(h) {
      const L = this.last, set = (k, v, fn) => { if (L[k] !== v) { L[k] = v; fn(v); } };
      set('score', Math.floor(h.score), v => { $('score').textContent = num(v); });
      set('dist', Math.floor(h.dist), v => { $('dist').textContent = num(v) + ' 公尺'; });
      set('pearls', h.pearls, v => { $('pearls').textContent = num(v); });
      set('danger', Math.round((h.danger || 0) * 40) / 40, v => { $('chase').style.setProperty('--d', v); $('chase').classList.toggle('hot', v > .5); });
      set('shell', h.shell || 'bare', v => {
        const chip = $('chip'), s = G.SHELLS[v]; chip.className = s ? '' : 'bare';
        $('chip-art').replaceChildren(this.art(v)); $('chip-name').textContent = s ? s.name : '裸奔中'; $('chip-tag').textContent = s ? s.tag : '分數 ×2';
        $('pips').style.display = v === 'bell' ? '' : 'none'; $('fuel').style.display = 'none'; L.hp = L.fuel = undefined;
        if (s) { void chip.offsetWidth; chip.classList.add('pop'); }
      });
      if (h.shell === 'bell') set('hp', h.hp, v => { [...$('pips').children].forEach((e, i) => e.classList.toggle('on', i < v)); $('chip-tag').textContent = `還能撞 ${v} 次`; });
      if (h.shell === 'can') set('fuel', Math.round((h.dash || 0) * 60) / 60, v => {
        const f = $('fuel'); f.style.display = v > 0 ? '' : 'none'; f.firstChild.style.transform = `scaleX(${v})`; const t = v > 0 ? '噴射中' : '噴完了，還能擋一下'; if ($('chip-tag').textContent !== t) $('chip-tag').textContent = t;
      });
    }

    toast(title, sub) {
      const t = $('toast'); t.children[0].textContent = title; t.children[1].textContent = sub || '';
      t.classList.add('on'); clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('on'), 2200);
    }
    pop(text, kind = 'info') {
      const box = $('pops'), s = document.createElement('span'), hold = .35 + .1 * text.length; s.className = kind; s.textContent = text; s.style.setProperty('--hold', hold + 's');
      while (box.children.length > ($('toast').classList.contains('on') ? 0 : 2)) box.firstChild.remove();
      for (const [i, e] of [...box.children].reverse().entries()) e.style.bottom = (i + 1) * 1.15 + 'em';
      box.append(s); setTimeout(() => s.remove(), hold * 1000 + 350);
    }

    hint(key, dirs = []) {
      const el = $('hint'), id = key + dirs; if (this.hintId === id) return; this.hintId = id;
      if (!key) { el.classList.remove('on'); return; }
      const both = dirs.length > 1, side = dirs[0] < 0 ? 'left' : 'right', word = side === 'left' ? '左' : '右';
      const [keys, kText, tText] = {
        lane: [['left', 'right'], '換道', '左右滑，換車道'], jump: [['up'], '跳過去', '往上滑，跳過去'], roll: [['down'], '縮進殼裡滾過去', '往下滑，縮進殼裡滾'],
        turn: both ? [['left', 'right'], '岔路，選一邊轉彎', '岔路，往左或往右滑'] : [[side], `往${word}轉彎`, `往${word}滑，轉彎`],
      }[key];
      el.innerHTML = `<span class="keyset k">${keys.map(k => `<kbd>${ICON[k]}</kbd>`).join('')}</span><span class="keyset t">${keys.map(swipe).join('')}</span><span class="k">${kText}</span><span class="t">${tText}</span>`;
      el.classList.add('on');
    }

    over(r) {
      $('o-title').textContent = CAUSE[r.cause] || '被大浪捲走了';
      $('o-score').textContent = num(r.score); $('badge').hidden = !r.isBest; $('o-best').textContent = r.isBest ? '' : `最高分 ${num(r.best)}`; $('o-best').hidden = !!r.isBest;
      for (const [id, v, unit] of [['o-dist', num(r.dist), '公尺'], ['o-pearls', '+' + num(r.pearls), `共 ${num(r.total)} 顆`], ['o-near', num(r.near), '次']]) {
        const s = document.createElement('small'); s.textContent = unit; $(id).textContent = v; $(id).append(s); if (id === 'o-pearls') this.total = s;
      }
      this.show('over');
    }
  };
})();
