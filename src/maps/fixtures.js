// Retired courses are only loaded by Node route tests and guide generators.
import {pool} from './pool.js';
import {backrooms} from './backrooms.js';
import {dream} from './dream.js';
import {loop} from './loop.js';
import {city} from './city-layout.js';

const courses=[
  {id:'pool',title:'退潮以后',theme:'池核',subtitle:'退潮以后',number:'壹',
    goal:'穿过最后一座白色跳台下的日光门',tip:'贴池壁越过水槽，或下水沿斜坡登上看台。',
    gate:[-10.8,4.8,358,3.6,8],hero:[-2.65,1.86,-3.9,.54,-.081,64],
    marks:[[0,'浅池'],[48,'分水墙'],[85,'蓄水堂'],[140,'跳台'],[176,'溢洪道'],[225,'浴场'],[276,'海上浴池'],[333,'堤岸'],[358,'海门']]},
  {id:'backrooms',title:'零层来信',theme:'后室',subtitle:'零层来信',number:'贰',
    goal:'穿过东厅，回到前台正上方的白门',tip:'档案柜顶能抄近路。穿过分拣厅，沿坡道上楼。',
    gate:[0,4.7,18,2.65,4.1],hero:[-3.85,1.48,-5,.32,-.035,68],
    marks:[[0,'前台'],[27,'档案室'],[67,'北厅'],[130,'中央机房'],[178,'东厅'],[217,'等候室'],[266,'投递口'],[304,'分拣厅'],[370,'装订室'],[414,'回梯'],[429,'前台上层'],[458,'白门']]},
  {id:'dream',title:'星期八',theme:'梦核',subtitle:'星期八',number:'叁',
    goal:'沿山脊登上草坡，穿过月下的红门',tip:'村屋之间可以换墙。上到房顶，可以直切下一道山脊。',
    gate:[-10,12,414,3.4,8],hero:[-4.8,2.1,-5,.29,.095,65],
    marks:[[0,'晒场'],[45,'断堤'],[102,'村口'],[157,'红屋顶'],[211,'天桥'],[263,'山脊'],[310,'旧校舍'],[380,'操场'],[414,'归家']]},
  {id:'loop',title:'无限回廊',theme:'阈限空间',subtitle:'无限回廊',number:'肆',
    goal:'沿正方形回廊跑满三圈，穿过出现的光门',tip:'隔墙每圈换位。看清墙端，提前换边。',
    gate:[0,0,15,3.2,4.3],hero:[-3.9,1.54,-5,.27,-.01,67],
    marks:[[0,'第一圈'],[1,'第二圈'],[2,'第三圈'],[3,'门厅'],[4,'尽头']]},
  {id:'city',title:'云上环城',theme:'巨构',subtitle:'云上环城',number:'伍',
    goal:'去往完整巨环下的拱门',tip:'可以穿过两翼的拱廊，也可以从更高处抄近路。',
    gate:[0,2.7,416,4.2,9.9]},
];

export function fixtures(ringSide,laps){
  const builds={pool,backrooms,dream,city,loop:(g,phase)=>loop(g,phase,ringSide,laps)};
  return courses.map(m=>({...m,build:builds[m.id]}));
}
