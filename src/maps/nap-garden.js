export function garden(g){
  const {box,deck}=g;
  const face=(x,z,n,h=12)=>{
    for(let i=0;i<n;i++){
      const low=x+i*5.5;
      box('garden-screen',low,low+4.2,z,z+1.25,-22,h,i%2?'schoolTile':'school');
      deck('garden-turf',low,low+4.2,z,z+1.25,h+.25,.25,'grass');
    }
  };
  const stop=(x,z0,z1,h,z,y,label)=>{
    box('garden-break',x,x+1.12,z0,z1,-22,h,'chalk');
    g.prop('relic',x,y,z,'plaque',Math.PI/2,.9,label);
  };
  deck('garden-start',33.5,42,117,122.2,0,.93,'schoolTile');
  face(39,122.2,3);
  stop(54.9,120.53,123.45,12,121.38,2.88,'五班');
  stop(66.55,116.75,118.72,12,117.73,4.25,'六班');
  face(67,122.2,4);
  deck('garden-terrace',98,105.7,117.2,121.72,4,.85,'track');

  deck('garden-gate',105.7,112.5,116.2,121.72,0,.93,'schoolTile');
  face(110,121.72,2,13);
  stop(121,119.68,122.97,14,120.72,5.8,'七班');
  face(122,115.55,2,16);
  stop(133,115.55,118.36,15,117.56,6.62,'八班');
  face(134,122.1,2,15);
}
