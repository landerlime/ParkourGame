import {timeText} from './level.js';
import {DT} from './physics.js';
import {chapters,maps} from './maps/catalog.js';
import {RANK_MAPS,boardFor,mergeTimes,passedPercent,scoreFor} from './rank-score.js';
import {breakdown,publishedMaps,publishedTimes,rankError} from './rank-service.js';

const name=id=>chapters[id].theme;
const clock=ticks=>Number.isInteger(ticks)&&ticks>=0?timeText(ticks*DT):'—';
const number=n=>n.toLocaleString('zh-CN');
const summary=(times,id)=>id?times[id]:Object.values(times).reduce((sum,t)=>sum+t,0)||null;
const label=id=>id?name(id)+'用时':'累计用时';
const node=(tag,cls,text)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!=null)el.textContent=text;
  return el;
};
function player(row){
  const nick=typeof row.nickname==='string'&&row.nickname.trim()||'匿名玩家';
  const cell=node('td','rankPlayer'),wrap=node('div');
  const face=node('span','rankFace',Array.from(nick)[0]);
  face.setAttribute('aria-hidden','true');
  if(typeof row.avatar==='string'&&/^(?:https:)?\/\/(?:[a-z\d-]+\.)*(?:hdslb|biliimg|bilibili)\.com\//i.test(row.avatar)){
    const img=node('img');
    img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
    img.onerror=()=>img.remove();
    img.src=row.avatar.replace(/^\/\//,'https://');
    face.append(img);
  }
  const user=node('bdi','',nick);
  user.title=nick;
  wrap.append(face,user);
  cell.append(wrap);
  return cell;
}

const diff=(row,first)=>{
  const delta=first?.score-row?.score;
  return !Number.isInteger(delta)||delta<0||row.rank===1?'—':'+'+(delta*DT).toFixed(2)+' s';
};
function resultRow(row,first,overall,id){
  const tr=node('tr');
  const order=node('td','rankOrder');
  order.append(node('span','',row.rank));
  if(row.rank<=3)tr.className='place'+row.rank;
  const time=overall?summary(breakdown(row),id):-row.score;
  tr.append(order,player(row),node('td','rankMeasure',overall?number(row.score):diff(row,first)),
    node('td','rankTime',clock(time)));
  return tr;
}

// Display in chapter order, but keep each map's original Toy board ID.
const singleMaps=publishedMaps.filter(map=>boardFor(map.id)!==5);

function participation(data,own){
  const {total,finishers}=data??{};
  const rank=own?.ranked?own.rank:null;
  // Toy caches the public list and the account's rank separately.
  if(total==null||rank>total||(!total&&own?.entered))return {};
  const known=finishers!=null&&finishers>=(rank??0)&&!(own?.entered&&finishers===total);
  const percent=passedPercent(rank,total);
  return {
    counts:number(total)+' 人参赛'+(known?' · '+number(finishers)+' 人过关':''),
    comparison:percent?'你超越了 '+percent+' 的玩家':''
  };
}

// Reuse the same board reads when opening the leaderboard from the result.
// A short-lived result (restart or next map) needs no extra SDK traffic.
export function showResultRanks(root,ranks,mapId){
  if(!singleMaps.some(map=>map.id===mapId)||!(ranks.host.toy||ranks.host.toyReady))return;
  const board=boardFor(mapId);
  let generation=0;
  async function load(){
    const current=++generation,account=ranks.generation;
    const active=()=>root.isConnected&&current===generation&&account===ranks.generation;
    root.replaceChildren();
    await new Promise(resolve=>setTimeout(resolve,450));
    await ranks.busy;
    if(!active())return;
    const best=ranks.confirmed.get(board)?.times[mapId];
    // Public and personal results can still describe the run before this
    // one. Retry once after Toy's cache window, only for a visible result.
    for(const retry of [false,true]){
      const [top,me]=await Promise.allSettled([ranks.list(board,retry,active),ranks.mine(board,retry,active)]);
      if(!active())return;
      const data=top.value,own=me.value;
      if(data?.total==null)return;
      const stalePersonal=best&&own&&(!own.ranked||own.score < -best);
      const staleList=best&&own?.ranked&&(own.rank>data.total||
        (own.rank<=100&&data.list[own.rank-1]?.score!==own.score));
      if(!retry&&(stalePersonal||staleList)){
        await new Promise(resolve=>setTimeout(resolve,5000));
        if(!active())return;
        continue;
      }
      const {counts,comparison}=participation(staleList||stalePersonal?{total:data.total}:data,stalePersonal?null:own);
      if(!counts||!data.total)return;
      root.append(node('span','',counts));
      if(comparison)root.append(node('div','','第 '+number(own.rank)+' 名 · '+comparison));
      return;
    }
  }
  load();
  return load;
}

const markup=`
  <nav class="rankTabs" aria-label="选择排行榜">
    <button data-board="5">综合</button>
    ${singleMaps.map(({id,theme})=>`<button data-board="${boardFor(id)}">${theme}</button>`).join('')}
  </nav>
  <section class="rankMine" aria-label="我的成绩" aria-live="polite"></section>
  <div class="rankHint"><span role="status"></span><button hidden>提交本机成绩</button></div>
  <div class="rankTools">
    <span class="rankCount"></span>
    <select aria-label="综合榜展示用时"><option value="">累计用时</option>
      ${publishedMaps.map(({id})=>`<option value="${id}">${label(id)}</option>`).join('')}
    </select>
    <button class="rankRefresh"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M17 9a7 7 0 1 0-1 5M17 3v6h-6"/></svg>刷新</button>
  </div>
  <div class="rankScroll" tabindex="0" role="region" aria-label="排行榜成绩">
    <table><thead><tr></tr></thead><tbody></tbody></table>
    <p class="rankEmpty" role="status"></p>
  </div>`;

// Only the five permanent boards have official ranks. The time selector never
// reorders the aggregate top 100 or assigns a fictitious single-course rank.
export function showRanks(root,ranks,mapId,local){
  root.innerHTML=markup;
  const find=s=>root.querySelector(s);
  const sheet=find('.rankMine'),hint=find('.rankHint span'),send=find('.rankHint button');
  const refresh=find('.rankRefresh'),count=find('.rankCount'),select=find('select');
  const tabs=find('.rankTabs'),head=find('thead tr'),body=find('tbody'),empty=find('.rankEmpty');
  const scroll=find('.rankScroll');
  const all=mergeTimes(local),eligible=publishedTimes(all);
  const published=publishedMaps.some(map=>map.id===mapId);
  let board=published?boardFor(mapId):5,generation=0,data,own,listError,mineError;
  if(board===5&&published)select.value=mapId;
  function metric(title,value){
    const item=node('div');
    item.append(node('small','',title),node('strong','',value));
    return item;
  }
  function draw(timesOnly=false){
    const overall=board===5,id=overall?select.value:RANK_MAPS[board-1];
    const {list=[],total}=data??{};
    const offline=listError?.type==='offline';
    const times=offline?all:eligible;
    const mine=own?.ranked?own:null;
    const {counts,comparison}=overall?{}:participation(data,own);
    const saved=overall?breakdown(mine):{};
    const missingNote=overall&&mine&&!Object.keys(saved).length;
    const device=summary(times,id);
    const online=overall?summary(saved,id):mine?-mine.score:null;
    const better=overall?scoreFor(5,mergeTimes(saved,times))>(mine?.score??0):
      device&&(!mine||device<online);
    const localOnly=!mine&&!!device;
    const rank=mine?number(mine.rank):own?.entered?'未通关':mineError?.type==='not_logged_in'?'未登录':own?'未上榜':'—';
    const slots=offline?maps.length:publishedMaps.length;
    const third=overall?metric(mine?'综合积分':'本机通关',mine?number(mine.score):Object.keys(times).length+' / '+slots):
      metric('距榜首',mine?.rank===1?'榜首':diff(mine,list[0]));
    sheet.replaceChildren(metric(overall?'我的综合排名':'我的排名',rank),
      metric(localOnly?'本机'+(overall?label(id):'最佳'):overall?label(id):'最佳用时',clock(localOnly?device:online)),third);
    send.hidden=!own||missingNote||!better||typeof ranks.host.toy?.submitScore!=='function';
    send.textContent=overall?'提交本机各关成绩':'提交本机最佳';
    hint.textContent=mineError?rankError(mineError):
      missingNote?rankError({type:'old_note'}):
      !send.hidden&&mine?(overall?'本机有未同步的成绩':'本机最佳　'+clock(device)):
      overall&&id?'按综合积分排名，右侧显示'+name(id)+'用时。':
      overall?'每关 200 万分起，每秒减 120 分，按各关总积分排名。':
      own?.entered&&!device?'已参赛，通关后显示排名':
      !mine&&!device?'完成本关后即可上榜':comparison||'用时越短，排名越高。同分时先达成者在前。';
    select.hidden=!overall||offline;
    if(!timesOnly)scroll.scrollTop=0;
    if(offline){
      count.textContent='本机成绩';
      head.replaceChildren(node('th','','关卡'),node('th','','名称'),node('th','',''),node('th','','最佳用时'));
      body.replaceChildren(...maps.map(({id,number,theme})=>{
        const row=node('tr');
        row.append(node('td','',number),node('td','rankLocal',theme),node('td'),node('td','rankTime',clock(times[id])));
        return row;
      }));
      empty.hidden=true;
      return;
    }
    count.textContent=counts||'前 100 名'+(overall&&total!=null?' · '+number(total)+' 人上榜':'');
    head.replaceChildren(...['排名','玩家',overall?'综合积分':'距榜首',overall?label(id):'最佳用时'].map(t=>node('th','',t)));
    if(overall)head.firstChild.prepend(node('span','rankPrefix','综合'));
    // A different time column uses the same players and lazy avatar images.
    if(timesOnly){
      list.forEach((row,i)=>body.rows[i].lastChild.textContent=clock(summary(breakdown(row),id)));
      return;
    }
    body.replaceChildren(...list.map(row=>{
      const tr=resultRow(row,list[0],overall,id);
      if(row.rank===mine?.rank&&row.score===mine.score)tr.classList.add('rankSelf');
      return tr;
    }));
    empty.hidden=list.length>0;
    empty.textContent=listError?rankError(listError):'暂无成绩，等你第一个冲线';
  }
  async function load(force=false,settle=false){
    const current=++generation;
    for(const tab of tabs.children)tab.setAttribute('aria-pressed',+tab.dataset.board===board);
    send.hidden=select.hidden=true;
    refresh.disabled=true;
    sheet.replaceChildren(metric('我的排名','—'),metric('最佳用时','—'),metric(board===5?'综合积分':'距榜首','—'));
    count.textContent='前 100 名';
    hint.textContent='';
    head.replaceChildren();body.replaceChildren();
    empty.hidden=false;empty.textContent='正在读取成绩…';
    const active=()=>current===generation&&sheet.isConnected;
    if(settle)await new Promise(resolve=>setTimeout(resolve,220));
    if(!active())return;
    await ranks.busy;
    if(!active())return;
    const [top,me]=await Promise.allSettled([ranks.list(board,force,active),ranks.mine(board,force,active)]);
    if(!active())return;
    data=top.value;listError=top.reason;
    own=me.value;mineError=me.reason;
    refresh.disabled=false;
    draw();
  }
  for(const tab of tabs.children)tab.onclick=()=>{
    if(board===+tab.dataset.board)return;
    board=+tab.dataset.board;
    load(false,true);
  };
  select.onchange=()=>draw(true);
  refresh.onclick=()=>{
    if(!ranks.allow('refresh')){hint.textContent=rankError({type:'cooldown'});return}
    load(true);
  };
  send.onclick=async()=>{
    const current=generation,account=ranks.generation;
    send.disabled=refresh.disabled=true;
    hint.textContent='正在提交…';
    let error;
    try{await ranks.submit(board,board===5?eligible:{[RANK_MAPS[board-1]]:eligible[RANK_MAPS[board-1]]},true)}
    catch(e){error=e}
    send.disabled=false;
    if(current!==generation||!sheet.isConnected)return;
    if(error&&account===ranks.generation){
      refresh.disabled=false;
      hint.textContent=rankError(error);
      return;
    }
    await load();
    if(generation===current+1&&sheet.isConnected){
      hint.textContent=error?rankError(error):'成绩已提交，排名更新可能需要几秒';
    }
  };
  load(false,true);
  tabs.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  // Refresh the selected board after an account switch. A manual submit
  // already reloads its board once the authorization sheet is dismissed.
  return ()=>{if(sheet.isConnected&&!send.disabled)load(true,true)};
}
