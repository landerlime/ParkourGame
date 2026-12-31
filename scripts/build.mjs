import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {build,transform} from 'esbuild';
import {readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {zipSync,strToU8,unzipSync} from 'fflate';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const here=fileURLToPath(import.meta.url);
const options=(dev,web)=>({
  bundle:true,write:false,target:'es2020',minify:!dev,legalComments:'none',charset:'utf8',
  loader:{'.glsl':'text','.wav':web?'file':'binary','.mp3':web?'file':'binary',
    '.bin':web?'file':'binary','.webp':web?'file':'dataurl','.woff2':'dataurl'},
  define:{__STRAND_CRY__:JSON.stringify(existsSync('assets/strand-cry.wav')),__DEV__:JSON.stringify(dev),__WEB__:JSON.stringify(web)}
});
async function page(web=false){
  const [template,css,three,fflate,digits]=await Promise.all([
    readFile('src/page.html','utf8'),readFile('src/style.css','utf8'),
    readFile('node_modules/three/LICENSE','utf8'),readFile('node_modules/fflate/LICENSE','utf8'),
    readFile('assets/relay-display.woff2')
  ]);
  const license='/*! Three.js\n'+three+'\nfflate\n'+fflate+'\n*/\n';
  // Keep the Web entry small. Only the helmet uses the display font.
  const font=web?'media/relay-display-'+createHash('sha256').update(digits).digest('hex').slice(0,8).toUpperCase()+'.woff2':null;
  const style=css.replace('../assets/relay-display.woff2',font?'./'+font:'data:font/woff2;base64,'+digits.toString('base64'));
  const {code}=await transform(style,{loader:'css',minifyWhitespace:true,charset:'utf8'});
  // Keep the Web entry below 64 KB. Compact only the page template, before
  // any scripts, styles or embedded assets are inserted.
  const html=template.replace(/<!--[\s\S]*?-->/g,'').replace(/>\s+</g,'><').replace('/*STYLE*/',()=>code);
  return {html,license,font,digits};
}

// Load the SDK in the Toy package's head without blocking the game.
// Skip local previews so the SDK's URL never resolves against file://.
const toyLoader=`<script>
if(location.protocol==='https:'&&!window.toy){
  window.toyReady=new Promise(resolve=>{
    const sdk=document.createElement('script');
    const timeout=setTimeout(resolve,4000);
    sdk.onload=sdk.onerror=()=>{clearTimeout(timeout);resolve()};
    sdk.async=true;
    sdk.src='//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';
    document.head.append(sdk);
  }).catch(()=>{});
}
</script>`;

function withEntry(html,script){
  const fallback=`<script>document.getElementById('game').addEventListener('error',()=>{
    document.getElementById('boot').classList.add('failed');
    document.getElementById('loadStage').textContent='游戏载入失败，请检查网络连接';
    document.getElementById('loadError').hidden=false;
    document.getElementById('reload').onclick=()=>location.reload();
  });</script>`;
  return strToU8(html.replace('<script>/*GAME*/</script>',()=>script+fallback));
}

// The offline copy and the Toy upload use exactly the same game code. A
// classic script also works in sandboxed frames without module or fetch access.
async function compileGame(dev){
  const opts=options(dev,false);
  const [{html,license},worker]=await Promise.all([page(),build({...opts,entryPoints:['src/bake-worker.js'],format:'iife'})]);
  const compiled=await build({...opts,entryPoints:['src/main.js'],format:'iife',
    outdir:'dist/toy',entryNames:'game-[hash]',banner:{js:license},
    define:{...opts.define,__BAKER__:JSON.stringify(worker.outputFiles[0].text)}});
  const template=dev?html:html.replace('</head>',toyLoader+'\n</head>');
  const game=compiled.outputFiles[0];
  const offline=template.replace('/*GAME*/',()=>game.text.replace(/<\/script/gi,'<\\/script'));
  return {offline,template,game};
}
export async function bundle(dev=false){
  return (await compileGame(dev)).offline;
}
export async function toyBundle(){
  const [{offline,template,game},startup]=await Promise.all([
    compileGame(false),
    build({...options(false,false),entryPoints:['src/toy-start.js'],format:'iife'})
  ]);
  const file=path.basename(game.path);
  const early=startup.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
  const index=withEntry(template,'<script>'+early+'</script><script id="game" defer src="./'+file+'"></script>');
  if(index.length>1_000_000)throw Error('Toy index.html exceeds the 1 MB entry limit');
  return {offline,files:{'index.html':index,[file]:game.contents}};
}

// Keep scripts at the index level so media URLs work under any hosting prefix.
// Only the HTML entry point needs revalidation after a new release.
export async function webBundle(dev=false){
  const outdir='dist/web';
  const [{html,license,font,digits},compiled]=await Promise.all([page(true),build({
    ...options(dev,true),entryPoints:{game:'src/main.js',baker:'src/bake-worker.js'},
    format:'esm',splitting:true,outdir,entryNames:'[name]-[hash]',chunkNames:'[name]-[hash]',
    assetNames:'media/[name]-[hash]'
  })]);
  const files={[font]:digits};
  for(const output of compiled.outputFiles)files[path.relative(outdir,output.path)]=output.contents;
  const entry=name=>Object.keys(files).find(k=>k.startsWith(name+'-')&&k.endsWith('.js'));
  const script='<script id="game" type="module" src="./'+entry('game')+'" data-worker="./'+entry('baker')+'"></script>';
  // Keep the web entry small while shipping both library notices alongside it.
  files['LICENSE.txt']=strToU8(license);
  files['index.html']=withEntry(html.replace('</head>','<link rel="license" href="./LICENSE.txt"></head>'),script);
  return files;
}
export function pack(files){
  const zip=zipSync(files,{level:9});
  const checked=unzipSync(zip);
  for(const [file,bytes] of Object.entries(files)){
    if(!checked[file]||Buffer.compare(checked[file],bytes)!==0)throw new Error('Zip verification failed: '+file);
  }
  return zip;
}
if(process.argv[1]&&here===path.resolve(process.argv[1])){
  const [{offline,files},web]=await Promise.all([toyBundle(),webBundle()]);
  const zip=pack(files),webZip=pack(web);
  await rm('dist/toy',{recursive:true,force:true});
  await mkdir('dist/toy',{recursive:true});
  await Promise.all(Object.entries(files).map(([name,bytes])=>writeFile('dist/toy/'+name,bytes)));
  await rm('dist/web',{recursive:true,force:true});
  await mkdir('dist/web/media',{recursive:true});
  await Promise.all(Object.entries(web).map(([name,bytes])=>writeFile('dist/web/'+name,bytes)));
  await writeFile('dist/index.html',offline);
  const toyPath='Builds/RunYourWay-Toy.zip',webPath='Builds/RunYourWay-Web.zip';
  await mkdir('Builds',{recursive:true});
  await writeFile(toyPath,zip);
  await writeFile(webPath,webZip);
  console.log(`Built dist/web/ (${Object.keys(web).length} files) and ${webPath} (${Math.ceil(webZip.length/1024)} KiB)`);
  console.log(`Built dist/index.html (offline), dist/toy/index.html (${Math.ceil(files['index.html'].length/1024)} KiB) and ${toyPath} (${Math.ceil(zip.length/1024)} KiB)`);
  if(offline.includes('name="unlock-video-bvid" content=""'))console.warn('未设置视频 BV 号，当前仅验证关注，视频三连暂不可用。');
}
