import {routeFor} from './years.js';
export const route=routeFor([
  ['晨练场',0,0,0,0,'穿过健身器材，跨过三段矮石墩。桥上的红漆已经褪色，沿它上坡。'],
  ['湖心亭',0,2,65,1,'在亭子里右转。沿九曲桥上的一排灯走，跳过两处缺了木板的地方。'],
  ['棋摊',60,0,65,0,'向左过棋摊，从半月桥顶下坡。沿水边汀步，走到那张空长椅旁。']
],[60,0,144,1.72],'红风车',-1.25);
export function dusk(g){
  g.box('dusk-out-lake',-85,176,-46,222,-5,-1.36,'lake');
  g.box('plaza',-18,16,-11,20,-2,0,'flagstone');
  for(const s of [-1,1])g.box('planting',s*10-4,s*10+4,7,19,0,.57,'moss');
  for(const [x,z,h] of [[-.65,23,.13],[.9,31,.44],[-.55,39,.12]])
    g.box('stones',x-1.8,x+1.8,z,z+4.2,-2,h,'flagstone');
  g.ramp('rise',-2.1,2.1,46.6,59,0,2,false,'plank');
  g.box('pavilion',-6,6,59,71,-2,2,'flagstone');
  for(const x of [-4.4,4.4])for(const z of [60.6,69.4])g.box('pillar',x-.2,x+.2,z-.2,z+.2,2,7,'lacquer');
  g.deck('ceiling',-5.2,5.2,59.8,70.2,7.2,.41,'lacquer');
  for(const [a,b,z,d] of [[6,15,63,67],[15,19,59,67],[19,26,59,63],[29.6,36,59,63],[36,40,59,67],[40,44,63,67]])
    g.deck('bridge',a,b,z,d,2,.5,'plank');
  g.ramp('slope',47.4,54,63,67,2,0,true,'plank');
  g.box('chess',54,73,55,80,-2,0,'flagstone');
  g.ramp('arch',57.6,62.4,80,92,0,2.6,false,'flagstone');
  g.ramp('arch',57.6,62.4,92,104,2.6,0,false,'flagstone');
  for(const x of [57.67,62.33]){
    g.ramp('rail',x-.135,x+.135,80,92,.87,3.47,false,'limestone',.22);
    g.ramp('rail',x-.135,x+.135,92,104,3.47,.87,false,'limestone',.22);
  }
  for(const [x,z] of [[60,107],[58.35,114.6],[60,122.4]])g.box('step',x-1.8,x+1.8,z,z+4,-2,0,'flagstone');
  g.box('shore',35,88,130,172,-2,0,'flagstone');
  g.box('bench',58.4,61.6,145,145.65,0,.52,'timber');
}
