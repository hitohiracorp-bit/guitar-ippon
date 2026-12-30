/* ギター1本で大武道館 — 画面と進行 */
(function (G) {
  'use strict';
  const app = document.getElementById('app');
  const SAVE = 'street_save_v1', BEST = 'street_best_v1';
  let S = null;            // ゲームの状態
  let ui = {};             // 画面ごとの一時的な状態
  let loop = null;         // ライブ中の描画ループ
  let preview = null;      // 試聴中の曲
  const yen = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString() + '円';
  const num = n => Math.round(n).toLocaleString();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const stars = v => '★'.repeat(Math.floor(v)) + (v % 1 ? '☆' : '') ;
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) { } };
  const load = () => { try { return G.migrate(JSON.parse(localStorage.getItem(SAVE))); } catch (e) { return null; } };
  const best = () => { try { return JSON.parse(localStorage.getItem(BEST)); } catch (e) { return null; } };

  function stopPreview() { if (preview) { preview.stop(0.1); preview = null; } }
  function stopLoop() { if (loop) { cancelAnimationFrame(loop); loop = null; } }

  function hud() {
    return `<header class="hud">
      <span class="chip strong">第${Math.min(S.week, G.MAX_WEEK)}週<small>／${G.MAX_WEEK}</small></span>
      <span class="chip ${S.money < 0 ? 'bad' : ''}">${yen(S.money)}</span>
      <span class="chip">ファン ${num(S.fans)}人</span>
      <span class="chip">腕前 ${S.skill}</span>
      <div class="weekbar" aria-hidden="true"><i style="width:${Math.min(100, (S.week - 1) / G.MAX_WEEK * 100)}%"></i></div>
    </header>`;
  }
  // 路上から大武道館までの道のり
  const ROAD = [['路上', 0], ['ライブハウス', 300], ['市民ホール', 2000], ['大武道館', 8000]];
  function roadmap() {
    const pos = f => f <= 0 ? 0 : Math.min(100, Math.log10(1 + f) / Math.log10(1 + 8000) * 100);
    const me = pos(S.fans);
    return `<section class="road" aria-label="道のり">
      <div class="track"><i style="width:${me}%"></i>
        ${ROAD.map(([n, f]) => `<span class="stop ${S.fans >= f ? 'on' : ''}" style="left:${pos(f)}%"><em>${n}</em></span>`).join('')}
        <b class="me" style="left:${me}%" title="いまのファン数">🎸</b>
      </div></section>`;
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2700);
  }

  // ---------- タイトル ----------
  function title() {
    stopLoop(); stopPreview(); G.AE.ambience(0);
    const saved = load(), b = best();
    app.innerHTML = `<main class="scroll center title">
      <div class="hero"><canvas id="heroCv"></canvas></div>
      <p class="kicker">ストリートミュージシャン物語</p>
      <h1>ギター1本で<br>大武道館</h1>
      <p class="lead">ギターとアンプと演奏する場所を選んで、路上から始めよう。<br>曲は作曲AIが作る3曲から選ぶ。1年（52週）のうちに、10,000人の前で大成功させれば勝ち。</p>
      <section class="howto">
        <h2>あそびかた</h2>
        <ol><li>作曲ノートで曲を作る（AIの3曲から1つ選ぶ）</li>
        <li>場所・ギター・アンプ・曲を選んでライブ</li>
        <li>サビの頭で「叫ぶ！」を押すと盛り上がる</li></ol>
      </section>
      <div class="voice"><span>あなたの声</span>
        <div class="seg" role="radiogroup">
          <button class="segb ${ui.voice !== 'high' ? 'on' : ''}" data-voice="low" role="radio" aria-checked="${ui.voice !== 'high'}">低め</button>
          <button class="segb ${ui.voice === 'high' ? 'on' : ''}" data-voice="high" role="radio" aria-checked="${ui.voice === 'high'}">高め</button>
        </div></div>
      <button class="btn main wide" id="start">${saved && !saved.over && !saved.cleared ? 'はじめから' : 'はじめる'}</button>
      ${saved && !saved.over && !saved.cleared ? `<button class="btn sub wide" id="cont">続きから（第${saved.week}週・ファン${num(saved.fans)}人）</button>` : ''}
      ${b ? `<p class="best">最速記録：第${b.week}週で大武道館成功</p>` : ''}
      <p class="note">曲・歌声・楽器の音は、すべてこの画面の中で合成しています。既存の曲や録音は使っていません。音が出ます。</p>
    </main>`;
    G.ambient(document.getElementById('heroCv'), 'plaza', { guitar: 'single', amp: 'busk', n: 28, hype: 75, coins: 24 });
    app.querySelectorAll('[data-voice]').forEach(el => el.onclick = () => { G.AE.init(); ui.voice = el.dataset.voice; G.AE.shout(ui.voice); title(); });
    document.getElementById('start').onclick = () => {
      if (saved && !saved.over && !saved.cleared && !ui.confirmNew) {
        ui.confirmNew = true; const b = document.getElementById('start');
        b.textContent = 'もう一度押すと、続きを消してはじめから'; return;
      }
      ui.confirmNew = false;
      G.AE.init(); S = G.newGame(ui.voice || 'low'); save(); hub('最初の1曲を作ろう。作曲ノートを開いてください。');
    };
    const c = document.getElementById('cont'); if (c) c.onclick = () => { G.AE.init(); S = saved; hub(); };
  }

  // ---------- 週の拠点 ----------
  function hub(msg) {
    stopLoop(); stopPreview(); G.AE.ambience(0);
    if (S.cleared) return ending(true);
    if (S.over) return ending(false);
    const noSong = S.songs.length === 0;
    const up = Math.max(1, Math.round((100 - S.skill) * 0.08));
    const L = S.lastLoadout;
    const spot = G.isVenue(L.place) || S.fans < G.place(L.place).unlock ? 'river' : L.place;
    app.innerHTML = hud() + `<main class="scroll">
      <div class="hubscene"><canvas id="hubCv"></canvas><span class="scenetag">${G.place(spot).name}・${weekMood()}</span></div>
      ${msg ? `<div class="banner">${msg}</div>` : ''}
      ${roadmap()}
      <section class="goal"><span class="label">次の目標</span><b>${G.nextGoal(S)}</b></section>
      <div class="stack">
        ${noSong ? `<button class="btn main big" data-go="compose">作曲ノートで最初の1曲を作る</button>`
        : `<button class="btn main big" data-go="prepare">ライブに出る<small>今週の行動</small></button>`}
        <div class="row2">
          <button class="btn sub2" data-act="practice">練習する<small>腕前 +${up}</small></button>
          <button class="btn sub2" data-act="work">バイトする<small>+${yen(G.WAGE)}</small></button>
        </div>
      </div>
      <div class="links">
        <button class="link" data-go="compose">作曲ノート<small>曲 ${S.songs.length}/${G.SONG_SLOTS}${G.canCompose(S) ? '・今週はまだ作れる' : ''}</small></button>
        <button class="link" data-go="shop">楽器店<small>ギター${S.guitars.length}本・アンプ${S.amps.length - 1}台</small></button>
      </div>
      <p class="fine">毎週、家賃と食費で ${yen(G.RENT)} かかります。ライブ・練習・バイトのどれかで1週間が進みます。作曲と買い物は週を使いません。</p>
      <button class="btn ghost" id="toTitle">タイトルへ</button>
    </main>`;
    G.ambient(document.getElementById('hubCv'), spot, { guitar: L.guitar, amp: G.canUse(G.amp(L.amp), G.place(spot)) ? L.amp : 'none', n: Math.min(30, Math.round(1 + S.fans / 25)), hype: Math.min(80, 20 + S.fans / 40), coins: Math.min(40, Math.round(S.stats.tips / 3000)), singing: S.songs.length > 0, members: L.members || [] });
    bindGo();
    app.querySelectorAll('[data-act]').forEach(el => el.onclick = () => {
      let m;
      if (el.dataset.act === 'practice') { const u = G.practice(S); m = `河川敷で1週間練習した。腕前 +${u}`; }
      else { G.work(S); m = `コンビニで1週間バイトした。+${yen(G.WAGE)}`; }
      weekEnd(m);
    });
    document.getElementById('toTitle').onclick = title;
  }
  function weekMood() {
    const w = S.week, m = ['春', '春', '初夏', '梅雨', '夏', '夏', '晩夏', '秋', '秋', '晩秋', '冬', '冬', '冬'][Math.min(12, Math.floor((w - 1) / 4.34))];
    return `${m}・あと${Math.max(0, G.MAX_WEEK - w + 1)}週`;
  }
  function weekEnd(m) {
    const before = G.openMembers(S).map(x => x.id);
    const r = G.endWeek(S); save();
    const parts = [m, `家賃と食費 −${yen(r.rent)}`];
    G.MEMBERS.filter(x => S.fans >= x.unlock && !before.includes(x.id)).forEach(x => parts.push(`<b>${x.name}</b>が「いっしょにやらない？」と声をかけてきた（準備画面で選べる）`));
    if (r.grow > 0) parts.push(`SNSで広まって ファン +${r.grow}人`);
    if (S.money < 0) parts.push('お金がマイナス。バイトしよう');
    hub(parts.join('<br>'));
  }
  function bindGo() {
    app.querySelectorAll('[data-go]').forEach(el => el.onclick = () => ({ compose, prepare, shop, hub })[el.dataset.go]());
  }

  // ---------- 作曲ノート ----------
  function compose() {
    stopPreview();
    ui.genre = ui.genre || 'folk'; ui.theme = ui.theme || 'yoru'; ui.tempo = ui.tempo || 'mid';
    const can = G.canCompose(S);
    app.innerHTML = hud() + `<main class="scroll">
      <div class="titlebar"><button class="back" data-go="hub" aria-label="もどる">‹</button><h2>作曲ノート</h2></div>
      ${can ? `<section class="card">
        <h3>新しい曲を作る <small>週に1回</small></h3>
        <p class="label">曲調</p>
        <div class="chips">${Object.entries(G.GENRES).map(([k, v]) => `<button class="pill ${ui.genre === k ? 'on' : ''}" data-genre="${k}">${v}</button>`).join('')}</div>
        <p class="label">テーマ</p>
        <div class="chips">${Object.entries(G.THEMES).map(([k, v]) => `<button class="pill ${ui.theme === k ? 'on' : ''}" data-theme="${k}">${v}</button>`).join('')}</div>
        <p class="label">テンポ</p>
        <div class="chips">${Object.entries(G.TEMPOS).map(([k, v]) => `<button class="pill ${ui.tempo === k ? 'on' : ''}" data-tempo="${k}">${v.name}</button>`).join('')}</div>
        <p class="fine">はやい曲は人通りの多い駅前や広場、ゆっくりの曲は河川敷や歩道橋に合います。はやいとキャッチーに、ゆっくりだとしみる曲になりやすい。</p>
        <button class="btn main wide" id="gen">作曲AIに3曲作ってもらう</button>
        <p class="fine">作曲AIはこの画面の中で動きます。腕前が上がるほど、いい曲が出やすくなります。</p>
      </section>` : `<div class="banner">今週はもう作曲しました。来週また作れます。</div>`}
      <h3 class="sec">持ち歌 <small>${S.songs.length}/${G.SONG_SLOTS}</small></h3>
      ${S.songs.length ? S.songs.map(songCard).join('') : '<p class="empty">まだ持ち歌がありません。上で作ってみよう。</p>'}
    </main>`;
    bindGo();
    app.querySelectorAll('[data-genre]').forEach(el => el.onclick = () => { ui.genre = el.dataset.genre; compose(); });
    app.querySelectorAll('[data-theme]').forEach(el => el.onclick = () => { ui.theme = el.dataset.theme; compose(); });
    app.querySelectorAll('[data-tempo]').forEach(el => el.onclick = () => { ui.tempo = el.dataset.tempo; compose(); });
    const gen = document.getElementById('gen'); if (gen) gen.onclick = generating;
    bindListen(S.songs);
  }
  function songCard(s, i, opts) {
    opts = opts || {};
    const lyr = opts.full ? s.lines.slice(0, 4).map((l, k) => `<span class="${l.part === 'A' ? 'a' : 's'}">${esc(l.text)}</span>`).join('') : `<span class="s">${esc(s.lines[2].text)}</span><span class="s">${esc(s.lines[3].text)}</span>`;
    return `<article class="song"><div class="songtop"><img class="jacket" src="${G.jacket(s)}" alt=""><div class="songinfo">
      <div class="songhead"><b>${esc(s.title)}</b><span class="tag">${G.GENRES[s.genre]}</span></div>
      <div class="meta">キャッチー <span class="st">${stars(s.catchy)}</span>　しみる <span class="st">${stars(s.emo)}</span>　${G.TEMPOS[s.tempo || 'mid'].name}（${s.bpm}BPM）・${G.KEY_NAMES[s.key]}${s.minor ? 'm' : ''}${opts.full ? '' : `・演奏${s.plays}回`}</div>
      </div></div><p class="lyr">${lyr}</p>
      ${opts.full ? `<p class="check">似ている曲チェック：<b>${s.check.ok ? 'OK' : '要注意'}</b>（よく知られた旋律など${s.check.compared}件と照合${s.check.retries ? `・似ていたので${s.check.retries}回作り直し` : ''}）</p>` : ''}
      <div class="row">
        <button class="btn sub small" data-listen="${s.id}">▶ サビを聴く</button>
        ${opts.choose ? `<button class="btn main small" data-choose="${s.id}">この曲にする</button>` : ''}
        ${opts.replace ? `<button class="btn sub small" data-replace="${s.id}">この曲と入れ替える</button>` : ''}
      </div>
    </article>`;
  }
  function bindListen(list) {
    app.querySelectorAll('[data-listen]').forEach(el => el.onclick = () => {
      const s = list.find(x => x.id === el.dataset.listen);
      const playing = preview && preview.songId === s.id;
      stopPreview();
      app.querySelectorAll('[data-listen]').forEach(b => b.textContent = '▶ サビを聴く');
      if (playing) return;
      const L = S.lastLoadout;
      preview = G.AE.playSong(s, { guitar: G.guitar(L.guitar), amp: G.amp(L.amp), voice: S.voice, chorusOnly: true, venue: 'street', fx: L.fx, members: L.members });
      if (!preview) return toast('このブラウザでは音が出せません');
      preview.songId = s.id; el.textContent = '■ とめる';
      const ms = (preview.end - G.AE.now()) * 1000;
      setTimeout(() => { if (preview && preview.songId === s.id) { preview = null; el.textContent = '▶ サビを聴く'; } }, ms);
    });
  }
  function generating() {
    app.innerHTML = hud() + `<main class="scroll center"><div class="spinner" aria-hidden="true"></div><p class="lead">作曲AIが曲を考えています…<br><small>メロディを作り、よく知られた旋律と似ていないか照合しています</small></p></main>`;
    setTimeout(() => {
      const base = Math.floor(Math.random() * 1e9);
      // 候補どうし・持ち歌と題名がかぶらないようにする
      ui.cands = [];
      for (let i = 0; ui.cands.length < 3 && i < 30; i++) {
        const s = G.composeSong(base + i * 104729, ui.genre, ui.theme, S.skill, S.songs.concat(ui.cands), ui.tempo);
        if (i < 24 && ui.cands.concat(S.songs).some(x => x.title === s.title)) continue;
        ui.cands.push(s);
      }
      candidates();
    }, 650);
  }
  function candidates() {
    stopPreview();
    app.innerHTML = hud() + `<main class="scroll">
      <div class="titlebar"><h2>どの曲にする？</h2></div>
      <p class="lead">作曲AIが${G.GENRES[ui.genre]}・「${G.THEMES[ui.theme]}」・${G.TEMPOS[ui.tempo].name}で3曲作りました。聴きくらべて1曲選んでください。</p>
      ${ui.cands.map(s => songCard(s, 0, { full: true, choose: true })).join('')}
      <button class="btn ghost" id="skip">どれも選ばない（今週の作曲は使ったことになります）</button>
    </main>`;
    bindListen(ui.cands);
    app.querySelectorAll('[data-choose]').forEach(el => el.onclick = () => {
      const s = ui.cands.find(x => x.id === el.dataset.choose);
      if (S.songs.length < G.SONG_SLOTS) { S.songs.push(s); S.composedWeek = S.week; save(); stopPreview(); toast('「' + s.title + '」を持ち歌に入れた'); compose(); }
      else replacePick(s);
    });
    document.getElementById('skip').onclick = () => { S.composedWeek = S.week; save(); compose(); };
  }
  function replacePick(ns) {
    stopPreview();
    app.innerHTML = hud() + `<main class="scroll">
      <div class="titlebar"><h2>どの曲と入れ替える？</h2></div>
      <p class="lead">持ち歌は${G.SONG_SLOTS}曲までです。「${esc(ns.title)}」と入れ替える曲を選んでください。</p>
      ${S.songs.map(s => songCard(s, 0, { replace: true })).join('')}
      <button class="btn ghost" id="cancel">やめて候補にもどる</button>
    </main>`;
    bindListen(S.songs);
    app.querySelectorAll('[data-replace]').forEach(el => el.onclick = () => {
      const i = S.songs.findIndex(x => x.id === el.dataset.replace);
      S.songs[i] = ns; S.composedWeek = S.week; save(); toast('「' + ns.title + '」を持ち歌に入れた'); compose();
    });
    document.getElementById('cancel').onclick = candidates;
  }

  // ---------- 楽器店 ----------
  function shop() {
    stopPreview();
    const best = g => Object.entries(g.fit).filter(([, v]) => v >= 1.2).map(([k]) => G.GENRES[k]).join('・') || 'なんでも普通';
    const item = (kind, it) => {
      const owned = (kind === 'guitar' ? S.guitars : kind === 'fx' ? S.fx : S.amps).includes(it.id);
      return `<article class="item ${owned ? 'own' : ''}"><div class="itemtop"><img class="gear" src="${G.gearIcon(kind, it.id)}" alt=""><div>
        <div><b>${it.name}</b> <span class="price">${it.price ? yen(it.price) : '—'}</span></div>
        <p class="meta">${esc(it.desc)}</p>
        <p class="meta">${kind === 'guitar' ? `音量 ${it.electric ? 'アンプしだい' : it.vol}・得意 ${best(it)}` : kind === 'fx' ? `合う曲調 ${fxGood(it)}・アンプにつないで使う` : `音量 +${it.vol}${it.power ? '・電源が要る' : ''}`}</p></div></div>
        <div class="row">
          ${it.id !== 'none' ? `<button class="btn sub small" data-try="${kind}:${it.id}">▶ 試し弾き</button>` : ''}
          ${owned ? '<span class="owned">持っている</span>' : `<button class="btn main small" data-buy="${kind}:${it.id}" ${S.money < it.price ? 'disabled' : ''}>買う</button>`}
        </div></article>`;
    };
    app.innerHTML = hud() + `<main class="scroll">
      <div class="titlebar"><button class="back" data-go="hub" aria-label="もどる">‹</button><h2>楽器店</h2></div>
      <h3 class="sec">ギター</h3>${G.GUITARS.map(g => item('guitar', g)).join('')}
      <h3 class="sec">アンプ</h3>${G.AMPS.map(a => item('amp', a)).join('')}
      <h3 class="sec">エフェクター <small>ライブで2つまでつなげる</small></h3>${G.EFFECTS.map(f => item('fx', f)).join('')}
    </main>`;
    bindGo();
    app.querySelectorAll('[data-try]').forEach(el => el.onclick = () => {
      const [k, id] = el.dataset.try.split(':');
      if (k === 'guitar') { const g = G.guitar(id); G.AE.strumTest(g, g.electric ? G.amp(S.amps.includes('busk') ? 'busk' : 'mini') : G.amp('none')); }
      else if (k === 'fx') { const g = G.guitar(S.guitars.find(x => G.guitar(x).electric) || 'single'); G.AE.strumTest(g, G.amp(S.amps.find(x => x !== 'none') || 'mini'), [id]); }
      else { const g = G.guitar(S.guitars.find(x => G.guitar(x).electric) || S.lastLoadout.guitar); G.AE.strumTest(g, G.amp(id)); }
    });
    app.querySelectorAll('[data-buy]').forEach(el => el.onclick = () => {
      const [k, id] = el.dataset.buy.split(':');
      if (G.buy(S, k, id)) { save(); toast((k === 'guitar' ? G.guitar(id) : k === 'fx' ? G.effect(id) : G.amp(id)).name + 'を買った'); shop(); }
    });
  }

  const fxGood = f => Object.entries(f.bonus).filter(([, v]) => v >= 0.08).map(([k]) => G.GENRES[k]).join('・') || 'なんでも少し';

  // ---------- ライブの準備 ----------
  function prepare() {
    stopPreview();
    const L = ui.pick || (ui.pick = Object.assign({}, S.lastLoadout));
    if (!L.song || !S.songs.find(s => s.id === L.song)) L.song = S.songs[0].id;
    if (!S.guitars.includes(L.guitar)) L.guitar = S.guitars[0];
    if (!S.amps.includes(L.amp)) L.amp = 'none';
    L.fx = (L.fx || []).filter(id => S.fx.includes(id));
    const openM = G.openMembers(S).map(m => m.id);
    L.members = (L.members || []).filter(id => openM.includes(id));
    const places = G.AREAS.concat(G.VENUES);
    let place = G.place(L.place);
    if (S.fans < place.unlock) { L.place = 'river'; place = G.place('river'); }
    const venue = G.isVenue(place.id);
    const g = G.guitar(L.guitar), a = G.amp(L.amp), song = S.songs.find(s => s.id === L.song);
    const ampOk = G.canUse(a, place);
    const vol = G.volumeOf(g, a) + G.memberVol(L.members), vl = G.volumeLabel(vol, place);
    const plan = G.planLive(S, song.id, g.id, a.id, place.id, () => 0.5, L.fx, L.members);
    const fxOn = G.fxActive(a, place);
    const pt = G.PLACE_TEMPO[place.id], st = song.tempo || 'mid';
    const tempoTxt = st === pt ? ['ok', 'この場所に合う'] : (st !== 'mid' && pt !== 'mid') ? ['bad', 'この場所には合わない'] : ['', 'ふつう'];
    const share = G.memberShare(L.members);
    const feel = plan.hype0 >= 70 ? ['A', 'かなりいける'] : plan.hype0 >= 50 ? ['B', 'まあまあ'] : plan.hype0 >= 30 ? ['C', 'きびしめ'] : ['D', 'ほぼ届かない'];
    const fee = place.fee || 0;
    const tasteTxt = p => Object.entries(p.taste).filter(([, v]) => v >= 1.15).map(([k]) => G.GENRES[k]).join('・') || 'なんでも';
    const placeCard = p => {
      const lock = S.fans < p.unlock, on = p.id === place.id, isV = G.isVenue(p.id);
      return `<button class="opt place ${on ? 'on' : ''}" data-place="${p.id}" ${lock ? 'disabled' : ''} aria-pressed="${on}">
        <img class="thumb" src="${G.snapshot(p.id, 200, 112, { n: isV ? p.cap : 8, banner: isV ? p.name : '' })}" alt="">
        <b>${p.name}</b>
        <small>${lock ? `🔒 ファン${num(p.unlock)}人で解放` : isV ? `${num(p.cap)}席・${p.fee ? '費用' + yen(p.fee) : ''}` : `人通り ${'●'.repeat(Math.min(5, Math.round(p.traffic / 120) + 1))}・好き ${tasteTxt(p)}`}</small></button>`;
    };
    app.innerHTML = hud() + `<main class="scroll prep">
      <div class="titlebar"><button class="back" data-go="hub" aria-label="もどる">‹</button><h2>ライブの準備</h2></div>
      <h3 class="sec">1. 場所</h3>
      <div class="opts">${places.map(placeCard).join('')}</div>
      <p class="desc">${esc(place.desc)}</p>
      <h3 class="sec">2. 曲</h3>
      <div class="opts">${S.songs.map(s => `<button class="opt songopt ${s.id === song.id ? 'on' : ''}" data-song="${s.id}" aria-pressed="${s.id === song.id}"><img class="jk" src="${G.jacket(s)}" alt=""><b>${esc(s.title)}</b><small>${G.GENRES[s.genre]}・キャッチー${stars(s.catchy)}・しみる${stars(s.emo)}</small></button>`).join('')}</div>
      <h3 class="sec">3. ギター</h3>
      <div class="opts">${S.guitars.map(id => { const x = G.guitar(id); return `<button class="opt ${id === g.id ? 'on' : ''}" data-guitar="${id}" aria-pressed="${id === g.id}"><img class="gearS" src="${G.gearIcon('guitar', id)}" alt=""><b>${x.name}</b><small>この曲との相性 ${fitTxt(x.fit[song.genre])}</small></button>`; }).join('')}</div>
      <h3 class="sec">4. アンプ</h3>
      <div class="opts">${S.amps.map(id => { const x = G.amp(id), ok = G.canUse(x, place); return `<button class="opt ${id === a.id ? 'on' : ''}" data-amp="${id}" aria-pressed="${id === a.id}" ${ok ? '' : 'disabled'}><img class="gearS" src="${G.gearIcon('amp', id)}" alt=""><b>${x.name}</b><small>${ok ? '音量 +' + x.vol : 'ここは電源がない'}</small></button>`; }).join('')}</div>
      <h3 class="sec">5. エフェクター <small>2つまで${S.fx.length && !fxOn ? '・アンプがないと効かない' : ''}</small></h3>
      ${S.fx.length ? `<div class="opts">${S.fx.map(id => { const x = G.effect(id), on = L.fx.includes(id); return `<button class="opt ${on ? 'on' : ''}" data-fx="${id}" aria-pressed="${on}" ${!on && L.fx.length >= G.FX_MAX ? 'disabled' : ''}><img class="gearS" src="${G.gearIcon('fx', id)}" alt=""><b>${x.name}</b><small>この曲に ${fxFit(x.bonus[song.genre])}</small></button>`; }).join('')}</div>` : '<p class="empty small">まだ持っていません。楽器店で買えます。</p>'}
      <h3 class="sec">6. 仲間 <small>投げ銭を分けます</small></h3>
      <div class="opts">${G.MEMBERS.map(m => { const lock = S.fans < m.unlock, on = L.members.includes(m.id); return `<button class="opt member ${on ? 'on' : ''}" data-mem="${m.id}" aria-pressed="${on}" ${lock ? 'disabled' : ''}><b>${m.name}</b><small>${lock ? `🔒 ファン${num(m.unlock)}人で声をかけてくる` : `取り分 ${Math.round(m.share * 100)}%・音量 +${m.vol}・この曲に ${grooveTxt(m.groove[song.genre])}`}</small></button>`; }).join('')}</div>
      <p class="fine">打楽器（カホンとドラム）はどちらか1人だけです。${venue ? '会場では、連れてこなかったパートはサポートの人が入ります。' : ''}</p>
      <section class="summary">
        ${venue ? `<div class="sumrow"><span>お客さんの見込み</span><b>${num(plan.audience)}人 / ${num(place.cap)}席</b></div>`
        : `<div class="sumrow"><span>音量</span><div class="meter"><i style="width:${Math.min(100, vol / 10 * 100)}%"></i><em class="noise" style="left:${place.noise * 10}%" title="まわりの音"></em><em class="limit" style="left:${Math.min(99, place.limit * 10)}%" title="苦情ライン"></em></div><b class="v-${vl.key}">${vl.text}</b></div>`}
        <div class="sumrow"><span>テンポ</span><b class="v-${tempoTxt[0]}">${G.TEMPOS[st].name}：${tempoTxt[1]}</b></div>
        ${share ? `<div class="sumrow"><span>仲間の取り分</span><b>${venue ? '収入' : '投げ銭'}の ${Math.round(share * (venue ? 60 : 100))}%</b></div>` : ''}
        <div class="sumrow"><span>手ごたえ予想</span><b class="grade g${feel[0]}">${feel[0]}</b><span>${feel[1]}</span></div>
        ${place.id === 'final' ? `<p class="fine">成功の条件：9,000人以上入って、盛り上がり80以上。</p>` : ''}
      </section>
      <div class="sticky"><button class="btn main wide" id="go" ${(!ampOk || S.money < fee) ? 'disabled' : ''}>${S.money < fee ? `費用 ${yen(fee)} が足りない` : venue ? place.name + 'でライブ！' : 'ここで演奏する'}</button></div>
    </main>`;
    bindGo();
    const set = (k, v) => { ui.pick[k] = v; const sc = app.querySelector('.scroll').scrollTop; prepare(); app.querySelector('.scroll').scrollTop = sc; };
    app.querySelectorAll('[data-place]').forEach(el => el.onclick = () => set('place', el.dataset.place));
    app.querySelectorAll('[data-song]').forEach(el => el.onclick = () => set('song', el.dataset.song));
    app.querySelectorAll('[data-guitar]').forEach(el => el.onclick = () => set('guitar', el.dataset.guitar));
    app.querySelectorAll('[data-amp]').forEach(el => el.onclick = () => set('amp', el.dataset.amp));
    app.querySelectorAll('[data-fx]').forEach(el => el.onclick = () => {
      const id = el.dataset.fx, cur = L.fx;
      set('fx', cur.includes(id) ? cur.filter(x => x !== id) : cur.concat(id).slice(-G.FX_MAX));
    });
    app.querySelectorAll('[data-mem]').forEach(el => el.onclick = () => {
      const id = el.dataset.mem, m = G.member(id);
      let cur = L.members.slice();
      if (cur.includes(id)) cur = cur.filter(x => x !== id);
      else { if (m.part === 'perc') cur = cur.filter(x => G.member(x).part !== 'perc'); cur.push(id); }
      set('members', cur);
    });
    document.getElementById('go').onclick = () => live(G.planLive(S, song.id, g.id, a.id, place.id, Math.random, L.fx, L.members));
  }
  const fitTxt = v => v >= 1.3 ? '◎' : v >= 1.1 ? '○' : v >= 0.9 ? '△' : '×';
  const fxFit = v => v >= 0.1 ? '◎' : v >= 0.04 ? '○' : v >= 0 ? '△' : '×';
  const grooveTxt = v => v >= 1.15 ? '◎' : v >= 1.08 ? '○' : v >= 1 ? '△' : '×';

  // ---------- ライブ ----------
  function live(plan) {
    stopPreview(); stopLoop();
    G.AE.init();
    const song = S.songs.find(s => s.id === plan.songId), place = G.place(plan.placeId);
    const g = G.guitar(plan.guitarId), a = G.amp(plan.ampId);
    const venue = plan.venue;
    app.innerHTML = `<div class="live">
      <div class="stage"><canvas id="cv"></canvas>
        <div class="tag-place">${place.name}</div>
        <div class="count" id="count"></div>
        <div class="callout" id="callout"></div>
      </div>
      <div class="panel">
        <div class="nowplaying"><b>${esc(song.title)}</b><span>${G.GENRES[song.genre]}・${g.name}${a.vol ? '＋' + a.name : ''}${plan.fx.length ? '＋' + plan.fx.map(id => G.effect(id).name.replace(/（.*）/, '')).join('・') : ''}${plan.members.length ? '／' + plan.members.map(id => G.member(id).name).join('・') : ''}</span></div>
        <div class="karaoke" id="kara"><p class="cur">♪</p><p class="nxt"></p></div>
        <div class="hype"><span>盛り上がり</span><div class="bar"><i id="hypebar"></i></div><b id="hypev">0</b></div>
        <button class="shout" id="shout">叫ぶ！<small>サビの頭で押す（スペースキーでも）</small></button>
        <button class="btn ghost small" id="quit">演奏をやめて結果へ</button>
      </div></div>`;
    const cv = document.getElementById('cv');
    const sc = new G.Scene(cv); sc.setup(place, { guitar: g, amp: a, members: plan.members }); sc.hype = 0;
    if (venue) sc.banner = place.id === 'final' ? '大武道館 ワンマンライブ' : place.name + '　「' + song.title + '」';
    const onResize = () => sc.resize(); window.addEventListener('resize', onResize);
    if (!venue) G.AE.ambience({ river: 0.4, shotengai: 0.6, station: 1.4, bridge: 1.1, plaza: 1.8, park: 0.5 }[place.id] || 0.5, place.id === 'river' ? 1200 : 500);
    else G.AE.crowd(0.25);
    const tl = G.AE.playSong(song, {
      guitar: g, amp: a, voice: S.voice, band: venue, venue: venue ? place.id : 'street', fx: plan.fx, members: plan.members,
      crowdClap: b => venue ? (plan.hype0 > 40 ? plan.audience / 20 : 0) : (plan.hype0 > 45 ? plan.stopped / 6 : 0)
    });
    // 音が出せないときは時計だけで進める
    const clock = tl ? () => G.AE.now() : (() => { const s0 = performance.now() / 1000; return () => performance.now() / 1000 - s0; })();
    const T = tl || fakeTimeline(song);
    const dur = T.end - T.start;
    const policeAt = plan.police ? T.start + dur * plan.police : null;
    let pts = 0, done = false, last = performance.now(), cut = null, encoreStart = null;
    const used = new Set();
    const hits = [];
    const shoutBtn = document.getElementById('shout'), callout = document.getElementById('callout');
    function doShout() {
      if (done || cut) return;
      G.AE.shout(S.voice);
      const now = clock();
      let bestI = -1, bestD = 9;
      T.shouts.forEach((t, i) => { const d = Math.abs(now - t); if (!used.has(i) && d < bestD) { bestD = d; bestI = i; } });
      if (bestI >= 0 && bestD < 0.45) {
        used.add(bestI); const p = bestD < 0.2 ? 2 : 1; pts += p;
        hits.push(p); sc.boost(); G.AE.cheer(venue ? 0.9 : Math.min(0.8, 0.2 + plan.stopped / 80));
        flash(p === 2 ? 'ばっちり！' : 'いいね！', 'good');
      } else flash('……', 'meh');
      shoutBtn.classList.add('hit'); setTimeout(() => shoutBtn.classList.remove('hit'), 150);
    }
    function flash(t, cls) { callout.textContent = t; callout.className = 'callout show ' + cls; clearTimeout(flash.tm); flash.tm = setTimeout(() => callout.className = 'callout', 700); }
    shoutBtn.onclick = doShout;
    const key = e => { if (e.code === 'Space') { e.preventDefault(); doShout(); } };
    window.addEventListener('keydown', key);
    document.getElementById('quit').onclick = () => finish(Math.max(0.2, Math.min(1, (clock() - T.start) / dur)));

    const kara = document.getElementById('kara'), hb = document.getElementById('hypebar'), hv = document.getElementById('hypev'), cnt = document.getElementById('count');
    let curLine = -1, coinAcc = 0;
    function finish(frac) {
      if (done) return; done = true;
      window.removeEventListener('keydown', key); window.removeEventListener('resize', onResize);
      if (tl) tl.stop(0.3);
      stopLoop(); G.AE.ambience(0); G.AE.crowd(0, 1.5);
      const res = G.finishLive(S, plan, pts, frac);
      res.hits = hits.length; save();
      result(res);
    }
    function tick() {
      const nowMs = performance.now(), dt = Math.min(50, nowMs - last); last = nowMs;
      const now = clock();
      const prog = Math.max(0, Math.min(1, (now - T.start) / dur));
      // 盛り上がり・観客
      const hype = Math.min(100, plan.hype0 * Math.min(1, 0.25 + prog * 1.1) + pts * (venue ? 2.5 : 2));
      sc.hype = hype; hb.style.width = hype + '%'; hv.textContent = Math.round(hype);
      if (venue) { sc.setAudience(plan.audience); cnt.textContent = num(plan.audience) + '人'; }
      else {
        const n = plan.stopped * Math.min(1, prog * 1.6) * (0.8 + hype / 500);
        sc.setAudience(n); cnt.textContent = '足を止めた人 ' + Math.round(n) + '人';
        coinAcc += dt * n * 0.00008 * place.tip; if (coinAcc > 1) { coinAcc = 0; sc.coin(); if (Math.random() < 0.5) G.AE.coin(); }
      }
      // 拍
      sc.beatPhase = ((now - T.t0) / T.beat) % 1; sc.singing = now >= T.start && now < T.end - 0.5 && !cut;
      // カラオケ
      const li = T.lines.findIndex(l => now >= l.t - 0.6 && now < l.end - 0.2);
      if (li !== curLine) {
        curLine = li;
        if (li >= 0) {
          const l = T.lines[li], nx = T.lines[li + 1];
          kara.innerHTML = `<p class="cur">${l.notes.map((n, k) => `<span data-k="${k}">${esc(n.text)}</span>`).join('')}</p><p class="kanji">${esc(l.text)}</p><p class="nxt">${nx ? esc(nx.text) : ''}</p>`;
        } else kara.innerHTML = `<p class="cur">${now < T.lines[0].t ? '♪ 前奏' : now > T.lines[T.lines.length - 1].end ? '♪ 後奏' : '♪'}</p><p class="kanji"></p><p class="nxt">${now < T.lines[0].t ? esc(T.lines[0].text) : ''}</p>`;
      }
      if (curLine >= 0) {
        const l = T.lines[curLine];
        kara.querySelectorAll('.cur span').forEach((sp, k) => sp.classList.toggle('sung', now >= l.notes[k].t));
      }
      // 叫びどころの合図
      const upcoming = T.shouts.findIndex((t, i) => !used.has(i) && now > t - 1.2 && now < t + 0.45);
      shoutBtn.classList.toggle('ready', upcoming >= 0);
      if (upcoming >= 0 && !callout.classList.contains('show')) { const d = T.shouts[upcoming] - now; callout.textContent = d > 0.15 ? (d > 0.8 ? '3' : d > 0.45 ? '2' : '1') : '今だ！'; callout.className = 'callout cue'; }
      else if (upcoming < 0 && callout.classList.contains('cue')) callout.className = 'callout';
      // おまわりさん
      if (policeAt && !cut && now >= policeAt) {
        cut = now; if (tl) tl.stop(0.4); G.AE.whistle(); sc.callPolice(); sc.singing = false;
        kara.innerHTML = `<p class="cur police">おまわりさん「${plan.loud ? 'ちょっと音が大きいって通報が…' : 'ここ、許可とってます？'}」</p><p class="kanji">演奏はここまで</p><p class="nxt"></p>`;
        setTimeout(() => finish(plan.police), 2600);
      }
      // 終わり（会場で盛り上がっていればアンコール）
      if (!cut && now >= T.end && !encoreStart) {
        const hypeNow = plan.hype0 + pts * 2.5;
        if (venue && hypeNow >= 70) {
          encoreStart = now; const len = G.AE.encore(plan.audience, 3);
          kara.innerHTML = `<p class="cur encore">アン・コー・ル！ アン・コー・ル！</p><p class="kanji">客席から声が止まらない</p><p class="nxt"></p>`;
          sc.flash = 0.6;
          setTimeout(() => finish(1), Math.max(2500, len * 1000));
        } else { finish(1); return; }
      }
      sc.frame(dt);
      if (!done) loop = requestAnimationFrame(tick);
    }
    loop = requestAnimationFrame(tick);
  }
  function fakeTimeline(song) {
    const beat = 60 / song.bpm, bar = beat * 4, t0 = 0.3, e8 = beat / 2;
    const lineBars = [2, 4, 6, 8, 10, 12];
    return {
      t0, beat, start: t0, end: t0 + bar * 16.6, shouts: [6, 8, 10, 12].map(b => t0 + b * bar),
      lines: song.lines.map((l, i) => ({ text: l.text, t: t0 + lineBars[i] * bar, end: t0 + (lineBars[i] + 2) * bar, notes: l.notes.map(n => ({ t: t0 + lineBars[i] * bar + n.s * e8, text: n.mora ? n.mora.text : '' })) }))
    };
  }

  // ---------- 結果 ----------
  function result(res) {
    if (res.final) return finalResult(res);
    const place = G.place(res.placeId);
    const L = S.lastLoadout;
    app.innerHTML = hud() + `<main class="scroll center">
      <img class="shot" src="${G.snapshot(res.placeId, 640, 300, { n: res.venue ? res.audience : Math.min(60, res.stopped), guitar: L.guitar, amp: L.amp, members: L.members, hype: res.hype, singing: true, coins: Math.min(40, Math.round(res.income / 800)), banner: res.venue ? place.name : '' })}" alt="">
      <p class="kicker">${place.name}でのライブ</p>
      <h2 class="big">${res.police ? 'おまわりさんに止められた' : res.hype >= 70 ? '大盛り上がり！' : res.hype >= 45 ? 'まずまず' : 'しずかな夜'}</h2>
      <div class="stats">
        ${res.venue ? `<div><span>お客さん</span><b>${num(res.audience)}人</b></div>` : `<div><span>足を止めた人</span><b>${num(res.stopped)}人</b></div>`}
        <div><span>${res.venue ? '収入（会場費のぞく）' : '投げ銭'}${res.paid ? '・手もと' : ''}</span><b class="${res.income < 0 ? 'bad' : ''}">${yen(res.income)}</b>${res.paid ? `<small>仲間に ${yen(res.paid)} 渡した</small>` : ''}</div>
        <div><span>新しいファン</span><b>+${num(res.newFans)}人</b></div>
        <div><span>盛り上がり</span><b>${Math.round(res.hype)}</b></div>
      </div>
      ${res.buzz ? `<div class="banner hot">通りがかりの動画がバズった！ ファン +${num(res.buzz)}人</div>` : ''}
      ${res.comment ? `<p class="comment">${esc(res.comment)}</p>` : ''}
      ${res.encore ? `<p class="comment">アンコールの声が鳴りやまなかった</p>` : ''}
      <p class="fine">叫び ${res.hits}/4 回成功</p>
      <button class="btn main wide" id="next">週を終える</button>
    </main>`;
    countUp();
    document.getElementById('next').onclick = () => { ui.pick = null; weekEnd(`${place.name}でライブした`); };
  }
  function countUp() { // 結果の数字を0から数え上げる
    app.querySelectorAll('.stats b').forEach(b => {
      const txt = b.textContent, m = txt.match(/[\d,]+/); if (!m) return;
      const to = +m[0].replace(/,/g, ''), pre = txt.slice(0, m.index), post = txt.slice(m.index + m[0].length);
      const t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3); b.textContent = pre + Math.round(to * e).toLocaleString() + post; if (k < 1 && b.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  function finalResult(res) {
    if (res.success) {
      S.cleared = true; save();
      const b = best(); if (!b || S.week < b.week) try { localStorage.setItem(BEST, JSON.stringify({ week: S.week })); } catch (e) { }
      return ending(true, res);
    }
    app.innerHTML = hud() + `<main class="scroll center">
      <p class="kicker">大武道館ライブ</p>
      <h2 class="big">あと一歩…</h2>
      <div class="stats">
        <div><span>お客さん</span><b>${num(res.audience)}人</b></div>
        <div><span>盛り上がり</span><b>${Math.round(res.hype)}</b></div>
        <div><span>新しいファン</span><b>+${num(res.newFans)}人</b></div>
      </div>
      <p class="lead">${!res.full ? '空席が目立った。9,000人以上入れたい。ファンをもっと増やそう。' : '盛り上がりが80に届かなかった。曲調とギターの相性、サビの叫びを見直そう。'}</p>
      <p class="fine">期限内なら何度でも挑戦できます。</p>
      <button class="btn main wide" id="next">週を終える</button>
    </main>`;
    document.getElementById('next').onclick = () => weekEnd('大武道館に立った。悔しさが残った');
  }

  // ---------- エンディング ----------
  function ending(win, res) {
    stopLoop(); stopPreview(); G.AE.ambience(0);
    if (win) G.AE.cheer(1);
    const lived = S.stats.lives;
    app.innerHTML = `<main class="scroll center ending ${win ? 'win' : ''}">
      <p class="kicker">${win ? 'エンディング' : '52週が過ぎた'}</p>
      <h1>${win ? '大武道館、大成功' : '夢の途中'}</h1>
      <p class="lead">${win ? `路上で最初の1曲を鳴らしてから${S.week}週。10,000人が同じサビを歌った。<br>河川敷のねこにも聞こえていたかもしれない。` : `大武道館には届かなかった。でも、立ち止まってくれた人の数だけ、歌は誰かの中に残っている。`}</p>
      <div class="stats">
        <div><span>ファン</span><b>${num(S.fans)}人</b></div>
        <div><span>ライブ</span><b>${lived}回</b></div>
        <div><span>投げ銭・収入</span><b>${yen(S.stats.tips)}</b></div>
        <div><span>おまわりさん</span><b>${S.stats.police}回</b></div>
      </div>
      ${res ? `<p class="comment">盛り上がり ${Math.round(res.hype)}・お客さん ${num(res.audience)}人</p>` : ''}
      <h3 class="sec">持ち歌</h3>
      <ul class="setlist">${S.songs.map(s => `<li>「${esc(s.title)}」<small>${G.GENRES[s.genre]}・${s.plays}回</small></li>`).join('')}</ul>
      <button class="btn main wide" id="again">もう一度はじめる</button>
    </main>`;
    document.getElementById('again').onclick = () => { localStorage.removeItem(SAVE); S = null; title(); };
  }

  // ---------- 確認用 ----------
  window.__SG = {
    get S() { return S; }, set S(v) { S = v; },
    give(fans, money, skill) { S.fans += fans || 0; S.money += money || 0; if (skill) S.skill = skill; save(); hub('（確認用）数値を足しました'); },
    quickSong(genre) { S.songs.push(G.composeSong(Math.floor(Math.random() * 1e9), genre || 'pop', 'yume', S.skill, S.songs)); S.composedWeek = 0; save(); },
    go(name) { ({ title, hub, compose, shop, prepare })[name](); },
    live(place) { const L = Object.assign({}, S.lastLoadout); const so = L.song || S.songs[0].id; live(G.planLive(S, so, L.guitar, L.amp, place || 'river', Math.random, L.fx, L.members)); }
  };

  title();
})(window.SG);
