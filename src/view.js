import * as THREE from 'three';
import {isStatic,packTiles,tileGeometry,Nearby,fadeStart,fadeEnd,tileRange} from './nearby.js';
import {mallReflectionRect} from './mall-reflection.js';
import {FixtureCulling} from './fixture-culling.js';
import {viewport} from './viewport.js';
import { Body } from './body.js';
import { Ghost } from './ghost.js';
import {cameraMotion} from './motion.js';
import {SpeedLens} from './speed-blur.js';
import {Fireworks} from './fireworks.js';
import { decodeRunner } from './character.js';
import runnerBytes from '../assets/ch36.bin';
import runClip from '../assets/running.bin';
import runnerColor from '../assets/ch36-diffuse.webp';
import runnerDetail from '../assets/ch36-normal.webp';
import pilotBytes from '../assets/ch15.bin';
import pilotColor from '../assets/ch15-diffuse.webp';
import pilotLights from '../assets/ch15-emissive.webp';
import ch24Color from '../assets/ch24-diffuse.webp';
import akaiColor from '../assets/akai-diffuse.webp';
import {binary} from './media.js';
import { noiseTexture, random } from './geometry.js';
import {clamp,rainAmount,smooth,chapter,pass} from './level.js';
import shared from './atmosphere.glsl';
import sun from './sun.glsl';
import {castSun,roomProbe} from './lighting.js';
import rooms from './maps/rooms.glsl';
import outdoors from './maps/outdoors.glsl';
import {signTexture} from './maps/signs.js';
import chapterSky from './maps/sky.glsl';
import waterColor from './maps/water.glsl';
const surfaceVertex=`
attribute vec4 tone;
uniform float time;
varying vec3 P;
varying vec3 N;
varying vec4 V;
varying vec2 st;
void main(){
 P=(modelMatrix * vec4(position,1.)).xyz;
 #ifdef SUMMER
   if(tone.w>44.5&&tone.w<45.5){
     float a=time*2.67;
     P.xz+=mat2(cos(a),sin(a),-sin(a),cos(a))*uv-uv;
   }else if(tone.w>74.5&&tone.w<76.5){
     float phase=position.x*.61+position.z*.42+time*1.94;
     float lift=tone.w<75.5?.044:.077*(1.-uv.y);
     P.xz+=lift*vec2(sin(phase),.7*cos(phase*1.63+position.y));
   }else if(tone.w>77.5&&tone.w<81.5){
     float angle=time*2.3+.54*sin(time*1.75);
     vec2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*uv-uv;
     P+=mat3(modelMatrix)*vec3(spin,0.);
   }
 #endif
 #if defined(NAP) || defined(MALL)
   if(tone.w>32.5 && tone.w<33.5){
     #ifdef NAP
       float a=-.5235988;
     #else
       float a=1.5707963;
     #endif
     float t=fract(time);
     float twitch=.073*(smoothstep(.0,.052,t)-smoothstep(.066,.214,t));
     float shift=uv.x*(sin(a+twitch)-sin(a));
     P+=vec3(shift*cos(uv.y),uv.x*(cos(a+twitch)-cos(a)),shift*sin(uv.y));
   }
 #endif
 #ifdef NAP
   if(tone.w>29.5 && tone.w<30.5){
     float phase=dot(position,vec3(.21,.12,.37));
     P.x+=.24*sin(time*.86+phase);
     P.y+=.18*cos(time*1.31+phase);
     P.z+=.09*cos(time*.72-phase);
   }else if(tone.w>30.5 && tone.w<31.5){
     float a=time*3.43;
     P.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*uv-uv;
   }else if(tone.w>33.5 && tone.w<34.5){
     P.x+=.28*sin(time*.56+position.z*.11);
     P.y+=.18*sin(time*.8+position.z*.18);
   }
 #endif
 N=mat3(modelMatrix)*normal;
 V=tone; st=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const skyVertex=`
varying vec3 skyRay;
void main() {
  skyRay = position;
  vec4 clip = projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=clip.xyww;
}`;
const deg=Math.PI/180;

function lampBatch(points,un){
  const geometry=new THREE.BufferGeometry();
  const p=[], v=[];
  for(const [x,y,z,s,col] of points){
    p.push(x,y,-z);v.push((col>>16)/255,(col>>8&255)/255,(col&255)/255,s);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geometry.setAttribute('shade',new THREE.Float32BufferAttribute(v,4));
  return new THREE.Points(geometry,new THREE.ShaderMaterial({
    uniforms:un,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`attribute vec4 shade; varying vec3 c; uniform float height,quality;
    uniform vec2 nearFog;
    void main(){
      vec4 mv=viewMatrix*vec4(position,1.);
      c=shade.rgb*(1.-(quality<-.5?smoothstep(nearFog.x,nearFog.y,length(mv.xyz)):smoothstep(34.,156.,-mv.z)));
      mv.z+=min(.25,-.035*mv.z);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(height*shade.w/max(1.,-mv.z),1.,183.);
    }`,
    fragmentShader:`varying vec3 c;void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(c,.5*exp(-d*11.)+.16*exp(-d*5.)*(1.-smoothstep(.32,.5,d)));
    }`,
  }));
}
function particles(un){
  const g=new THREE.BufferGeometry();
  const p=[],sel=[],rand=random(3184);
  const count=chapter.finale?4600:chapter.id==='nap'?600:1230;
  for(let i=0;i<count;i++){
    p.push(rand(),rand(),rand());sel.push(rand());
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('seed',new THREE.Float32BufferAttribute(sel,1));
  const m=new THREE.Points(g,new THREE.ShaderMaterial({
    uniforms:un,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float time,rain,height;attribute float seed;varying vec4 shade;
    uniform highp sampler3D irradiance;
    void main(){
      vec3 sz=vec3(52.,28.,60.);
      vec3 off=vec3(time*.78,-time*.42+sin(time*.45+seed*44.)*.4,time*.53);
      off+=rain*vec3(time*2.,-time*(8.+seed*3.),0.);
      vec3 a=mod(position*sz+off-cameraPosition,sz)-sz*.5;
      vec4 mv=viewMatrix*vec4(cameraPosition+a,1.);
      gl_Position=projectionMatrix*mv;
      float f=length(a);
      float lum=smoothstep(1.,4.,f)*(1.-smoothstep(14.,29.,f));
      vec3 world=cameraPosition+a;
      vec3 volume=vec3(world.x,-world.z,world.y);
      volume=(volume+vec3(${chapter.stages||chapter.pinwheels?'64.,244.':chapter.id==='strand'?'232.,120.':'176.,40.'},16.))/vec3(352.,480.,48.);
      vec2 exposure=texture(irradiance,volume).rg;
      float openAir=exposure.r;
      ${chapter.id==='mall'?'openAir=max(openAir,.63*exposure.g);':''}
      lum*=mix(.2+.8*openAir,smoothstep(.38,.88,openAir),rain);
      shade=vec4(mix(vec3(.879,.857,.747),vec3(.771,.841,.854),rain),lum*(.123+seed*.336));
      ${chapter.id==='nap'?`
      shade.rgb=vec3(.81,.92,.98);
      shade.a*=.68*smoothstep(.35,.91,openAir)*smoothstep(-19.,-5.,world.y);`:''}
      gl_PointSize=clamp(height*(.012+seed*.032+rain*.12)/max(1.,-mv.z),1.4,25.);
      ${chapter.finale?`
      shade.a*=.9;
      gl_PointSize*=1.39;`:''}
    }`,
    fragmentShader:`varying vec4 shade; uniform float rain;
    void main(){vec2 p=gl_PointCoord-.5;p.x+=p.y*.22*rain;p.x*=1.+9.*rain;
      gl_FragColor=vec4(shade.rgb,shade.a*(1.-smoothstep(.04,.49,length(p))));}`
  }));
  m.frustumCulled=false;return m;
}

const textures=new Map();
function texture(url){
  if(!textures.has(url)){
    textures.set(url,new THREE.TextureLoader().loadAsync(url).then(async tex=>{
      await tex.image.decode?.();
      return tex;
    }).catch(error=>{textures.delete(url);throw error}));
  }
  return textures.get(url);
}

// Keep the shared motion and original pair available offline. Only decode
// the two additional meshes and their textures the first time they're worn.
let motion;
const running=()=>motion??=binary(runClip).catch(error=>{motion=null;throw error});
const additional={
  ch24:[()=>import('../assets/ch24.bin'),ch24Color],
  akai:[()=>import('../assets/akai.bin'),akaiColor]
};
export async function loadRunners(){
  const [diffuse,normal,mesh,clip,color,emissive,armor]=await Promise.all([
    texture(runnerColor),texture(runnerDetail),binary(runnerBytes),running(),
    texture(pilotColor),texture(pilotLights),binary(pilotBytes)
  ]);
  return {
    default:{...decodeRunner(mesh,clip),diffuse,normal},
    pilot:{...decodeRunner(armor,clip),diffuse:color,emissive}
  };
}

const years=()=>import('./maps/years-view.js');
const styles={
  strand:()=>import('./maps/strand-view.js'),
  station:years,shift:()=>import('./maps/shift-view.js'),dusk:years,monument:()=>import('./maps/monument-view.js'),
  summer:()=>import('./maps/summer-view.js'),
  nap:()=>import('./maps/nap-view.js'),mall:()=>import('./maps/mall-view.js')
};
const decorated=new Map();
export async function loadMaterials(id){
  if(decorated.has(id))return decorated.get(id);
  const style=await styles[id]?.()??{},maps={};
  const scans=id==='monument'?{...style.scans,leaves:style.foliage}:style.scans;
  const jobs=Object.entries(scans||{}).map(async([key,url])=>{
    const tex=await texture(url);
    if(key!=='leaves')tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.anisotropy=id==='nap'?2:4;
    maps[key]=tex;
  });
  if(style.flatWindows)jobs.push(style.flatWindows().then(tex=>{maps.flatWindows=tex}));
  if(style.causticMap)maps.causticMap=style.causticMap();
  if(style.mallShops)maps.shops=style.mallShops();
  let roofCat;
  if(style.loadCat)jobs.push(style.loadCat(texture).then(create=>{roofCat=create})
    .catch(error=>console.warn('Rooftop cat unavailable',error)));
  await Promise.all(jobs);
  const fragment=style.surface??sun+rooms.replace('// OUTDOORS',style.lighting??outdoors).replace('// SUMMER',style.summer??'');
  const result={maps,defines:style.defines,fragment:shared+fragment,sky:style.sky??chapterSky,
    toys:style.windmills?style:null,menu:style.menu,roofCat};
  decorated.set(id,result);
  return result;
}

function meshFrom({attributes,index,center,radius,name},material){
  const geometry=new THREE.BufferGeometry();
  for(const [key,array,size] of attributes)geometry.setAttribute(key,new THREE.BufferAttribute(array,size));
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(...center),radius);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=name;
  return mesh;
}

function lightTexture(pixels,volume=false){
  const side=Math.sqrt(pixels.length/2);
  const tex=volume?new THREE.Data3DTexture(pixels,352,480,48):new THREE.DataTexture(pixels,side,side);
  tex.format=THREE.RGFormat;
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  tex.unpackAlignment=1;
  tex.needsUpdate=true;
  return tex;
}

export class View {
  constructor(canvas,models,noise,level) {
    this.ren=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    this.ren.autoClear=true;
    this.ren.info.autoReset=false;
    this.scene=new THREE.Scene();
    this.cam=new THREE.PerspectiveCamera(60,1,.054);
    this.cam.rotation.order='YXZ';
    const un=this.un={time:{value:0},grain:{value:noiseTexture(noise)},rain:{value:0},quality:{value:1},
      nearFog:{value:new THREE.Vector2(fadeStart,fadeEnd)},
      leftFoot:{value:new THREE.Vector3(0,-999,0)},rightFoot:{value:new THREE.Vector3(0,-999,0)},
      baked:{value:null},signs:{value:null},passage:{value:0},mirrorClip:{value:-1000},mirrorVP:{value:new THREE.Matrix4()},reflection:{value:null},
      causticMap:{value:null},flatWindows:{value:null},leaves:{value:null},roadScan:{value:null},brickScan:{value:null},pavement:{value:null},
      grassScan:{value:null},rubberScan:{value:null},cementScan:{value:null},patinaScan:{value:null},
      mirrorFloor:{value:-1000},shops:{value:null},floorTile:{value:null},plaster:{value:null},apartments:{value:null},
      height:{value:800},irradiance:{value:null},castMap:{value:null},sunView:{value:new THREE.Matrix4()},
      directLight:{value:new THREE.Vector3()}};
    this.models=models;
    this.runners=new Map();
    this.speedLens=new SpeedLens();
    this.blend=1;
    this.quality(level);
  }
  async prepareSkin(skin){
    const [load,color]=additional[skin];
    const [mesh,diffuse,clip]=await Promise.all([
      load().then(module=>binary(module.default)),texture(color),running()
    ]);
    this.models[skin]={...decodeRunner(mesh,clip),diffuse};
  }
  equip(skin){
    if(this.skin===skin)return;
    // A carried pinwheel lives in the old body's scene and uses its light.
    // draw() will reattach it to the new hand without changing inventory.
    this.carry?.dispose();this.carry=null;
    if(this.ghost)this.ghost.pivot.visible=false;
    const model=this.models[skin];
    if(!this.runners.has(skin)){
      this.runners.set(skin,{body:new Body(this.un,model,this.volume),ghost:new Ghost(this.scene,model)});
      // Start compiling on selection so the first crossing stays in sync.
      if(skin==='pilot')this.ren.compileAsync(this.speedLens.prepareShock(),this.cam);
    }
    const {body,ghost}=this.runners.get(skin);
    this.skin=skin;
    this.body=body;this.ghost=ghost;
    body.volume=this.volume;
    body.reset();
  }
  buildWorld(data,materials){
    const un=this.un;
    this.roofCat?.dispose();
    this.backdrop?.dispose();
    this.backdrop=materials.menu?.(un);
    this.carry?.dispose();this.carry=null;
    if(this.world){
      const retired=new Set([this.surface,this.signMaterial]);
      this.world.traverse(o=>{o.geometry?.dispose();if(o.material)retired.add(o.material)});
      for(const m of retired)m.dispose();
      for(const l of this.layouts)l.atlas?.dispose();
      this.scene.remove(this.world);
      this.sun?.dispose();this.mirrorTarget?.dispose();un.irradiance.value?.dispose();
      un.signs.value?.dispose();un.signs.value=null;
      for(const key of ['causticMap','flatWindows','leaves','roadScan','brickScan','pavement','shops','floorTile','plaster','apartments','grassScan','rubberScan','cementScan','patinaScan']){
        un[key].value?.dispose();un[key].value=null;
      }
      un.castMap.value=un.reflection.value=null;
      this.sun=this.mirrorTarget=this.water=null;
    }
    this.world=new THREE.Scene();
    this.roofCat=materials.roofCat?.(this.world,chapter.roofCat);
    this.data=data;
    this.mapId=chapter.id;
    this.fireworks?.place(this.mapId,this.backdrop?.mesh);
    const defines={...materials.defines,[chapter.id.toUpperCase()]:1};
    if(chapter.style==='pool')defines.POOL=1;
    un.irradiance.value=data.light?lightTexture(data.light,true):null;
    const material=new THREE.ShaderMaterial({uniforms:un,vertexShader:surfaceVertex,
      fragmentShader:materials.fragment,defines});
    this.surface=material;
    // Only campus lettering needs alpha cutouts. Keep discard out of the
    // opaque campus shader so hidden fragments can fail the depth test early.
    this.signMaterial=chapter.id==='nap'?new THREE.ShaderMaterial({
      uniforms:un,vertexShader:surfaceVertex,fragmentShader:materials.fragment,
      defines:{...defines,CAMPUS_SIGN:1}
    }):material;
    this.summer=materials.toys;
    for(const [key,map] of Object.entries(materials.maps))un[key].value=map;
    this.layouts=[];
    this.launchPier=null;
    for(const layout of data.layouts){
      const group=new THREE.Group(),solids=new THREE.Scene();
      group.add(solids);
      this.world.add(group);
      for(const raw of layout.meshes){
        if(isStatic(raw.name))continue;
        const mesh=meshFrom(raw,raw.name==='Office glazing'?new THREE.ShaderMaterial({
          uniforms:un,vertexShader:surfaceVertex,fragmentShader:materials.fragment,
          defines:{...defines,GLAZING:1},transparent:true,depthWrite:false
        }):material);
        if(raw.name==='Launch pier')this.launchPier=mesh;
        group.add(mesh);
      }
      let probe=null;
      const atlas=lightTexture(layout.atlas);
      if(layout.glyphs)un.signs.value=signTexture(layout.glyphs);
      if(!data.light||chapter.id==='mall')probe=roomProbe(layout.fixtures,false);
      if(layout.water){
        this.water=meshFrom(layout.water,new THREE.ShaderMaterial({uniforms:un,defines,vertexShader:surfaceVertex,
          fragmentShader:shared+waterColor,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}));
        this.water.renderOrder=2;
        group.add(this.water);
      }
      if(layout.lamps.length)group.add(lampBatch(layout.lamps,un));
      this.layouts.push({group,atlas,probe,solids,meshes:layout.meshes.filter(m=>isStatic(m.name))});
    }
    this.showPass();
    // Enclosed halls use ceiling fixtures for both the room and the runner.
    this.weather=data.light?particles(un):null;
    if(this.weather)this.world.add(this.weather);
    const [x,,z]=chapter.hero??[0,0,0];
    this.setRange({x,z:-z});
    const sky=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.ShaderMaterial({uniforms:un,defines,
      vertexShader:skyVertex,fragmentShader:shared+materials.sky,side:THREE.BackSide,depthWrite:false}));
    sky.frustumCulled=false;sky.renderOrder=20;
    this.world.add(sky);
    this.scene.add(this.world);
  }
  async warmUp(materials,first){
    // Shader compilation and texture transfers can overlap. In particular,
    // don't leave all the campus scans or the runner's skin for one draw.
    const {ren,un}=this;
    const programs=[ren.compileAsync(this.scene,this.cam)];
    if(this.roofCat)programs.push(ren.compileAsync(this.roofCat.overlay,this.roofCat.camera));
    if(this.backdrop)programs.push(ren.compileAsync(this.backdrop.mesh,this.cam));
    const uploads=[un.irradiance.value,...this.layouts.map(l=>l.atlas),un.signs.value,...Object.values(materials.maps)];
    if(this.roofCat)uploads.push(this.roofCat.cat.material.map);
    if(first){
      const model=this.models[this.skin];
      programs.push(ren.compileAsync(this.speedLens.mesh,this.cam));
      programs.push(ren.compileAsync(this.body.scene,this.body.camera));
      uploads.push(un.grain.value,model.diffuse,model.normal??model.emissive);
    }
    let start=performance.now();
    for(const tex of uploads){
      if(!tex)continue;
      ren.initTexture(tex);
      if(performance.now()-start>6){
        await new Promise(requestAnimationFrame);
        start=performance.now();
      }
    }
    await Promise.all(programs);
  }
  // Keep dynamic pickups, water and the runner intact when quality changes.
  // A cached full-detail bake is packed once, only if the player requests it.
  setRange(position){
    const near=this.level<0;
    this.fixtureCulling=null;
    this.sun?.dispose();this.mirrorTarget?.dispose();
    this.sun=this.mirrorTarget=null;
    this.un.castMap.value=this.un.reflection.value=null;
    if(this.weather){
      const g=this.weather.geometry;
      g.setDrawRange(0,near?Math.ceil(g.attributes.position.count/3):Infinity);
    }
    for(const l of this.layouts){
      const {solids,meshes}=l;
      for(const mesh of solids.children)mesh.geometry.dispose();
      solids.clear();
      const add=(raw,ranges)=>{
        const mesh=meshFrom(raw,raw.name==='Signage'?this.signMaterial:this.surface);
        solids.add(mesh);
        if(ranges){
          if(this.fixtureCulling)this.fixtureCulling.add(mesh.geometry,ranges);
          else this.fixtureCulling=new FixtureCulling(mesh.geometry,ranges);
        }
        return mesh;
      };
      if(near){
        for(const raw of meshes)this.data.bytes+=packTiles(raw);
        l.nearby=new Nearby(meshes,add);
        l.nearby.update(position);
      }else{
        l.nearby=null;
        for(const raw of meshes){
          if(raw.regions)for(const region of raw.regions)add(tileGeometry(raw,region),region.fixtureRanges);
          else add(raw,raw.fixtureRanges);
        }
      }
      if(this.un.irradiance.value){
        const signs=solids.getObjectsByProperty('name','Signage');
        for(const mesh of signs)mesh.visible=false;
        this.sun=castSun(this.ren,solids,this.un,true,this.sun);
        for(const mesh of signs)mesh.visible=true;
      }
    }
  }
  showPass(){
    this.toys=this.summer?.windmills(this.world,this.un);
    for(const [i,l] of this.layouts.entries())l.group.visible=i===pass;
    this.un.baked.value=this.layouts[pass].atlas;
    this.un.passage.value=pass;
    this.volume=this.layouts[pass].probe||this.un.irradiance.value.image.data;
    if(this.body)this.body.volume=this.volume;
  }
  reflect(elevation){
    this.mirrorCam??=new THREE.PerspectiveCamera();
    this.mirrorTarget??=new THREE.WebGLRenderTarget(480,270);
    const {mirrorTarget:rt,cam,un,mirrorCam:mirror,ren}=this;
    const size=[320,512,768][this.level??1],w=Math.min(size,Math.floor(size*cam.aspect)),h=Math.floor(w/cam.aspect);
    if(rt.width!==w||rt.height!==h)rt.setSize(w,h);
    // Copy only the projection and position. The reflected camera has its
    // own orientation and stays on layer zero to skip the fireworks.
    mirror.projectionMatrix.copy(cam.projectionMatrix);
    mirror.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    mirror.position.copy(cam.position);
    mirror.position.y=2*elevation-cam.position.y;
    this.mirrorDirection??=new THREE.Vector3();
    const dir=this.mirrorDirection.setFromMatrixColumn(cam.matrixWorld,2).normalize().negate();
    dir.y*=-1;
    mirror.up.set(0,1,0).applyQuaternion(cam.quaternion);
    mirror.up.y*=-1;
    mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld();
    un.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    rt.scissorTest=chapter.id==='mall';
    if(rt.scissorTest){
      const rect=mallReflectionRect(cam,un.mirrorVP.value,elevation,w,h,rt.scissor);
      if(!rect.z||!rect.w){
        this.fixtureCulling?.update(cam);
        return;
      }
    }
    this.fixtureCulling?.update(cam,un.mirrorVP.value);
    un.mirrorClip.value=elevation+(this.water?-.01:.012);un.reflection.value=null;
    if(this.water)this.water.visible=false;
    ren.setRenderTarget(rt);ren.render(this.scene,mirror);ren.setRenderTarget(null);
    if(this.water)this.water.visible=true;
    un.mirrorClip.value=-1000;un.reflection.value=rt.texture;
  }
  resize(){
    const w=Math.max(2,viewport.width),h=Math.max(2,viewport.height);
    const maxPixels=this.level<0?400000:[850000,1820000,3200000][this.level??1];
    const ratio=Math.min(devicePixelRatio||1,Math.sqrt(maxPixels/(w*h)));
    this.ren.setDrawingBufferSize(w,h,ratio);
    this.un.height.value=h*ratio;
    this.cam.aspect=w/h;
    this.cam.updateProjectionMatrix();
  }
  newYear(active){
    if(active===!!this.fireworks)return;
    if(active){
      this.fireworks=new Fireworks(this.un);
      this.fireworks.quality(this.level);
      if(this.mapId)this.fireworks.place(this.mapId,this.backdrop?.mesh);
      this.cam.layers.enable(1);
      this.scene.add(this.fireworks.mesh);
    }else{
      this.fireworks.dispose();
      this.fireworks=null;
      this.cam.layers.disable(1);
    }
  }
  quality(level){
    const changed=(level<0)!==(this.level<0);
    this.level=level;this.un.quality.value=level;
    // Changing the far plane doesn't require rebuilding the static meshes.
    this.cam.far=level<0?tileRange:[1200,1500,1850][level??1];
    this.fireworks?.quality(level);
    if(changed&&this.world)this.setRange(this.cam.position);
    this.resize();
  }
  draw(p,dt,home,settings) {
    if(this.un.passage.value!==pass)this.showPass();
    if(this.launchPier){
      const shift=p.unranked?chapter.roofCat.shortcut:null;
      this.launchPier.position.set(shift?.dx??0,0,-(shift?.dz??0));
    }
    const {cam,un}=this,t=un.time.value+=dt;
    const amt=settings.motion;
    if(home&&this.backdrop){
      this.ren.info.reset();
      this.backdrop.draw(this.ren,cam.aspect,dt*amt);
      return;
    }
    const {lift,nod,tilt}=p.cameraMotion??cameraMotion(p);
    const a=cam.aspect, portrait=smooth(1.24,.62,a);
    // Three.js uses vertical FOV. Convert the extra horizontal angle at
    // the actual aspect ratio, including on narrow embedded players.
    const halfH=Math.atan(Math.tan(settings.fov*deg/2)*a);
    const zoom=2*Math.atan(Math.tan(Math.min(halfH+5*deg,84*deg))/a)/deg-settings.fov;
    const fov=clamp(settings.fov+amt*p.slideView*clamp(zoom,0,14),51,100);
    this.blend=home?1:Math.max(0,this.blend-dt*2.7);
    const m=smooth(0,1,this.blend),mix=(x,y)=>x+(y-x)*m;
    const drift=Math.sin(t*.168)*.066*amt;
    const hero=chapter.hero;
    const heroFov=(hero?.[5]||61)+portrait*14;
    // Even when the player looks at their feet, a heavy landing should
    // not drive the view past vertical or change the underlying aim.
    const pitch=clamp(p.pitch+nod*amt,-1.55,1.55);
    const targetYaw=hero?hero[3]:-.085-Math.atan(Math.tan(heroFov*deg/2)*Math.min(2.2,a)*(.259-.238*portrait));
    cam.fov=mix(fov,heroFov);
    cam.position.set(
      mix(p.x,(hero?hero[0]:19.45+portrait*1.6)+drift),
      mix(p.y+p.eye+p.raise+amt*lift,(hero?hero[1]:41.72)+drift*.58),
      mix(-p.z,(hero?-hero[2]:7.48)+Math.sin(t*.16)*.51*amt));
    cam.rotation.set(mix(pitch,(hero?hero[4]:.182-.098*portrait)+drift*.019),
      -mix(p.yaw,targetYaw+drift*.041),mix(tilt*amt,0),'YXZ');
    if((chapter.finale||chapter.id==='station')&&portrait&&m){
      // Frame the inscription between the title and the portrait index.
      const narrow=m*portrait;
      cam.position.z+=(chapter.finale?10.4:12)*narrow;
      cam.rotation.y+=.122*narrow;
      cam.rotation.x+=(chapter.finale?.066:.121)*narrow;
    }
    const ending=chapter.finale&&p.complete;
    const reunion=chapter.pinwheels&&p.complete;
    if(!ending)this.endTime=0;
    if(ending){
      this.endTime+=dt;
      // Ease back from the far wall so the last image holds the sky,
      // even for a full-speed landing. Never relocate the actual runner.
      const progress=amt?smooth(.08,2.12,this.endTime):1;
      const [x,y,z]=chapter.gate;
      cam.position.x+=(x-cam.position.x)*progress;
      cam.position.z+=(-z-cam.position.z)*progress;
      cam.position.y+=(y+.82-cam.position.y)*progress;
      cam.rotation.x+=(1.22-cam.rotation.x)*progress;
      cam.rotation.z*=1-progress;
    }
    // Keep the windmill and empty sockets in the same shot on phones.
    if(chapter.pinwheels){
      const reveal=reunion||home?1:smooth(4,0,p.travelled)*smooth(.74,.99,-Math.cos(p.yaw))*smooth(.64,.09,Math.abs(p.pitch));
      if(reunion){
        cam.fov=62;
        cam.position.set(.45,1.64,-.89);
        cam.rotation.set(0,-Math.PI,0,'YXZ');
      }
      if(reveal){
        const narrow=portrait*reveal;
        cam.fov+=Math.max(0,89-cam.fov)*narrow;
        cam.position.x+=(.45-cam.position.x)*narrow;
        cam.rotation.y+=(-Math.PI-cam.rotation.y)*narrow*m;
        const distance=4.93/(a*Math.tan(cam.fov*deg/2));
        cam.position.z-=reveal*clamp(distance-5.3+cam.position.z,0,Math.max(0,6.6+cam.position.z));
      }
    }
    const pegDistance=p.mount?this.summer.focusPeg(cam,p,amt):0;
    un.rain.value=chapter.id==='nap' ? .84 : rainAmount(-cam.position.z,cam.position.x);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.ren.info.reset();
    if(this.toys&&p.held.length&&!this.carry)this.carry=this.summer.carryToy(this.world,this.body,un);
    const item=this.carry?.pose(p,cam,t,amt,pegDistance);
    const posed=!home&&!ending&&!reunion&&this.body.prepare(cam,p,dt,settings,un.rain.value,item);
    if(home||reunion||ending)un.leftFoot.value.y=un.rightFoot.value.y=-999;
    if(__DEV__)this.previewFrame?.(dt);
    if(chapter.finale){
      // Only the last flat landing can act as a planar reflector. Grass,
      // steps at other heights and camera dives use the sky probe instead.
      const plane=p.floor;
      un.mirrorFloor.value=-1000;
      if(this.level>0&&cam.position.y>plane+.045&&cam.position.y-plane<7&&p.pitch<.62){
        un.mirrorFloor.value=plane;
        this.reflect(plane);
      }
    }
    this.roofCat?.update(p,cam,home,amt,p.foundCats?.has(this.mapId),t);
    let reflectionPlane;
    if(this.water&&this.level>=0)reflectionPlane=chapter.waterline??(cam.position.z< -220?2.22:-.14);
    else if(chapter.id==='mall'){
      // Hold the last landing's reflection plane through a jump. The
      // escalators themselves have a ribbed finish, not a flat mirror.
      const y=Math.abs(p.floor-p.y)<5?p.floor:p.y;
      const plane=y<6?0:y<13?12:y<16?14:18;
      un.mirrorFloor.value=-1000;
      if(this.level>0&&cam.position.y>plane+.04){
        un.mirrorFloor.value=plane;
        reflectionPlane=plane;
      }
    }
    if(reflectionPlane!==undefined)this.reflect(reflectionPlane);
    else this.fixtureCulling?.update(cam);
    this.layouts[pass].nearby?.update(cam.position);
    this.toys?.(p,cam,t);
    this.ren.render(this.scene,cam);
    this.speedLens.draw(this.ren,cam,p,dt,home||this.level<0||settings.speedBlur===false);
    if(posed)this.body.draw(this.ren);
    if(!home&&this.skin==='pilot')this.speedLens.drawShock(this.ren,cam);
    this.roofCat?.draw(this.ren);
  }
}
