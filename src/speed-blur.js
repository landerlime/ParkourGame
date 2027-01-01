import {random} from './geometry.js';
import * as THREE from 'three';
import {edgePower} from './speed-meter.js';

const reach=130; // 13% of the shorter side, shared by the mask and the lens.
const shockSeconds=.75;

const glowWidth=.08; // fraction of the short side, measured in from each edge
const glowOpacity=.29;

// The existing eight triangles provide a continuous gradient, including
// the corners. Use just their outer strip, with no streaks or frame copy.
function edgeGlow(geometry){
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{band:{value:new THREE.Vector2()},strength:{value:0}},
    vertexShader:`
      uniform vec2 band;
      varying float rim;
      void main(){
        rim=position.z;
        gl_Position=vec4(position.xy*(1.-(1.-rim)*band),0.,1.);
      }`,
    fragmentShader:`
      uniform float strength;
      varying float rim;
      void main(){
        gl_FragColor=vec4(.20,.62,1.,strength*rim*rim);
      }`
  }));
  mesh.frustumCulled=false;
  return mesh;
}

// Cosine falloff has a flat tangent at both the screen edge and the clear
// interior. Apply it AFTER feathering the contour, so no blur leaks past it.
const fade=Array.from({length:17},(_,i)=>{
  const t=i/16,opacity=.5+.5*Math.cos(t*Math.PI);
  return `<stop offset="${t}" stop-opacity="${opacity.toFixed(4)}"/>`;
}).join('');

// Alpha only. The scene itself is the sole source of colour. One unit is
// 0.1 vmin, so the soft notches keep their width after rotating the screen.
function blurMask(length,depth,side){
  const rand=random(3719+side);
  const vertical=side%2===1;
  // Build all strips facing down, then orient them inward, clockwise from top.
  const transform=['',`matrix(0 1 -1 0 ${reach} 0)`,`translate(0 ${reach}) scale(1 -1)`,'matrix(0 1 1 0 0 0)'][side];
  const points=[[-42,reach*.54]];
  // Aim toward the centre, easing the angle near the corners.
  const push=(x,y)=>points.push([x+(length/2-x)*1.65*y/depth,y]);
  for(let x=0;x<length;){
    const gap=Math.min(length-x,72+rand()*88);
    push(x,reach*(.29+rand()*.24));
    push(x+gap*(.32+.36*rand()),reach*(.68+.32*rand()));
    x+=gap;
  }
  push(length,reach*.46);
  points.push([length+42,reach*.54]);
  const shoulder=(a,b)=>a.map((v,i)=>Math.round(v+(b[i]-v)*.24)).join(' ');
  let d=`M -42 -42 L -42 ${Math.round(reach*.54)}`;
  for(let i=1;i<points.length-1;i++){
    const p=points[i];
    d+=`L${shoulder(p,points[i-1])}Q${p.map(Math.round).join(' ')} ${shoulder(p,points[i+1])}`;
  }
  d+=`L${length+42} ${Math.round(reach*.54)}V-42Z`;
  const size=vertical?[reach,length]:[length,reach];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.join(' ')}" preserveAspectRatio="none">
    <defs>
      <linearGradient id="fade" x2="0" y2="1">${fade}</linearGradient>
      <filter id="soft"><feGaussianBlur stdDeviation="11"/></filter>
      <mask id="profile">
        <path fill="white" filter="url(#soft)" d="${d}"/>
      </mask>
    </defs>
    <rect transform="${transform}" width="${length}" height="${reach}" mask="url(#profile)" fill="url(#fade)"/>
  </svg>`;
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
}

export function layoutSpeedBlur(edge,width,height){
  if(!width||!height)return;
  const unit=Math.min(width,height)/1000;
  const w=Math.round(width/unit),h=Math.round(height/unit);
  edge.querySelectorAll('span').forEach((strip,i)=>{
    const vertical=i%2===1;
    strip.style[vertical?'width':'height']=reach/10+'vmin';
    strip.style.setProperty('--mask',blurMask(vertical?h:w,vertical?w:h,i));
  });
}

// A ring of eight triangles. Its inside vertices (z = 0) stay fixed and the
// outside vertices (z = 1) stretch the scenery away from the crosshair.
export class SpeedLens {
  constructor(reduced=matchMedia('(prefers-reduced-motion: reduce)')){
    this.reduced=reduced;
    this.amount=0;
    this.viewport=new THREE.Vector4();
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([
      -1,-1,1, 1,-1,1, 1,1,1, -1,1,1,
      -1,-1,0, 1,-1,0, 1,1,0, -1,1,0
    ],3));
    geometry.setIndex([0,1,5,0,5,4, 1,2,6,1,6,5, 2,3,7,2,7,6, 3,0,4,3,4,7]);
    this.uniforms={frame:{value:null},inset:{value:new THREE.Vector2()},pull:{value:0}};
    this.mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      uniforms:this.uniforms,depthWrite:false,depthTest:false,
      vertexShader:`
        uniform vec2 inset;
        varying vec2 sampleUV;
        varying float rim;
        void main(){
          rim=position.z;
          vec2 clip=position.xy*(1.-(1.-rim)*inset);
          sampleUV=clip*.5+.5;
          gl_Position=vec4(clip,0.,1.);
        }`,
      fragmentShader:`
        uniform sampler2D frame;
        uniform float pull;
        varying vec2 sampleUV;
        varying float rim;
        void main(){
          // Ease into the streak from a flat inner edge. Limit the outer
          // slope so even the furthest sample never folds back on itself.
          float stretch=rim*rim*(2.-rim);
          vec2 shift=(.5-sampleUV)*stretch*pull;
          // Interleave mirrored samples across pixels to soften repeated
          // outlines on tile seams and lettering without temporal noise.
          float jitter=(fract(dot(gl_FragCoord.xy,vec2(.754878,.569840)))-.5)*.22*rim;
          vec3 c=texture2D(frame,sampleUV+shift*(.67+jitter)).rgb;
          c+=texture2D(frame,sampleUV+shift*(.89+jitter)).rgb*2.;
          c+=texture2D(frame,sampleUV+shift*(1.11-jitter)).rgb*2.;
          c+=texture2D(frame,sampleUV+shift*(1.33-jitter)).rgb;
          gl_FragColor=vec4(c/6.,1.);
        }`
    }));
    this.mesh.frustumCulled=false;
    this.resetShock();
  }
  resetShock(p){
    this.shock=-1;
    this.armed=!p||!edgePower(p);
  }
  // Run on the physics clock so frame drops cannot miss a short crossing.
  // Equipping at speed or resuming a run is not a new acceleration.
  tickPilot(p){
    if(!p.started||p.complete||p.respawning){
      this.resetShock();
      return false;
    }
    if(this.shock>=0){
      const phase=(p.time-this.shockAt)/shockSeconds;
      this.shock=phase>=1-1e-8?-1:phase;
    }
    if(!edgePower(p)){
      if(p.scramble||p.speed<17)this.armed=true;
      return false;
    }
    if(!this.armed)return false;
    this.armed=false;
    if(this.shock>=0)return false;
    this.shockAt=p.time;
    this.shock=0;
    return true;
  }
  prepareShock(){
    return this.glow??=edgeGlow(this.mesh.geometry);
  }
  drawShock(renderer,camera){
    if(this.shock<0)return;
    const mesh=this.prepareShock();
    const {width:w,height:h}=renderer.domElement;
    const {band,strength}=mesh.material.uniforms;
    const size=2*Math.min(w,h)*glowWidth;
    band.value.set(size/w,size/h);
    const {smoothstep}=THREE.MathUtils;
    const fade=smoothstep(this.shock,0,.24)*(1-smoothstep(this.shock,.24,1));
    strength.value=fade*glowOpacity*(this.reduced.matches?.5:1);
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    try{renderer.render(mesh,camera)}
    finally{renderer.autoClear=auto}
  }
  copyEdges(renderer,w,h,band){
    const gl=renderer.getContext(),{frame}=this.uniforms;
    if(!frame.value||frame.value.image.width!==w||frame.value.image.height!==h){
      this.capture?.dispose();
      // Resolving MSAA requires identical colour formats. Three creates an
      // RGBA8 canvas. Keep the original copy path for an RGB-only context.
      if(gl.getContextAttributes()?.alpha){
        this.capture=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false});
        frame.value=this.capture.texture;
      }else{
        this.capture=frame.value=new THREE.FramebufferTexture(w,h);
        frame.value.minFilter=frame.value.magFilter=THREE.LinearFilter;
      }
    }
    if(frame.value.isFramebufferTexture)return renderer.copyFramebufferToTexture(frame.value);
    // At rim r the inner edge is band*r pixels away. Since r*(2-r) <= 1,
    // every tap moves inward at most .5*1.44*.83*band*r pixels.
    const b=Math.ceil(band)+2; // guard for linear filtering and MSAA
    const viewport=renderer.getCurrentViewport(this.viewport);
    renderer.setRenderTarget(this.capture);
    try{
      // Read from the canvas and keep the source UVs. Returning to the
      // canvas below restores both read and draw framebuffer bindings.
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
      if(2*b>=Math.min(w,h))gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      else{
        gl.blitFramebuffer(0,0,w,b,0,0,w,b,gl.COLOR_BUFFER_BIT,gl.NEAREST);
        gl.blitFramebuffer(0,h-b,w,h,0,h-b,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
        gl.blitFramebuffer(0,b,b,h-b,0,b,b,h-b,gl.COLOR_BUFFER_BIT,gl.NEAREST);
        gl.blitFramebuffer(w-b,b,w,h-b,w-b,b,w,h-b,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      }
    }finally{
      renderer.setRenderTarget(null);
      // On fractional DPR, Three rounds the viewport on resize but floors
      // it on return from a render target. Keep the scene and lens aligned.
      if(viewport.z!==w||viewport.w!==h)renderer.setViewport(renderer.getViewport(viewport));
    }
  }
  draw(renderer,camera,p,dt,disabled){
    if(disabled&&this.capture){
      this.capture.dispose();
      this.capture=null;
      this.uniforms.frame.value=null;
    }
    if(disabled||this.reduced.matches||p.complete||p.respawning||p.started===false){
      this.amount=0;
      return;
    }
    const target=edgePower(p);
    if(!target&&!this.amount)return;
    this.amount+=(target-this.amount)*(1-Math.exp(-32*dt));
    if(this.amount<.002){this.amount=0;return}
    const {width:w,height:h}=renderer.domElement;
    const {inset,pull}=this.uniforms;
    const band=Math.min(w,h)*reach/1000;
    inset.value.set(2*band/w,2*band/h);
    pull.value=.83*band/Math.max(w,h)*this.amount;
    this.copyEdges(renderer,w,h,band);
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    try{renderer.render(this.mesh,camera)}
    finally{renderer.autoClear=auto}
  }
}
