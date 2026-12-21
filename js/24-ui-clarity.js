// =====================================================================
//  画面をわかりやすくするための調整（折りたたみなど。見た目と並べ方だけで、ゲームの動きは変えません）
//  ・カスタマイズ：まだ持っていない景品を、1か所に折りたたむ（持っているものだけが並ぶ）
//  ・メニュー：サウンド・牌の大きさ・動き・やさしい表示を、折りたためるようにする
//  ・ロビー：チュートリアルをすませた人には、ボタンを目立たせない
//  CSS は css/extra-3.css。※ 09・22 より後に読み込みます
// =====================================================================
let _uiLockOpen=false;   // 「まだ持っていない景品」を開いたか（選びなおして描き直しても、開いたまま）

// カスタマイズ：同じ親の中に、持っていない景品（.locked）が3つ以上あれば、折りたたむ
function uiFoldLocked(root){
  try{
    root=root||document.getElementById('custom-body');if(!root)return;
    const parents=new Set();root.querySelectorAll('.locked').forEach(e=>{if(e.parentElement&&!e.closest('details.lock-fold'))parents.add(e.parentElement);});
    parents.forEach(par=>{
      const locked=[...par.children].filter(c=>c.classList&&c.classList.contains('locked'));
      if(locked.length<3)return;
      const d=document.createElement('details');d.className='lock-fold';if(_uiLockOpen)d.open=true;
      const s=document.createElement('summary');s.textContent=`まだ持っていない景品（${locked.length}個）— ガチャ・実績で手に入ります`;
      const body=document.createElement('div');body.className='lock-fold-body';
      const cs=getComputedStyle(par);
      if(cs.display==='grid'){body.style.display='grid';body.style.gridTemplateColumns=cs.gridTemplateColumns;body.style.gap=cs.gap;}
      else{body.style.display='flex';body.style.flexDirection=cs.flexDirection||'column';body.style.gap=cs.gap||'.4rem';}
      locked.forEach(l=>body.appendChild(l));
      d.appendChild(s);d.appendChild(body);d.addEventListener('toggle',()=>{_uiLockOpen=d.open;});
      par.appendChild(d);
    });
  }catch(e){}
}

// メニュー：設定の項目を折りたためるようにする（true＝最初は閉じておく）
const UI_SB_FOLD={'サウンド':false,'牌の大きさ':true,'動き':true,'やさしい表示':true};
function uiSidebarFold(){
  try{
    const sb=document.getElementById('sidebar');if(!sb)return;
    sb.querySelectorAll('.sb-section').forEach(sec=>{
      if(sec.dataset.fold)return;
      const t=[...sec.children].find(c=>c.classList&&c.classList.contains('sb-section-title'));if(!t)return;
      const name=t.textContent.replace(/[―\s]/g,'');if(!(name in UI_SB_FOLD))return;
      sec.dataset.fold='1';
      const d=document.createElement('details');d.className='sb-fold';if(!UI_SB_FOLD[name])d.open=true;
      const s=document.createElement('summary');s.textContent=t.textContent.trim();d.appendChild(s);
      [...sec.children].filter(c=>c!==t).forEach(k=>d.appendChild(k));
      t.style.display='none';sec.appendChild(d);
    });
  }catch(e){}
}

// 対局の途中でロビーに戻ったとき、「↕ 上下反転」の吹き出しが、ほかの画面に残らないようにする
function uiHideFlipPopup(){const p=document.getElementById('flip-popup');if(p)p.style.display='none';}

// ロビー：チュートリアルをすませたら、「はじめての対局」のボタンを、目立たせない
function uiLobbyTutorial(){
  try{const done=!!localStorage.getItem(typeof TB_DONE_KEY==='string'?TB_DONE_KEY:'rikka_tut_battle_done');
    document.querySelectorAll('#lobby .tut-battle-btn').forEach(b=>b.classList.toggle('done',done));}catch(e){}
}

(function(){
  const wrap=(n,f)=>{const o=window[n];if(typeof o!=='function')return;window[n]=function(){const r=o.apply(this,arguments);try{f();}catch(e){}return r;};};
  wrap('renderCustomize',()=>uiFoldLocked());
  wrap('tbUpdateEntry',uiLobbyTutorial);
  wrap('goLobby',uiHideFlipPopup);
  const go=()=>{uiSidebarFold();uiLobbyTutorial();};
  document.addEventListener('DOMContentLoaded',go);window.addEventListener('load',go);
  if(document.readyState!=='loading')go();
})();
