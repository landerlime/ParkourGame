// Decks overlap in plan. Keep a node for each usable floor at a grid
// point, including water-level routes underneath the bridges.
import {solids,nearby,heightAt,chapter} from './level.js';
import {tune} from './physics.js';
import {crosses} from './tag-round.js';

export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
// Leave contacts made by Runner's axis sweeps free to move along a wall.
// The pool tower's shutter drops 6.82 m into a shallow basin.
const radius=tune.radius-.0001,climb=tune.climbReach-.01,drop=7;
const inside=(o,x,z,r=0)=>x>=o.x0-r&&x<=o.x1+r&&z>=o.z0-r&&z<=o.z1+r;
const key=(x,z)=>x+z*2048;
const snap=x=>Math.round(x/2)*2;
const safe=y=>y>(chapter.waterline??-19);
// Physics takes the leading edge of the runner on a ramp, even downhill.
function surface(o,x,z){
  if(!o.slope)return o.top;
  const {side,y0,y1}=o.slope,r=tune.radius*Math.sign(y1-y0);
  return heightAt(o,x+(side?r:0),z+(side?0:r));
}
// Runner.frontObstacle can't plant on a face starting above 1.25 m.
// A suspended floor can be within climbing height yet leave a void below.
function foothold(o,feet,top){
  return safe(top)&&top>=feet-drop&&top<=feet+climb&&o.base<=feet+1.25;
}
function support(x,z,y,side=false){
  for(const o of nearby(x,z)){
    if(!inside(o,x,z))continue;
    const h=surface(o,x,z);
    if(foothold(o,y,h)||side&&o.base<=y+tune.step&&h>y+climb)return true;
  }
  return false;
}
function room(list,x,z,y){
  for(const o of list){
    if(o.base>=y+(o.type==='slot'?tune.low:tune.height)||!inside(o,x,z,radius))continue;
    if(surface(o,x,z)>y+tune.step)return false;
  }
  return true;
}

// Sweep the whole segment, including any thin divider or corner that
// neither sample overlaps. A change of deck needs a free edge: don't
// climb up through a ceiling or drop through a floor.
function passage(list,a,b,h,y,strict){
  const high=Math.max(h,y),low=Math.min(h,y);
  const lift=y-h>.45;
  for(const o of list){
    if(o.top<=low+tune.step)continue;
    const clearance=!strict&&o.type==='slot'?tune.low:tune.height;
    if(o.base>=high+clearance+(lift?.14:0)||!crosses(o,a,b,radius))continue;
    const top=o.slope?Math.max(surface(o,a.x,a.z),surface(o,b.x,b.z)):o.top;
    if(top>high+tune.step)return false;
    if(y<h&&inside(o,b.x,b.z,radius)&&surface(o,b.x,b.z)>y+tune.step)return false;
    if(y>h&&inside(o,a.x,a.z,radius)&&surface(o,a.x,a.z)>h+tune.step)return false;
  }
  return true;
}

// Find a floor at the next sample. Prefer the intended elevation when
// a bridge and a lower route both fit. Strict paths allow no vault or duck.
function step(from,to,h,ideal,strict){
  const {x,z}=to,list=nearby(x,z);
  let cost=Infinity,next;
  for(const o of list){
    if(!inside(o,x,z,radius))continue;
    const y=surface(o,x,z),diff=Math.abs(y-ideal);
    if(diff>=cost||!foothold(o,h,y)||strict&&(y-h>tune.step||h-y>.45))continue;
    if(!passage(list,from,to,h,y,strict))continue;
    cost=diff;next=y;
  }
  return next;
}

function trace(a,b,strict=false){
  const d=distance(a,b),n=Math.max(1,Math.ceil(d/(strict?.4:.8)));
  const sideX=(b.z-a.z)/(d||1),sideZ=(a.x-b.x)/(d||1);
  let h=a.y,from={x:a.x,z:a.z},to={x:0,z:0};
  for(let i=1;i<=n;i++){
    const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    to.x=x;to.z=z;
    const next=step(from,to,h,a.y+(b.y-a.y)*t,strict);
    if(next===undefined)return false;
    // Leave a metre on either side of a long shortcut across exposed
    // platforms. A wall also protects against drifting over the edge.
    if(d>3&&(!support(x+sideX,z+sideZ,next,true)||!support(x-sideX,z-sideZ,next,true)))return false;
    h=next;from.x=x;from.z=z;
  }
  if(Math.abs(h-b.y)<=tune.step)return true;
  // Allow an airborne target, but never connect graph nodes on different
  // floors just because their plan coordinates coincide.
  return !b.edges&&b.y>h&&b.y-h<2.4&&passage(nearby(b.x,b.z),b,b,h,b.y,true);
}

// A shoulder against a wall or a walkway between grid lines can leave no
// usable grid node. Follow the terrain along each ray instead of assuming
// the runner stays at the old elevation (notably on top of a shutter).
function localExit(a,angle,turn,retreat){
  let best,score=-Infinity;
  const from={x:0,z:0},to={x:0,z:0};
  for(let i=0;i<16;i++){
    const arc=i*Math.PI/8,dx=Math.sin(angle+arc),dz=Math.cos(angle+arc);
    const bias=(retreat?-2.5:5)*Math.cos(arc)+turn*Math.sin(arc);
    let h=a.y;
    from.x=a.x;from.z=a.z;
    for(let d=.75;d<=6;d+=.75){
      const x=to.x=a.x+d*dx,z=to.z=a.z+d*dz;
      const y=step(from,to,h,h,false);
      if(y===undefined||y>h+tune.step||!support(x,z,y))break;
      if(d>3&&(!support(x+dz,z-dx,y,true)||!support(x-dz,z+dx,y,true)))break;
      const value=d+bias-.2*Math.abs(y-a.y);
      if(d>=1.5&&value>score){score=value;best={x,y,z}}
      from.x=x;from.z=z;h=y;
    }
  }
  return best;
}

class TagNav {
  constructor(){
    this.world=solids;
    this.cells=new Map();
    this.tiles=new Set();
    this.queue=[];
    this.nodes=[];
    this.generation=0;
  }
  tile(u,v){
    const id=key(u,v);
    if(this.tiles.has(id))return;
    this.tiles.add(id);
    for(let x=u*16;x<u*16+16;x+=2)for(let z=v*16;z<v*16+16;z+=2){
      const list=nearby(x,z);
      for(const o of list){
        if(!inside(o,x,z)||o.type==='sill'||o.type==='slot')continue;
        const y=surface(o,x,z);
        if(!safe(y)||!room(list,x,z,y))continue;
        // A narrow walkway can connect larger rooms even if there isn't
        // enough braking space to use it as a destination.
        const wide=support(x-1.5,z,y)&&support(x+1.5,z,y)&&support(x,z-1.5,y)&&support(x,z+1.5,y);
        if(!wide&&(!support(x-.4,z,y)||!support(x+.4,z,y)||!support(x,z-.4,y)||!support(x,z+.4,y)))continue;
        const k=key(x,z),cell=this.cells.get(k)??[];
        if(cell.some(q=>Math.abs(q.y-y)<.25))continue;
        const node={x,y,z,wide,edges:[]};
        cell.push(node);this.cells.set(k,cell);
        // Dropping off a gallery doesn't imply that it can be climbed
        // in reverse. Recheck each direction as neighbouring tiles arrive.
        for(let dx=-2;dx<=2;dx+=2)for(let dz=-2;dz<=2;dz+=2){
          if(!dx&&!dz)continue;
          const side=this.cells.get(key(x+dx,z+dz));
          if(!side)continue;
          for(const n of side){
            if(n.y-y<=climb&&trace(node,n))node.edges.push(n);
            if(y-n.y<=climb&&trace(n,node))n.edges.push(node);
          }
        }
      }
    }
  }
  nearest(p){
    let best,score=Infinity;
    for(let r=0;r<=8;r+=2){
      for(let dx=-r;dx<=r;dx+=2)for(let dz=-r;dz<=r;dz+=2){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
        const cell=this.cells.get(key(snap(p.x)+dx,snap(p.z)+dz));
        if(!cell)continue;
        for(const n of cell){
          const d=distance(n,p)+1.5*Math.abs(n.y-p.y);
          if(n.edges.length&&d<score&&trace(p,n)){score=d;best=n}
        }
      }
      if(score<=r+.5)break;
    }
    return best;
  }
  // Build only the nearby tiles. A bounded breadth-first scan serves
  // both goal selection and routing for this bot's current decision.
  prepare(p){
    const u=Math.floor(p.x/16),v=Math.floor(p.z/16);
    for(let i=u-2;i<=u+2;i++)for(let j=v-2;j<=v+2;j++)this.tile(i,j);
    const start=this.nearest(p),{queue,nodes}=this,id=++this.generation;
    nodes.length=queue.length=0;
    if(!start)return;
    queue.push(start);
    start.visited=id;start.previous=null;start.depth=0;
    for(let i=0;i<queue.length;i++){
      const q=queue[i];
      if(q.wide&&q.x%4===0&&q.z%4===0)nodes.push(q);
      if(q.depth>=20)continue;
      for(const n of q.edges)if(n.visited!==id){
        n.visited=id;n.previous=q;n.depth=q.depth+1;queue.push(n);
      }
    }
  }
  clear(a,b,strict=false){return trace(a,b,strict)}
  // A gap or a drop may rule out a walking route without blocking sight.
  // Sample at eye height, sweeping between samples for thin partitions.
  visible(a,b){
    const n=Math.max(1,Math.ceil(distance(a,b)/2));
    const start=a.y+a.h*.88,end=b.y+b.h*.65;
    let from=a;
    for(let i=1;i<=n;i++){
      const t=i/n,y=start+(end-start)*(i-.5)/n;
      const to={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
      for(const o of nearby(to.x,to.z)){
        if(y>o.base&&y<heightAt(o,to.x,to.z)&&crosses(o,from,to))return false;
      }
      from=to;
    }
    return true;
  }
  supported(x,z,y){return support(x,z,y)}
  exposed(p,time){
    const x=p.x+p.vx*time,z=p.z+p.vz*time;
    if(support(x,z,p.y,true))return false;
    // An air strafe back into a wall projects beyond the floor edge,
    // but the wall blocks that trajectory before the drop.
    return !nearby(p.x,p.z).some(o=>o.base<=p.y&&o.top>p.y+climb&&crosses(o,p,{x,z}));
  }
  duck(a,b,reach=2.5){
    const d=distance(a,b),k=Math.min(1,reach/(d||1));
    const end={x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};
    // nearby() includes a three-metre margin. Look ahead across grid
    // boundaries before a long jump, without scanning the whole map.
    const count=Math.ceil(Math.min(d,reach)/5);
    for(let i=0;i<count;i++){
      const t=(i+.5)/count;
      for(const o of nearby(a.x+(end.x-a.x)*t,a.z+(end.z-a.z)*t)){
        if(o.type==='slot'&&a.y<o.base&&b.y<o.top&&crosses(o,a,end,tune.radius))return true;
      }
    }
    return false;
  }
  sidestep(p,avoid,turn=1){
    const angle=avoid?Math.atan2(avoid.x-p.x,avoid.z-p.z):p.yaw??0;
    return localExit(p,angle,turn,true);
  }
  waypoint(a,b){
    if(distance(a,b)<36&&trace(a,b))return b;
    let closest,remaining=Infinity,entry,lastLeg=Infinity;
    for(const q of this.queue){
      const d=Math.abs(q.x-b.x)+Math.abs(q.z-b.z)+1.5*Math.abs(q.y-b.y);
      if(d<remaining){remaining=d;closest=q}
      // The nearest point in plan can be on the wrong side of a wall.
      // Prefer a reachable last leg when the target is near our search.
      if(d<=6&&d<lastLeg&&trace(q,b)){entry=q;lastLeg=d}
    }
    for(let q=entry??closest;q;q=q.previous){
      const d=distance(a,q);
      if(d>.65&&d<15&&trace(a,q))return q;
    }
    return localExit(a,Math.atan2(b.x-a.x,b.z-a.z),0,false);
  }
}
let cached;
export function tagNav(){
  if(cached?.world!==solids)cached=new TagNav();
  return cached;
}
