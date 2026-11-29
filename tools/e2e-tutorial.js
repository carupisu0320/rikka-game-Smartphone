#!/usr/bin/env node
'use strict';
// チュートリアルを、本物の画面で、光った場所を実際にクリックして、最後まで進める確認（ブラウザが要ります：npm i -D playwright）
//   node tools/e2e-tutorial.js                 実戦チュートリアル（はじめての対局）
//   node tools/e2e-tutorial.js --roles         役の解説の実戦練習（9つ）を、つづけて全部
//   node tools/e2e-tutorial.js --roles=sanren  ひとつだけ
//   オプション：--shots（途中の画面を /tmp/tbshots/ に保存）／--width=360（画面の幅。幅の狭い端末では、6枚目の牌が手牌の枠からはみ出す）
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), A = process.argv.slice(2), SHOTS = A.includes('--shots');
const WIDTH = +((A.find(a => a.startsWith('--width=')) || '--width=390').split('=')[1]);
const ROLES = A.find(a => a === '--roles' || a.startsWith('--roles=')), ONE = ROLES && ROLES.includes('=') ? ROLES.split('=')[1] : null;
let pw; try { pw = require('playwright'); } catch (e) { console.error('playwright が見つかりません：npm i -D playwright && npx playwright install chromium'); process.exit(3); }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.gif': 'image/gif' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(b); } }); });
const fail = m => { console.error('✗ ' + m); process.exitCode = 1; };

// いまのプログラムを、最後まで進める。mode：'battle' のときは、そのまま／'role' のときは、最後のボタンを選ぶ（goNext：次の練習へ進む）
async function drive(page, { goNext = false, label = '' } = {}) {
  const log = [], probed = new Set(); let shotN = 0;
  for (let guard = 0; guard < 600; guard++) {
    const s = await page.evaluate(() => ({ active: TB.active, i: TB.i, id: TB.prog && TB.prog.id, wait: TB.step && (TB.step.wait || 'next'), free: !!(TB.step && TB.step.free), typed: TB.typed, hidden: TB.hidden,
      choice: !!(TB.step && TB.step.choice), nb: (TB.step && TB.step.buttons) ? TB.step.buttons.length : 0, say: TB.step && (typeof TB.step.say === 'function' ? TB.step.say() : TB.step.say) }));
    if (!s.active) break;
    if (!log.length || log[log.length - 1].i !== s.i) { log.push({ i: s.i, id: s.id, wait: s.wait, say: String(s.say).replace(/\n/g, ' ').slice(0, 36) }); if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `/tmp/tbshots/${label}${String(shotN++).padStart(2, '0')}-${s.wait}.png` }); } }
    if (s.hidden) { await page.waitForTimeout(150); continue; }
    if (!s.typed) { await page.click('#tb-text').catch(() => {}); continue; }
    if (s.nb) { // ボタンつき：goNext なら、1つ目（次の練習へ）／そうでなければ、最後（解説にもどる）
      const idx = goNext ? 0 : s.nb - 1; await page.click(`#tb-btn-${idx}`); await page.waitForTimeout(300); continue;
    }
    if (s.wait === 'next' || s.free) { await page.click('#tb-next'); await page.waitForTimeout(60); continue; }
    if (s.wait === 'bot') { await page.waitForTimeout(300); continue; }
    if (s.choice) { // 場の捨て牌から選ぶ問題：間違いの牌を押しても進まず、2回間違えるとヒント。そのあと、正解を押す
      const pos = await page.evaluate(() => { const ok = TB.step.choice.ok[0], n = document.querySelectorAll('#field-grid .tile.discarded').length, c = di => { const r = tbDiscardEl(di).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
        return { ok: c(ok), wrong: [...Array(n).keys()].filter(d => d !== ok).map(c) }; });
      if (!probed.has(s.i)) { probed.add(s.i);
        for (const w of pos.wrong.slice(0, 2)) { await page.mouse.click(w.x, w.y); await page.waitForTimeout(120); }
        const st = await page.evaluate(() => ({ i: TB.i, hint: TB.hintOn, text: document.getElementById('tb-hint').textContent }));
        if (st.i !== s.i) fail(`間違いの牌で進んでしまった（${label}ステップ${s.i}）`); if (!st.hint) fail('2回間違えても、ヒントが出ません');
        const g = await page.evaluate(() => G.players[0].hand.length); if (g !== 5) fail('間違いの牌が、手牌に入ってしまった');
      }
      const ok = await page.evaluate(() => { const r = tbDiscardEl(TB.step.choice.ok[0]).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await page.mouse.click(ok.x, ok.y); await page.waitForTimeout(150); continue;
    }
    const pt = await page.evaluate(() => { const r = tbRect(TB.step.target); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; });
    if (!pt) { await page.waitForTimeout(80); continue; }
    if (['pick', 'select', 'discard'].includes(s.wait) && !probed.has('far' + s.i)) { // 光っていない場所を押しても、進まない
      probed.add('far' + s.i); const far = { x: pt.x < WIDTH / 2 ? WIDTH - 50 : 50, y: pt.y < 420 ? 760 : 120 };
      await page.mouse.click(far.x, far.y); await page.waitForTimeout(150);
      if ((await page.evaluate(() => TB.i)) !== s.i) fail(`光っていない場所を押したら、進んでしまった（${label}ステップ${s.i}）`);
    }
    await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(120);
  }
  return log;
}

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await pw.chromium.launch(), page = await browser.newPage({ viewport: { width: WIDTH, height: 844 } }), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(u => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), r => r.abort());
  await page.addInitScript(() => { window.io = () => ({ on() {}, emit() {}, connected: false, off() {}, connect() {}, disconnect() {} }); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`, { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  for (let k = 0; k < 4 && await page.evaluate(() => document.getElementById('modal').classList.contains('open')); k++) { await page.evaluate(() => document.getElementById('modal').classList.remove('open')); await page.waitForTimeout(150); } // 初回の「ログインボーナス」を閉じる
  const petals0 = await page.evaluate(() => loadPetals());

  if (!ROLES) {
    const log = [];
    await page.click('#lobby .tut-battle-btn'); await page.waitForTimeout(300);
    log.push(...await drive(page));
    const end = await page.evaluate(() => ({ active: TB.active, screen: [...document.querySelectorAll('.screen.active')].map(e => e.id), G: G === null, layer: !!document.getElementById('tb-layer'), done: localStorage.getItem(TB_DONE_KEY), petals: loadPetals(), custom: document.getElementById('custom-modal').classList.contains('open'), side: document.getElementById('sidebar').style.display, stats: localStorage.getItem('rikka_achievements') }));
    console.log(`ステップ ${log.length}個を通過`);
    if (end.active) fail('最後まで進めませんでした：' + JSON.stringify(log[log.length - 1]));
    if (!end.screen.includes('lobby')) fail('ロビーに戻っていません：' + end.screen);
    if (!end.G || end.layer) fail('後片づけができていません');
    if (end.done !== '1') fail('クリアが記録されていません');
    if (end.petals - petals0 !== 20) fail('ごほうびの花びらが、20枚ではありません：' + (end.petals - petals0));
    if (end.custom || end.side === 'block') fail('カスタマイズ・メニューが開いたままです');
    if (end.stats && /"totalGames":[1-9]/.test(end.stats)) fail('チュートリアルが、戦績に数えられています');
    await page.click('#lobby .tut-battle-btn'); await page.waitForTimeout(200); await page.evaluate(() => { TB.steps[TB.steps.length - 1].enter(); });
    if ((await page.evaluate(() => TB.reward)) !== 0) fail('2回目にも、ごほうびが出ます');
    await page.evaluate(() => tbExit(false));
    if (!process.exitCode && !errs.length) console.log('✅ 実戦チュートリアル：最後まで進み、ロビーに戻り、ごほうびは1回だけ、戦績には数えない');
  } else {
    const ids = ONE ? [ONE] : await page.evaluate(() => RP_ORDER);
    // 解説の画面から、練習を始める（ボタンが、画面にあるか）
    await page.evaluate(() => { openTutorial(); selectTutorialLesson(TUTORIAL_LESSONS.findIndex(l => l.id === (window.__first || RP_ORDER[0]))); });
    await page.evaluate(id => { openTutorial(); selectTutorialLesson(TUTORIAL_LESSONS.findIndex(l => l.id === id)); }, ids[0]);
    const btn = await page.$('#tut-content .rp-btn'); if (!btn) fail('解説の画面に、実戦練習のボタンがありません'); else await btn.click();
    await page.waitForTimeout(300);
    // 「次の練習へ」を押しつづけて、最後まで（ONE のときは、1つだけ）
    const log = await drive(page, { goNext: !ONE, label: (ONE || 'all') + '-' });
    const seen = ids.map(id => [id, log.filter(l => l.id === 'role:' + id).length]);
    for (const [id, n] of seen) if (n < 5) fail(`${id} の練習が、途中までしか通っていません（${n}ステップ）`);
    await page.waitForTimeout(400);
    const end = await page.evaluate(() => ({ active: TB.active, screen: [...document.querySelectorAll('.screen.active')].map(e => e.id), G: G === null, layer: !!document.getElementById('tb-layer'), done: Object.keys(JSON.parse(localStorage.getItem(RP_KEY) || '{}')), petals: loadPetals(), stats: localStorage.getItem('rikka_achievements'), chips: [...document.querySelectorAll('#tut-chips .tut-chip')].map(c => c.textContent), lesson: TUTORIAL_LESSONS[tutorialIdx].id }));
    console.log('通過：' + seen.map(x => x.join('(') + ')').join('、'));
    if (end.active) fail('最後まで進めませんでした');
    if (!end.screen.includes('tutorial')) fail('解説の画面に戻っていません：' + end.screen);
    if (!end.G || end.layer) fail('後片づけができていません');
    for (const id of ids) if (!end.done.includes(id)) fail(`${id} のクリアが記録されていません`);
    if (end.petals !== petals0) fail('役の練習で、花びらが増減しました');
    if (end.stats && /"totalGames":[1-9]/.test(end.stats)) fail('練習が、戦績に数えられています');
    if (!end.chips.some(c => c.includes('✔'))) fail('解説の一覧に、クリア済みの印（✔）が出ていません');
    console.log('解説の一覧：' + end.chips.join(' / '));
    if (!process.exitCode && !errs.length) console.log(`✅ 役の実戦練習：${ids.length}個、最後まで進み、解説に戻り、✔が付き、花びら・戦績には影響しない`);
  }
  if (errs.length) fail('画面のエラー：' + errs.slice(0, 3).join(' / '));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
