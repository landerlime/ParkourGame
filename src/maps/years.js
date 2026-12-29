// Checkpoints are real landings. Names and hints share order with their
// respawn points so the pause menu can never describe the next section.
export function routeFor(rows,gate,end,kill=-6){
  return {gate,end,stages:rows.map(([name,x,y,z,turn])=>({name,x,y,z,yaw:turn*Math.PI/2,kill})),
    hints:rows.map(row=>row[5])};
}
export function lowGate(g,z,y,width,color){
  for(const sign of [-1,1]){
    const x=sign*width;
    g.box('post',x-.16,x+.16,z-.28,z+.28,y,y+3.9,'steel');
  }
  g.box('roller',-width,width,z-.23,z+.23,y+1.19,y+3.9,color,'slot');
  g.prop('roller',0,y,z,width);
}
