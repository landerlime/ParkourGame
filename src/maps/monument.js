import {routeFor} from './years.js';
export const pit={x:0,z:142,w:2.06,d:3.85,rim:6,bottom:3.58};
export const route=routeFor([
  ['松柏公墓',0,0,0,0,'从石牌坊正中穿过，过水沟，沿两排松柏之间的石坡上山。'],
  ['长眠园',0,3,50,0,'向左绕过花坛，沿白菊转回石道。跨过两道排水渠，走上第二层墓园。'],
  ['听雨台',0,6,105,0,'沿白菊走过最后一道石桥，在无字碑前收步，走下坑底。']
],[pit.x,pit.bottom,pit.z,2.5],'无字碑',-3);

// Separate horizontal plots leave an actual opening between the four banks.
// The earth behind each cut is solid, including the bottom.
export function monument(g){
  g.box('court',-26,26,-17,25,-5,0,'granite');
  for(const x of [-6.9,-3.15,3.15,6.9])g.box('column',x-.39,x+.39,9.61,10.39,0,6,'limestone');
  g.box('architrave',-7.7,7.7,9.54,10.46,4.2,5.55,'limestone');
  g.ramp('avenue',-3,3,29,45,0,3,false,'granite');
  g.box('court-2',-3,3,45,56,-4,3,'granite');
  g.box('border',-9,3,56,70,-4,3,'granite');
  g.box('flowers',-2,3,58.5,66.8,3,4.36,'moss');
  g.box('drain',-3,3,70,76,-4,3,'granite');
  g.box('bridge',-2,2,79.6,85,-4,3,'granite');
  g.ramp('ascent',-3,3,88.6,101,3,6,false,'granite');
  g.box('court-3',-3,3,101,115,-3,6,'granite');
  g.box('crossing',-1.4,1.4,115,123,4.9,6,'granite');
  g.box('path',-2.25,2.25,123,136,-3,6,'granite');
  for(const [a,b,y] of [[25,29,-.95],[76,79.6,1.8],[85,88.6,1.8],[115,123,3.9]])
    g.box('monument-out-water',-9,9,a,b,-3,y,'pond');
  // Headstones and plinths are physical in the aisles. The farther
  // terraces climb away from the path and dissolve in the fog.
  for(const s of [-1,1]){
    for(const [a,b,h] of [[29,45,0],[45,76,3],[79.6,101,3],[101,136,6],[136,164,6]]){
      const margin=s<0&&a===45?9:a===136?6:3;
      g.box('garden',s<0?-40:margin,s<0?-margin:40,a,b,h-6,h-.1,'moss');
      for(let n=0;n<3;n++){
        const u=margin+1.9+n*3.45;
        for(let z=a+2.7;z<b-.5;z+=4.65){
          if(n===0&&z>113&&z<125)continue;
          const x=s*u;
          g.box('plot',x-.96,x+.96,z-1.99,z+.34,h-.1,h+.14,'limestone');
          g.box('tablet',x-.62,x+.62,z-.136,z+.136,h+.14,h+1.65,'slate');
          g.prop('grave',x,h,z);
        }
      }
    }
  }
  const {z,w,d,rim:y,bottom}=pit,a=z-d/2,b=z+d/2;
  g.box('headland',-6,6,136,a,0,y,'soil').loose=true;
  g.box('bank',-6,6,b,164,0,y,'soil').loose=true;
  g.box('bank',-6,-w/2,a,b,0,y,'soil').loose=true;
  g.box('bank',w/2,6,a,b,0,y,'soil').loose=true;
  g.box('grave-floor',-w/2,w/2,a,b,0,bottom,'soil');
  g.box('unmarked',-1,1,b+.38,b+.77,y,y+2.22,'slate');
}
