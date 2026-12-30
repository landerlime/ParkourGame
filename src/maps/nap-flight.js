// Plane of the last blue pier's 向上 plaque, shared with the window wall.
export const flightEndX=88.5;

// Cut west at the near end of the tiled apron. The open side of each
// broken gallery faces the next one, with a projecting pier at its end.
// The last kick leaves the gallery on a diagonal to the same landing strip
// as the eight-hop track. Nothing below the galleries catches a miss.
export function flight(g){
  // First edge, inner face, pieces, pitch, width, top, end pier.
  const galleries=[
    [204,   23.67, 4, 5.2,  3.8,  24.5, 181.7],
    [180.6, 28.5,  4, 5.65, 4.15, 26.5, 156.5],
    [155,   23.67, 4, 6.3,  4.6,  28.5, 128.3],
    [127,   28.5,  5, 6.8,  5.2,  30.5,  flightEndX]
  ];
  galleries.forEach(([start,z,n,pitch,width,top,end],row)=>{
    const side=row%2?1:-1;
    const z0=Math.min(z,z+side*1.3),z1=Math.max(z,z+side*1.3);
    for(let i=0;i<n;i++){
      const x=start-i*pitch;
      const last=i===n-1;
      const left=x-width-(last ? .9 : 0);
      g.box('wind-'+row+'-'+i,left,x,z0,z1,-24,top,last?'schoolTile':'concrete');
      g.deck('wind-cap',left,x,z0,z1,top+.26,.26,'grass');
    }
    const tip=z-side*1.4;
    g.box('wind-stop',end-1.15,end,Math.min(tip,z0),Math.max(tip,z1),-24,top+1.2,'chalk');
    g.prop('relic',end,top-3.22,z-side*.69,'plaque',-Math.PI/2,.96,['好好','学习','天天','向上'][row]);
  });
}
