// Keep the authored generator intact. Unity edits are sparse replacements
// in the same order, installed before building the collision grid.
import {race as original,boards as springs,jets as boosts,marbles as balls} from './race.js';
import {gallery} from './kit.js';
import {bevel} from '../facets.js';
import edits from './race-edits.json' with {type:'json'};

export const splits=edits.splits;
export const boards=edits.boards??springs,jets=edits.jets??boosts,marbles=edits.marbles??balls;

export function sourceLayout(){
  const solids=[],props=[];
  original(gallery((id,x0,x1,z0,z1,base,top,type,slope)=>{
    const o={id,x0,x1,z0,z1,base,top,type,slope};
    solids.push(o);
    return o;
  },props));
  return {solids,props};
}
export function race(g){return placeLayout(g,edits)}

export function placeLayout(g,patch){
  if(!patch.version)return original(g);
  const {solids,props}=sourceLayout();
  for(const [i,o] of Object.entries(patch.solids))solids[i]=o;
  for(const [i,o] of Object.entries(patch.props))props[i]=o;
  for(const o of solids.concat(patch.add)){
    if(!o)continue;
    const {id,x0,x1,z0,z1,base,top,skin,type,slope,stop,cut}=o;
    const placed=g.box(id,x0,x1,z0,z1,base,top,skin,type,slope);
    if(stop)placed.stop=stop;
    if(cut)bevel(placed,...cut.points.flat());
  }
  for(const o of props){
    if(o)g.turn(o.x,o.z,o.q,'').prop(o.type,0,o.y,0,...o.args);
  }
}
