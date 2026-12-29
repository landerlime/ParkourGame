import {routeFor,lowGate} from './years.js';

export const route=routeFor([
  ['候车室',0,0,0,0,'翻过行李箱，滑过检票口的半扇卷帘门，沿坡道上天桥。'],
  ['跨线天桥',0,7.6,58,1,'朝二站台的蓝牌右转。跨过两处断口，也可以沿两侧的玻璃长墙跑。'],
  ['二站台',55,7.6,58,0,'左转下坡，踏上绿皮车顶。跳过车厢之间的空当，留意矮通风罩。'],
  ['硬座车厢',55,2.7,117,0,'沿车顶往前跑，跨过两处连接缝，落进亮着灯的车门。']
],[55,2.7,174,1.45],'上车',-1.34);

export function station(g){
  g.box('station-out-rails',-35,94,-38,214,-4,-1.45,'ballast');
  g.box('platform',-5,5,-16,30,-1.45,0,'flagstone');
  for(const z of [10,11.2])g.box('luggage',-2.4,1.15,z,z+.75,0,.85,'case','sill');
  lowGate(g,21,0,3.7,'steel');
  g.ramp('up',-3.4,3.4,30,52,0,7.6,false,'flagstone');
  g.deck('west',-4,7,52,64,7.6,.8,'flagstone');
  const b=g.turn(0,58,1,'crossing');
  for(const [z,d] of [[7,13],[17.2,32],[36.7,49]])b.deck('span',-3.15,3.15,z,d,7.6,.7,'flagstone');
  for(const s of [-1,1]){
    const x=3.32*s;
    b.box('glass',x-.17,x+.17,6,50,6.2,11.6,'window');
  }
  g.deck('east',49,61,52,64,7.6,.8,'flagstone');
  g.ramp('down',52.2,57.8,64,87,7.6,2.7,false,'flagstone');
  for(const [i,[a,b]] of [[87,107],[111.4,130],[134.5,151],[155.8,178]].entries()){
    g.box('coach-'+i,53.32,56.68,a,b,-.9,2.7,'coach');
    g.prop('coach',55,2.7,a,b-a,i);
    if(i<3)g.box('vent',54,56,a+7,a+8,2.7,3.32,'steel','sill');
  }
  for(const x of [53.23,56.77])g.box('door',x-.35,x+.35,172,178,2.7,6,'coach');
  g.deck('door-top',52.88,57.12,172,178,6,.34,'coach');
}
