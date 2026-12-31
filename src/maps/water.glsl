varying vec3 P;
varying vec2 st;
varying vec4 V;
uniform sampler2D reflection;
uniform mat4 mirrorVP;
vec4 waves(vec2 p){
  vec2 a=texture2D(grain,p*.066+vec2(time*.0062,.0)).rg;
  vec2 b=texture2D(grain,p*.12-a.r*.04-vec2(.0,time*.0082)).rg;
  return vec4(a,b);
}
float ripple(vec4 taps){
  return .44*taps.x+.22*taps.y+.24*taps.z+.10*taps.w;
}
void main(){
  vec3 v=normalize(cameraPosition-P);
  bool lite=quality<-.5;
  #ifdef STRAND
    float dist=length(cameraPosition-P);
    if(lite&&V.a<.5&&dist>=nearFog.y){
      gl_FragColor=vec4(openSea(-v),1.);
      return;
    }
  #endif
  vec2 p=P.xz;
  vec4 taps=waves(p);
  float a=ripple(taps);
  // Reuse the two scrolling noise layers for the low-cost wave normals.
  vec2 tilt;
  if(lite)tilt=.24*(taps.yw-.5)+.084*(taps.zx-.5);
  else tilt=vec2(ripple(waves(p+vec2(.042,0.))),ripple(waves(p+vec2(0.,.042))))-a;
  vec3 n=normalize(vec3(tilt.x*.78,1.,tilt.y*.78));
  float edge=pow(1.-abs(dot(n,v)),3.5);
  #ifdef STRAND
    vec3 band=strandLight(P,a+dot(tilt,vec2(.92,.73)));
  #endif
  vec3 ray=reflect(-v,n);
  vec3 reflectionColor;
  if(lite){
    // This tier has no mirror pass. Reflect a pale horizon and blue sky.
    reflectionColor=mix(vec3(.81,.86,.86),vec3(.15,.42,.61),smoothstep(.02,.45,ray.y));
  }else{
    vec4 refl=mirrorVP*vec4(P,1.);
    vec2 uv=.5+.5*refl.xy/refl.w;
    vec2 bend=tilt*.19+vec2(a-.5)*.017;
    #ifdef STRAND
      bend+=tilt*(.23*band.x+.12*band.y)+vec2(.014,-.019)*band.z;
    #endif
    reflectionColor=texture2D(reflection,clamp(uv+bend,.002,.998)).rgb;
  }
  float spec=pow(sat(dot(ray,normalize(directLight))),380.);
  vec3 turquoise=mix(vec3(.014,.53,.567),vec3(.29,.827,.834),a);
  vec3 c=mix(turquoise,reflectionColor,.32+.64*edge);
  c+=1.3*spec+vec3(.052,.082,.091)*smoothstep(.07,.16,length(tilt));
  float alpha=.51+.46*edge;
  #ifdef STRAND
    if(V.a>.5){
      // The raised pool shares the sky reflection with the sea.
      vec2 border=min(st,1.-st);
      float margin=smoothstep(.0,.105,min(border.x,border.y));
      float wave=lite?taps.y:ripple(waves(2.72*p+tilt*.14+time*.017));
      float streak=pow(max(.0,1.-abs(wave-.5)*3.8),3.);
      vec3 red=mix(vec3(.29,.002,.032),vec3(1.,.066,.049),a);
      vec2 q=st-.5;
      float radius=length(q+tilt*.08);
      float beat=tidePulse(time-radius*1.32);
      float circle=1.-smoothstep(.25,.535,radius);
      red*=.72+.28*margin;
      red+=vec3(.34,.117,.083)*beat*circle;
      red+=vec3(.14,.061,.043)*exp(-radius*radius*38.)*(.5+tidePulse(time));
      red+=vec3(.21,.049,.017)*streak;
      red=mix(red,reflectionColor,.08+.39*edge+.23*length(tilt));
      float glint=dot(tilt,vec2(.68,.73));
      red+=1.3*spec+.42*smoothstep(.072,.138,glint);
      red+=vec3(.33,.051,.037)*band.x+vec3(.68,.28,.20)*band.y;
      gl_FragColor=vec4(nearFade(red,-v,dist),.94);
      return;
    }
    // The piers extend past the tiled basin. Deepen the water before
    // its floor ends, then blend the outer sheet into the distant sea.
    alpha=mix(alpha,1.,smoothstep(12.,58.,P.z));
    vec2 border=min(st,1.-st);
    float waterFade=lite?nearFog.x:34.;
    float haze=max(1.-smoothstep(.0,.16,min(border.x,border.y)),smoothstep(waterFade,lite?nearFog.y:138.,dist));
    c=mix(c,openSea(-v),haze);
    alpha=mix(alpha,1.,haze);
    float visibility=1.-smoothstep(waterFade,lite?nearFog.y:82.,dist);
    c=strandRed(c,band.xy*visibility);
    alpha+=(1.-alpha)*sat(band.x+.38*band.y)*visibility;
  #endif
  #ifdef TAG
    // Match the tiled decks at the short draw distance. A basin may
    // continue through several fogged-out rooms behind the visible one.
    if(lite)c=nearFade(c,-v,length(cameraPosition-P));
  #endif
  gl_FragColor=vec4(c,alpha);
}
