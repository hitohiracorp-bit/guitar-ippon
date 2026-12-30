/* ギター1本で大武道館 — ライブの絵（canvas）。人も街もすべて図形で描く */
(function (G) {
  'use strict';
  const SKY = {
    day: ['#8EC5E8', '#DCEFF7'], dusk: ['#3B2E5A', '#F08A5D'], evening: ['#2A2F5C', '#C76B7E'],
    night: ['#0E1230', '#2B2F5E'], venue: ['#08070F', '#1A1530']
  };
  const CLOTH = ['#E8505B', '#F4B942', '#4FB0C6', '#7B6FD0', '#5DBB63', '#EF8DB4', '#F2F2F2', '#3A3A48', '#D9824B', '#6C8EBF'];
  const SKIN = ['#F2D2B6', '#E6B894', '#C98E64', '#F5DCC8'];

  function Scene(canvas, size) {
    this.c = canvas; this.x = canvas.getContext('2d'); this.size = size || null;
    this.hearts = []; this.hype = 0; this.banner = '';
    this.people = []; this.slots = []; this.coins = []; this.notes = [];
    this.target = 0; this.place = null; this.beatPhase = 0; this.singing = false;
    this.police = null; this.flash = 0; this.t = 0; this.lightColors = ['#FF5C8A', '#5CC8FF', '#FFE45C', '#7CFF8A'];
    this.resize();
  }
  Scene.prototype.resize = function () {
    const r = this.size ? { width: this.size.w, height: this.size.h } : this.c.getBoundingClientRect();
    const d = this.size ? (this.size.d || 1) : Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(this.size ? 40 : 200, r.width); this.H = Math.max(this.size ? 30 : 150, r.height);
    this.c.width = Math.round(this.W * d); this.c.height = Math.round(this.H * d);
    this.x.setTransform(d, 0, 0, d, 0, 0);
    this.gy = this.H * (this.H / this.W > 0.8 ? 0.6 : 0.72);
  };
  Scene.prototype.setup = function (place, loadout) {
    this.place = place; this.load = loadout; this.people = []; this.coins = []; this.notes = [];
    this.target = 0; this.police = null; this.venue = G.isVenue(place.id);
    this.caseCoins = 0; this.hearts = [];
    // 街の建物などは毎回少し変える
    const r = G.rng(place.id.length * 977 + 13);
    this.bld = []; for (let i = 0; i < 14; i++) this.bld.push({ w: 0.06 + r() * 0.08, h: 0.25 + r() * 0.4, c: r(), win: r() });
    this.stars = []; for (let i = 0; i < 40; i++) this.stars.push({ x: r(), y: r() * 0.5, s: r() });
    this.clouds = []; for (let i = 0; i < 5; i++) this.clouds.push({ x: r(), y: 0.08 + r() * 0.3, w: 0.08 + r() * 0.1 });
  };
  Scene.prototype.setAudience = function (n) { this.target = n; };
  Scene.prototype.coin = function () { this.coins.push({ x: this.W * 0.5 + (Math.random() - 0.5) * 80, y: this.gy - 60, vy: -2, t: 0 }); };
  Scene.prototype.callPolice = function () { this.police = { x: this.W + 30, stop: this.W * 0.66 }; };
  Scene.prototype.boost = function () { this.flash = 1; };

  function person(x, ctx, X, Y, s, col, skin, walk, bob, hair) {
    const leg = walk ? Math.sin(walk) * 5 * s : 0;
    ctx.strokeStyle = '#2B2A35'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X - 3 * s, Y - 14 * s); ctx.lineTo(X - 3 * s - leg, Y);
    ctx.moveTo(X + 3 * s, Y - 14 * s); ctx.lineTo(X + 3 * s + leg, Y); ctx.stroke();
    ctx.fillStyle = col;
    rr(ctx, X - 7 * s, Y - 34 * s - bob, 14 * s, 22 * s, 5 * s); ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(X, Y - 41 * s - bob, 7 * s, 0, 7); ctx.fill();
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(X, Y - 43 * s - bob, 7 * s, Math.PI, 0); ctx.fill();
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  Scene.prototype.drawBack = function () {
    const ctx = this.x, W = this.W, H = this.H, gy = this.gy, p = this.place;
    const sky = SKY[this.venue ? 'venue' : p.sky];
    const g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!this.venue && (p.sky === 'night' || p.sky === 'evening')) {
      ctx.fillStyle = '#FFFFFF';
      this.stars.forEach(s => { ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(this.t * 0.001 + s.s * 9)); ctx.fillRect(s.x * W, s.y * gy, 1.5, 1.5); });
      ctx.globalAlpha = 1;
    }
    if (!this.venue) {
      if (p.sky === 'dusk') { // 沈む夕日
        const sx = W * 0.8, sy = gy * 0.62, gl = ctx.createRadialGradient(sx, sy, 4, sx, sy, W * 0.35);
        gl.addColorStop(0, 'rgba(255,200,120,.75)'); gl.addColorStop(1, 'rgba(255,140,90,0)');
        ctx.fillStyle = gl; ctx.fillRect(0, 0, W, gy);
        ctx.fillStyle = '#FFD27A'; ctx.beginPath(); ctx.arc(sx, sy, Math.min(W, H) * 0.07, 0, 7); ctx.fill();
      } else if (p.sky === 'night' || p.sky === 'evening') { // 月
        const mx = W * 0.84, my = gy * 0.16, mr = Math.min(W, H) * 0.045;
        const gl = ctx.createRadialGradient(mx, my, 2, mx, my, mr * 4);
        gl.addColorStop(0, 'rgba(255,245,210,.35)'); gl.addColorStop(1, 'rgba(255,245,210,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(mx, my, mr * 4, 0, 7); ctx.fill();
        ctx.fillStyle = '#FFF4C8'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(200,190,150,.35)'; ctx.beginPath(); ctx.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.22, 0, 7); ctx.arc(mx + mr * 0.25, my + mr * 0.3, mr * 0.16, 0, 7); ctx.fill();
      }
      if (p.sky === 'day' || p.sky === 'dusk') { // 雲
        ctx.fillStyle = p.sky === 'day' ? 'rgba(255,255,255,.85)' : 'rgba(255,190,170,.45)';
        this.clouds.forEach(c => {
          const x = ((c.x + this.t * 0.000008) % 1.2 - 0.1) * W, y = c.y * gy, w = c.w * W;
          ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.28, 0, 0, 7); ctx.ellipse(x + w * 0.45, y - w * 0.15, w * 0.5, w * 0.3, 0, 0, 7); ctx.fill();
        });
      }
    }
    if (this.venue) return this.drawVenue();
    const id = p.id;
    if (id === 'river') {
      ctx.fillStyle = '#2C3E66'; // 遠くの鉄橋
      ctx.fillRect(0, gy * 0.62, W, 6);
      for (let i = 0; i < 9; i++) ctx.fillRect(i * W / 8, gy * 0.62, 5, gy * 0.2);
      ctx.fillStyle = '#3F6E8C'; ctx.fillRect(0, gy * 0.8, W, gy * 0.12);
      ctx.fillStyle = 'rgba(255,200,150,.35)'; for (let i = 0; i < 6; i++) ctx.fillRect((i * 0.17 + (this.t * 0.00002) % 0.17) * W, gy * 0.85, 30, 2);
      ctx.fillStyle = '#5C8A4A'; ctx.fillRect(0, gy * 0.92, W, H);
    } else if (id === 'shotengai') {
      const cols = ['#C94F4F', '#3F7FBF', '#E0A030', '#4F9F6F', '#9F5FBF'];
      for (let i = 0; i < 7; i++) {
        const x = i * W / 6 - 20, w = W / 6 - 6;
        ctx.fillStyle = '#E9DCC4'; ctx.fillRect(x, gy * 0.3, w, gy * 0.7);
        ctx.fillStyle = cols[i % 5];
        for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#FFFFFF' : cols[i % 5]; ctx.fillRect(x + k * w / 6, gy * 0.48, w / 6, 14); }
        ctx.fillStyle = '#6B5A48'; ctx.fillRect(x + w * 0.15, gy * 0.6, w * 0.7, gy * 0.4);
        ctx.fillStyle = '#FFE9A8'; ctx.fillRect(x + w * 0.2, gy * 0.64, w * 0.6, gy * 0.18);
      }
      ctx.fillStyle = '#B8A88E'; ctx.fillRect(0, gy * 0.24, W, 8); // アーケード
      ctx.fillStyle = '#9C9384'; ctx.fillRect(0, gy, W, H);
    } else if (id === 'station') {
      ctx.fillStyle = '#3B3F5C'; ctx.fillRect(W * 0.15, gy * 0.25, W * 0.7, gy * 0.75);
      ctx.fillStyle = '#FFE08A'; for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) ctx.fillRect(W * 0.18 + i * W * 0.066, gy * 0.35 + j * gy * 0.14, W * 0.04, gy * 0.07);
      ctx.fillStyle = '#F2F2F2'; ctx.beginPath(); ctx.arc(W * 0.5, gy * 0.18, 16, 0, 7); ctx.fill();
      ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W * 0.5, gy * 0.18); ctx.lineTo(W * 0.5, gy * 0.18 - 10); ctx.moveTo(W * 0.5, gy * 0.18); ctx.lineTo(W * 0.5 + 7, gy * 0.18); ctx.stroke();
      ctx.fillStyle = '#7A7A86'; ctx.fillRect(0, gy, W, H);
    } else if (id === 'bridge' || id === 'plaza') {
      this.bld.forEach((b, i) => {
        const x = (i / 14) * W * 1.1 - 20, h = b.h * gy * (id === 'plaza' ? 1.3 : 0.9);
        ctx.fillStyle = id === 'plaza' ? '#1E2140' : '#22264A'; ctx.fillRect(x, gy - h, b.w * W + 10, h);
        ctx.fillStyle = 'rgba(255,230,150,.6)';
        for (let yy = gy - h + 8; yy < gy - 10; yy += 14) for (let xx = x + 5; xx < x + b.w * W; xx += 12) if ((xx * yy + i) % 7 < 3) ctx.fillRect(xx, yy, 5, 6);
        if (id === 'plaza' && b.win > 0.6) { ctx.fillStyle = ['#FF4FA0', '#4FE0FF', '#FFD24F'][i % 3]; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(this.t * 0.004 + i); ctx.fillRect(x + 4, gy - h + 10, b.w * W - 4, 10); ctx.globalAlpha = 1; }
      });
      if (id === 'bridge') {
        ctx.fillStyle = '#20223A'; ctx.fillRect(0, gy * 0.86, W, gy * 0.14);
        for (let i = 0; i < 12; i++) { const x = ((i * 97 + this.t * 0.12) % (W + 60)) - 30; ctx.fillStyle = i % 2 ? '#FF5050' : '#FFF2B0'; ctx.fillRect(x, gy * 0.9, 10, 3); }
        ctx.fillStyle = '#5A5E78'; ctx.fillRect(0, gy, W, H);
        ctx.strokeStyle = '#9CA0B8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, gy - 30); ctx.lineTo(W, gy - 30); ctx.stroke();
        for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, gy - 30); ctx.lineTo(x, gy); ctx.stroke(); }
      } else { ctx.fillStyle = '#4A4A5E'; ctx.fillRect(0, gy, W, H); }
    } else if (id === 'park') {
      ctx.fillStyle = '#2E5A3A'; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(i * W / 7, gy * 0.75, W * 0.09, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#E8E0D0'; ctx.beginPath(); ctx.moveTo(W * 0.25, gy * 0.35); ctx.quadraticCurveTo(W * 0.5, gy * 0.05, W * 0.75, gy * 0.35); ctx.fill();
      ctx.fillStyle = '#8A7A68'; ctx.fillRect(W * 0.27, gy - 18, W * 0.46, 18);
      ctx.fillStyle = '#6E9A58'; ctx.fillRect(0, gy, W, H);
    }
  };
  Scene.prototype.drawVenue = function () {
    const ctx = this.x, W = this.W, H = this.H, gy = this.gy, id = this.place.id;
    const big = id === 'final' ? 2 : id === 'hall' ? 1 : 0;
    // スポットライト
    for (let i = 0; i < 3 + big * 2; i++) {
      const cx = W * (0.15 + i * 0.7 / (2 + big * 2)), sw = Math.sin(this.t * 0.0012 + i) * W * 0.12;
      const grd = ctx.createLinearGradient(cx, 0, cx + sw, gy);
      const col = this.lightColors[i % 4];
      grd.addColorStop(0, col + 'AA'); grd.addColorStop(1, col + '00');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(cx - 6, 0); ctx.lineTo(cx + 6, 0); ctx.lineTo(cx + sw + 70, gy); ctx.lineTo(cx + sw - 70, gy); ctx.fill();
    }
    if (big === 2) { // 大武道館の屋根と客席
      ctx.strokeStyle = '#C9A44A'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(W * 0.05, gy * 0.32); ctx.quadraticCurveTo(W * 0.5, -gy * 0.1, W * 0.95, gy * 0.32); ctx.stroke();
      ctx.fillStyle = '#C9A44A'; ctx.beginPath(); ctx.arc(W * 0.5, gy * 0.12, 6, 0, 7); ctx.fill();
    }
    if (big >= 1) { // 2階席のライト
      const n = big === 2 ? 220 : 90;
      for (let i = 0; i < n; i++) {
        const x = (i * 53.7 % 1) * W, y = gy * (0.36 + ((i * 0.618) % 1) * 0.3);
        ctx.fillStyle = this.lightColors[i % 4];
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(this.t * 0.006 + i);
        ctx.fillRect(x + Math.sin(this.beatPhase * 6.283 + i) * 2, y, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    }
    if (this.banner) { // ステージ奥の幕
      const bw = Math.min(W * 0.7, 520), bh = Math.max(26, gy * 0.12), by = gy * (big === 2 ? 0.2 : 0.1);
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(W / 2 - bw / 2, by, bw, bh);
      ctx.strokeStyle = big === 2 ? '#C9A44A' : '#5A4E80'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - bw / 2, by, bw, bh);
      ctx.fillStyle = '#FFF4DC'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 ' + Math.round(bh * 0.5) + 'px "BIZ UDPGothic","Yu Gothic UI",sans-serif';
      ctx.fillText(this.banner, W / 2, by + bh / 2 + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
    ctx.fillStyle = '#2A2238'; ctx.fillRect(0, gy - 6, W, 10); // ステージの縁
    ctx.fillStyle = '#1A1424'; ctx.fillRect(0, gy + 4, W, H);
  };

  Scene.prototype.drawProps = function () {
    if (this.venue) return;
    const ctx = this.x, W = this.W, H = this.H, gy = this.gy, id = this.place.id, sky = this.place.sky;
    const s = Math.min(2, Math.min(H, W * 0.8) / 190);
    const dark = sky === 'night' || sky === 'evening' || sky === 'dusk';
    // 演奏者の足もとの影
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(W * 0.5, gy + 2, 34 * s, 6 * s, 0, 0, 7); ctx.fill();
    if (id === 'shotengai') { // 旗の飾り
      for (let row = 0; row < 2; row++) {
        const y0 = gy * (0.1 + row * 0.1);
        ctx.strokeStyle = '#6B5A48'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, y0); ctx.quadraticCurveTo(W / 2, y0 + 24, W, y0); ctx.stroke();
        for (let i = 0; i < 22; i++) {
          const x = (i + 0.5) / 22 * W, y = y0 + 24 * (1 - Math.pow((x - W / 2) / (W / 2), 2)) * 0.5;
          ctx.fillStyle = ['#E8505B', '#F4B942', '#4FB0C6', '#5DBB63'][(i + row) % 4];
          ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 12 + Math.sin(this.t * 0.003 + i) * 1.5); ctx.fill();
        }
      }
    }
    if (id === 'station') { // 自販機
      const vx = W * 0.08, vw = 26 * s, vh = 52 * s;
      ctx.fillStyle = '#D9E4F2'; rr(ctx, vx, gy - vh, vw, vh, 3); ctx.fill();
      ctx.fillStyle = '#BFE3FF'; ctx.fillRect(vx + 3, gy - vh + 4, vw - 6, vh * 0.45);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = ['#E8505B', '#F4B942', '#5DBB63'][i % 3]; ctx.fillRect(vx + 5 + (i % 3) * (vw - 10) / 3, gy - vh + 7 + Math.floor(i / 3) * vh * 0.2, (vw - 14) / 3, vh * 0.12); }
      const gl = ctx.createRadialGradient(vx + vw / 2, gy - vh / 2, 4, vx + vw / 2, gy - vh / 2, vh);
      gl.addColorStop(0, 'rgba(190,230,255,.35)'); gl.addColorStop(1, 'rgba(190,230,255,0)'); ctx.fillStyle = gl; ctx.fillRect(vx - vh, gy - vh * 2, vh * 3, vh * 3);
    }
    if (id === 'park') { // ちょうちん
      for (let i = 0; i < 9; i++) {
        const x = W * (0.28 + i * 0.055), y = gy * 0.36 + Math.sin(i / 8 * Math.PI) * 10;
        ctx.fillStyle = i % 2 ? '#FF8A5C' : '#FFD25C'; ctx.beginPath(); ctx.ellipse(x, y, 5 * s * 0.7, 7 * s * 0.7, 0, 0, 7); ctx.fill();
      }
    }
    // 街灯（夕方〜夜）
    if (dark && id !== 'park') {
      [0.2, 0.8].forEach((fx, k) => {
        if (id === 'station' && k === 0) return;
        const lx = W * fx, top = gy - 110 * s;
        const cone = ctx.createRadialGradient(lx, gy, 4, lx, gy, 90 * s);
        cone.addColorStop(0, 'rgba(255,214,140,.32)'); cone.addColorStop(1, 'rgba(255,214,140,0)');
        ctx.fillStyle = cone; ctx.beginPath(); ctx.ellipse(lx, gy + 8, 90 * s, 26 * s, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#2A2838'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(lx, gy); ctx.lineTo(lx, top); ctx.lineTo(lx + 12 * s * (k ? -1 : 1), top); ctx.stroke();
        const hx = lx + 12 * s * (k ? -1 : 1);
        const glow = ctx.createRadialGradient(hx, top + 3, 1, hx, top + 3, 40 * s);
        glow.addColorStop(0, 'rgba(255,230,170,.9)'); glow.addColorStop(1, 'rgba(255,230,170,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(hx, top + 3, 40 * s, 0, 7); ctx.fill();
      });
    }
    if (id === 'river') { // 手前の草
      ctx.strokeStyle = '#3F6E36'; ctx.lineWidth = 2;
      for (let i = 0; i < 40; i++) {
        const x = (i * 37.3 % 1) * W + (i * 13) % 20, b = H - 2, h = 10 + (i * 7) % 16;
        ctx.beginPath(); ctx.moveTo(x, b); ctx.quadraticCurveTo(x + 3, b - h / 2, x + 2 + Math.sin(this.t * 0.002 + i) * 3, b - h); ctx.stroke();
      }
    }
    // 演奏者を照らす明かり（暗い場所）
    if (dark) {
      const sp = ctx.createRadialGradient(W * 0.5, gy - 40 * s, 10, W * 0.5, gy - 40 * s, 110 * s);
      sp.addColorStop(0, 'rgba(255,225,170,.22)'); sp.addColorStop(1, 'rgba(255,225,170,0)');
      ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(W * 0.5, gy - 40 * s, 110 * s, 0, 7); ctx.fill();
    }
  };

  Scene.prototype.drawMembers = function (X, Y, s) {
    const ctx = this.x, mem = (this.load && this.load.members) || [], hit = this.singing ? Math.max(0, Math.sin(this.beatPhase * Math.PI * 2)) : 0;
    const ms = s * 1.35;
    if (mem.includes('kit')) { // ドラムのミオ（少しうしろ）
      const dx = X - 78 * s, dy = Y - 4 * s;
      person(null, ctx, dx, dy - 4 * s, ms * 0.95, '#7B6FD0', '#F2D2B6', 0, hit * 2, '#8A3A5A');
      ctx.fillStyle = '#E8E8F0'; ctx.beginPath(); ctx.arc(dx, dy - 12 * s, 13 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#C93A3A'; ctx.beginPath(); ctx.arc(dx, dy - 12 * s, 10 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#D9D9E0'; rr(ctx, dx + 12 * s, dy - 26 * s, 12 * s, 6 * s, 2); ctx.fill();
      ctx.strokeStyle = '#C9A44A'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(dx - 22 * s, dy - 40 * s - hit * 2); ctx.lineTo(dx - 8 * s, dy - 38 * s); ctx.stroke();
      ctx.strokeStyle = '#9A9AA8'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(dx - 15 * s, dy - 39 * s); ctx.lineTo(dx - 15 * s, dy); ctx.stroke();
    } else if (mem.includes('cajon')) { // カホンのケンタ（箱に座る）
      const cx = X - 68 * s, cy = Y;
      ctx.fillStyle = '#B07A44'; rr(ctx, cx - 9 * s, cy - 24 * s, 18 * s, 24 * s, 2); ctx.fill();
      ctx.fillStyle = '#3A2614'; ctx.beginPath(); ctx.arc(cx, cy - 10 * s, 3.5 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#5DBB63'; rr(ctx, cx - 7 * s, cy - 50 * s, 14 * s, 26 * s, 5 * s); ctx.fill();
      ctx.fillStyle = '#E6B894'; ctx.beginPath(); ctx.arc(cx, cy - 58 * s, 7.5 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#2B2320'; ctx.beginPath(); ctx.arc(cx, cy - 60 * s, 7.5 * s, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#F4B942'; ctx.fillRect(cx - 8 * s, cy - 64 * s, 16 * s, 3 * s); // バンダナ
      ctx.strokeStyle = '#5DBB63'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + 5 * s, cy - 44 * s); ctx.lineTo(cx + 12 * s, cy - 22 * s + hit * 4 * s); ctx.stroke();
      ctx.strokeStyle = '#2B2A35'; ctx.lineWidth = 3.5 * s;
      ctx.beginPath(); ctx.moveTo(cx - 3 * s, cy - 24 * s); ctx.lineTo(cx + 10 * s, cy - 22 * s); ctx.lineTo(cx + 10 * s, cy); ctx.stroke();
    }
    if (mem.includes('bass')) { // ベースのゴウ（アンプの右）
      const bx = X + ((this.load.amp && this.load.amp.vol > 0) ? 100 : 66) * s, by = Y;
      person(null, ctx, bx, by, ms, '#3A3A48', '#C98E64', 0, hit * 1.2, '#1E1B26');
      ctx.save(); ctx.translate(bx - 2 * s, by - 34 * ms / 1.35 * 1.0); ctx.rotate(-0.55);
      ctx.fillStyle = '#2B1E14'; ctx.fillRect(4 * s, -2.5 * s, 46 * s, 4 * s);
      ctx.fillStyle = '#1E4A7A'; rr(ctx, -14 * s, -8 * s, 22 * s, 16 * s, 7 * s); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#26232E'; rr(ctx, bx + 12 * s, by - 18 * s, 14 * s, 18 * s, 3); ctx.fill(); // 背負ってきたアンプ
    }
  };

  Scene.prototype.drawPlayer = function () {
    const ctx = this.x, W = this.W, gy = this.gy, s = Math.min(2, Math.min(this.H, this.W * 0.8) / 190);
    const X = W * 0.5, Y = gy - 2, bob = this.singing ? Math.abs(Math.sin(this.beatPhase * Math.PI)) * 3 : 0;
    const L = this.load;
    // アンプ
    if (L.amp && L.amp.vol > 0) {
      const aw = (14 + L.amp.vol * 4) * s, ah = (12 + L.amp.vol * 5) * s;
      ctx.fillStyle = '#26232E'; rr(ctx, X + 30 * s, Y - ah, aw, ah, 3); ctx.fill();
      ctx.fillStyle = '#4A4656'; rr(ctx, X + 30 * s + 3, Y - ah + 3, aw - 6, ah * 0.7, 2); ctx.fill();
      ctx.fillStyle = '#C9A44A'; ctx.fillRect(X + 30 * s + 3, Y - ah * 0.22, aw - 6, 2);
    }
    // ギターケース（路上）
    if (!this.venue) {
      ctx.fillStyle = '#1E1B26'; rr(ctx, X - 36 * s, Y + 6 * s, 72 * s, 14 * s, 6 * s); ctx.fill();
      ctx.fillStyle = '#8A2E3E'; rr(ctx, X - 32 * s, Y + 8 * s, 64 * s, 10 * s, 5 * s); ctx.fill();
      ctx.fillStyle = '#E8C65A';
      for (let i = 0; i < Math.min(40, this.caseCoins); i++) { ctx.beginPath(); ctx.arc(X - 26 * s + (i * 13.7 % 52) * s, Y + 11 * s + (i * 7.3 % 6) * s, 1.8 * s, 0, 7); ctx.fill(); }
    }
    this.drawMembers(X, Y, s);
    // 足
    ctx.strokeStyle = '#22202C'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X - 5 * s, Y - 22 * s); ctx.lineTo(X - 8 * s, Y); ctx.moveTo(X + 5 * s, Y - 22 * s); ctx.lineTo(X + 8 * s, Y); ctx.stroke();
    // 体
    ctx.fillStyle = '#3B3550'; rr(ctx, X - 11 * s, Y - 52 * s - bob, 22 * s, 32 * s, 7 * s); ctx.fill();
    // 頭
    ctx.fillStyle = '#F2D2B6'; ctx.beginPath(); ctx.arc(X, Y - 62 * s - bob, 10 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#1E1B26'; ctx.beginPath(); ctx.arc(X, Y - 65 * s - bob, 10.5 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    // 口
    ctx.fillStyle = '#7A2E2E';
    const mo = this.singing ? 1.5 + Math.abs(Math.sin(this.t * 0.02)) * 2.5 : 1;
    ctx.beginPath(); ctx.ellipse(X, Y - 57 * s - bob, 2.5 * s, mo * s, 0, 0, 7); ctx.fill();
    // ギター
    const g = L.guitar, col = GCOL[g.id] || '#C98A4A';
    ctx.save(); ctx.translate(X - 2 * s, Y - 34 * s - bob); ctx.rotate(-0.45);
    ctx.fillStyle = '#5A3A22'; ctx.fillRect(4 * s, -3 * s, 38 * s, 5 * s); // ネック
    ctx.fillStyle = '#2B1E14'; ctx.fillRect(40 * s, -4 * s, 8 * s, 7 * s);
    ctx.fillStyle = col;
    if (g.electric) { rr(ctx, -16 * s, -10 * s, 24 * s, 20 * s, 8 * s); ctx.fill(); }
    else { ctx.beginPath(); ctx.ellipse(-8 * s, 0, 15 * s, 12 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#2B1E14'; ctx.beginPath(); ctx.arc(-4 * s, 0, 3.5 * s, 0, 7); ctx.fill(); }
    ctx.restore();
    // 腕
    ctx.strokeStyle = '#3B3550'; ctx.lineWidth = 5 * s;
    const strumY = this.singing ? Math.sin(this.beatPhase * Math.PI * 4) * 4 * s : 0;
    ctx.beginPath(); ctx.moveTo(X + 9 * s, Y - 46 * s - bob); ctx.lineTo(X + 4 * s, Y - 30 * s - bob + strumY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X - 9 * s, Y - 46 * s - bob); ctx.lineTo(X + 18 * s, Y - 50 * s - bob); ctx.stroke();
    // ねこ（河川敷）
    if (this.place.id === 'river') {
      const cx = X - 70 * s, cy = Y + 2;
      ctx.fillStyle = '#E8A040'; ctx.beginPath(); ctx.ellipse(cx, cy - 6 * s, 9 * s, 6 * s, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(cx - 8 * s, cy - 12 * s, 5 * s, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 12 * s, cy - 15 * s); ctx.lineTo(cx - 11 * s, cy - 20 * s); ctx.lineTo(cx - 8 * s, cy - 16 * s); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 7 * s, cy - 16 * s); ctx.lineTo(cx - 4 * s, cy - 20 * s); ctx.lineTo(cx - 4 * s, cy - 14 * s); ctx.fill();
      ctx.strokeStyle = '#E8A040'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(cx + 8 * s, cy - 6 * s); ctx.quadraticCurveTo(cx + 16 * s, cy - 6 * s + Math.sin(this.t * 0.004) * 5, cx + 14 * s, cy - 16 * s); ctx.stroke();
    }
  };

  Scene.prototype.spawn = function (dir) {
    const W = this.W, gy = this.gy, s = Math.min(1.25, Math.min(this.H, W) / 300);
    const p = { x: dir > 0 ? -20 : W + 20, y: gy + 10 + Math.random() * (this.H - gy - 16), vx: dir * (0.6 + Math.random() * 0.6), state: 'walk', col: CLOTH[Math.floor(Math.random() * 10)], skin: SKIN[Math.floor(Math.random() * 4)], hair: Math.random() < 0.2 ? '#C9C2B8' : '#2B2320', w: Math.random() * 6, s: s * (0.8 + Math.random() * 0.25) };
    this.people.push(p); return p;
  };
  Scene.prototype.updatePeople = function (dt) {
    const W = this.W, gy = this.gy, s = Math.min(1.4, this.H / 230);
    if (this.venue) return;
    // 通行人
    const flow = this.place.traffic / 300;
    if (Math.random() < flow * dt * 0.0015 && this.people.length < 45) {
      this.spawn(Math.random() < 0.5 ? 1 : -1);
    }
    const stopped = this.people.filter(p => p.state !== 'walk').length;
    const want = Math.min(60, Math.round(this.target));
    if (stopped < want) { // いちばん近い通行人が足を止める
      const cand = this.people.filter(p => p.state === 'walk' && Math.abs(p.x - W * 0.5) < W * 0.45);
      if (!cand.length) { // 通りがかりがいなければ、端から歩いてくる
        const dir = Math.random() < 0.5 ? 1 : -1;
        cand.push(this.spawn(dir));
      }
      {
        const p = cand[Math.floor(Math.random() * cand.length)];
        const k = stopped, ring = Math.floor(k / 12), ang = (k % 12) / 11;
        const ps = Math.min(2, Math.min(this.H, W * 0.8) / 190); // 演奏者の大きさ
        const rad = Math.max(W * 0.2, 46 * ps) + ring * W * 0.06;
        p.tx = W * 0.5 + Math.cos(Math.PI * (0.04 + ang * 0.92)) * rad;
        p.ty = Math.min(this.H - 4, gy + 30 * ps + ring * 9 + Math.sin(Math.PI * ang) * 10 * ps);
        if (Math.abs(p.tx - W * 0.5) < 40 * ps) p.tx += (p.tx < W * 0.5 ? -40 : 40) * ps;
        p.state = 'go';
      }
    }
    this.people.forEach(p => {
      if (p.state === 'walk') { p.x += p.vx * dt * 0.06; p.w += dt * 0.012; }
      else if (p.state === 'go') {
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
        if (d < 2) { p.state = 'stand'; } else { p.x += dx / d * Math.min(d, dt * 0.08); p.y += dy / d * Math.min(d, dt * 0.08); p.w += dt * 0.012; }
      }
    });
    this.people = this.people.filter(p => p.x > -40 && p.x < W + 40);
  };

  Scene.prototype.drawPeople = function () {
    const ctx = this.x, W = this.W, gy = this.gy;
    if (this.venue) { // 客席：頭とペンライト
      const n = Math.min(260, Math.max(20, Math.round(this.target / (this.place.id === 'final' ? 40 : this.place.id === 'hall' ? 8 : 1.4))));
      const rows = 5;
      for (let i = 0; i < n; i++) {
        const row = i % rows, x = ((i * 0.618034) % 1) * W, y = gy + 14 + row * ((this.H - gy - 10) / rows);
        const jump = Math.max(0, Math.sin(this.beatPhase * 6.283 + i * 0.7)) * (this.hype / 100) * 5;
        ctx.fillStyle = '#0D0A14'; ctx.beginPath(); ctx.arc(x, y - jump, 6 + row, 0, 7); ctx.fill();
        if (this.hype > 40 && i % 3 === 0) {
          ctx.strokeStyle = this.lightColors[i % 4]; ctx.lineWidth = 2.5;
          const a = Math.sin(this.beatPhase * 6.283 + i) * 0.5;
          ctx.beginPath(); ctx.moveTo(x, y - 6 - jump); ctx.lineTo(x + Math.sin(a) * 16, y - 6 - jump - Math.cos(a) * 16); ctx.stroke();
        }
      }
      return;
    }
    const list = this.people.slice().sort((a, b) => a.y - b.y);
    list.forEach(p => {
      const bob = p.state === 'stand' ? Math.max(0, Math.sin(this.beatPhase * 6.283 + p.x)) * (this.hype / 100) * 3 : 0;
      person(null, ctx, p.x, p.y, p.s, p.col, p.skin, p.state === 'stand' ? 0 : p.w, bob, p.hair);
      if (p.state === 'stand' && this.hype > 60 && (Math.round(p.x) % 4 === 0)) { // スマホで撮る人
        const hx = p.x + 8 * p.s, hy = p.y - 52 * p.s - bob;
        ctx.fillStyle = '#1C1C24'; ctx.fillRect(hx - 3 * p.s, hy - 5 * p.s, 6 * p.s, 9 * p.s);
        ctx.fillStyle = 'rgba(200,230,255,.9)'; ctx.fillRect(hx - 2 * p.s, hy - 4 * p.s, 4 * p.s, 6 * p.s);
      }
    });
    if (this.hype > 50 && Math.random() < (this.hype - 45) / 900) {
      const st = this.people.filter(p => p.state === 'stand');
      if (st.length) { const p = st[Math.floor(Math.random() * st.length)]; this.hearts.push({ x: p.x, y: p.y - 60 * p.s, t: 0 }); }
    }
    ctx.font = '14px sans-serif';
    this.hearts.forEach(h => { h.t += 16; h.y -= 0.5; ctx.globalAlpha = Math.max(0, 1 - h.t / 1400); ctx.fillStyle = '#FF7AA2'; ctx.fillText('♥', h.x + Math.sin(h.t * 0.01) * 4, h.y); });
    ctx.globalAlpha = 1; this.hearts = this.hearts.filter(h => h.t < 1400);
    // おまわりさん
    if (this.police) {
      const P = this.police; if (P.x > P.stop) P.x -= 2;
      person(null, ctx, P.x, gy + 18, 1.2, '#2C3E7A', '#F2D2B6', P.x > P.stop ? this.t * 0.02 : 0, 0, '#2C3E7A');
      ctx.fillStyle = '#2C3E7A'; ctx.fillRect(P.x - 9, gy + 18 - 60, 18, 5);
    }
  };

  Scene.prototype.frame = function (dt) {
    this.t += dt;
    const ctx = this.x;
    this.drawBack();
    this.drawProps();
    this.drawPlayer();
    this.updatePeople(dt);
    this.drawPeople();
    // 投げ銭
    this.coins.forEach(c => { c.t += dt; c.vy += 0.012 * dt; c.y += c.vy * dt * 0.06; });
    this.coins = this.coins.filter(c => { if (c.y > this.gy + 8) { this.caseCoins++; return false; } return true; });
    ctx.fillStyle = '#F2D46A'; this.coins.forEach(c => { ctx.beginPath(); ctx.arc(c.x, c.y, 3, 0, 7); ctx.fill(); });
    // 音符
    if (this.singing && Math.random() < 0.04) this.notes.push({ x: this.W * 0.5 + 20, y: this.gy - 90, t: 0, ch: Math.random() < 0.5 ? '♪' : '♫' });
    ctx.font = '16px sans-serif'; ctx.fillStyle = '#FFFFFF';
    this.notes.forEach(n => { n.t += dt; n.y -= dt * 0.03; n.x += Math.sin(n.t * 0.005) * 0.6; ctx.globalAlpha = Math.max(0, 1 - n.t / 2000); ctx.fillText(n.ch, n.x, n.y); });
    ctx.globalAlpha = 1; this.notes = this.notes.filter(n => n.t < 2000);
    if (this.flash > 0) { ctx.fillStyle = 'rgba(255,240,200,' + (this.flash * 0.35) + ')'; ctx.fillRect(0, 0, this.W, this.H); this.flash = Math.max(0, this.flash - dt * 0.003); }
  };

  // 止まった絵（場所カード・結果画面）。人が集まりきるまで早送りしてから描く
  const snapCache = {};
  G.snapshot = function (placeId, w, h, opt) {
    opt = opt || {};
    const key = [placeId, w, h, opt.n || 0, opt.guitar || '', opt.amp || '', opt.hype || 0, opt.banner || '', (opt.members || []).join('+')].join('|');
    if (snapCache[key]) return snapCache[key];
    const cv = document.createElement('canvas');
    const sc = new Scene(cv, { w, h, d: Math.min(2, window.devicePixelRatio || 1) });
    const rnd = Math.random; Math.random = G.rng(placeId.length * 31 + (opt.n || 0));
    try {
      sc.setup(G.place(placeId), { guitar: G.guitar(opt.guitar || 'usedAco'), amp: G.amp(opt.amp || 'none'), members: opt.members || [] });
      sc.hype = opt.hype || 40; sc.singing = !!opt.singing; sc.banner = opt.banner || ''; sc.caseCoins = opt.coins || 0;
      sc.setAudience(opt.n || 0);
      const steps = opt.n ? 700 : 260;
      for (let i = 0; i < steps; i++) { sc.beatPhase = (i * 0.07) % 1; sc.updatePeople(40); sc.t += 40; }
      sc.hearts = []; sc.notes = [];
      sc.frame(16);
    } finally { Math.random = rnd; }
    return (snapCache[key] = cv.toDataURL('image/jpeg', 0.82));
  };

  // 楽器の絵（楽器店・準備画面）
  const GCOL = { usedAco: '#C98A4A', nylon: '#E0B070', dread: '#A86A34', twelve: '#F0D9A0', single: '#4FB0C6', humbuck: '#C93A3A' };
  G.guitarColor = id => GCOL[id] || '#C98A4A';
  G.gearIcon = function (kind, id) {
    const key = 'icon|' + kind + '|' + id;
    if (snapCache[key]) return snapCache[key];
    const d = 2, w = 120, h = 64, cv = document.createElement('canvas'); cv.width = w * d; cv.height = h * d;
    const ctx = cv.getContext('2d'); ctx.scale(d, d);
    if (kind === 'guitar') {
      const g = G.guitar(id), col = GCOL[id];
      ctx.save(); ctx.translate(40, 34); ctx.rotate(-0.12);
      ctx.fillStyle = '#5A3A22'; ctx.fillRect(14, -3, 56, 6);                // ネック
      ctx.fillStyle = '#D9C9A8'; for (let i = 0; i < 7; i++) ctx.fillRect(20 + i * 7, -3, 1, 6); // フレット
      ctx.fillStyle = '#2B1E14'; rr(ctx, 68, -6, 16, 12, 3); ctx.fill();         // ヘッド
      ctx.fillStyle = '#CFCFCF'; for (let i = 0; i < 3; i++) { ctx.fillRect(71 + i * 4, -9, 2, 3); ctx.fillRect(71 + i * 4, 6, 2, 3); }
      ctx.fillStyle = col;
      if (g.electric) {
        ctx.beginPath(); ctx.moveTo(-26, -12); ctx.quadraticCurveTo(-8, -22, 0, -14); ctx.quadraticCurveTo(18, -16, 16, -4);
        ctx.lineTo(16, 4); ctx.quadraticCurveTo(18, 16, 0, 14); ctx.quadraticCurveTo(-8, 22, -26, 14); ctx.quadraticCurveTo(-34, 0, -26, -12); ctx.fill();
        ctx.fillStyle = '#F2F2F2'; ctx.beginPath(); ctx.ellipse(-6, 4, 10, 7, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#222'; const n = g.id === 'humbuck' ? 2 : 3;
        for (let i = 0; i < n; i++) ctx.fillRect(-14 + i * (n === 2 ? 16 : 9), -5, g.id === 'humbuck' ? 7 : 4, 10);
      } else {
        ctx.beginPath(); ctx.ellipse(-16, 0, 18, 16, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(4, 0, 13, 12, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#2B1E14'; ctx.beginPath(); ctx.arc(2, 0, 5, 0, 7); ctx.fill();
        ctx.fillStyle = '#3A2614'; ctx.fillRect(-26, -5, 4, 10);
        if (g.id === 'usedAco') { ctx.strokeStyle = '#6E4A28'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-28, -8); ctx.lineTo(-20, -2); ctx.lineTo(-24, 6); ctx.stroke(); } // ひび
      }
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.5;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-24, i * 1.2); ctx.lineTo(70, i * 1.2); ctx.stroke(); }
      ctx.restore();
    } else if (kind === 'fx') {
      const COL = { drive: '#E0A030', chorus: '#4FB0C6', delay: '#5DBB63', reverb: '#7B6FD0', wah: '#3A3A48' };
      const x = 38, y = 6, bw = 44, bh = 54;
      ctx.fillStyle = COL[id] || '#888'; rr(ctx, x, y, bw, bh, 6); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(ctx, x + 3, y + bh - 16, bw - 6, 12, 3); ctx.fill();
      ctx.fillStyle = '#DCDCE4'; ctx.beginPath(); ctx.arc(x + bw / 2, y + bh - 10, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#1A1820'; for (let i = 0; i < (id === 'wah' ? 0 : 2); i++) { ctx.beginPath(); ctx.arc(x + 12 + i * 20, y + 12, 5, 0, 7); ctx.fill(); }
      if (id === 'wah') { ctx.fillStyle = '#1A1820'; rr(ctx, x + 4, y + 4, bw - 8, 24, 4); ctx.fill(); }
      ctx.fillStyle = '#FF5050'; ctx.beginPath(); ctx.arc(x + bw / 2, y + 24, 2, 0, 7); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText({ drive: 'DRIVE', chorus: 'CHORUS', delay: 'DELAY', reverb: 'REVERB', wah: 'WAH' }[id] || '', x + bw / 2, y + 36); ctx.textAlign = 'left';
    } else {
      const a = G.amp(id);
      if (a.vol === 0) { // アンプなし：ケーブルだけ
        ctx.strokeStyle = '#8A86A0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, 40); ctx.bezierCurveTo(40, 10, 70, 60, 100, 26); ctx.stroke();
        ctx.fillStyle = '#C9C9D6'; ctx.fillRect(96, 22, 10, 8);
      } else {
        const sc = 0.55 + a.vol * 0.07, bw = 70 * sc, bh = 50 * sc, x = 60 - bw / 2, y = 60 - bh;
        ctx.fillStyle = a.id === 'tube' ? '#C9A877' : '#26232E'; rr(ctx, x, y, bw, bh, 4); ctx.fill();
        ctx.fillStyle = a.id === 'tube' ? '#5A4630' : '#4A4656'; rr(ctx, x + 4, y + bh * 0.28, bw - 8, bh * 0.64, 3); ctx.fill();
        ctx.fillStyle = '#1A1820'; const sp = a.id === 'stack' ? 4 : a.vol >= 4 ? 2 : 1;
        for (let i = 0; i < sp; i++) { const cx = x + bw * ((sp === 4 ? (i % 2) : i) + 0.5) / (sp === 4 ? 2 : sp), cy = y + bh * (sp === 4 ? (i < 2 ? 0.45 : 0.75) : 0.6); ctx.beginPath(); ctx.arc(cx, cy, Math.min(bw / (sp === 4 ? 2 : sp), bh * (sp === 4 ? 0.3 : 0.6)) * 0.4, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#C9A44A'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + 8 + i * 7, y + bh * 0.14, 1.8, 0, 7); ctx.fill(); }
        if (a.id === 'busk') { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + 6, 61, 3, 0, 7); ctx.arc(x + bw - 6, 61, 3, 0, 7); ctx.fill(); }
        if (a.id === 'tube') { ctx.fillStyle = '#FFB547'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = .8; ctx.fillRect(x + bw - 22 + i * 6, y + 4, 3, 5); } ctx.globalAlpha = 1; }
      }
    }
    return (snapCache[key] = cv.toDataURL('image/png'));
  };

  // 曲のジャケット（曲番号から決まる、抽象的な絵）
  const THEME_COL = { yoru: ['#1B1F4A', '#5A3E8C'], ame: ['#2E4A66', '#7FA6C4'], yume: ['#4A2B6B', '#E8798A'], koi: ['#7A2E4A', '#F2A07B'], furusato: ['#3E5A2E', '#E8B04A'] };
  G.jacket = function (song) {
    const key = 'jk|' + song.id;
    if (snapCache[key]) return snapCache[key];
    const d = 2, w = 96, cv = document.createElement('canvas'); cv.width = cv.height = w * d;
    const ctx = cv.getContext('2d'); ctx.scale(d, d);
    const r = G.rng(song.seed + 5), col = THEME_COL[song.theme] || THEME_COL.yoru;
    const gr = ctx.createLinearGradient(0, 0, w * r(), w);
    gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, w);
    ctx.globalAlpha = 0.85;
    if (song.genre === 'rock') {
      ctx.fillStyle = '#FFE45C'; ctx.beginPath(); const x0 = 30 + r() * 30;
      ctx.moveTo(x0, 8); ctx.lineTo(x0 - 16, 50); ctx.lineTo(x0, 48); ctx.lineTo(x0 - 10, 88); ctx.lineTo(x0 + 18, 40); ctx.lineTo(x0 + 4, 42); ctx.lineTo(x0 + 14, 8); ctx.fill();
    } else if (song.genre === 'ballad') {
      ctx.fillStyle = '#FFF4C8'; ctx.beginPath(); ctx.arc(30 + r() * 36, 30 + r() * 20, 16, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 14; i++) ctx.fillRect(r() * w, r() * w, 1.5, 1.5);
    } else if (song.genre === 'pop') {
      for (let i = 0; i < 9; i++) { ctx.fillStyle = ['#FF7AA2', '#5CC8FF', '#FFE45C', '#7CFF8A'][i % 4]; ctx.beginPath(); ctx.arc(r() * w, r() * w, 4 + r() * 12, 0, 7); ctx.fill(); }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(0, w); const b = 50 + k * 12 + r() * 10; for (let x = 0; x <= w; x += 8) ctx.lineTo(x, b - Math.sin(x / 15 + k * 2 + r()) * 8); ctx.lineTo(w, w); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, w - 24, w, 24);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '700 11px "BIZ UDPGothic","Yu Gothic UI",sans-serif'; ctx.textBaseline = 'middle';
    let t = song.title; while (ctx.measureText(t).width > w - 10 && t.length > 2) t = t.slice(0, -1);
    ctx.fillText(t === song.title ? t : t + '…', 5, w - 12);
    return (snapCache[key] = cv.toDataURL('image/png'));
  };

  // 画面の飾りとして動き続ける小さなライブ（タイトル・週の拠点）
  G.ambient = function (canvas, placeId, opt) {
    const sc = new Scene(canvas);
    sc.setup(G.place(placeId), { guitar: G.guitar(opt.guitar || 'usedAco'), amp: G.amp(opt.amp || 'none'), members: opt.members || [] });
    sc.hype = opt.hype || 50; sc.banner = opt.banner || ''; sc.caseCoins = opt.coins || 0;
    sc.setAudience(opt.n || 0);
    for (let i = 0; i < 500; i++) { sc.updatePeople(40); sc.t += 40; }
    let last = performance.now(), id = 0;
    const onR = () => sc.resize(); window.addEventListener('resize', onR);
    function tick(now) {
      if (!canvas.isConnected) { window.removeEventListener('resize', onR); return; }
      const dt = Math.min(50, now - last); last = now;
      sc.beatPhase = (now / 500) % 1; sc.singing = opt.singing !== false;
      sc.frame(dt);
      if (opt.coins && Math.random() < 0.004) sc.coin();
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return { stop() { cancelAnimationFrame(id); }, scene: sc };
  };

  G.Scene = Scene;
})(window.SG = window.SG || {});
