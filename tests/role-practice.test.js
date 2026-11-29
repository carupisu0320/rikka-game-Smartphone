'use strict';
// 役の解説の実戦練習：練習問題が、本物の役判定で成立すること／操作の通し方／解説の画面の部品／保存
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm'), fs = require('fs'), path = require('path');
const { ROOT, loadAll } = require('./_sandbox');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const { ctx, errors } = loadAll();
const run = c => vm.runInContext(c, ctx);
const ev = c => JSON.parse(JSON.stringify(run(`(${c})`)) ?? 'null');
const DOC = ctx.document, LS = ctx.localStorage;

// 台本の牌 → ゲームの牌（印：f＝裏返し済み／d＝捨て牌）
const mk = (spec, id) => { const [t, b, fl = ''] = spec; return { id, top: t, bot: b, flip: fl.includes('f'), discarded: fl.includes('d'), ...(fl.includes('d') ? { by: 1 } : {}) }; };
const hand = arr => arr.map((s, i) => mk(s, 10 + i));
function result(rp, tileSpec, flip) { ctx.__h = hand(rp.hand); ctx.__o = rp.optRoles; ctx.__t = { ...mk(tileSpec, 99), flip: !!flip };
  return ev('(function(){const h=[...__h,__t],r=checkWin(h,__o);return r?{role:r.role,pts:r.pts,z:r.noBonus?0:countZorome(h)}:null})()'); }

test('読み込みでエラーが出ない', () => assert.deepStrictEqual(errors, []));

test('練習の対象：解説のレッスン（基本の流れ以外）と、一致している', () => {
  const lessons = ev('TUTORIAL_LESSONS.map(l=>l.id)'), order = ev('RP_ORDER');
  assert.deepStrictEqual(lessons.filter(id => id !== 'basics'), order);
  for (const id of order) assert.ok(['sanshiki', 'riichi', 'ron'].includes(id) || ev(`!!ROLE_PRACTICE['${id}']`), id + ' の練習がありません');
});

const EXPECT = { isshiki: { role: '一色', pts: 1 }, sanren: { role: '三連', pts: 3 }, rikka: { role: '六華', pts: 6 }, santui: { role: '三対', pts: 2 }, kikou: { role: '輝光', pts: 5 }, musou: { role: '無双', pts: 3 } };
for (const id of Object.keys(EXPECT)) {
  test(`${id}：正解の牌だけが役になる（ほかの牌は、どう反転しても、役にならない）／反転の要不要が台本と同じ`, () => {
    const rp = ev(`ROLE_PRACTICE['${id}']`), okT = rp.discards[rp.ok];
    const shown = result(rp, okT, false), flipped = result(rp, okT, true);
    const win = rp.flip ? flipped : shown;
    assert.ok(win && win.role === EXPECT[id].role && win.pts === EXPECT[id].pts, JSON.stringify(win));
    if (rp.flip) assert.strictEqual(shown, null, '反転しなくても、役になってしまいます'); else assert.ok(shown, '反転なしで、役にならない');
    rp.discards.forEach((d, i) => { if (i === rp.ok) return; ctx.__h5 = hand(rp.hand); ctx.__dt = { ...mk(d, 99), discarded: true }; ctx.__o = rp.optRoles;
      assert.strictEqual(ev('canRon(__h5,__dt,__o)'), false, `間違いの牌 ${JSON.stringify(d)} で、役になってしまいます`); });
    assert.strictEqual(rp.discards.length, 3); assert.ok(rp.marks.length && rp.marks6.length && rp.intro && rp.need && rp.tip);
    if (rp.flip) assert.ok(rp.flipSay);
    for (const g of [...rp.marks, ...rp.marks6]) assert.ok(g.idx.every(i => i >= 0 && i <= 5) && /^#/.test(g.c));
  });
}
test('場の形：台本から作った局で、牌のIDが重複しない。捨て牌は、表向きで場に出る', () => {
  ctx.document = { getElementById: () => ({ value: 'テスト' }) };
  try { for (const id of Object.keys(EXPECT)) { const G = ev(`tbMakeG(rpStage(ROLE_PRACTICE['${id}']))`), all = [...G.players[0].hand, ...G.players[1].hand, ...G.field];
    assert.strictEqual(new Set(all.map(t => t.id)).size, all.length, id); assert.strictEqual(G.field.filter(t => t.discarded).length, 3);
    assert.deepStrictEqual(G.optRoles, ev(`ROLE_PRACTICE['${id}'].optRoles`)); assert.ok(G.tutorial); }
  const g = ev(`tbMakeG(rpStage(ROLE_PRACTICE.santui))`); assert.deepStrictEqual(g.players[0].hand.slice(0, 2).map(t => t.flip), [false, true], '最初から裏返す牌が、反映されていません'); }
  finally { ctx.document = DOC; }
});

test('三色（ついで完成）：相手が上がると、あなたの手牌と場の捨て牌「5・1」で、三色 3点。自分では上がれない', () => {
  const s = ev('RP_SANSHIKI');
  ctx.__h5 = hand(s.hand); ctx.__o = s.optRoles;
  ctx.__f = [mk([5, 1, 'd'], 50), mk([2, 4, 'd'], 51)];      // 場の捨て牌「5・1」＋あなたが捨てる「2・4」
  assert.deepStrictEqual(ev('(function(){const r=checkTsuide(__h5,__f,__o,false);return r&&{role:r.role,pts:r.pts,bonus:r.bonus,total:r.total}})()'), { role: '三色', pts: 3, bonus: 0, total: 3 });
  ctx.__h6 = [...ctx.__h5, mk(s.field[s.pickIdx], 60)];     // 引く牌「2・4」では、上がれない
  assert.strictEqual(ev('canRon(__h5,__h6[5],__o)'), false);
  assert.strictEqual(ev('!!checkWin(__h6,__o)'), false);
  ctx.__bot = hand(s.bot); ctx.__bt = mk(s.botPickTile, 99);   // 相手は「6・6」を引いて、無双で上がる
  assert.deepStrictEqual(ev('(function(){const r=checkWin([...__bot,__bt],__o);return r&&{role:r.role,pts:r.pts}})()'), { role: '無双', pts: 3 });
  const G = (ctx.document = { getElementById: () => ({ value: 'テスト' }) }, ev('tbMakeG(RP_SANSHIKI)')); ctx.document = DOC;
  assert.ok(G.field.some(t => t.discarded && t.top === 5 && t.bot === 1), '場に「5・1」がありません');
  assert.ok(G.field.some(t => !t.discarded && t.top === 6 && t.bot === 6), '相手が引く「6・6」が、場にありません');
});

test('リーチ：テンパイ。引く牌は使えず、点滅する牌は、引いた牌だけ。相手の「3・6」でロン（一色＋リーチ1＝2点）', () => {
  const s = ev('RP_RIICHI');
  ctx.__r5 = hand(s.hand); ctx.__u = mk(s.field[s.pickIdx], 60); ctx.__r6 = [...ctx.__r5, ctx.__u];
  assert.strictEqual(ev('isTenpai(__r5,[])'), true); assert.strictEqual(ev('!!checkWin(__r6,[])'), false);
  assert.deepStrictEqual(ev('__r6.map((_,i)=>isTenpai(__r6.filter((_,j)=>j!==i),[]))'), [false, false, false, false, false, true], '点滅する牌が、引いた牌だけではありません');
  ctx.__rt = mk(s.botDiscard.concat('d'), 90);
  assert.deepStrictEqual(ev('(function(){const f=findRonWin(__r5,__rt,[]);return f&&{role:f.res.role,pts:f.res.pts,z:countZorome(f.hand)}})()'), { role: '一色', pts: 1, z: 0 });
  assert.ok(s.useRiichi && s.useRon); assert.ok(s.bot.some(t => t[0] === s.botDiscard[0] && t[1] === s.botDiscard[1]), '相手の手に、捨てる牌がありません');
});

// ── 台本（ステップ）の形 ──
test('ステップ：9つの練習が、順番どおりの操作でできている。最後は、ボタン（次の練習へ／解説にもどる）', () => {
  const OK = /^(next|pick|select|flip|discard|win|ron|riichi|bot)$/;
  for (const id of ev('RP_ORDER')) {
    const st = ev(`rpSteps('${id}').map(s=>({say:typeof s.say,wait:s.wait||'next',t:typeof s.target,choice:s.choice,fi:s.fi,idx:s.idx,btn:(s.buttons||[]).map(b=>b.t)}))`);
    st.forEach((s, i) => { assert.ok(['string', 'function'].includes(s.say), id + i); assert.ok(OK.test(s.wait), `${id}:${i}:${s.wait}`); if (!['next', 'bot'].includes(s.wait)) assert.notStrictEqual(s.t, 'undefined', `${id} ステップ${i}（${s.wait}）の光らせる場所`); });
    const last = st[st.length - 1], i = ev('RP_ORDER').indexOf(id);
    assert.ok(last.btn.length >= 1 && last.btn[last.btn.length - 1] === '解説にもどる', id);
    assert.strictEqual(last.btn.includes('次の練習へ ▶'), i < ev('RP_ORDER').length - 1, id + ' の最後のボタン');
    assert.strictEqual(st.filter(s => s.wait === 'win' || s.wait === 'ron').length, id === 'sanshiki' ? 0 : 1, id + ' の、上がる操作の数（三色は、相手が上がって、ついでに完成するので、0）');
    if (id === 'sanshiki') assert.ok(st.filter(s => s.wait === 'bot').length === 2, '三色：相手が上がる場面と、ついで完成の場面');
    if (ev('ROLE_PRACTICE')[id]) { const rp = ev(`ROLE_PRACTICE['${id}']`), pk = st.find(s => s.wait === 'pick'); assert.deepStrictEqual(pk.choice, { ok: [rp.ok] }); assert.strictEqual(st.some(s => s.wait === 'flip'), rp.flip); }
  }
  assert.ok(ev(`rpSteps('riichi').some(s=>s.wait==='riichi'&&s.target==='#riichi-btn')`));
});

// ── 操作の通し方：選ぶ問題・間違い・ヒント・リーチ ──
function wrapped() {
  run(`var __log=[];pickField=function(i){__log.push('pick'+i)};clickHand=function(i){__log.push('hand'+i)};doFlipSelected=function(){__log.push('flip')};doDiscard=function(){__log.push('discard')};doWin=function(){__log.push('REALWIN')};declareRon=function(){__log.push('REALRON')};
    declareRiichi=function(){G.players[0].riichi=true;__log.push('riichi')};scheduleBot=function(){};runBot=function(){};openSidebar=function(){};openCustomize=function(){};switchCustomizeTab=function(){};closeCustomize=function(){};tbHide=function(){};
    TB.wrapped=false;tbWrap();`);
}
const log = () => ev('__log.splice(0)');
function choiceStep() { run(`TB.active=true;TB.steps=[{say:'a',wait:'pick',choice:{ok:[1]}},{say:'x'}];TB.i=0;TB.step=TB.steps[0];TB.wrong=0;TB.hintOn=false;
  G={tutorial:true,selIdx:-1,phase:'playing',players:[{hand:[],name:'a'},{hand:[],name:'b'}],field:[{discarded:false},{discarded:true},{discarded:true},{discarded:true}]};`); log(); }
test('選ぶ問題：正解の捨て牌だけが引ける。間違いは引けず、2回目でヒント。伏せ牌は、引けない', () => {
  wrapped(); choiceStep();
  run('pickField(0)'); assert.deepStrictEqual(log(), [], '伏せ牌が引けてしまいます');
  run('pickField(1)'); assert.deepStrictEqual(log(), [], '間違いの牌が引けてしまいます（捨て牌の1番目）'); assert.strictEqual(ev('TB.wrong'), 1); assert.strictEqual(ev('TB.hintOn'), false);
  run('pickField(3)'); assert.strictEqual(ev('TB.wrong'), 2); assert.strictEqual(ev('TB.hintOn'), true, '2回間違えてもヒントが出ません'); assert.strictEqual(ev('TB.i'), 0);
  run('pickField(2)'); assert.deepStrictEqual(log(), ['pick2']); assert.strictEqual(ev('TB.i'), 1, '正解で、進みません');
});
test('リーチ：待っているときだけ宣言できる。終わると、進む', () => {
  wrapped(); run(`TB.active=true;TB.steps=[{say:'a',wait:'discard'},{say:'x'},{say:'y'}];TB.i=0;TB.step=TB.steps[0];G={tutorial:true,players:[{riichi:false}],selIdx:5};setTimeout=function(f){__fn=f;return 1};`); log();
  run('declareRiichi()'); assert.deepStrictEqual(log(), [], '待っていないのに、宣言できました');
  run(`TB.steps=[{say:'a',wait:'riichi'},{say:'x'}];TB.i=0;TB.step=TB.steps[0];declareRiichi()`); assert.deepStrictEqual(log(), ['riichi']); assert.strictEqual(ev('TB.i'), 0, '演出の途中で進みました');
  run('__fn()'); assert.strictEqual(ev('TB.i'), 1, '演出のあと、進みません');
});
test('手牌のグループ表示：色の枠が付き、ステップが変わると、外れる', () => {
  const els = [0, 1, 2, 3, 4, 5].map(() => ({ style: {}, dataset: {} }));
  ctx.document = { querySelectorAll: () => els };
  try { run(`tbMarks({marks:[{idx:[0,1],c:'#f5d040'},{idx:[5],c:'#5fd0ff'}]})`); assert.deepStrictEqual(els.map(e => e.dataset.tbm || null), ['#f5d040', '#f5d040', null, null, null, '#5fd0ff']); assert.ok(els[0].style.outline.includes('#f5d040'));
    run('tbMarks({marks:[{idx:[2],c:"#7ee08a"}]})'); assert.deepStrictEqual(els.map(e => e.dataset.tbm || null), [null, null, '#7ee08a', null, null, null]); assert.strictEqual(els[0].style.outline, '');
    run('tbMarks(null)'); assert.ok(els.every(e => !e.dataset.tbm)); }
  finally { ctx.document = DOC; }
});

// ── 結果の文章・解説の画面・保存 ──
test('結果の文章：上がり・ロン・ついで、リーチ＋1、ボーナス', () => {
  const t = (r) => ev(`(function(){TB.result=${JSON.stringify(r)};return rpResult('おまけ')})()`);
  assert.ok(t({ kind: 'tsuide', role: '三色', pts: 3, bonus: 0, total: 3 }).includes('ついでに完成！') && !t({ kind: 'tsuide', role: '三色', pts: 3, bonus: 0, total: 3 }).includes('ボーナス'));
  const r = t({ kind: 'ron', role: '一色', pts: 1, bonus: 1, total: 2, riichi: true }); assert.ok(r.includes('ロン！') && r.includes('リーチ＋1') && r.includes('2点') && r.includes('おまけ'));
  assert.ok(t({ kind: 'win', role: '無双', pts: 3, bonus: 6, total: 9 }).includes('★ゾロ目') && t({ kind: 'win', role: '無双', pts: 3, bonus: 6, total: 9 }).includes('9点'));
});
test('解説の画面：実戦練習のボタンと、クリア済みの印（✔）。基本の流れは「はじめての対局」', () => {
  const chips = ev('TUTORIAL_LESSONS').map(l => ({ textContent: l.title })), btns = [], parent = { insertBefore: (n) => btns.push(n) };
  const box = { style: {}, parentNode: parent, querySelector: () => null };
  ctx.document = { querySelectorAll: s => s === '#tut-chips .tut-chip' ? chips : [], getElementById: () => box, createElement: () => ({ className: '', setAttribute(k, v) { this[k] = v; }, set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; } }) };
  try { LS.setItem('rikka_role_practice', JSON.stringify({ sanren: 1 })); LS.removeItem('rikka_tut_battle_done');
    run('tutorialIdx=TUTORIAL_LESSONS.findIndex(l=>l.id==="sanren");rpDecorateViewer()');
    assert.ok(chips[2].textContent.includes('✔') && !chips[1].textContent.includes('✔') && !chips[0].textContent.includes('✔'));
    assert.strictEqual(btns.length, 1); assert.ok(btns[0].onclick.includes("startRolePractice('sanren')") && btns[0].html.includes('クリア済み'));
    run('tutorialIdx=0;rpDecorateViewer()'); assert.ok(btns[btns.length - 1].onclick.includes('startTutorialBattle()')); }
  finally { ctx.document = DOC; }
});
test('クリアの記録：役ごとに1回。ほかの役を消さない', () => {
  LS.setItem('rikka_role_practice', JSON.stringify({ sanren: 5 })); ctx.document = { querySelectorAll: () => [], getElementById: () => null };
  try { run("rpMarkDone('rikka');rpMarkDone('rikka')"); } finally { ctx.document = DOC; }
  const d = JSON.parse(LS.getItem('rikka_role_practice')); assert.deepStrictEqual(Object.keys(d).sort(), ['rikka', 'sanren']); assert.strictEqual(d.sanren, 5);
});
test('保存：クリアの記録（2つ）が、端末のバックアップとサーバーの保存対象にある', () => {
  for (const [file, re] of [['js/17-save-guard.js', /const SV_EXACT=\[([^\]]*)\]/], ['server.js', /const SAVE_EXACT = \[([^\]]*)\]/]]) {
    const list = read(file).match(re)[1]; for (const k of ['rikka_tut_battle_done', 'rikka_role_practice']) assert.ok(list.includes(`'${k}'`), file + ' に ' + k); }
});
test('開始：役の練習は、練習の一覧にないものや、対局中は始まらない。基本の流れは、はじめての対局', () => {
  run('TB.active=false;G=null;var __s=[];tbStart=function(p){__s.push(p.id);return true};startTutorialBattle=function(){__s.push("battle")}');
  run("startRolePractice('nothing');startRolePractice('musou');startRolePractice('basics')"); assert.deepStrictEqual(ev('__s'), ['role:musou', 'battle']);
});
test('index.html：23 は 22 より後ろ', () => { const h = read('index.html'), i = n => h.indexOf(`'js/${n}`); assert.ok(i('23-role-practice') > i('22-tutorial-battle')); });
