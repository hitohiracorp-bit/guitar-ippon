/* ギター1本で大武道館 — ゲームの進行と計算（画面・音に依存しない。自動プレイでも使う） */
(function (G) {
  'use strict';
  const byId = (list, id) => list.find(x => x.id === id);
  G.guitar = id => byId(G.GUITARS, id);
  G.amp = id => byId(G.AMPS, id);
  G.place = id => byId(G.AREAS, id) || byId(G.VENUES, id);
  G.isVenue = id => !!byId(G.VENUES, id);

  G.newGame = function (voice, seed) {
    return {
      v: 1, week: 1, money: 20000, fans: 0, skill: 8, voice: voice || 'low',
      guitars: ['usedAco'], amps: ['none'], fx: [], songs: [], composedWeek: 0, lived: false,
      lastLoadout: { guitar: 'usedAco', amp: 'none', place: 'river', song: null, fx: [], members: [] },
      seed: seed || Math.floor(Math.random() * 1e9), log: [], cleared: false, over: false,
      stats: { lives: 0, tips: 0, police: 0, best: 0 }
    };
  };

  // 音量：アコギは生音＋アンプ少し、エレキはアンプしだい
  G.volumeOf = function (g, a) {
    if (g.electric) return a.vol ? a.vol * 1.1 + 0.3 : 0.4;
    return g.vol + a.vol * 0.6;
  };
  G.volumeLabel = function (vol, area) {
    if (vol > area.limit) return { key: 'loud', text: '大きすぎ：苦情が来そう' };
    if (vol < area.noise * 0.7) return { key: 'quiet', text: '小さい：まわりの音に負ける' };
    if (vol < area.noise) return { key: 'soft', text: 'やや小さい' };
    return { key: 'ok', text: 'ちょうどいい' };
  };
  G.canUse = function (a, place) { return !a.power || place.power || G.isVenue(place.id); };

  G.unlockedAreas = s => G.AREAS.filter(a => s.fans >= a.unlock);
  G.effect = id => byId(G.EFFECTS, id);
  G.member = id => byId(G.MEMBERS, id);
  G.openMembers = s => G.MEMBERS.filter(m => s.fans >= m.unlock);
  // 古いセーブを今の形にそろえる
  G.migrate = function (s) {
    if (!s) return s;
    s.fx = s.fx || [];
    s.lastLoadout = Object.assign({ fx: [], members: [] }, s.lastLoadout);
    s.songs.forEach(x => { x.tempo = x.tempo || 'mid'; });
    return s;
  };
  // エフェクターが効くか（アンプか会場のPAが要る）
  G.fxActive = (a, place) => G.isVenue(place.id) || (a && a.vol > 0);
  G.memberVol = ids => (ids || []).reduce((v, id) => v + G.member(id).vol, 0);
  G.memberShare = ids => (ids || []).reduce((v, id) => v + G.member(id).share, 0);
  G.openVenues = s => G.VENUES.filter(v => s.fans >= v.unlock);

  // 曲・楽器・場所の組み合わせの強さ
  G.power = function (s, song, g, a, place, fx, members) {
    const venue = G.isVenue(place.id);
    const q = (song.catchy * 0.6 + song.emo * 0.4) / 5;
    const skillF = 0.55 + s.skill / 100 * 0.9;
    const fitG = g.fit[song.genre];
    const taste = venue ? 1.1 : place.taste[song.genre];
    let tone;
    if (g.electric) tone = a.vol ? g.q + a.q : 0.3;
    else tone = g.q + (venue ? 0.05 : a.q * 0.5);
    const novelty = venue ? 1 + Math.min(0.25, song.plays * 0.02) : 1 - Math.min(0.3, song.plays * 0.03);
    const pt = G.PLACE_TEMPO[place.id], st = song.tempo || 'mid';
    const tempoF = st === pt ? 1.08 : (st !== 'mid' && pt !== 'mid' ? 0.94 : 1);
    let fxF = 1;
    if (G.fxActive(a, place)) (fx || []).forEach(id => { fxF *= 1 + (G.effect(id).bonus[song.genre] || 0) * (g.electric ? 1 : 0.6); });
    let band = 1;
    (members || []).forEach(id => { band *= G.member(id).groove[song.genre]; });
    return q * skillF * fitG * taste * tone * novelty * tempoF * fxF * band;
  };

  // ライブ前に、叫び以外の結果を決めておく
  G.planLive = function (s, songId, guitarId, ampId, placeId, r, fx, members) {
    r = r || Math.random; fx = fx || []; members = members || [];
    const song = s.songs.find(x => x.id === songId), g = G.guitar(guitarId), a = G.amp(ampId), place = G.place(placeId);
    const venue = G.isVenue(placeId);
    const P = G.power(s, song, g, a, place, fx, members);
    const plan = { songId, guitarId, ampId, placeId, venue, P, fx: fx.slice(), members: members.slice(), share: G.memberShare(members) };
    if (venue) {
      plan.hearF = 1;
      plan.hype0 = Math.round(100 * P / (P + 0.6));
      plan.audience = Math.min(place.cap, Math.round(s.fans * place.share * (0.85 + 0.3 * r())));
      plan.police = null;
    } else {
      const vol = G.volumeOf(g, a) + G.memberVol(members);
      plan.vol = vol;
      plan.hearF = Math.pow(Math.min(1, vol / place.noise), 0.9);
      plan.hype0 = Math.round(100 * P / (P + 0.6) * plan.hearF);
      plan.passers = Math.round(place.traffic * (0.85 + 0.3 * r()));
      plan.regulars = Math.round(Math.min(400, s.fans * 0.03) * (place.unlock > 0 ? 1 : 0.6));
      plan.stopped = Math.round(plan.passers * (0.04 + 0.45 * plan.hype0 / 100) + plan.regulars);
      const pr = vol > place.limit ? 0.3 + 0.15 * (vol - place.limit) : place.police;
      plan.police = r() < pr ? 0.45 + 0.35 * r() : null; // 曲のどこで止められるか（0〜1）
      plan.loud = vol > place.limit;
      plan.request = r() < 0.12;
    }
    plan.r1 = r(); plan.r2 = r(); plan.r3 = r();
    return plan;
  };

  // 叫びの成績（0〜4窓ぶん、great=2 good=1）を入れて結果を出す
  G.finishLive = function (s, plan, shoutPts, cutFrac) {
    const song = s.songs.find(x => x.id === plan.songId), place = G.place(plan.placeId);
    const frac = cutFrac === undefined ? (plan.police || 1) : cutFrac;
    const hype = Math.max(0, Math.min(100, plan.hype0 + shoutPts * (plan.venue ? 2.5 : 2) - (plan.police ? 10 : 0)));
    const res = { placeId: plan.placeId, songTitle: song.title, hype, police: !!plan.police, frac, venue: plan.venue };
    if (plan.venue) {
      res.audience = plan.audience;
      res.gross = plan.audience * place.ticket;
      res.paid = Math.round(res.gross * plan.share * 0.6 / 10) * 10; // 会場では取り分は少なめ
      res.income = res.gross - res.paid - place.fee;
      res.newFans = Math.round(plan.audience * (0.1 + 0.35 * hype / 100) + (hype >= 70 ? s.fans * 0.04 : 0));
      if (place.id === 'final') {
        res.final = true;
        res.full = plan.audience >= place.cap * 0.9;
        res.success = res.full && hype >= 80;
      }
      res.encore = hype >= 70;
    } else {
      const mult = 0.6 + hype / 100 * 0.8;
      res.stopped = Math.round(plan.stopped * (0.7 + 0.3 * frac) * (0.85 + 0.3 * hype / 100));
      res.gross = Math.round(res.stopped * place.tip * (120 + 260 * hype / 100) * (0.8 + 0.4 * plan.r1) * frac / 10) * 10;
      res.paid = Math.round(res.gross * plan.share / 10) * 10;
      res.income = res.gross - res.paid - place.fee;
      res.newFans = Math.max(0, Math.round((res.stopped - plan.regulars * 0.8) * (0.15 + 0.4 * hype / 100) * place.fanRate * frac * mult));
      if (hype >= 65 && plan.r2 < 0.05) { res.buzz = Math.round(30 + s.fans * 0.25); res.newFans += res.buzz; }
      res.comment = pickComment(plan, hype);
    }
    // 反映
    s.money += res.income;
    s.fans += res.newFans;
    s.skill = Math.min(100, s.skill + 1);
    song.plays++;
    s.lived = true;
    s.stats.lives++; s.stats.tips += Math.max(0, res.income);
    if (res.police) s.stats.police++;
    s.stats.best = Math.max(s.stats.best, Math.round(hype));
    s.lastLoadout = { guitar: plan.guitarId, amp: plan.ampId, place: plan.placeId, song: plan.songId, fx: plan.fx, members: plan.members };
    if (res.success) s.cleared = true;
    s.log.push({ w: s.week, p: plan.placeId, f: res.newFans, y: res.income, h: Math.round(hype) });
    return res;
  };
  function pickComment(plan, hype) {
    const C = G.COMMENTS, r = plan.r3;
    if (plan.request) return C.request[Math.floor(r * C.request.length)];
    if (plan.hearF < 0.7) return C.quiet[Math.floor(r * C.quiet.length)];
    const list = hype >= 70 ? C.great : hype >= 45 ? C.good : C.meh;
    return list[Math.floor(r * list.length)];
  }

  // 週の行動
  G.practice = function (s) { const up = Math.max(1, Math.round((100 - s.skill) * 0.08)); s.skill = Math.min(100, s.skill + up); return up; };
  G.work = function (s) { s.money += G.WAGE; return G.WAGE; };
  G.endWeek = function (s) {
    const grow = Math.round(s.fans * (s.lived ? 0.025 : 0.005));
    s.fans += grow;
    s.money -= G.RENT;
    s.week++;
    s.lived = false;
    if (s.week > G.MAX_WEEK && !s.cleared) s.over = true;
    return { grow, rent: G.RENT };
  };
  G.buy = function (s, kind, id) {
    const item = kind === 'guitar' ? G.guitar(id) : kind === 'fx' ? G.effect(id) : G.amp(id);
    const owned = kind === 'guitar' ? s.guitars : kind === 'fx' ? s.fx : s.amps;
    if (owned.includes(id) || s.money < item.price) return false;
    s.money -= item.price; owned.push(id); return true;
  };
  G.canCompose = s => s.composedWeek !== s.week;

  // 次の目標
  G.nextGoal = function (s) {
    const fin = G.VENUES[2];
    if (s.fans >= fin.unlock) return s.money >= fin.fee ? '大武道館に出られます。10,000席を埋めて盛り上げきれば成功' : '大武道館の会場費 ' + fin.fee.toLocaleString() + '円 をためよう';
    const locks = G.AREAS.filter(a => a.unlock > s.fans).map(a => ({ n: a.name, u: a.unlock }))
      .concat(G.VENUES.filter(v => v.unlock > s.fans).map(v => ({ n: v.name, u: v.unlock })));
    locks.sort((a, b) => a.u - b.u);
    const nx = locks[0];
    return 'ファン ' + nx.u.toLocaleString() + '人で「' + nx.n + '」に出られる';
  };
})(window.SG = window.SG || {});
