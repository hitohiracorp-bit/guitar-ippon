/* ギター1本で大武道館 — ライブの絵（canvas）。人も街もすべて図形で描く */
(function (G) {
  'use strict';
  const SKY = {
    day: ['#8EC5E8', '#DCEFF7'], dusk: ['#3B2E5A', '#F08A5D'], evening: ['#2A2F5C', '#C76B7E'],
    night: ['#0E1230', '#2B2F5E'], venue: ['#08070F', '#1A1530']
  };
  const CLOTH = ['#E8505B', '#F4B942', '#4FB0C6', '#7B6FD0', '#5DBB63', '#EF8DB4', '#F2F2F2', '#3A3A48', '#D9824B', '#6C8EBF'];
  const SKIN = ['#F2D2B6', '#E6B894', '#C98E64', '#F5DCC8'];

  function Scene(canvas) {
    this.c = canvas; this.x = canvas.getContext('2d');
    this.people = []; this.slots = []; this.coins = []; this.notes = [];
    this.target = 0; this.place = null; this.beatPhase = 0; this.singing = false;
    this.police = null; this.flash = 0; this.t = 0; this.lightColors = ['#FF5C8A', '#5CC8FF', '#FFE45C', '#7CFF8A'];
    this.resize();
  }
  Scene.prototype.resize = function () {
    const r = this.c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(200, r.width); this.H = Math.max(150, r.height);
    this.c.width = Math.round(this.W * d); this.c.height = Math.round(this.H * d);
    this.x.setTransform(d, 0, 0, d, 0, 0);
    this.gy = this.H * (this.H / this.W > 0.8 ? 0.6 : 0.72);
  };
  Scene.prototype.setup = function (place, loadout) {
    this.place = place; this.load = loadout; this.people = []; this.coins = []; this.notes = [];
    this.target = 0; this.police = null; this.venue = G.isVenue(place.id);
    this.caseCoins = 0;
    // 街の建物などは毎回少し変える
    const r = G.rng(place.id.length * 977 + 13);
    this.bld = []; for (let i = 0; i < 14; i++) this.bld.push({ w: 0.06 + r() * 0.08, h: 0.25 + r() * 0.4, c: r(), win: r() });
    this.stars = []; for (let i = 0; i < 40; i++) this.stars.push({ x: r(), y: r() * 0.5, s: r() });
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
    ctx.fillStyle = '#2A2238'; ctx.fillRect(0, gy - 6, W, 10); // ステージの縁
    ctx.fillStyle = '#1A1424'; ctx.fillRect(0, gy + 4, W, H);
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
    const g = L.guitar, col = g.electric ? (g.id === 'humbuck' ? '#C93A3A' : '#4FB0C6') : (g.id === 'nylon' ? '#E0B070' : g.id === 'twelve' ? '#F0D9A0' : '#C98A4A');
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
    });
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

  G.Scene = Scene;
})(window.SG = window.SG || {});
