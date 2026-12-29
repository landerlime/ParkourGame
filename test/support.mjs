import {heightAt} from '../src/level.js';

// Follow face contacts from the foundations through the architecture.
// Ramps have one slope, so two opposite corners give both extreme heights.
export function unsupported(solids,grounded){
  const free=new Set(solids),stack=solids.filter(grounded);
  for(const x of stack)free.delete(x);
  while(stack.length){
    const a=stack.pop();
    for(const b of free){
      const l=Math.max(a.x0,b.x0),r=Math.min(a.x1,b.x1);
      const t=Math.max(a.z0,b.z0),d=Math.min(a.z1,b.z1);
      if(l>r+.001||t>d+.001||Math.max(r-l,d-t)<.001)continue;
      const ha=Math.max(heightAt(a,l,t),heightAt(a,r,d));
      const hb=Math.max(heightAt(b,l,t),heightAt(b,r,d));
      if(a.base>hb+.001||b.base>ha+.001)continue;
      stack.push(b);free.delete(b);
    }
  }
  return [...free].map(b=>b.id);
}
