import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {MAX_BYTES} from '../src/replay-codec.js';
import {isValidScore,validateReplay} from './validate-replay.mjs';

const minute=60_000,deadline=15_000;

// Count requests before authentication, including unsuccessful attempts.
// The global limit also bounds the number of keys retained per window.
function quotas(now){
  let until=0,total,uploads,ips,players;
  function take(table,key,limit){
    const n=table.get(key)??0;
    if(n>=limit)return false;
    table.set(key,n+1);
    return true;
  }
  function refresh(){
    const t=now();
    if(t<until)return;
    until=t+minute;
    total=uploads=0;
    ips=new Map();
    players=new Map();
  }
  return {
    request(ip){
      refresh();
      if(total>=600||!take(ips,ip,60))return false;
      total++;
      return true;
    },
    account(id){
      refresh();
      return take(players,id,12);
    },
    upload(id){
      if(uploads>=48||!take(players,'upload:'+id,3))return false;
      uploads++;
      return true;
    },
    retry:()=>Math.max(1,Math.ceil((until-now())/1000))
  };
}

function reply(res,status,body,headers={}){
  if(res.destroyed||res.writableEnded)return;
  res.writeHead(status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
    ...(status>=400?{Connection:'close'}:{}),
    ...(body?{'Content-Type':'application/json'}:{}),...headers});
  res.end(body?JSON.stringify(body):undefined);
}

async function receive(req,res,size){
  if(req.headers.expect)res.writeContinue();
  const data=Buffer.alloc(size);
  let n=0;
  for await(const chunk of req){
    if(res.writableEnded||n+chunk.length>size)throw Error('Invalid body');
    data.set(chunk,n);
    n+=chunk.length;
  }
  if(!req.complete||n!==size)throw Error('Incomplete body');
  return data;
}

// No public endpoint can write scores. The host resolves its own bearer
// sessions and calls store.recordVerified only after independent validation.
export function createReplayServer({store,authenticate,now=()=>performance.now()}){
  if(typeof authenticate!=='function'||typeof store?.eligible!=='function'||typeof store?.commit!=='function')
    throw TypeError('A session verifier and replay store are required');
  const limits=quotas(now),tickets=new Map(),active=new Set();

  async function handle(req,res,signal){
    const reject=status=>reply(res,status);
    const limited=()=>reply(res,429,null,{'Retry-After':limits.retry()});
    // Only the socket peer is trusted. Never use client-supplied forwarding headers.
    if(!limits.request(req.socket.remoteAddress))return limited();
    const upload=req.url==='/api/replays/upload'&&req.method==='PUT';
    if(!upload&&!(req.url==='/api/replays/ticket'&&req.method==='POST'))return reject(404);
    const h=req.headersDistinct;
    if(h['content-encoding']||h['content-type']?.length!==1||
      h['content-type'][0].toLowerCase()!==(upload?'application/octet-stream':'application/json'))return reject(415);
    if(h['transfer-encoding']||!h['content-length'])return reject(411);
    const size=Number(h['content-length'][0]);
    if(!Number.isSafeInteger(size)||size<1||size>(upload?MAX_BYTES:512))return reject(413);
    const auth=h.authorization?.length===1&&/^Bearer ([A-Za-z0-9._~+\/-]{1,2048}={0,2})$/i.exec(h.authorization[0]);
    if(!auth)return reject(401);
    const id=await authenticate(auth[1],signal);
    if(signal.aborted)return;
    if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(id))return reject(401);
    if(!limits.account(id))return limited();

    if(!upload){
      let meta;
      try{meta=JSON.parse(await receive(req,res,size))}catch{return reject(400)}
      if(signal.aborted)return;
      if(!isValidScore(meta)||Object.keys(meta).length!==3)return reject(400);
      if(store.eligible(id,meta)!==true)return reply(res,204);
      if(active.has(id))return reject(409);
      const t=now();
      for(const [key,value] of tickets)if(value.expires<=t)tickets.delete(key);
      const ticket=randomBytes(32).toString('base64url');
      tickets.set(id,{ticket,meta,expires:t+minute});
      return reply(res,200,{ticket,expiresIn:60,maxBytes:MAX_BYTES});
    }

    const grant=tickets.get(id);
    if(!grant||h['x-replay-ticket']?.length!==1||h['x-replay-ticket'][0]!==grant.ticket||
       grant.expires<=now())return reject(403);
    // Reserve synchronously before the first body read. Even a broken stream
    // spends the ticket. A second request cannot race the same grant.
    if(active.size>=8)return reply(res,503,null,{'Retry-After':2});
    if(!limits.upload(id))return limited();
    tickets.delete(id);
    if(store.eligible(id,grant.meta)!==true)return reject(409);
    active.add(id);
    try{
      let bytes;
      try{bytes=await receive(req,res,size)}catch{return reject(400)}
      if(signal.aborted)return;
      if(grant.expires<=now())return reject(403);
      try{validateReplay(bytes,grant.meta)}catch{return reject(422)}
      return reply(res,store.commit(id,grant.meta,bytes)===true?204:409);
    }finally{active.delete(id)}
  }

  function dispatch(req,res){
    const control=new AbortController();
    const timer=setTimeout(()=>{
      control.abort();
      reply(res,408);
    },deadline);
    res.once('close',()=>{clearTimeout(timer);control.abort()});
    handle(req,res,control.signal).catch(()=>reply(res,503));
  }
  const server=createServer({maxHeaderSize:4096,headersTimeout:5000,requestTimeout:deadline,
    connectionsCheckingInterval:1000,keepAliveTimeout:3000},dispatch);
  server.maxConnections=64;
  server.maxRequestsPerSocket=20;
  // Do not let Node send 100 Continue before verifying the session and ticket.
  server.on('checkContinue',dispatch);
  return server;
}
