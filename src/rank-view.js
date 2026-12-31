import {timeText} from './level.js';
import {DT} from './physics.js';
import {chapters,maps} from './maps/catalog.js';
import {RANK_MAPS,boardFor,mergeTimes,passedPercent,scoreFor} from './rank-score.js';
import {breakdown,publishedMaps,publishedTimes,rankError} from './rank-service.js';
import {deleteDialog} from './rank-delete.js';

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
  <style>
    .rankMine{row-gap:.5em;padding-bottom:0}
    .rankMine .rankHint{grid-column:2/-1;margin:0;align-self:center;flex-wrap:wrap;row-gap:0}
    .rankDelete[hidden]+.rankHint{grid-column:1/-1}
    .rankMine .rankHint:has(.rankComparison){grid-column:2;min-width:0;word-break:keep-all;text-wrap:balance}
    .rankHint .rankSend,.rankDelete{min-height:32px;text-decoration:underline;text-underline-offset:.36em}
    .rankHint .rankSend{flex:none;color:var(--gold)}
    .rankDelete{
      grid-column:1;place-self:center;color:#ff746d;background:none;border:0;
      padding:.25em .55em;letter-spacing:.02em;font-size:.79em;white-space:nowrap
    }
    .rankDelete:is(:hover,:focus-visible){color:#ff948e;text-shadow:none}
    .rankMine button:disabled{opacity:.55;cursor:default}
    .rankConfirm{
      padding:0;margin:auto;width:min(90%,420px);max-height:calc(var(--usableH) - 14px);
      color:#ede9dd;background:#19221f;border:1px solid #bcb59e69;border-radius:12px;
      box-shadow:0 20px 80px #03090799;letter-spacing:.045em;font:16px/1.55 var(--song)
    }
    .rankConfirm::backdrop{background:#070d0bd1}
    .rankConfirmBody{padding:clamp(18px,4vmin,30px)}
    .rankStep{color:#ffa59a;font-size:.83em;letter-spacing:.1em}
    #deleteTitle{margin:.3em 0 .7em;font-size:1.48em;font-weight:500;line-height:1.3}
    #deleteRecord{display:flex;align-items:center;justify-content:space-between;gap:.5em;border-block:1px solid var(--line);padding:.6em 0}
    #deleteRecord strong{color:var(--gold);font:1.25em var(--roman);font-variant-numeric:lining-nums tabular-nums}
    #deleteScope{margin:1em 0 1.4em;color:#c9cdc4;font-size:.92em;line-height:1.7}
    .rankDecisions{display:grid;grid-template-columns:1fr 1.4fr;gap:12px}
    .rankDecisions button{min-height:44px;border:1px solid #d2d1bd55;border-radius:6px;text-shadow:none}
    .rankDanger{background:#b63732;color:white}
    .rankDanger:disabled{cursor:default;background:#573331;color:#edb6b0}
    .rankDanger:enabled:is(:hover,:focus-visible){background:#cf443c;color:white}
    @media(max-height:440px),(max-width:440px){
      .rankConfirm{font-size:14px}
      .rankConfirmBody{padding:14px 18px}
      #deleteTitle{margin:.2em 0 .4em}
      #deleteScope{margin:.65em 0 1em}
      .rankDecisions button{min-height:39px}
    }
  </style>
  <nav class="rankTabs" aria-label="选择排行榜">
    <button data-board="5">综合</button>
    ${singleMaps.map(({id,theme})=>`<button data-board="${boardFor(id)}">${theme}</button>`).join('')}
  </nav>
  <section class="rankMine" aria-label="我的成绩" aria-live="polite">
    <button class="rankDelete" aria-haspopup="dialog" hidden>删除我的成绩</button>
    <p class="rankHint">
      <span role="status"></span>
      <button class="rankSend" hidden>提交本机成绩</button>
    </p>
  </section>
  <div class="rankTools">
    <span class="rankCount"></span>
    <select aria-label="综合榜展示用时" hidden></select>
    <button class="rankRefresh"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M17 9a7 7 0 1 0-1 5M17 3v6h-6"/></svg>刷新</button>
  </div>
  <div class="rankScroll" tabindex="0" role="region" aria-label="排行榜成绩">
    <table><thead><tr></tr></thead><tbody></tbody></table>
    <p class="rankEmpty" role="status"></p>
  </div>`;

// Only the five permanent boards have official ranks. The time selector never
// reorders the aggregate top 100 or assigns a fictitious single-course rank.
export function showRanks(root,page,mapId){
  root.innerHTML=markup;
  const {ranks}=page,confirmation=deleteDialog(root);
  const find=s=>root.querySelector(s);
  const sheet=find('.rankMine'),notes=find('.rankHint'),hint=find('.rankHint span'),send=find('.rankSend'),erase=find('.rankDelete');
  const refresh=find('.rankRefresh'),count=find('.rankCount'),select=find('select');
  const tabs=find('.rankTabs'),head=find('thead tr'),body=find('tbody'),empty=find('.rankEmpty');
  const scroll=find('.rankScroll');
  let all,eligible,account,offline;
  const published=publishedMaps.some(map=>map.id===mapId);
  let board=published?boardFor(mapId):5,generation=0,data,own,listError,mineError;
  function metric(title,value){
    const item=node('div');
    item.append(node('small','',title),node('strong','',value));
    return item;
  }
  function metrics(rank,time,third){
    // The second grid row stays under the same three columns while the table scrolls.
    sheet.replaceChildren(rank,time,third,erase,notes);
  }
  function draw(timesOnly=false){
    const overall=board===5,id=overall?select.value:RANK_MAPS[board-1];
    const {list=[],total}=data??{};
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
    metrics(metric(overall?'我的综合排名':'我的排名',rank),
      metric(localOnly?'本机'+(overall?label(id):'最佳'):overall?label(id):'最佳用时',clock(localOnly?device:online)),third);
    erase.hidden=offline?!id||!device:!mine||typeof ranks.host.toy?.clearScore!=='function';
    erase.textContent=offline?'删除本机成绩':'删除我的成绩';
    erase.setAttribute('aria-label',offline&&id?'删除「'+name(id)+'」本机成绩':erase.textContent);
    send.hidden=!own||missingNote||!better||typeof ranks.host.toy?.submitScore!=='function';
    send.textContent=overall?'提交本机各关成绩':'提交本机最佳';
    hint.replaceChildren(offline&&overall&&!id?'选择关卡用时可管理本机成绩':
      mineError?rankError(mineError):
      missingNote?rankError({type:'old_note'}):
      !send.hidden&&mine?(overall?'本机有未同步的成绩':'本机最佳　'+clock(device)):
      overall&&id?'按综合积分排名，右侧显示'+name(id)+'用时。':
      overall?'每关 200 万分起，每秒减 120 分，按各关总积分排名。':
      own?.entered&&!device?'已参赛，通关后显示排名':
      !mine&&!device?'完成本关后即可上榜':
      comparison?node('span','rankComparison',comparison):'用时越短，排名越高。同分时先达成者在前。');
    select.hidden=!overall;
    if(!timesOnly)scroll.scrollTop=0;
    if(offline){
      count.textContent='本机成绩';
      head.replaceChildren(node('th','','关卡'),node('th','','名称'),node('th','',''),node('th','','最佳用时'));
      body.replaceChildren(...maps.map(({id:course,number,theme})=>{
        const row=node('tr',course===id?'rankSelf':'');
        row.append(node('td','',number),node('td','rankLocal',theme),node('td'),node('td','rankTime',clock(times[course])));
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
    confirmation.close();
    const current=++generation;
    account=ranks.generation;
    if(force||!all){
      all=mergeTimes(page.localTimes());
      eligible=publishedTimes(all);
    }
    for(const tab of tabs.children)tab.setAttribute('aria-pressed',+tab.dataset.board===board);
    send.hidden=erase.hidden=select.hidden=true;
    refresh.disabled=true;
    metrics(metric('我的排名','—'),metric('最佳用时','—'),metric(board===5?'综合积分':'距榜首','—'));
    count.textContent='前 100 名';
    hint.textContent='';
    head.replaceChildren();body.replaceChildren();
    empty.hidden=false;empty.textContent='正在读取成绩…';
    const active=()=>current===generation&&account===ranks.generation&&sheet.isConnected;
    if(settle)await new Promise(resolve=>setTimeout(resolve,220));
    if(!active())return;
    await ranks.busy;
    if(!active())return;
    const [top,me]=await Promise.allSettled([ranks.list(board,force,active),ranks.mine(board,force,active)]);
    if(!active())return;
    data=top.value;listError=top.reason;
    own=me.value;mineError=me.reason;
    const localOnly=listError?.type==='offline';
    if(offline!==localOnly){
      offline=localOnly;
      // Offline records include courses without their own Toy board.
      const choices=offline?maps:publishedMaps;
      select.replaceChildren(new Option('累计用时',''),...choices.map(({id})=>new Option(label(id),id)));
      select.setAttribute('aria-label',offline?'选择本机关卡成绩':'综合榜展示用时');
      if(board===5&&(offline||published))select.value=mapId;
    }
    erase.disabled=send.disabled=refresh.disabled=false;
    draw();
    return true;
  }
  function currentView(){
    const current=generation,session=account;
    return ()=>current===generation&&session===ranks.generation&&sheet.isConnected&&!document.hidden;
  }
  function askLocal(id,ticks){
    const label='「'+name(id)+'」本机最佳';
    confirmation.ask({
      label,value:clock(ticks),
      scope:'将删除这张地图的本机最佳用时、影子和回放。在线榜单和解锁进度会保留。',
      warning:'删除后无法找回这次成绩和回放。其他地图的本机成绩会保留。'
    },currentView(),async()=>{
      const removed=page.deleteLocalBest(id,ticks);
      if(await load(true))hint.textContent=removed?'已删除'+label:'本机成绩已变化或无法删除，请刷新后重试';
    });
  }
  erase.onclick=()=>{
    if(erase.disabled||erase.hidden)return;
    if(offline){
      const id=board===5?select.value:RANK_MAPS[board-1];
      if(id&&all[id])askLocal(id,all[id]);
      return;
    }
    if(!own?.ranked)return;
    const active=currentView(),target=board,expected=own,overall=target===5;
    const label=overall?'综合榜':'「'+name(RANK_MAPS[target-1])+'」单关榜';
    confirmation.ask({
      label,value:overall?number(expected.score)+' 分':clock(-expected.score),
      scope:overall?'将删除综合积分和综合榜中的全部分关明细。各单关榜和本机最佳会保留。':
        '将删除本关的在线成绩。综合榜、本机最佳和回放会保留。',
      warning:'此榜的总榜、月榜、周榜和日榜记录会一起删除。之后可以重新提交成绩。'
    },active,async()=>{
      send.disabled=erase.disabled=refresh.disabled=true;
      hint.textContent='正在删除…';
      try{await ranks.clear(target,expected,active)}
      catch(error){
        if(!active())return;
        send.disabled=erase.disabled=refresh.disabled=false;
        hint.textContent=rankError(error);
        return;
      }
      if(!active()||!await load(true))return;
      hint.textContent='已删除'+label+'成绩，榜单更新可能需要几秒';
      // Toy can briefly serve the old list even after acknowledging the clear.
      // Recheck once without removing a possibly tied player's row ourselves.
      if(own?.ranked&&own.score===expected.score||
          data?.list.some(row=>row.rank===expected.rank&&row.score===expected.score)){
        erase.disabled=true;
        const stillHere=currentView();
        setTimeout(()=>{if(stillHere()&&!send.disabled)load(true)},5000);
      }
    });
  };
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
    erase.disabled=send.disabled=refresh.disabled=true;
    hint.textContent='正在提交…';
    let error;
    try{await ranks.submit(board,board===5?eligible:{[RANK_MAPS[board-1]]:eligible[RANK_MAPS[board-1]]},true)}
    catch(e){error=e}
    send.disabled=false;
    if(current!==generation||!sheet.isConnected)return;
    if(error&&account===ranks.generation){
      erase.disabled=refresh.disabled=false;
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
  return ()=>{if(sheet.isConnected&&(!send.disabled||ranks.generation!==account))load(true,true)};
}
