'use strict';
// 画面のわかりやすさの調整：レイアウトの決まり（CSS）・ロビーの部品が消えていない・折りたたみの動き
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, loadAll } = require('./_sandbox');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const css = read('css/extra-3.css'), html = read('index.html');

test('読み込み：extra-3.css と 24-ui-clarity.js が、読み込まれている', () => {
  assert.ok(html.includes("'css/extra-3.css'") && html.includes("'js/24-ui-clarity.js'"));
  const i = n => html.indexOf(n); assert.ok(i("'css/extra-3.css'") > i("'css/extra-2.css'") && i("'js/24-ui-clarity.js'") > i("'js/23-role-practice.js'"));
});

test('対局画面：手牌は、6枚が横に収まる幅（画面の幅から計算）／案内は大きく／ルールブックは、小さなボタン', () => {
  assert.ok(/--hand-tw:min\(56px,calc\(\(100vw - 1\.8rem - 24px\)\/6\)\)/.test(css), '手牌の幅の計算');
  assert.ok(/#hand-tiles \.htile\{width:calc\(var\(--hand-tw\) \* var\(--tile-scale,1\)\)/.test(css), '牌の大きさの設定（--tile-scale）が、効かなくなっています');
  assert.ok(/#status\{[^}]*font-size:\.95rem/.test(css) && /#status\.myturn\{/.test(css));
  assert.ok(/\.rule-tile\{[^}]*border-radius:999px/.test(css));
  // 計算：幅 320〜430 の端末で、6枚＋すき間が、手牌の枠に収まる
  for (const w of [320, 360, 390, 430]) { const tw = Math.min(56, (w - 1.8 * 16 - 24) / 6), need = tw * 6 + 4 * 5, avail = w - 1.8 * 16; assert.ok(need <= avail + 0.5, `幅${w}：${need} > ${avail}`); }
});

test('ロビー：ゲームスタートは、画面の下に固定（fixed）。追加役・リーチ・ロンの設定は、折りたたみの中で、部品はすべて残っている', () => {
  assert.ok(/\.start-bar\{[^}]*position:fixed;left:0;right:0;bottom:0/.test(css), 'ゲームスタートが、画面の下に固定されていません');
  assert.ok(/#lobby \.lobby-inner\{padding-bottom:calc\(5\.8rem/.test(css), '固定のバーに、内容がかくれない余白がありません');
  const bar = html.slice(html.indexOf('<div class="start-bar">'), html.indexOf('</div>', html.indexOf('<div class="start-bar">')));
  assert.ok(bar.includes('onclick="startGame()"'), 'ゲームスタートが、下のバーの中にありません');
  const fold = html.slice(html.indexOf('<details class="opt-fold">'), html.indexOf('</details>', html.indexOf('<details class="opt-fold">')));
  assert.ok(fold.includes('<summary>') && fold.includes('追加役') && fold.includes('opt-help'));
  for (const id of ['bot-opt-三対', 'bot-opt-三色', 'bot-opt-輝光', 'bot-opt-無双', 'bot-opt-リーチ', 'bot-opt-ロン']) assert.ok(fold.includes(`id="${id}"`), `${id} が、折りたたみの中にありません（部屋の設定を読む処理で、必要です）`);
  // 設定を読む処理が、ふだんどおりのIDを使っている
  const js = read('js/01-lobby-online.js') + read('js/02-effects.js') + read('js/03-game-assist.js');
  for (const id of ['bot-opt-リーチ', 'bot-opt-ロン']) assert.ok(js.includes(id), id + ' を読む処理がありません');
});

test('チュートリアルの入口：ロビーでは、1つめを目立たせ、2つめは控えめ。すませたあとは、さらに控えめ', () => {
  assert.ok(html.includes('class="lbtn lbtn-sub"') && /lbtn-sub\{/.test(css));
  assert.ok(/#lobby \.tut-battle-btn\.done\{/.test(css));
});

// ── 折りたたみの動き（にせの画面の部品で確かめる） ──
const { ctx, errors } = loadAll();
const DOC = ctx.document, CS = ctx.getComputedStyle;
class El {
  constructor(tag, cls = '') { this.tagName = tag.toUpperCase(); this.children = []; this.parentElement = null; this.cls = new Set(cls.split(' ').filter(Boolean)); this.style = { removeProperty() {} }; this.dataset = {}; this.open = false; this.textContent = ''; this.ls = {};
    this.classList = { contains: c => this.cls.has(c), add: c => this.cls.add(c) }; }
  get className() { return [...this.cls].join(' '); } set className(v) { this.cls = new Set(String(v).split(' ').filter(Boolean)); }
  appendChild(c) { if (c.parentElement) c.parentElement.children.splice(c.parentElement.children.indexOf(c), 1); c.parentElement = this; this.children.push(c); return c; }
  insertBefore(c, ref) { this.appendChild(c); this.children.pop(); this.children.splice(ref ? this.children.indexOf(ref) : 0, 0, c); }
  get firstChild() { return this.children[0] || null; }
  addEventListener(t, f) { this.ls[t] = f; }
  all() { return this.children.flatMap(c => [c, ...c.all()]); }
  querySelectorAll(sel) { const m = sel.match(/^\.([\w-]+)$/); return m ? this.all().filter(e => e.cls.has(m[1])) : []; }
  closest(sel) { const [tag, c] = sel.split('.'); for (let e = this; e; e = e.parentElement) if (e.tagName === tag.toUpperCase() && e.cls.has(c)) return e; return null; }
}
test('カスタマイズ：持っていない景品が3つ以上ある枠は、折りたたむ（ほかは、そのまま）。2回呼んでも、二重にならない。開いた状態を、覚えている', () => {
  const root = new El('div'), grid = new El('div', 'custom-grid'), small = new El('div', 'custom-grid');
  root.appendChild(grid); root.appendChild(small);
  for (let i = 0; i < 2; i++) grid.appendChild(new El('div', 'custom-card'));
  for (let i = 0; i < 5; i++) grid.appendChild(new El('div', 'custom-card locked'));
  for (let i = 0; i < 2; i++) small.appendChild(new El('div', 'custom-card locked'));   // 2つだけ：折りたたまない
  ctx.getComputedStyle = () => ({ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }); ctx.document = { createElement: t => new El(t), getElementById: () => root };
  try {
    ctx.__root = root; vm.runInContext('uiFoldLocked(__root)', ctx); vm.runInContext('uiFoldLocked(__root)', ctx);
    const folds = root.all().filter(e => e.tagName === 'DETAILS'); assert.strictEqual(folds.length, 1, '折りたたみの数');
    const f = folds[0]; assert.ok(f.children[0].textContent.includes('5個') && f.children[0].textContent.includes('ガチャ'));
    assert.strictEqual(f.children[1].children.length, 5, '中に、持っていない景品が5つ'); assert.strictEqual(f.children[1].style.gridTemplateColumns, '1fr 1fr 1fr', '元の並び（列）を引き継ぐ');
    assert.strictEqual(grid.children.filter(c => c.cls.has('locked')).length, 0, '外に、残っている'); assert.strictEqual(small.children.length, 2);
    // 描き直したあと（新しい部品）も、開いた状態を引き継ぐ
    f.open = true; f.ls.toggle(); const root2 = new El('div'), g2 = new El('div', 'custom-grid'); root2.appendChild(g2); for (let i = 0; i < 4; i++) g2.appendChild(new El('div', 'locked'));
    ctx.__root2 = root2; vm.runInContext('uiFoldLocked(__root2)', ctx); assert.strictEqual(root2.all().find(e => e.tagName === 'DETAILS').open, true, '開いた状態を、覚えていません');
  } finally { ctx.document = DOC; ctx.getComputedStyle = CS; vm.runInContext('_uiLockOpen=false', ctx); }
});
test('メニュー：サウンド・牌の大きさ・動き・やさしい表示だけを、折りたたむ。ほかの項目と、中の部品は、そのまま', () => {
  const sb = new El('div'), mk = (title, kids = 2) => { const s = new El('div', 'sb-section'), t = new El('div', 'sb-section-title'); t.textContent = '― ' + title + ' ―'; s.appendChild(t); for (let i = 0; i < kids; i++) s.appendChild(new El('div', 'kid')); sb.appendChild(s); return s; };
  const secs = Object.fromEntries(['プロフィール', 'サウンド', '牌の大きさ', '動き', 'やさしい表示', 'セーブデータ'].map(n => [n, mk(n)]));
  ctx.document = { createElement: t => new El(t), getElementById: () => sb };
  try {
    vm.runInContext('uiSidebarFold()', ctx); vm.runInContext('uiSidebarFold()', ctx);
    const det = s => s.children.find(c => c.tagName === 'DETAILS');
    assert.ok(!det(secs['プロフィール']) && !det(secs['セーブデータ']), '対象外の項目まで、折りたたまれています');
    for (const [n, open] of [['サウンド', true], ['牌の大きさ', false], ['動き', false], ['やさしい表示', false]]) {
      const d = det(secs[n]); assert.ok(d, n); assert.strictEqual(d.open, open, n + ' の最初の状態'); assert.ok(d.children[0].tagName === 'SUMMARY' && d.children[0].textContent.includes(n));
      assert.strictEqual(d.children.length, 3, n + '：見出し＋中の部品2つ（部品は、そのまま入っている）');
    }
    assert.strictEqual(sb.all().filter(e => e.tagName === 'DETAILS').length, 4, '二重に折りたたまれています');
  } finally { ctx.document = DOC; }
});
test('ロビーに戻ったとき、「↕ 上下反転」の吹き出しが、ほかの画面に残らない', () => {
  const popup = { style: { display: 'block' } }; ctx.document = { getElementById: id => id === 'flip-popup' ? popup : null };
  try { vm.runInContext('uiHideFlipPopup()', ctx); assert.strictEqual(popup.style.display, 'none'); } finally { ctx.document = DOC; }
  assert.ok(/wrap\('goLobby',uiHideFlipPopup\)/.test(read('js/24-ui-clarity.js')), 'goLobby に、つないでありません');
});

test('捨てるボタン：いつも表示。押せるのは、捨てる番で、牌を選んでいるときだけ（ほかのときは、うすく表示）', () => {
  const src = read('js/03-game-assist.js');
  assert.ok(src.includes("db.style.display='block';db.disabled=!(isDiscard&&hasSel);"), '捨てるボタンの出し方が、変わっています');
  assert.ok(!/db\.style\.display=\(isDiscard&&hasSel\)/.test(src), '条件つきで、隠す処理が残っています');
  assert.ok(/#hand-btns \.abtn:disabled\{opacity:\.35\}/.test(css), '押せないときの見た目がありません');
  assert.ok(/<button id="btn-discard" class="abtn" onclick="doDiscard\(\)">/.test(html) && !/id="btn-discard"[^>]*display:none/.test(html), 'HTMLで、最初から隠れています');
});

test('読み込みでエラーが出ない', () => assert.deepStrictEqual(errors, []));
