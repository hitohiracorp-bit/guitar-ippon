/* ギター1本で大武道館 — 作曲・作詞（ブラウザの中だけで作る）と、似ている曲チェック */
(function (G) {
  'use strict';

  // ---- 乱数（曲番号から同じ曲を作り直せる） ----
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ---- かなを拍（モーラ）に分ける ----
  const SMALL = 'ゃゅょぁぃぅぇぉ';
  const VOWEL = {};
  ('あかさたなはまやらわがざだばぱ').split('').forEach(c => VOWEL[c] = 'a');
  ('いきしちにひみりぎじぢびぴ').split('').forEach(c => VOWEL[c] = 'i');
  ('うくすつぬふむゆるぐずづぶぷ').split('').forEach(c => VOWEL[c] = 'u');
  ('えけせてねへめれげぜでべぺ').split('').forEach(c => VOWEL[c] = 'e');
  ('おこそとのほもよろをごぞどぼぽ').split('').forEach(c => VOWEL[c] = 'o');
  const CONS = {}; // 子音の種類：p=破裂音 s=摩擦音 h=息 n=鼻音 r=はじき ''=なし
  ('かきくけこたちつてとぱぴぷぺぽがぎぐげごだぢづでどばびぶべぼ').split('').forEach(c => CONS[c] = 'p');
  ('さしすせそざじずぜぞ').split('').forEach(c => CONS[c] = 's');
  ('はひふへほ').split('').forEach(c => CONS[c] = 'h');
  ('なにぬねのまみむめも').split('').forEach(c => CONS[c] = 'n');
  ('らりるれろ').split('').forEach(c => CONS[c] = 'r');
  const SMALL_V = { 'ゃ': 'a', 'ゅ': 'u', 'ょ': 'o', 'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o' };

  function moras(reading) {
    const out = [];
    const s = reading.replace(/\s/g, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (SMALL.includes(c) && out.length) {
        const m = out[out.length - 1];
        m.text += c; m.v = SMALL_V[c];
        if (m.c === '') m.c = 'r';
        continue;
      }
      if (c === 'ー' && out.length) { out.push({ text: 'ー', v: out[out.length - 1].v, c: '', ext: true }); continue; }
      if (c === 'っ') { out.push({ text: 'っ', v: '', c: 'q' }); continue; }
      if (c === 'ん') { out.push({ text: 'ん', v: 'n', c: '' }); continue; }
      out.push({ text: c, v: VOWEL[c] || 'a', c: CONS[c] || '' });
    }
    return out;
  }

  // ---- 音階とコード ----
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  const MINOR = [0, 2, 3, 5, 7, 8, 10];
  // コード進行（よく使われる進行の型。進行そのものには著作権はない）
  const PROG_MAJ = [[0, 4, 5, 3], [3, 4, 2, 5], [5, 3, 4, 0], [0, 5, 3, 4], [3, 4, 0, 5], [0, 3, 4, 4], [1, 4, 0, 5], [0, 2, 3, 4], [3, 0, 4, 5]];
  const PROG_MIN = [[0, 5, 6, 0], [0, 3, 4, 0], [5, 6, 0, 0], [0, 6, 5, 6], [3, 4, 0, 0]];
  const KEY_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

  function degToSemi(scale, deg) { // 音階の度数（はみ出し可）→ 半音
    const o = Math.floor(deg / 7), d = ((deg % 7) + 7) % 7;
    return scale[d] + 12 * o;
  }
  function chordTones(scale, root) { return [root, root + 2, root + 4]; } // 度数で返す
  G.chordName = function (song, deg) {
    const scale = song.minor ? MINOR : MAJOR;
    const root = (song.key + scale[deg % 7]) % 12;
    const third = degToSemi(scale, deg + 2) - degToSemi(scale, deg);
    const fifth = degToSemi(scale, deg + 4) - degToSemi(scale, deg);
    let q = third === 3 ? 'm' : '';
    if (fifth === 6) q = 'dim';
    return KEY_NAMES[root] + q;
  };
  G.chordMidis = function (song, deg) { // ギターで押さえる音（低い順）
    const scale = song.minor ? MINOR : MAJOR;
    const rootPc = (song.key + scale[deg % 7]) % 12;
    let bass = 40 + ((rootPc - 4 + 12) % 12); // E2〜D#3
    const pcs = [0, 2, 4].map(k => (song.key + degToSemi(scale, deg + k)) % 12);
    const notes = [bass];
    let m = bass + 1;
    while (notes.length < 6 && m <= 67) {
      if (pcs.includes(m % 12) && m - notes[notes.length - 1] >= 3) notes.push(m);
      m++;
    }
    return notes;
  };
  G.KEY_NAMES = KEY_NAMES;

  // ---- 1行ぶん（2小節＝8分音符16個）のリズムを作る ----
  function makeRhythm(r, n, genre, isHook) {
    const end = 14; // 最後の音は14〜15で伸ばし、16で息つぎ
    const start = (genre !== 'ballad' && r() < 0.35 && n < 12) ? 1 : 0;
    const room = end - start;
    if (n - 1 > room) n = room + 1;
    const gaps = new Array(Math.max(0, n - 1)).fill(1);
    let extra = room - (n - 1);
    // フックは長めの音を多く、ロックとポップは裏拍もあり
    let guard = 0;
    while (extra > 0 && gaps.length && guard++ < 200) {
      const i = Math.floor(r() * gaps.length);
      const lim = isHook ? 4 : (genre === 'ballad' ? 3 : 2);
      if (gaps[i] < lim) { gaps[i]++; extra--; }
      else if (gaps.every(g => g >= lim)) break;
    }
    const onsets = [start];
    gaps.forEach(g => onsets.push(onsets[onsets.length - 1] + g));
    const lastEnd = 15.5;
    return onsets.map((o, i) => ({ s: o, d: (i < onsets.length - 1 ? onsets[i + 1] - o : lastEnd - o) }));
  }

  // ---- 1行ぶんのメロディ ----
  // lo/hi: 使う度数の範囲、target: 行の中で目指す高さ、prog: この2小節のコード2つ
  function makeMelody(r, rhythm, chords, opt) {
    const notes = [];
    let cur = opt.startDeg;
    rhythm.forEach((rh, i) => {
      const bar = rh.s < 8 ? 0 : 1;
      const chord = chords[bar];
      const strong = rh.s % 4 === 0;
      const last = i === rhythm.length - 1;
      const frac = i / Math.max(1, rhythm.length - 1);
      // 山なりの目標：前半で上がり、後半で戻る
      const target = opt.lo + (opt.hi - opt.lo) * (opt.shape === 'high' ? (0.8 - 0.4 * frac) : Math.sin(Math.PI * Math.min(1, frac * 1.1)) * 0.75 + 0.15);
      let next;
      if (i === 0) next = cur;
      else if (strong || last) {
        const tones = [];
        chordTones(null, chord).forEach(t => { for (let o = -14; o <= 21; o += 7) tones.push(t + o); });
        const cands = tones.filter(t => t >= opt.lo && t <= opt.hi);
        cands.sort((a, b) => (Math.abs(a - cur) * 1.0 + Math.abs(a - target) * 0.6) - (Math.abs(b - cur) * 1.0 + Math.abs(b - target) * 0.6));
        next = cands[Math.min(cands.length - 1, r() < 0.7 ? 0 : 1)];
        if (last && opt.endDeg !== undefined) next = opt.endDeg;
      } else {
        const dir = target > cur + 0.5 ? 1 : (target < cur - 0.5 ? -1 : (r() < 0.5 ? 1 : -1));
        const step = r() < 0.72 ? 1 : (r() < 0.6 ? 2 : 0);
        next = cur + dir * step;
        if (r() < 0.12) next = cur; // 同じ音の連打
      }
      next = Math.max(opt.lo, Math.min(opt.hi, next));
      notes.push({ s: rh.s, d: rh.d, deg: next });
      cur = next;
    });
    return notes;
  }

  // ---- 似ている曲チェック ----
  function intervals(midis) { const a = []; for (let i = 1; i < midis.length; i++) a.push(midis[i] - midis[i - 1]); return a; }
  function findMatch(iv, ref, W, tol) {
    for (let i = 0; i + W <= iv.length; i++) {
      for (let j = 0; j + W <= ref.length; j++) {
        let ok = true;
        for (let k = 0; k < W; k++) { if (Math.abs(iv[i + k] - ref[j + k]) > tol) { ok = false; break; } }
        if (ok) return true;
      }
    }
    return false;
  }
  G.checkOriginality = function (song, others) {
    const lines = song.lines.map(l => intervals(l.notes.map(n => n.m)));
    const all = intervals(song.lines.flatMap(l => l.notes.map(n => n.m)));
    const refs = G.MELODY_REFS.map(r => ({ name: r.name, iv: r.iv }));
    (others || []).forEach(o => refs.push({ name: '自分の曲「' + o.title + '」', iv: intervals(o.lines.flatMap(l => l.notes.map(n => n.m))) }));
    const hits = [];
    refs.forEach(ref => {
      if (findMatch(all, ref.iv, 6, 0) || lines.some(iv => findMatch(iv, ref.iv, 6, 0)) || findMatch(all, ref.iv, 8, 1)) hits.push(ref.name);
    });
    const text = song.lines.map(l => l.text).join('') + song.title;
    G.LYRIC_BLOCK.forEach(w => { if (text.includes(w)) hits.push('歌詞「' + w + '」'); });
    return { ok: hits.length === 0, hits, compared: refs.length + G.LYRIC_BLOCK.length };
  };

  // ---- 歌詞 ----
  function pool(list, theme) { const a = list.filter(w => !w[2] || w[2] === theme); return a.length ? a : list; }
  function makeLyrics(r, theme, genre) {
    const W = G.WORDS;
    let hooks = pool(W.hook, theme);
    if (genre === 'rock' && r() < 0.5) hooks = hooks.concat(W.hookRock);
    const sc = pick(r, pool(W.scene, theme)), ac = pick(r, pool(W.act, theme));
    const fe = pick(r, W.feel), hk = pick(r, hooks), an = pick(r, W.answer);
    let an2 = pick(r, W.answer); if (an2 === an) an2 = W.answer[(W.answer.indexOf(an) + 1) % W.answer.length];
    return {
      title: hk[0],
      lines: [
        { part: 'A', text: sc[0] + ' ' + ac[0], reading: sc[1] + ac[1] },
        { part: 'A', text: fe[0], reading: fe[1] },
        { part: 'S', text: hk[0], reading: hk[1], hook: true },
        { part: 'S', text: an[0], reading: an[1] },
        { part: 'S2', text: hk[0], reading: hk[1], hook: true },
        { part: 'S2', text: an2[0], reading: an2[1], last: true }
      ]
    };
  }

  // ---- 1曲つくる ----
  function composeOnce(seed, genre, theme, skill, tempo) {
    const T = G.TEMPOS[tempo] || G.TEMPOS.mid;
    const r = rng(seed);
    const minor = genre === 'ballad' ? r() < 0.45 : (genre === 'rock' ? r() < 0.35 : r() < 0.12);
    const key = Math.floor(r() * 12);
    const bpmRange = { folk: [92, 116], ballad: [68, 84], pop: [112, 132], rock: [132, 156] }[genre];
    const bpm = Math.round((bpmRange[0] + r() * (bpmRange[1] - bpmRange[0])) * T.mul);
    const progs = minor ? PROG_MIN : PROG_MAJ;
    const pv = pick(r, progs);
    let pc = pick(r, progs); if (pc === pv) pc = progs[(progs.indexOf(pv) + 1) % progs.length];
    const ly = makeLyrics(r, theme, genre);
    const scale = minor ? MINOR : MAJOR;
    const song = { seed, genre, theme, tempo: tempo || 'mid', minor, key, bpm, prog: { A: pv, S: pc }, title: ly.title, lines: [] };

    let chorusMel = null;
    ly.lines.forEach((ln, li) => {
      const ms = moras(ln.reading);
      const isA = ln.part === 'A';
      const half = li % 2; // 行の前半2小節か後半2小節か
      const prog = isA ? pv : pc;
      const chords = [prog[half * 2], prog[half * 2 + 1]];
      let notes;
      if (ln.part === 'S2' && ln.hook && chorusMel) {
        notes = chorusMel.map(n => Object.assign({}, n)); // 2回目のサビ頭は1回目と同じ（覚えやすさ）
      } else {
        const rh = makeRhythm(r, ms.length, genre, ln.hook);
        const lo = isA ? -2 : 1, hi = isA ? 5 : 9;
        const startDeg = isA ? (li === 0 ? (r() < 0.5 ? 0 : 2) : 2) : (r() < 0.5 ? 4 : 7);
        let endDeg;
        if (ln.last) endDeg = 7;
        notes = makeMelody(r, rh, chords, { lo, hi, startDeg, shape: isA ? 'arch' : 'high', endDeg });
        if (li === 2) chorusMel = notes;
      }
      // かなを音に割り当てる（音が足りないときは最後にまとめる）
      notes = notes.slice(0, ms.length);
      notes.forEach((n, i) => { n.mora = ms[i]; });
      if (ms.length > notes.length) {
        const lastN = notes[notes.length - 1];
        lastN.mora = Object.assign({}, lastN.mora, { text: ms.slice(notes.length - 1).map(m => m.text).join('') });
      }
      notes.forEach(n => { n.m = 60 + key + degToSemi(scale, n.deg); });
      song.lines.push({ part: ln.part, text: ln.text, reading: ln.reading, hook: !!ln.hook, notes });
    });
    // 声域を整える（真ん中がだいたい C4〜E4 付近）
    const allM = song.lines.flatMap(l => l.notes.map(n => n.m));
    const mid = (Math.max(...allM) + Math.min(...allM)) / 2;
    const shift = Math.round((63 - mid) / 12) * 12;
    song.lines.forEach(l => l.notes.forEach(n => { n.m += shift; }));

    // ---- 曲のよさ（キャッチー＝メロディ、しみる＝歌詞と曲調） ----
    const chorus = song.lines[2].notes.map(n => n.m), verse = song.lines.slice(0, 2).flatMap(l => l.notes.map(n => n.m));
    const lift = (chorus.reduce((a, b) => a + b, 0) / chorus.length) - (verse.reduce((a, b) => a + b, 0) / verse.length);
    const iv = intervals(song.lines.flatMap(l => l.notes.map(n => n.m)));
    const leaps = iv.filter(x => Math.abs(x) >= 5).length / iv.length;
    const longHook = song.lines[2].notes.filter(n => n.d >= 2).length;
    const talent = 0.6 + (skill / 100) * 2.6;
    let catchy = 0.55 + talent * 0.55 + Math.min(1.2, Math.max(0, lift) * 0.3) + Math.min(0.8, longHook * 0.25) - Math.abs(leaps - 0.15) * 3 + (r() - 0.5) * 1.6;
    let emo = 1.5 + talent * 0.65 + (genre === 'ballad' ? 0.5 : genre === 'folk' ? 0.3 : 0) + (song.minor ? 0.3 : 0) + (r() - 0.5) * 1.8;
    catchy += T.catchy; emo += T.emo;
    song.catchy = Math.max(1, Math.min(5, Math.round(catchy * 2) / 2));
    song.emo = Math.max(1, Math.min(5, Math.round(emo * 2) / 2));
    song.bars = 16; // 前奏2 + Aメロ4 + サビ4 + サビ4 + 後奏2
    return song;
  }

  // 似ていたら曲番号を変えて作り直す
  G.composeSong = function (seed, genre, theme, skill, others, tempo) {
    let tries = 0, song;
    while (true) {
      song = composeOnce(seed + tries * 7919, genre, theme, skill, tempo);
      song.check = G.checkOriginality(song, others);
      if (song.check.ok || tries >= 40) break;
      tries++;
    }
    song.check.retries = tries;
    song.id = 's' + song.seed.toString(36);
    song.plays = 0;
    return song;
  };

  G.moras = moras;
  G.rng = rng;
})(window.SG = window.SG || {});
