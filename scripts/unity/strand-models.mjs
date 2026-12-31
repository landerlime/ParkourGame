// Unity links.json identifies a model even after the object is renamed.
// Only the models used in 离岸 need labels and material defaults here.
// Actual bounds, slopes, mitres and positions come from the capture.
export const stamp='d767e587048e73623869';
const key=(prefix,n)=>prefix+String(n).padStart(3,'0');
export const structures=new Map();
function register(names,type='stone',skin=''){
  for(const [id,keys] of Object.entries(names))
    for(const n of keys)structures.set(key('S',n),{id,type,skin});
}
const range=(from,to)=>Array.from({length:to-from+1},(_,i)=>from+i);
register({
  start:[1],'south-wall':[2],'pool-edge':[3],porch:[4,5,6],balcony:[24,25],flank:[31],
  'flank-cover':[32],'east-gallery':range(33,42),clerestory:[77],takeoff:range(79,86),
  window:range(87,98),'window-head':[99,100],crosswalk:[101,102,103,104,105],bend:[106],
  'bend-outer':[107],'bend-back':[108],'bend-inner':[109],'turn-cut':[110],corner:[111],
  'north-inner':[129,130,154],'north-outer':[131,155],'return-pier':[132,135,138],
  tie:[133,136,139,157,158,159],tower:[134,137,140],overlook:[141],'north-isle':[142,144,146],
  'north-dive':[143,145,147],'north-balcony':[148],'north-flat':[149],'north-back':[150,160],
  'high-isle':[153],'north-side':[161],'north-plinth':[162],roof:[163],'west-turn':[164],
  'west-buttress':[165],'west-inner':[166,189,190],'west-quoin':[184],
  'west-step':[185,186,200,201,202,203],'west-back':[187,188],bridge:[191,192,198],
  'mid-plinth':[193],'west-outer':[194],'west-flume':[195,196,197],'middle-isle':[199],
  'west-float':[204,205],'sky-bay':range(206,212),overpass:[230],'south-high':[245],
  inlet:[246,247,248],'low-gallery':[249],'last-diving-board':[250],'south-outside':[251],
  'south-inside':[252],'last-bridge':[253],touchdown:[254,255],'finish-north':[256,257],
  'finish-south':[258],service:[262],'medal-stand':[268],abutment:[274],'sun-stand':[279],
  'inner-bath':[287],'tower-east':[291],'tower-pier':[329,332],'recovery-pier':[353],
  'north-basin':[356],'north-bank':[359],'east-tower':[360,361,362],'high-shaft':[397,398],
  'shaft-sill':[400,402,404],'outer-step':[406],'sun-screen':[409,410,411,412,413],intake:[414],
  buttress:[415],
  'portico-pier':[...range(544,561),...range(564,581),...range(584,601),...range(604,612),...range(614,621)]
});
register({
  canopy:[26,27],apron:[28],gallery:[78,408],pavilion:[331],recovery:[352],'pool-side':[405],
  outside:[407],'arc-roof':[416],'portico-cornice':[562,582,602],'portico-pool-edge':[563,583,603],
  'start-cap':[625,627,629,631]
},'slab');
register({
  basin:[0],'shaft-window':[399,401,403],'start-block':[624,626,628,630]
},'stone','lagoon');

// Local dimensions before the Unity transform. A ladder uses a signed facing.
export const fixtures=new Map([
  ['P000',{type:'water',args:[284,288]}],
  ['P002',{type:'touchline',args:[8.8]}]
]);
for(const n of [3,6,7,10,12,57,58,59,60,61])
  fixtures.set(key('P',n),{type:'ladder',args:[n===6||n===7?-1:1]});
const drains=[5.7,4,4,4.85,6.8,4.6,3.1,4.37,7,5,5.7,4.8,7];
for(const [i,length] of drains.entries())fixtures.set(key('P',62+i),{type:'drain',args:[length]});
