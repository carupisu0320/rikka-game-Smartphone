// =====================================================================
//  役の解説の「実戦練習」
//  ・「📖 役の解説」の各レッスンから、本物の対局画面で、その役を実際に作る練習ができます（案内役「リッカ」つき）
//  ・形：場の表向きの牌（捨て牌）から、役が完成する牌を選ぶ → 必要なら上下反転 → 上がる
//    （三色は「ついで完成」、リーチ・ロンは、宣言と相手の捨て牌の練習）
//  ・間違えた牌を選ぶと、やさしく教え、2回間違えると、正解の牌が光ります
//  ・戦績・実績・花びらには数えません。クリアは rikka_role_practice に記録（解説の一覧に ✔ が付きます）
//  ・仕組みは 22-tutorial-battle.js を使います。※ 22 より後に読み込みます
//  ★ 練習問題は、tests/role-practice.test.js が、本物の役判定で確かめます（正解の牌だけが役になり、ほかの牌は、どう反転しても役にならない）
// =====================================================================
const RP_KEY='rikka_role_practice';
const RP_ORDER=['isshiki','sanren','rikka','santui','sanshiki','kikou','musou','riichi','ron'];
const RP_GOLD='#f5d040',RP_BLUE='#5fd0ff',RP_GREEN='#7ee08a';
const RP_FILL=[[2,6],[1,4],[3,2],[6,1],[4,2],[2,2],[5,1],[1,3]];   // 場の伏せ牌（見た目だけ）
// 牌：[上,下]（hand の3つ目の 'f'＝最初から裏返してある）。discards：場の捨て牌（表向き）。ok：discards のうち正解の番号
const ROLE_PRACTICE={
  isshiki:{role:'一色',optRoles:[],hand:[[1,5],[2,5],[3,5],[4,5],[6,5]],discards:[[2,6],[5,3],[4,1]],ok:1,flip:true,
    marks:[{idx:[0,1,2,3,4],c:RP_GOLD}],marks6:[{idx:[0,1,2,3,4,5],c:RP_GOLD}],
    intro:'**下の数字が全部同じ**になれば、役が成立するよ（1点）。\nいまの手牌は、下が全部「5」。あと1枚で完成だ！',
    need:'場の**捨て牌**に、使える牌があるよ。ただし、そのままだと下が5じゃない…。\n**上下反転すると、下が「5」になる牌**を探してみよう！',
    flipSay:'この牌は「上5・下3」。**上下反転**すれば「上3・下5」になって、下が5！\nまず、引いた牌を**タップして選ぼう**。',
    tip:'一色は、上下反転がコツ。場の牌の「上」の数字も、じつは使えるんだ。'},
  sanren:{role:'三連',optRoles:[],hand:[[2,1],[3,1],[3,5],[4,5],[5,5]],discards:[[1,6],[4,1],[3,2]],ok:1,flip:false,
    marks:[{idx:[0,1],c:RP_BLUE},{idx:[2,3,4],c:RP_GREEN}],marks6:[{idx:[0,1,5],c:RP_BLUE},{idx:[2,3,4],c:RP_GREEN}],
    intro:'**三連（3点）**は、下の数字が同じ3枚で、**上が連番**（例：2・3・4）の**セットを2つ**作る役。\n手牌は、**下が「5」の3枚**（上3・4・5）と、**下が「1」の2枚**（上2・3）。',
    need:'緑の3枚は、もう完成。青の2枚（下1・上2と3）に、あと1枚足せば、連番の3枚セットになるよ。\n**下が「1」で、上が「4」**の牌を探そう！',
    tip:'三連は、3枚セット×2。連番は「上」の数字で見るよ（2・3・4）。'},
  rikka:{role:'六華',optRoles:[],hand:[[1,4],[2,4],[3,4],[4,4],[5,4]],discards:[[6,1],[6,4],[6,2]],ok:1,flip:false,
    marks:[{idx:[0,1,2,3,4],c:RP_GOLD}],marks6:[{idx:[0,1,2,3,4,5],c:RP_GOLD}],
    intro:'**六華（6点）**は、最高難度の役。**下が全部同じ**で、**上が1〜6**になれば完成！\nいまの手牌は、下が全部「4」で、上が1・2・3・4・5。あと**上が「6」**の牌だけだ！',
    need:'場の捨て牌から、**上が6で、下が4**の牌を探そう。\n下が違う牌は、反転しても使えないよ。',
    tip:'六華は、下が全部同じで、上が1〜6。ゾロ目（上下が同じ牌）が混ざっていると、★ボーナスも付くよ。'},
  santui:{role:'三対',optRoles:['三対'],hand:[[2,1],[1,2,'f'],[4,3],[3,4,'f'],[6,5]],discards:[[1,6],[5,6],[3,2]],ok:1,flip:true,
    marks:[{idx:[0,1],c:RP_BLUE},{idx:[2,3],c:RP_GREEN}],marks6:[{idx:[0,1],c:RP_BLUE},{idx:[2,3],c:RP_GREEN},{idx:[4,5],c:RP_GOLD}],
    intro:'**三対（2点）**は、**同じ牌を2枚ずつ、3組**そろえる役（ルーム設定でONにしたときの役）。\n上下反転で同じ牌にそろえてもOK。いまは、2組（2・1と4・3）ができていて、あと1組！',
    need:'残りの1枚は「上6・下5」。**同じ「6・5」をもう1枚**作ろう。\n場の捨て牌に、**反転すれば「6・5」になる牌**があるかな？',
    flipSay:'この牌は「上5・下6」。**上下反転**すれば「上6・下5」になって、手牌と同じ牌になる！\nまず、引いた牌を**タップして選ぼう**。',
    tip:'三対は、上下反転で同じ牌をそろえる。同じ牌を3組！'},
  kikou:{role:'輝光',optRoles:['輝光'],hand:[[1,1],[1,1],[3,3],[3,3],[5,5]],discards:[[2,3],[5,5],[4,1]],ok:1,flip:false,
    marks:[{idx:[0,1],c:RP_BLUE},{idx:[2,3],c:RP_GREEN},{idx:[4],c:RP_GOLD}],marks6:[{idx:[0,1],c:RP_BLUE},{idx:[2,3],c:RP_GREEN},{idx:[4,5],c:RP_GOLD}],
    intro:'**輝光（5点）**は、ゾロ目（上下が同じ牌）だけで、**同じゾロ目を2枚ずつ**そろえる役（ルーム設定でONにしたときの役）。\nボーナスは付かないけど、5点！いまは「1・1」2枚、「3・3」2枚、「5・5」1枚。',
    need:'足りないのは、もう1枚の**「5・5」**。場の捨て牌から探そう！',
    tip:'輝光は、ゾロ目を2枚ずつ3組。ボーナスなしで、5点の大きな役だよ。'},
  musou:{role:'無双',optRoles:['無双'],hand:[[1,1],[2,2],[3,3],[4,4],[5,5]],discards:[[2,3],[6,6],[4,1]],ok:1,flip:false,
    marks:[{idx:[0,1,2,3,4],c:RP_GOLD}],marks6:[{idx:[0,1,2,3,4,5],c:RP_GOLD}],
    intro:'**無双（3点）**は、ゾロ目を**6種類すべて**（1・1〜6・6）そろえる役（ルーム設定でONにしたときの役）。\n★ボーナスが6個ぶん付くから、大物手になるよ！いまは「1・1」〜「5・5」。あと1枚！',
    need:'足りないのは、**「6・6」**。場の捨て牌から探そう！',
    tip:'無双は、ゾロ目のボーナスが大きい（6個で＋6点）。'}
};
// 三色（ついで完成）：手牌5枚＋場の捨て牌「5・1」で、数字が1・3・5の3種類。相手が上がったとき、ついでに完成する
const RP_SANSHIKI={role:'三色',optRoles:['三色','無双'],hand:[[1,3],[3,1],[5,3],[3,5],[1,5]],
  field:[[3,2],[1,6],[2,4],[4,1],[5,2],[6,6],[2,2],[5,1,'d']],pickIdx:2,bot:[[1,1],[2,2],[3,3],[4,4],[5,5]],botPickTile:[6,6],botRole:'無双'};
// リーチ：あと1枚で上がれる（テンパイ）。[4,6]を引いて、点滅した牌（[4,6]）を捨ててリーチ → 相手が捨てた [3,6] でロン
const RP_RIICHI={role:'一色',optRoles:[],useRiichi:true,useRon:true,hand:[[1,3],[2,3],[4,3],[5,3],[6,3]],
  field:[[3,2],[1,6],[4,2],[4,6],[2,2],[5,1],[1,3],[3,5],[6,1],[2,6]],pickIdx:3,bot:[[3,6],[1,1],[2,2],[3,3],[4,4]],botPickIdx:8,botDiscard:[3,6]};

function rpDone(){try{return JSON.parse(localStorage.getItem(RP_KEY)||'{}')||{};}catch(e){return {};}}
function rpMarkDone(id){try{const d=rpDone();if(!d[id]){d[id]=Date.now();localStorage.setItem(RP_KEY,JSON.stringify(d));}}catch(e){}try{rpDecorateViewer();}catch(e){}}
function rpStage(rp){return {hand:rp.hand,field:[...RP_FILL.slice(0,7),...rp.discards.map(d=>[d[0],d[1],'d'])],bot:[[1,1],[2,2],[3,3],[4,4],[6,6]],optRoles:rp.optRoles};}

// ───────── 台本 ─────────
const _rpTile=i=>()=>document.querySelectorAll('#hand-tiles .htile')[i]||null;
const _rpField=k=>()=>document.querySelectorAll('#field-grid .fback')[k]||null;
function rpResult(extra){
  const r=TB.result;if(!r)return '（役が成立しませんでした）';
  const kind=r.kind==='ron'?'ロン！':(r.kind==='tsuide'?'ついでに完成！':'上がり！');
  const star=r.bonus?`＋**ボーナス${r.bonus}点**`+(r.riichi?'（リーチ＋1を含む）':'（★ゾロ目）'):'';
  return `**${kind}** 役は**「${r.role}」${r.pts}点**${star} ＝ **${r.total}点**！\n${extra||''}`;
}
// 練習を終えたあとの2つのボタン：次の役へ／解説にもどる
function rpButtons(id){
  const i=RP_ORDER.indexOf(id),nxt=RP_ORDER[i+1];
  const b=[];
  if(nxt)b.push({t:'次の練習へ ▶',go:()=>{RP.next=nxt;tbExit(true);}});
  b.push({t:'解説にもどる',go:()=>{tbExit(true);}});
  return b;
}
const RP={next:null};

function rpSteps(id){
  if(id==='sanshiki')return rpSanshiki();
  if(id==='riichi')return rpRiichi();
  if(id==='ron')return rpRon();
  const rp=ROLE_PRACTICE[id],stage=rpStage(rp),okIdx=rp.ok;
  const target=()=>TB.hintOn?tbDiscardEl(okIdx):tbDiscardsUnion();
  const S=[
    {say:`**「${rp.role}」**の実戦練習をしよう！\n${rp.intro}`,target:'#hand-tiles',marks:rp.marks,enter:()=>tbBeginStage(stage)},
    {say:rp.need,target:tbDiscardsUnion,marks:rp.marks},
    {say:'場の**表向きの牌（捨て牌）**は、引いてOKだよ。\n役が完成する牌を、**1枚選んで、タップ**してみよう！',target,wait:'pick',choice:{ok:[okIdx]},hint:'👆 捨て牌から、1枚選ぼう',marks:rp.marks}
  ];
  if(rp.flip){
    S.push({say:rp.flipSay,target:_rpTile(5),wait:'select',idx:5,marks:rp.marks});
    S.push({say:'**「↕ 上下反転」**を押そう！',target:'.flip-popup-btn',wait:'flip',marks:rp.marks});
  }else{
    S.push({say:`正解！その牌を足すと、**「${rp.role}」**が完成するよ。`,target:'#hand-tiles',marks:rp.marks6});
  }
  S.push({say:'役が揃ったら、**「上がる！」**を押そう！',target:'#btn-win',wait:'win',marks:rp.marks6});
  S.push({say:()=>rpResult(rp.tip),enter:()=>rpMarkDone(id)});
  S.push({say:`「${rp.role}」の練習は、これでおしまい！\nつぎは、どうする？`,buttons:rpButtons(id)});
  return S;
}

function rpSanshiki(){
  const s=RP_SANSHIKI,G0=[0,1,2,3,4];
  const marks=[{idx:G0,c:RP_GOLD}];
  return [
    {say:'**三色（3点）**は、ちょっと特別な役（ルーム設定でONにしたときの役）。\n**手牌と、場の捨て牌1枚**をあわせて、使われている数字が**ちょうど3種類**になると成立するよ。\nいまの手牌は、数字が「1・3・5」の3種類だけ！',target:'#hand-tiles',marks,enter:()=>tbBeginStage(s)},
    {say:'場の表向きの牌に、**「5・1」**があるね。\nこれを手牌に足しても、数字は「1・3・5」のまま。つまり、この牌があれば、**三色**が成立するんだ！',target:tbDiscardsUnion,marks},
    {say:'でも三色は、**他の人が上がったとき**に、ついでに完成する役（「ついで完成」）。\n自分で引いて上がることは、できないんだ。',marks},
    {say:'だから今回は、手牌を崩さずに待とう。\nまず、場から**1枚引いてみよう**。',target:_rpField(s.pickIdx),wait:'pick',fi:s.pickIdx,marks},
    {say:'引いたのは「2・4」。数字が「1・3・5」の手牌には、いらない牌だね。',target:_rpTile(5),marks},
    {say:'この牌を、**タップして選ぼう**。',target:_rpTile(5),wait:'select',idx:5,marks},
    {say:'**「捨てる」**を押そう！',target:'#btn-discard',wait:'discard',marks},
    {say:'相手の番だよ。どうするかな…',target:'#opp-area',wait:'bot',enter:()=>tbBotWin(s)},
    {say:'おっと、相手が**上がった**！\nでも、あなたの手牌も、よく見てみよう…',target:'#hand-tiles',wait:'bot',marks,enter:()=>tbTsuide()},
    {say:()=>TB.result?rpResult('相手が上がったとき、あなたの手牌5枚と、場の捨て牌「5・1」で、数字が3種類（1・3・5）だったから、ついでに完成したよ。\nついで完成は、ボーナスなしだよ。'):'今回は、三色が成立しませんでした。',enter:()=>rpMarkDone('sanshiki')},
    {say:'三色の練習は、これでおしまい！\nつぎは、どうする？',buttons:rpButtons('sanshiki')}
  ];
}

function rpRiichi(){
  const s=RP_RIICHI;
  return [
    {say:'**リーチ**の練習をしよう！\nあと1枚で上がれる状態を、**テンパイ**というよ。\nいまの手牌は、下が全部「3」。**下が3の牌**が来れば、一色が完成する。つまり、テンパイだ！',target:'#hand-tiles',enter:()=>tbBeginStage(s)},
    {say:'テンパイのときは、**「リーチ」**を宣言できるよ。\n宣言すると、手牌が固定されるけど、上がったときに**＋1点**のボーナスが付く！',target:'#hand-tiles'},
    {say:'まず、場から1枚引こう。',target:_rpField(s.pickIdx),wait:'pick',fi:s.pickIdx},
    {say:'引いたのは「4・6」。使えない牌だね。\nこの牌を捨てれば、テンパイのまま。そんな牌は、**赤く点滅**するよ。',target:_rpTile(5)},
    {say:'点滅している牌を、**タップして選ぼう**。',target:_rpTile(5),wait:'select',idx:5},
    {say:'テンパイになる牌を選んだね。\n**「リーチ」**ボタンを押して、宣言しよう！',target:'#riichi-btn',wait:'riichi'},
    {say:'リーチ宣言！\nそのまま、選んだ牌を**「捨てる」**で捨てよう。',target:'#btn-discard',wait:'discard'},
    {say:'相手の番だよ。どうするかな…',target:'#opp-area',wait:'bot',enter:()=>tbBotScript(s)},
    {say:'相手が**「3・6」**を捨てた！上下反転すると「6・3」＝下が3。\nあなたの手牌が完成する！**「ロン！」**を押そう。\n（ロンのときは、上下反転も、自動で考えてくれるよ）',target:'#ron-btn',wait:'ron'},
    {say:()=>rpResult('**リーチをかけて上がると、＋1点**。ただし、リーチ中は手牌が固定されるから、上がれる牌が来るまで待つことになるよ。'),enter:()=>rpMarkDone('riichi')},
    {say:'リーチの練習は、これでおしまい！\nつぎは、どうする？',buttons:rpButtons('riichi')}
  ];
}

function rpRon(){
  const s=TB_STAGES[1];
  return [
    {say:'**ロン**の練習をしよう！\nロンは、**相手が捨てた牌**で上がること。自分で引かなくても、相手の捨て牌1枚で完成するときに使えるよ。\nいまの手牌は、**下が全部「5」**。あと1枚で、一色だ！',target:'#hand-tiles',enter:()=>tbBeginStage(s)},
    {say:'まず、場から1枚引いて、いらない牌を捨てよう。\nそのあと、相手の番を見ていてね。',target:_rpField(s.pickIdx),wait:'pick',fi:s.pickIdx},
    {say:'引いたのは「4・6」。これは使えない…。\n**捨てる牌を、タップして選ぼう。**',target:_rpTile(5),wait:'select',idx:5},
    {say:'**「捨てる」**を押そう！',target:'#btn-discard',wait:'discard'},
    {say:'相手の番だよ。どうするかな…',target:'#opp-area',wait:'bot',enter:()=>tbBotScript(s)},
    {say:'あっ、相手が**「5・5」**を捨てた！この牌を使うと、手牌が完成する！\n**「ロン！」**を押そう。',target:'#ron-btn',wait:'ron'},
    {say:()=>rpResult('ふだんの対局では、ロンで得た点は、牌を捨てた相手から奪えるよ。\nロンは、**相手が捨てた牌を、見逃さない**のがコツ！'),enter:()=>rpMarkDone('ron')},
    {say:'ロンの練習は、これでおしまい！\nつぎは、どうする？',buttons:rpButtons('ron')}
  ];
}

// ───────── 開始・終了 ─────────
function startRolePractice(id){
  if(id==='basics'){startTutorialBattle();return;}
  if(!RP_ORDER.includes(id))return;
  RP.next=null;
  tbStart({id:'role:'+id,steps:()=>rpSteps(id),after:()=>rpAfter(id)});
}
function rpAfter(id){
  if(RP.next){const n=RP.next;RP.next=null;setTimeout(()=>startRolePractice(n),150);return;}
  // 解説の画面に、もどる（その役のレッスンを開く）
  try{openTutorial();const i=TUTORIAL_LESSONS.findIndex(l=>l.id===id);if(i>=0)selectTutorialLesson(i);}catch(e){}
}

// ───────── 「役の解説」の画面：実戦練習のボタンと、クリア済みの印 ─────────
function rpDecorateViewer(){
  try{
    const done=rpDone(),battleDone=!!localStorage.getItem(TB_DONE_KEY);
    const chips=document.querySelectorAll('#tut-chips .tut-chip');
    TUTORIAL_LESSONS.forEach((l,i)=>{const c=chips[i];if(!c)return;const ok=l.id==='basics'?battleDone:!!done[l.id];c.textContent=l.title+(ok?' ✔':'');});
    const l=TUTORIAL_LESSONS[tutorialIdx],box=document.getElementById('tut-practice-container');
    document.querySelectorAll('#tut-content .rp-btn').forEach(e=>e.remove());
    if(!l||!box||!(l.id==='basics'||RP_ORDER.includes(l.id)))return;
    const ok=l.id==='basics'?battleDone:!!done[l.id];
    const b=document.createElement('button');b.className='tut-battle-btn rp-btn';
    b.setAttribute('onclick',l.id==='basics'?'startTutorialBattle()':`startRolePractice('${l.id}')`);
    b.innerHTML=(l.id==='basics'?'⚔ はじめての対局（実戦チュートリアル）':'⚔ 実戦で練習する（本物の対局画面）')+`<small>${ok?'クリア済み ✔（もう一度、練習できます）':'案内役のリッカと、いっしょに役を作ってみよう'}</small>`;
    box.parentNode.insertBefore(b,box);
    if(box.style.display!=='none'){const lab=box.querySelector('.tut-practice-label');if(lab)lab.textContent='✋ かんたん練習';}
  }catch(e){}
}
(function(){
  const wrap=(n)=>{const o=window[n];if(typeof o!=='function')return;window[n]=function(){const r=o.apply(this,arguments);rpDecorateViewer();return r;};};
  wrap('renderTutorialChips');wrap('renderTutorialLesson');wrap('renderTutorialPractice');
})();
