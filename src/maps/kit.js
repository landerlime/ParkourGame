// Local axes of a gallery: u runs right across it and v goes forward.
// The same section can be laid north, east, south or west, with ramps,
// wall faces and their physical colliders rotated together.
export function gallery(block,decor,ox=0,oz=0,q=0,prefix=''){
  const sx=[1,0,-1,0][q],sz=[0,1,0,-1][q];
  function point(u,v){return [ox+u*sx+v*sz,oz+v*sx-u*sz]}
  function box(id,a,b,c,d,base,top,skin='',type='stone',slope=null){
    const [x,z]=point(a,c),[r,t]=point(b,d);
    if(slope){
      const rev=slope.side?(q===1||q===2):(q>=2);
      if(rev)[slope.y1,slope.y0]=[slope.y0,slope.y1];
      if(q%2)slope.side=!slope.side;
    }
    const o=block(prefix+id,Math.min(x,r),Math.max(x,r),Math.min(z,t),Math.max(z,t),base,top,type,slope);
    o.skin=skin;return o;
  }
  const deck=(id,a,b,c,d,h,thick=.72,skin='')=>box(id,a,b,c,d,h-thick,h,skin,'slab');
  const ramp=(id,a,b,c,d,y0,y1,side=false,skin='',thick=.66)=>
    box(id,a,b,c,d,Math.min(y0,y1)-thick,Math.max(y0,y1),skin,'ramp',{y0,y1,side});
  const rail=(a,b,c,y,h=.92,skin='')=>box('rail',a,b,c,c+.44,y,y+h,skin,'sill');
  const slot=(a,b,c,d,y,top,skin='')=>box('shutter',a,b,c,d,y+1.18,top,skin,'slot');
  const prop=(type,x,y,z,...rest)=>decor.push({type,x:point(x,z)[0],y,z:point(x,z)[1],q,args:rest});
  // At least one face is always clear. A low channel catches missed kicks.
  // Projecting from a side wall also interrupts a player hugging that wall.
  function switches(id,u,w,c,d,bottom,top,teeth,skin=''){
    const l=u-w/2,r=u+w/2;
    box(id+'-L',l-1.25,l,c,d,bottom,top,skin);
    box(id+'-R',r,r+1.25,c,d,bottom,top,skin);
    for(const [v,dir,reach=.52,base=bottom,height=top] of teeth){
      const lo=dir<0?l:r-w*reach,hi=dir<0?l+w*reach:r;
      const o=box(id+'-stop-'+v,lo,hi,v,v+1.26,base,height,skin,'baffle');
      o.stop=dir;
    }
  }
  // A free-standing pier, unlike the alternating wall shoulders. Committing
  // to a jump across the centre too early hits it head-on.
  const divide=(u,v,w,d,base,top,skin='')=>{
    const o=box('divider',u-w*.5,u+w*.5,v,v+d,base,top,skin,'baffle');
    o.divider=true;return o;
  };
  return {point,box,deck,ramp,rail,slot,prop,switches,divide,
    turn:(x,z,n,id)=>gallery(block,decor,...point(x,z),(q+n)%4,prefix+id+'-')};
}
