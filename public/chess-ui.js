import {chessPiece} from './chess-pieces.js';
import {Chess} from './vendor/chess.js';
const game=new Chess();let selected=null,lastMessage='',computer=false,thinking=false,generation=0;
const values={p:100,n:320,b:330,r:500,q:900,k:0};
const score=()=>game.board().flatMap((row,r)=>row.map((p,c)=>{
 if(!p)return 0;
 const advance=p.color==='b'?r:7-r;
 const center=7-Math.abs(3.5-r)-Math.abs(3.5-c);
 const position=p.type==='p'?advance*8+center*2:['n','b'].includes(p.type)?center*10:(p.type==='k'?-center*3:0);
 return (p.color==='b'?1:-1)*(values[p.type]+position);
})).reduce((a,b)=>a+b,0);
function bestMove(){
 const moves=game.moves({verbose:true});let best=-Infinity,choice=moves[0];
 for(const m of moves){game.move(m);let value;if(game.isCheckmate())value=100000;else{const replies=game.moves({verbose:true});value=Infinity;for(const r of replies){game.move(r);value=Math.min(value,game.isCheckmate()?-100000:score());game.undo();}if(!replies.length)value=0;}game.undo();if(value>best){best=value;choice=m;}}
 return choice;
}
export function chessHTML(){
 const legal=new Set(selected?game.moves({square:selected,verbose:true}).map(m=>m.to):[]),board=game.board();
 const status=game.isCheckmate()?`كش مات — فاز ${game.turn()==='w'?'الأسود':'الأبيض'}`:game.isDraw()?'تعادل':`دور ${game.turn()==='w'?'الأبيض':'الأسود'}${game.isCheck()?' — كش':''}`;
 return `<h2>الألعاب — الشطرنج</h2><div class="card"><h3>تدريب الشطرنج</h3><p>العب مع شخص على نفس الجهاز أو مع خصم حاسوبي تدريبي. هذه المباريات لا تمنح نقاطًا أو مكافآت ولا تدخل بطولة العام.</p><div class="actions"><button class="btn" data-chess="new">مباراة جديدة</button><button class="btn alt" data-chess="mode">${computer?'التحويل إلى لاعبين على الجهاز':'العب مع الكمبيوتر'}</button><button class="btn alt" data-chess="undo">تراجع</button></div><p role="status">${thinking?'الكمبيوتر يفكر…':status}</p><div class="chess-board" role="group" aria-label="رقعة شطرنج">${board.flatMap((row,r)=>row.map((p,c)=>{const sq=String.fromCharCode(97+c)+(8-r);return `<button class="chess-square ${(r+c)%2?'dark':'light'} ${selected===sq?'selected':''} ${legal.has(sq)?'legal':''}" data-chess-square="${sq}" aria-label="${sq}${p?' '+(p.color==='w'?'أبيض':'أسود')+' '+p.type:''}" ${thinking||(computer&&game.turn()==='b')?'disabled':''}><span class="chess-piece ${p?.color==='w'?'white-piece':'black-piece'}">${p?chessPiece(p):''}</span>${c===0?`<small class="chess-rank" aria-hidden="true">${8-r}</small>`:''}${r===7?`<small class="chess-file" aria-hidden="true">${String.fromCharCode(97+c)}</small>`:''}</button>`;})).join('')}</div><p class="muted">${lastMessage}</p><p dir="ltr" class="mini">${game.history().join(' ')}</p></div>`;
}
export function chessAction(action,refresh){
 if(action==='new'||action==='mode'){
  generation++;
  thinking=false;
  game.reset();
  selected=null;
  lastMessage='';
  if(action==='mode')computer=!computer;
  refresh();
  return;
 }
 if(thinking||(computer&&game.turn()==='b'))return;
 if(action==='undo'){
  game.undo();
  if(computer&&game.turn()==='b')game.undo();
  selected=null;
  refresh();
  return;
 }
 if(!/^[a-h][1-8]$/.test(action)||game.isGameOver())return;
 if(selected){
  let moved=false;
  try{
   game.move({from:selected,to:action,promotion:'q'});
   moved=true;
  }catch{
   lastMessage='اختر نقلة قانونية؛ المربعات المحددة توضح النقلات المتاحة.';
  }
  if(moved){
   selected=null;
   lastMessage='';
   if(computer&&!game.isGameOver()&&game.turn()==='b'){
    thinking=true;
    const epoch=generation;
    setTimeout(()=>{
     if(epoch!==generation||!computer||game.turn()!=='b')return;
     try{
      const m=bestMove();
      if(m)game.move(m);
     }catch{
      const m=game.moves()[0];
      if(m)game.move(m);
      lastMessage='تم استخدام نقلة بديلة للكمبيوتر.';
     }finally{
      thinking=false;
      refresh();
     }
    },120);
   }
   refresh();
   return;
  }
 }
 selected=game.get(action)?.color===game.turn()?action:null;
 refresh();
}
