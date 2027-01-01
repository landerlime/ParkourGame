// Distances in metres for the lowest quality setting. Load just beyond the
// opaque fog, and keep a buffer for backtracking across a tile boundary.
export const fadeStart=45,fadeEnd=56;
export const tileRange=fadeEnd+4;
const releaseRange=tileRange+14;

// Group complete triangles after lightmap UVs have been baked. Keep one packed
// set of attributes for both quality modes. Each nearby tile gets its own GPU
// buffers, backed by views into that set, never the entire map's vertex buffer.
export const isStatic=name=>name==='Fixtures'||name==='Architecture'||name==='Signage';

export function packTiles(raw,tilesPerSide=0){
  if(raw.tiles||!isStatic(raw.name))return 0;
  // Signs and walls have very few faces per metre. Larger cells for them
  // avoid issuing a separate draw for each small group of letters or steps.
  const cellSize=raw.name==='Fixtures'?28:64;
  const {attributes,index}=raw;
  const pos=attributes.find(([name])=>name==='position')[1];
  const buckets=new Map();
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const x0=Math.min(pos[a],pos[b],pos[c]),x1=Math.max(pos[a],pos[b],pos[c]);
    const z0=Math.min(pos[a+2],pos[b+2],pos[c+2]),z1=Math.max(pos[a+2],pos[b+2],pos[c+2]);
    // Don't let a long wall enlarge the bounds of a whole street of props.
    const key=x1-x0>cellSize||z1-z0>cellSize?'wide':
      Math.floor((x0+x1)/(2*cellSize))+','+Math.floor((z0+z1)/(2*cellSize));
    let bucket=buckets.get(key);
    if(!bucket)buckets.set(key,bucket=[]);
    bucket.push(i);
  }

  const remap=new Int32Array(pos.length/3).fill(-1);
  const source=new Uint32Array(index.length),ordered=new Uint32Array(index.length);
  let vertex=0,offset=0;
  raw.tiles=[];
  function range(first,start,x0,y0,z0,x1,y1,z1){
    return {first,end:vertex,start,count:offset-start,bounds:[x0,z0,x1,z1],
      center:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],radius:Math.hypot(x1-x0,y1-y0,z1-z0)/2+1};
  }
  function pack(bucket){
    const first=vertex,start=offset;
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    for(const triangle of bucket){
      for(let i=triangle;i<triangle+3;i++){
        const id=index[i];
        // Vertices shared across a cell boundary belong to both local buffers.
        if(remap[id]<first){
          const x=pos[id*3],y=pos[id*3+1],z=pos[id*3+2];
          x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z);
          x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z);
          remap[id]=vertex;
          source[vertex++]=id;
        }
        ordered[offset++]=remap[id];
      }
    }
    raw.tiles.push(range(first,start,x0,y0,z0,x1,y1,z1));
    if(tilesPerSide)return [x0,y0,z0,x1,y1,z1];
  }
  if(tilesPerSide){
    // Keep nearby tiles contiguous within a larger region. Long views can
    // then cull entire regions without a second copy of the vertex arrays.
    const regions=new Map();
    for(const [key,bucket] of buckets){
      const area=key==='wide'?key:key.split(',').map(v=>Math.floor(v/tilesPerSide)).join(',');
      if(!regions.has(area))regions.set(area,[]);
      regions.get(area).push(bucket);
    }
    raw.regions=[];
    for(const region of regions.values()){
      const first=vertex,start=offset;
      const boxes=region.map(pack);
      const min=[0,1,2].map(i=>Math.min(...boxes.map(b=>b[i])));
      const max=[3,4,5].map(i=>Math.max(...boxes.map(b=>b[i])));
      raw.regions.push(range(first,start,...min,...max));
    }
  }else{
    for(const bucket of buckets.values())pack(bucket);
  }
  // Repacking invalidates the original per-object spans. Use the new,
  // contiguous tile ranges if the player later switches back to long range.
  if(raw.fixtureRanges)raw.fixtureRanges=raw.tiles;
  raw.index=vertex<65535?new Uint16Array(ordered):ordered;
  let extra=raw.index.byteLength-index.byteLength;
  raw.attributes=attributes.map(([name,array,size])=>{
    const packed=new array.constructor(vertex*size);
    for(let i=0,j=0;i<vertex;i++){
      const at=source[i]*size;
      for(let k=0;k<size;k++)packed[j++]=array[at+k];
    }
    extra+=packed.byteLength-array.byteLength;
    return [name,packed,size];
  });
  return extra;
}

export function tileGeometry(raw,tile){
  const {first,end,start,count,center,radius}=tile;
  const attributes=raw.attributes.map(([name,array,size])=>[name,array.subarray(first*size,end*size),size]);
  const index=end-first<65535?new Uint16Array(count):new Uint32Array(count);
  for(let i=0;i<count;i++)index[i]=raw.index[start+i]-first;
  return {attributes,index,center,radius,name:raw.name};
}

export class Nearby {
  constructor(meshes,create){
    this.tiles=meshes.flatMap(raw=>raw.tiles.map(tile=>({raw,tile,mesh:null})));
    this.create=create;
    this.x=this.z=Infinity;
  }
  update({x,z}){
    if((x-this.x)**2+(z-this.z)**2<1)return;
    this.x=x;this.z=z;
    for(const entry of this.tiles){
      const {raw,tile,mesh}=entry;
      const [x0,z0,x1,z1]=tile.bounds;
      const d2=Math.max(x0-x,0,x-x1)**2+Math.max(z0-z,0,z-z1)**2;
      if(d2<=tileRange*tileRange){
        if(!mesh)entry.mesh=this.create(tileGeometry(raw,tile));
        else mesh.visible=true;
      }else if(mesh){
        if(d2>releaseRange*releaseRange){
          mesh.removeFromParent();
          mesh.geometry.dispose();
          entry.mesh=null;
        }else mesh.visible=false;
      }
    }
  }
}
