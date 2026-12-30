import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {webBundle} from './build.mjs';
const port=Number(process.env.PORT||4173);
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',webp:'image/webp',
  bin:'application/octet-stream',wav:'audio/wav',mp3:'audio/mpeg',woff2:'font/woff2'};
const resource=/^(?:media\/)?[A-Za-z0-9_-]+-[A-Z0-9]{8}\.(js|webp|bin|wav|mp3|woff2)$/;
let devFiles;
createServer(async(req,res)=>{
  const p=(req.url||'/').split('?')[0];
  try{
    if(p==='/favicon.ico')return res.writeHead(204).end();
    if(p==='/dist/web'||p==='/dist/toy')return res.writeHead(302,{Location:p+'/'}).end();
    const release=p.match(/^\/dist\/(web|toy)\//)?.[1];
    const file=p.slice(release?10:1)||'index.html';
    let body,type=mime.html,cache='no-store';
    if(['/dist/index.html','/RouteAtlas.html','/CourseGuide.html','/test.html'].includes(p)){
      body=await readFile(p==='/test.html'?'test/sandbox.html':p.slice(1));
    }else if(file==='index.html'||file==='LICENSE.txt'||resource.test(file)){
      if(file==='LICENSE.txt')type='text/plain; charset=utf-8';
      else if(file!=='index.html'){
        type=mime[file.split('.').pop()];
        cache='public, max-age=31536000, immutable';
      }
      if(release)body=await readFile('dist/'+release+'/'+file);
      else{
        if(file==='index.html'||!devFiles)devFiles=await webBundle(true);
        body=devFiles[file];
      }
    }
    if(!body)return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type,'Cache-Control':cache}).end(body);
  }catch(error){res.writeHead(error.code==='ENOENT'?404:500,{'Content-Type':'text/plain'}).end(error.message)}
}).listen(port,'127.0.0.1',()=>console.log('Run Your Way http://127.0.0.1:'+port));
