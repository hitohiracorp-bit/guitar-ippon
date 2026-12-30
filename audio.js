/* ギター1本で大武道館 — 音はすべてこの場で合成する（録音・既存音源は使わない）
   ギター：弦をはじく合成（Karplus-Strong）／アンプ：歪みと箱鳴り／歌声：声道のフィルタで母音をつくる
   観客：手拍子・歓声・アンコールも合成 */
(function (G) {
  'use strict';
  const AE = {};
  let ctx = null, master, comp, reverb, revSend, noiseBuf, ambNode = null, crowdNode = null, crowdGain = null;
  const cache = {};
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  AE.ready = () => !!ctx;
  AE.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = AE.volume;
    master.connect(comp); comp.connect(ctx.destination);
    reverb = ctx.createConvolver();
    revSend = ctx.createGain(); revSend.gain.value = 0.18;
    reverb.connect(revSend); revSend.connect(master);
    setReverb(0.8, 0.15);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  };
  AE.volume = 0.85;
  AE.setVolume = function (v) { AE.volume = v; if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); };
  AE.now = () => ctx ? ctx.currentTime : 0;

  function setReverb(sec, wet) {
    const sr = ctx.sampleRate, len = Math.floor(sr * sec);
    const b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    reverb.buffer = b; revSend.gain.value = wet;
  }

  // 出力先（そのまま＋響き）
  function bus(gain, send) {
    const g = ctx.createGain(); g.gain.value = gain;
    g.connect(master);
    const s = ctx.createGain(); s.gain.value = send === undefined ? 1 : send;
    g.connect(s); s.connect(reverb);
    return g;
  }
  function noiseSrc(t, dur, loop) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = !!loop;
    s.start(t, Math.random() * 1.5); if (dur) s.stop(t + dur);
    return s;
  }

  // ---- ギターの弦（はじいた音のバッファを作ってためておく） ----
  function ks(midi, g) {
    const key = g.id + ':' + midi;
    if (cache[key]) return cache[key];
    const sr = ctx.sampleRate, f = mtof(midi), N = Math.max(2, Math.round(sr / f));
    const len = Math.floor(sr * 2.4);
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    const ring = new Float32Array(N);
    let prev = 0;
    for (let i = 0; i < N; i++) { const n = Math.random() * 2 - 1; prev += g.bright * (n - prev); ring[i] = prev; }
    let idx = 0;
    const damp = g.decay - (midi > 64 ? (midi - 64) * 0.0004 : 0);
    for (let i = 0; i < len; i++) {
      const a = ring[idx], b = ring[idx + 1 === N ? 0 : idx + 1];
      d[i] = a * 0.9;
      ring[idx] = (a + b) * 0.5 * damp;
      idx = idx + 1 === N ? 0 : idx + 1;
    }
    cache[key] = buf;
    return buf;
  }
  function pluck(midi, t, dur, vel, g, out) {
    const s = ctx.createBufferSource(); s.buffer = ks(midi, g);
    const e = ctx.createGain();
    e.gain.setValueAtTime(vel, t);
    e.gain.setTargetAtTime(0, t + dur, 0.05);
    s.connect(e); e.connect(out);
    s.start(t); s.stop(t + dur + 0.4);
    if (g.twelve && midi < 60) { // 12弦：オクターブ上の弦がいっしょに鳴る
      const s2 = ctx.createBufferSource(); s2.buffer = ks(midi + 12, g); s2.playbackRate.value = 1.003;
      const e2 = ctx.createGain(); e2.gain.setValueAtTime(vel * 0.5, t + 0.004); e2.gain.setTargetAtTime(0, t + dur, 0.05);
      s2.connect(e2); e2.connect(out); s2.start(t + 0.004); s2.stop(t + dur + 0.4);
    }
  }

  // ---- ギター→アンプの音づくり ----
  function makeCurve(k) {
    const n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }
  function guitarChain(g, amp, out, fx, beat) {
    if (fx && fx.length) {
      const g2 = g.electric && fx.includes('drive') ? Object.assign({}, g, { drive: (g.drive || 0.3) + 0.7 }) : g;
      return guitarChainBase(g2, amp, fxChain(fx, out, beat, g.electric));
    }
    return guitarChainBase(g, amp, out);
  }
  function guitarChainBase(g, amp, out) {
    const input = ctx.createGain();
    if (g.electric) {
      if (!amp || amp.vol === 0) { // アンプなしのエレキ：シャカシャカ鳴るだけ
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
        const gg = ctx.createGain(); gg.gain.value = 0.12;
        input.connect(hp); hp.connect(gg); gg.connect(out);
        return input;
      }
      const drive = (g.drive || 0.3) * (1 + amp.q * 2);
      const pre = ctx.createGain(); pre.gain.value = 1 + drive * 6;
      const ws = ctx.createWaveShaper(); ws.curve = makeCurve(drive * 18); ws.oversample = '2x';
      const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 3800 + amp.q * 4000; cab.Q.value = 0.8;
      const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 900; mid.gain.value = 3; mid.Q.value = 1;
      const post = ctx.createGain(); post.gain.value = 0.55 / (1 + drive * 1.5);
      input.connect(pre); pre.connect(ws); ws.connect(cab); cab.connect(mid); mid.connect(post); post.connect(out);
    } else {
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 75;
      const body = ctx.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 180; body.gain.value = 3; body.Q.value = 1.2;
      const gg = ctx.createGain(); gg.gain.value = 0.55;
      input.connect(hp); hp.connect(body); body.connect(gg);
      if (amp && amp.vol > 0) { // アコギをアンプに通すと少し硬くなる
        const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2500; pk.gain.value = 2;
        gg.connect(pk); pk.connect(out);
      } else gg.connect(out);
    }
    return input;
  }

  // エフェクター：mid → [歪み][ワウ][コーラス][ディレイ] → out、リバーブは響きへの送りを足す
  function fxChain(fx, out, beat, electric) {
    const input = ctx.createGain();
    let node = input;
    const link = n => { node.connect(n); node = n; };
    if (fx.includes('drive') && !electric) {
      const ws = ctx.createWaveShaper(); ws.curve = makeCurve(8); const pre = ctx.createGain(); pre.gain.value = 2.5; const post = ctx.createGain(); post.gain.value = 0.45;
      link(pre); link(ws); link(post);
    }
    if (fx.includes('wah')) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5; bp.frequency.value = 900;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 1 / (beat || 0.5); const lg = ctx.createGain(); lg.gain.value = 700;
      lfo.connect(lg); lg.connect(bp.frequency); lfo.start(); lfo.stop(ctx.currentTime + 90);
      const mk = ctx.createGain(); mk.gain.value = 2.2; link(bp); link(mk);
    }
    if (fx.includes('chorus')) {
      const sum = ctx.createGain(), d = ctx.createDelay(0.1), wet = ctx.createGain(); wet.gain.value = 0.6; d.delayTime.value = 0.02;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.9; const lg = ctx.createGain(); lg.gain.value = 0.004;
      lfo.connect(lg); lg.connect(d.delayTime); lfo.start(); lfo.stop(ctx.currentTime + 90);
      node.connect(sum); node.connect(d); d.connect(wet); wet.connect(sum); node = sum;
    }
    if (fx.includes('delay')) {
      const sum = ctx.createGain(), d = ctx.createDelay(2), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
      d.delayTime.value = Math.min(1.5, (beat || 0.5) * 0.75); fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 2800; wet.gain.value = 0.42;
      node.connect(sum); node.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(sum); node = sum;
    }
    node.connect(out);
    if (fx.includes('reverb')) { const sg = ctx.createGain(); sg.gain.value = 1.2; node.connect(sg); sg.connect(reverb); }
    return input;
  }

  function strum(midis, t, dir, vel, dur, g, out) {
    const ns = dir === 'D' ? midis : midis.slice(-4).reverse();
    ns.forEach((m, i) => pluck(m, t + i * (dir === 'D' ? 0.011 : 0.008), dur, vel * (dir === 'D' ? 1 : 0.7) * (0.85 + Math.random() * 0.2), g, out));
  }

  // ---- 打楽器・ベース（会場ではバンドが入る） ----
  function kick(t, out) {
    const o = ctx.createOscillator(), e = ctx.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    e.gain.setValueAtTime(0.9, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(e); e.connect(out); o.start(t); o.stop(t + 0.3);
  }
  function snare(t, out, v) {
    const n = noiseSrc(t, 0.2), f = ctx.createBiquadFilter(), e = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
    e.gain.setValueAtTime(0.5 * (v || 1), t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(f); f.connect(e); e.connect(out);
    const o = ctx.createOscillator(), oe = ctx.createGain(); o.frequency.value = 190;
    oe.gain.setValueAtTime(0.25 * (v || 1), t); oe.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(oe); oe.connect(out); o.start(t); o.stop(t + 0.1);
  }
  function hat(t, out, v) {
    const n = noiseSrc(t, 0.06), f = ctx.createBiquadFilter(), e = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 7000;
    e.gain.setValueAtTime(0.16 * v, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    n.connect(f); f.connect(e); e.connect(out);
  }
  function cajonLow(t, out, v) {
    const o = ctx.createOscillator(), e = ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.1);
    e.gain.setValueAtTime(0.8 * v, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(e); e.connect(out); o.start(t); o.stop(t + 0.25);
    const n = noiseSrc(t, 0.05), f = ctx.createBiquadFilter(), ne = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 400; ne.gain.setValueAtTime(0.3 * v, t); ne.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    n.connect(f); f.connect(ne); ne.connect(out);
  }
  function cajonSlap(t, out, v) {
    const n = noiseSrc(t, 0.12), f = ctx.createBiquadFilter(), e = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 0.9;
    e.gain.setValueAtTime(0.55 * v, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    n.connect(f); f.connect(e); e.connect(out);
    const o = ctx.createOscillator(), oe = ctx.createGain(); o.frequency.value = 330;
    oe.gain.setValueAtTime(0.18 * v, t); oe.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(oe); oe.connect(out); o.start(t); o.stop(t + 0.06);
  }
  function bassNote(m, t, dur, out) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), e = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = mtof(m);
    f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 2;
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.32, t + 0.01); e.gain.setTargetAtTime(0, t + dur * 0.85, 0.03);
    o.connect(f); f.connect(e); e.connect(out); o.start(t); o.stop(t + dur + 0.2);
  }

  // ---- 歌声（声道フィルタで母音をつくる） ----
  const FORM = {
    a: [800, 1200, 2600, 1], i: [300, 2300, 3000, 0.8], u: [330, 1400, 2400, 0.8],
    e: [500, 1900, 2600, 0.9], o: [500, 850, 2500, 0.95], n: [280, 1700, 2500, 0.45]
  };
  function voiceChain(out, kind, t0, t1) {
    const hi = kind === 'high';
    const src = ctx.createOscillator(); src.type = 'sawtooth';
    const vib = ctx.createOscillator(); vib.frequency.value = 5.4;
    const vibG = ctx.createGain(); vibG.gain.value = 22;
    vib.connect(vibG); vibG.connect(src.detune);
    const amp = ctx.createGain(); amp.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = hi ? 5200 : 4200;
    const filters = [0, 1, 2].map(i => {
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = [5, 9, 11][i];
      const g = ctx.createGain(); g.gain.value = [2.2, 1.5, 0.7][i];
      src.connect(f); f.connect(g); g.connect(amp);
      return f;
    });
    amp.connect(lp); lp.connect(out);
    src.start(t0); vib.start(t0); src.stop(t1); vib.stop(t1);
    const fm = hi ? [1.16, 1.18, 1.12] : [1, 1, 1];
    return {
      src, amp, setVowel(v, t, tc) {
        const F = FORM[v] || FORM.a;
        filters.forEach((f, i) => f.frequency.setTargetAtTime(F[i] * fm[i], t, tc || 0.02));
        return F[3];
      }
    };
  }
  function consonant(c, t, out, hi) {
    if (!c || c === 'n' || c === 'r' || c === 'q') return 0;
    const len = c === 's' ? 0.07 : c === 'h' ? 0.045 : 0.025;
    const n = noiseSrc(t, len + 0.02), f = ctx.createBiquadFilter(), e = ctx.createGain();
    if (c === 's') { f.type = 'highpass'; f.frequency.value = hi ? 5500 : 4500; }
    else { f.type = 'bandpass'; f.frequency.value = c === 'h' ? 1600 : 2600; f.Q.value = 0.8; }
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(c === 's' ? 0.22 : 0.3, t + 0.006); e.gain.linearRampToValueAtTime(0, t + len);
    n.connect(f); f.connect(e); e.connect(out);
    return len * 0.8;
  }
  // 音符の列を歌う。notes: [{t, d, m, mora:{c,v}}]
  function sing(notes, kind, out, level) {
    if (!notes.length) return;
    const t0 = Math.max(ctx.currentTime, notes[0].t - 0.1), t1 = notes[notes.length - 1].t + notes[notes.length - 1].d + 0.3;
    const V = voiceChain(out, kind, t0, t1);
    const shift = kind === 'high' ? 12 : 0;
    notes.forEach((n, i) => {
      const next = notes[i + 1];
      const mo = n.mora || { v: 'a', c: '' };
      const f = mtof(n.m + shift);
      if (i === 0) V.src.frequency.setValueAtTime(f, t0);
      V.src.frequency.setTargetAtTime(f, n.t, i === 0 ? 0.005 : 0.025);
      if (mo.c === 'q') { V.amp.gain.setTargetAtTime(0, n.t, 0.01); return; }
      const cl = consonant(mo.c, n.t, out, kind === 'high');
      const peak = V.setVowel(mo.v || 'a', n.t + cl * 0.5) * level;
      if (mo.c === 'n') { V.amp.gain.setTargetAtTime(peak * 0.35, n.t, 0.008); V.amp.gain.setTargetAtTime(peak, n.t + 0.05, 0.02); }
      else if (cl > 0 || mo.c === 'r') { V.amp.gain.setTargetAtTime(0.02, n.t, 0.006); V.amp.gain.setTargetAtTime(peak, n.t + cl + 0.01, 0.018); }
      else if (!mo.ext) V.amp.gain.setTargetAtTime(peak, n.t, 0.015);
      const end = n.t + n.d;
      if (!next || next.t - end > 0.04 || n.d > 0.9) V.amp.gain.setTargetAtTime(0, end - Math.min(0.08, n.d * 0.15), 0.035);
    });
  }

  // ---- 観客 ----
  function clap(t, people, out) {
    const k = Math.min(14, Math.max(1, Math.round(people)));
    for (let i = 0; i < k; i++) {
      const tt = t + Math.random() * 0.03;
      const n = noiseSrc(tt, 0.05), f = ctx.createBiquadFilter(), e = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = 1100 + Math.random() * 1300; f.Q.value = 1.4;
      e.gain.setValueAtTime(0.22 / Math.sqrt(k), tt); e.gain.exponentialRampToValueAtTime(0.001, tt + 0.045);
      n.connect(f); f.connect(e); e.connect(out);
    }
  }
  AE.crowd = function (level, ramp) { // 歓声のざわめき 0〜1
    if (!ctx) return;
    if (!crowdNode) {
      crowdNode = noiseSrc(ctx.currentTime, 0, true);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1000; f.Q.value = 0.6;
      const f2 = ctx.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 2400; f2.gain.value = 5;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.7; const lg = ctx.createGain(); lg.gain.value = 0.15;
      crowdGain = ctx.createGain(); crowdGain.gain.value = 0;
      const wob = ctx.createGain(); wob.gain.value = 0.85; lfo.connect(lg); lg.connect(wob.gain); lfo.start();
      crowdNode.connect(f); f.connect(f2); f2.connect(wob); wob.connect(crowdGain); crowdGain.connect(bus(1, 0.6));
    }
    crowdGain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.35, ctx.currentTime, ramp || 0.4);
  };
  AE.cheer = function (amount) { // わっと湧く
    if (!ctx) return;
    AE.crowd(Math.min(1, amount), 0.08);
    setTimeout(() => AE.crowd(amount * 0.35, 1.2), 900);
  };
  AE.encore = function (people, cycles) { // 「アン・コー・ル」の合唱と手拍子
    if (!ctx) return 0;
    const out = bus(0.9, 0.7), t0 = ctx.currentTime + 0.1, cyc = 1.9;
    const k = Math.min(6, Math.max(2, Math.round(people / 300)));
    for (let v = 0; v < k; v++) {
      const kind = v % 2 ? 'high' : 'low', base = 50 + Math.floor(Math.random() * 5);
      const notes = [];
      for (let c = 0; c < cycles; c++) {
        const t = t0 + c * cyc + Math.random() * 0.03;
        notes.push({ t, d: 0.22, m: base, mora: { v: 'a', c: '' } });
        notes.push({ t: t + 0.24, d: 0.2, m: base, mora: { v: 'n', c: '' } });
        notes.push({ t: t + 0.47, d: 0.45, m: base + 2, mora: { v: 'o', c: 'p' } });
        notes.push({ t: t + 0.95, d: 0.22, m: base, mora: { v: 'u', c: 'r' } });
      }
      sing(notes, kind, out, 0.35);
    }
    for (let c = 0; c < cycles; c++) { clap(t0 + c * cyc + 1.4, people / 50, out); clap(t0 + c * cyc + 1.65, people / 50, out); }
    return cycles * cyc;
  };
  AE.shout = function (kind) { // プレイヤーの「イェー！」
    if (!ctx) return;
    const t = ctx.currentTime + 0.1, out = bus(0.8, 0.5);
    const base = kind === 'high' ? 76 : 64;
    sing([{ t, d: 0.12, m: base, mora: { v: 'i', c: '' } }, { t: t + 0.12, d: 0.45, m: base + 3, mora: { v: 'e', c: 'r' } }], kind, out, 0.9);
  };
  AE.coin = function () {
    if (!ctx) return;
    const t = ctx.currentTime, out = bus(0.25, 0.3);
    [2637, 3520].forEach((fq, i) => {
      const o = ctx.createOscillator(), e = ctx.createGain(); o.type = 'triangle'; o.frequency.value = fq;
      e.gain.setValueAtTime(0.0001, t + i * 0.06); e.gain.exponentialRampToValueAtTime(0.5, t + i * 0.06 + 0.005); e.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.25);
      o.connect(e); e.connect(out); o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.3);
    });
  };
  AE.whistle = function () { // おまわりさんの笛
    if (!ctx) return;
    const t = ctx.currentTime, out = bus(0.3, 0.3);
    const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), e = ctx.createGain();
    o.frequency.value = 2900; lfo.frequency.value = 28; lg.gain.value = 120; lfo.connect(lg); lg.connect(o.frequency);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.4, t + 0.02); e.gain.setValueAtTime(0.4, t + 0.5); e.gain.linearRampToValueAtTime(0, t + 0.55);
    e.gain.setValueAtTime(0, t + 0.65); e.gain.linearRampToValueAtTime(0.4, t + 0.67); e.gain.setValueAtTime(0.4, t + 1.3); e.gain.linearRampToValueAtTime(0, t + 1.35);
    o.connect(e); e.connect(out); o.start(t); lfo.start(t); o.stop(t + 1.4); lfo.stop(t + 1.4);
  };

  // ---- 街のざわめき ----
  AE.ambience = function (level, cutoff) {
    if (!ctx) return;
    if (ambNode) { ambNode.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); const old = ambNode; setTimeout(() => { try { old.s.stop(); } catch (e) { } }, 1500); ambNode = null; }
    if (!level) return;
    const s = noiseSrc(ctx.currentTime, 0, true), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = cutoff || 500; g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(master);
    g.gain.setTargetAtTime(level * 0.12, ctx.currentTime, 0.5);
    ambNode = { s, g };
  };

  // ---- 試し弾き（楽器店） ----
  AE.strumTest = function (g, amp, fx) {
    if (!AE.init()) return;
    const t = ctx.currentTime + 0.05, out = bus(0.9, 0.3);
    const inp = guitarChain(g, amp, out, fx, 0.55);
    const song = { key: 7, minor: false };
    const ch = [0, 4, 5, 3];
    ch.forEach((deg, i) => {
      let ms = G.chordMidis(song, deg);
      if (g.electric && g.drive > 0.5) ms = [ms[0], ms[0] + 7, ms[0] + 12];
      strum(ms, t + i * 0.55, 'D', 0.7, i === 3 ? 1.8 : 0.5, g, inp);
    });
  };

  // ---- 1曲を鳴らす ----
  // opts: { guitar, amp, voice, band, venue:'street'|'house'|'hall'|'final', chorusOnly, crowdClap(fn: bar→人数) }
  AE.playSong = function (song, opts) {
    if (!AE.init()) return null;
    const g = opts.guitar, amp = opts.amp;
    const rv = { street: [0.7, 0.12], house: [1.2, 0.22], hall: [2.2, 0.3], final: [3.2, 0.38] }[opts.venue || 'street'];
    setReverb(rv[0], rv[1]);
    const songGain = ctx.createGain(); songGain.gain.value = 1; songGain.connect(master);
    const send = ctx.createGain(); send.gain.value = 1; songGain.connect(send); send.connect(reverb);
    const gOut = ctx.createGain(); gOut.gain.value = AE._mute_guitar ? 0 : (g.electric ? (amp && amp.vol ? 0.5 : 0.8) : 1.3); gOut.connect(songGain);
    const fxOn = (opts.fx || []).length && ((amp && amp.vol > 0) || (opts.venue && opts.venue !== 'street'));
    const gIn = guitarChain(g, amp, gOut, fxOn ? opts.fx : null, 60 / song.bpm);
    const vOut = ctx.createGain(); vOut.gain.value = AE._mute_voice ? 0 : 0.42; vOut.connect(songGain);
    const bandOut = ctx.createGain(); bandOut.gain.value = 0.55; bandOut.connect(songGain);
    const crowdOut = ctx.createGain(); crowdOut.gain.value = 0.8; crowdOut.connect(songGain);

    const beat = 60 / song.bpm, barLen = beat * 4, e8 = beat / 2;
    const fromBar = opts.chorusOnly ? 6 : 0, toBar = opts.chorusOnly ? 10 : 16;
    const t0 = ctx.currentTime + 0.25 - fromBar * barLen;
    const barT = b => t0 + b * barLen;
    const A = song.prog.A, S = song.prog.S;
    const chordAt = b => b < 2 ? A[b + 2] : b < 6 ? A[b - 2] : b < 10 ? S[b - 6] : b < 14 ? S[b - 10] : 0;
    const powerChord = g.electric && (g.drive || 0) > 0.5 && song.genre !== 'ballad';

    // ギター
    const PAT = {
      folk: ['D', 0, 'D', 'U', 0, 'U', 'D', 'U'], pop: ['D', 0, 'D', 'U', 0, 'U', 'D', 'U'],
      rock: ['D', 'D', 'D', 'D', 'D', 'D', 'D', 'D']
    };
    for (let b = fromBar; b < toBar; b++) {
      let ms = G.chordMidis(song, chordAt(b));
      if (powerChord || song.genre === 'rock') ms = powerChord ? [ms[0], ms[0] + 7, ms[0] + 12] : ms;
      const last = b === 15 || (opts.chorusOnly && b === toBar - 1);
      if (last && !opts.chorusOnly) { strum(ms, barT(b), 'D', 0.8, barLen * 1.5, g, gIn); continue; }
      if (song.genre === 'ballad') { // アルペジオ
        const order = [0, 2, 3, 4, 5, 4, 3, 2];
        order.forEach((k, i) => pluck(ms[Math.min(k, ms.length - 1)], barT(b) + i * e8, e8 * 2.2, 0.55, g, gIn));
      } else {
        const pat = PAT[song.genre];
        pat.forEach((dir, i) => {
          if (!dir) return;
          const acc = (i === 0 || i === 4) ? 1 : 0.75;
          const len = song.genre === 'rock' ? (powerChord ? e8 * 0.8 : e8 * 0.9) : e8 * 2;
          strum(ms, barT(b) + i * e8, dir, 0.6 * acc, len, g, gIn);
        });
      }
    }
    // バンド：会場はサポートの人も入って全員、路上は連れてきた仲間だけ
    const mem = opts.members || [];
    const perc = opts.band ? 'kit' : mem.includes('kit') ? 'kit' : mem.includes('cajon') ? 'cajon' : null;
    const bassOn = opts.band || mem.includes('bass');
    if (perc || bassOn) {
      for (let b = Math.max(fromBar, 2); b < Math.min(toBar, 15); b++) {
        const root = G.chordMidis(song, chordAt(b))[0] - 12;
        const chorus = b >= 6;
        for (let i = 0; i < 8; i++) {
          const t = barT(b) + i * e8;
          if (perc === 'cajon') {
            if (song.genre === 'ballad') { if (i === 0) cajonLow(t, bandOut, 0.9); if (i === 4) cajonSlap(t, bandOut, 0.5); }
            else {
              if (i === 0 || i === 3 || (chorus && i === 5)) cajonLow(t, bandOut, 1);
              if (i === 2 || i === 6) cajonSlap(t, bandOut, 1);
              if (i === 7 || i === 5) cajonSlap(t, bandOut, 0.25);
            }
          } else if (perc === 'kit') {
            if (song.genre === 'ballad') {
              if (i === 0) kick(t, bandOut);
              if (i === 4 && chorus) snare(t, bandOut, 0.6);
              if (i % 2 === 0) hat(t, bandOut, 0.5);
            } else {
              if (i === 0 || i === 4 || (song.genre === 'rock' && i === 3) || (chorus && i === 5)) kick(t, bandOut);
              if (i === 2 || i === 6) snare(t, bandOut, 1);
              hat(t, bandOut, i % 2 ? 0.6 : 1);
            }
          }
          if (bassOn) {
            if (song.genre === 'ballad') { if (i === 0 || i === 4) bassNote(root, t, beat * 2, bandOut); }
            else bassNote(root + (song.genre === 'pop' && i === 6 ? 7 : 0), t, e8, bandOut);
          }
        }
      }
      if (!opts.chorusOnly) {
        if (perc === 'kit') { kick(barT(15), bandOut); snare(barT(15), bandOut, 1.2); }
        if (perc === 'cajon') { cajonLow(barT(15), bandOut, 1); cajonSlap(barT(15), bandOut, 1); }
        if (bassOn) bassNote(G.chordMidis(song, 0)[0] - 12, barT(15), barLen, bandOut);
      }
    }
    // 歌
    const lineBars = [2, 4, 6, 8, 10, 12];
    const lines = [];
    const vnotes = [];
    song.lines.forEach((ln, li) => {
      const b = lineBars[li];
      const t = barT(b), end = barT(b + 2);
      const ns = ln.notes.map(n => ({ t: t + n.s * e8, d: n.d * e8 * 0.95, m: n.m, mora: n.mora, text: n.mora ? n.mora.text : '' }));
      lines.push({ text: ln.text, part: ln.part, t, end, notes: ns });
      if (b >= fromBar && b < toBar) ns.forEach(n => vnotes.push(n));
    });
    sing(vnotes, opts.voice || 'low', vOut, 1);
    // 手拍子（サビで、聴いている人数に合わせて）
    if (opts.crowdClap) {
      for (let b = Math.max(6, fromBar); b < Math.min(14, toBar); b++) {
        const n = opts.crowdClap(b);
        if (n > 0) for (let i = 1; i < 4; i += 2) clap(barT(b) + i * beat, n, crowdOut);
      }
    }
    const shouts = opts.chorusOnly ? [] : [6, 8, 10, 12].map(barT);
    const tl = {
      t0, beat, barLen, start: barT(fromBar), end: barT(toBar) + (opts.chorusOnly ? 0.4 : barLen * 0.6),
      lines, shouts, barT,
      stop(fade) {
        const t = ctx.currentTime;
        songGain.gain.cancelScheduledValues(t);
        songGain.gain.setTargetAtTime(0, t, fade || 0.05);
        setTimeout(() => { try { songGain.disconnect(); } catch (e) { } }, 1500);
      }
    };
    return tl;
  };

  // 確認用：出力の大きさを測る
  AE.meter = function () {
    if (!ctx) return null;
    if (!AE._an) { AE._an = ctx.createAnalyser(); AE._an.fftSize = 2048; comp.connect(AE._an); }
    const d = new Float32Array(AE._an.fftSize); AE._an.getFloatTimeDomainData(d);
    let pk = 0, s = 0; for (const v of d) { pk = Math.max(pk, Math.abs(v)); s += v * v; }
    return { peak: +pk.toFixed(3), rms: +Math.sqrt(s / d.length).toFixed(3) };
  };
  AE._parts = { setMute(k, v) { AE['_mute_' + k] = v; } };

  G.AE = AE;
})(window.SG = window.SG || {});
