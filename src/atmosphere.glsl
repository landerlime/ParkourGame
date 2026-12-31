uniform sampler2D grain;
uniform float time;
uniform float rain;
uniform float quality;
uniform vec2 nearFog;
uniform vec3 directLight;

#ifdef STRAND
// A soft double rise passes through the glazing and water.
float tidePulse(float t){
  float phase=fract(t*1.17);
  float a=phase-.18,b=phase-.39;
  return exp(-315.*a*a)+.57*exp(-205.*b*b);
}
uniform sampler2D causticMap;
// Same folded coordinates as strand-cord.js. The renderer flips the map's Z.
// Return soft light, concentrated caustics and a signed reflection deflection.
vec3 strandLight(vec3 at,float ripple){
  vec2 q=vec2(at.x,-at.z);
  if(q.x< -175.||q.x>11.||q.y< -79.||q.y>183.)return vec3(0.);
  vec2 uv;
  if(q.y>=158.)uv=vec2(q.y-88.,12.-q.x);
  else if(q.x< -137.)uv=q+vec2(176.,80.);
  else if(q.x> -11.)uv=q+vec2(52.,80.);
  else return vec3(0.);
  vec4 path=texture2D(causticMap,uv/vec2(96.,240.));
  float d=path.r*6.-3.;
  if(path.a<.7||abs(d)>2.1)return vec3(0.);
  // Include the climb up the last pier so a crest rolls over its edge.
  float s=dot(path.gb,vec2(1020.,3.984375))+clamp(.656-at.y,0.,3.006);
  float phase=s*.86+time*1.64;
  float sway=.36*sin(.61*s+1.22*time)+.146*sin(phase*1.72);
  float across=d-sway+.38*(ripple-.5);
  vec2 flowUV=vec2(.056*s+.091*time,across*.184+.018*time);
  vec2 fold=texture2D(grain,flowUV).rg-.5;
  float line=texture2D(grain,1.48*flowUV+.14*fold-vec2(.066*time,.023*time)).r;
  float width=.56+.104*sin(phase)+.19*fold.x;
  float x=(across+.4*fold.x)/width;
  float glow=exp(-1.12*x*x);
  float focus=pow(max(0.,1.-abs(line-.48)*3.8),3.);
  float thread=x+.52*sin(phase+.51)+1.43*fold.x;
  float rays=exp(-.57*x*x)*(.94*focus+.44*exp(-15.*thread*thread));
  float fade=smoothstep(.7,.99,path.a)*(1.-smoothstep(1.68,2.1,abs(d)));
  return fade*vec3(glow*(.69+.24*fold.y+.17*tidePulse(time+.083*s)),rays,x*glow);
}
// Filter the cyan underneath the light so the moving core stays red.
vec3 strandRed(vec3 surface,vec2 light){
  float tint=min(.82,.94*light.x+.40*light.y);
  return mix(surface,vec3(.81,.066,.075),tint)
    +vec3(.215,.024,.008)*light.x+vec3(.72,.12,.082)*light.y
    +vec3(.0,.32,.215)*light.y*light.y;
}
// Used on both sides of the water mesh boundary, including above the
// submerged platform extending past the original circuit.
vec3 openSea(vec3 ray){
  vec2 p=ray.xz*(cameraPosition.y+10.)/max(.001,-ray.y)+cameraPosition.xz;
  vec2 n=texture2D(grain,p*vec2(.023,.071)+vec2(time*.004,.0)).rg;
  vec3 deep=mix(vec3(.838,.883,.876)*.92,vec3(.316,.615,.644),smoothstep(.0,.265,-ray.y));
  return deep+.088*(n.x+n.y-1.)+.148*pow(n.y,6.);
}
#endif

// The same horizon behind and in front of the draw limit avoids a hard
// edge when a tile enters the scene. Preserve each chapter's time of day.
vec3 nearSky(vec3 ray){
  #ifdef STRAND
    if(ray.y<0.)return openSea(ray);
    vec3 haze=vec3(.77,.81,.81),high=vec3(.11,.39,.62);
  #elif defined(BACKROOMS)
    vec3 haze=vec3(.515,.424,.234),high=haze;
  #elif defined(LOOP)
    vec3 haze=vec3(.148,.21,.213),high=haze;
  #elif defined(CITY)
    vec3 haze=mix(vec3(.69,.72,.69),vec3(.38,.46,.47),rain),high=vec3(.21,.27,.29);
  #elif defined(TAG)
    vec3 haze=vec3(.79,.85,.86),high=vec3(.075,.27,.46);
  #elif defined(MALL)
    vec3 haze=vec3(.095,.14,.155),high=vec3(.83,.94,.95);
  #elif defined(SHIFT)
    vec3 haze=vec3(.25,.30,.41),high=vec3(.042,.072,.17);
  #elif defined(NAP)
    vec3 haze=vec3(.73,.82,.85),high=vec3(.54,.65,.72);
  #elif defined(MONUMENT)
    vec3 haze=vec3(.68,.73,.74),high=vec3(.46,.52,.56);
  #elif defined(DUSK)
    vec3 haze=vec3(.96,.72,.49),high=vec3(.30,.46,.64);
  #else
    vec3 haze=vec3(.96,.91,.76),high=vec3(.27,.62,.84);
  #endif
  return mix(haze,high,smoothstep(.0,.57,ray.y));
}

vec3 nearFade(vec3 color,vec3 ray,float dist){
  if(quality>=-.5||dist<=nearFog.x)return color;
  return mix(color,nearSky(ray),smoothstep(nearFog.x,nearFog.y,dist));
}

const vec3 sunDir = vec3(.232,.164,-.9588);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash21(vec2 p) {
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    p3+=dot(p3,p3.yzx+19.19);
    return fract((p3.x+p3.y)*p3.z);
}

// The same drifting bank covers both the sky and distant foundations. Sample
// along the view ray so a tower entering the cloud cannot reveal its foot.
vec3 cloudSea(vec3 ray){
    float height=max(1.,cameraPosition.y+39.);
    float downward=max(.04,-ray.y);
    vec2 p=(cameraPosition.xz+ray.xz*height/downward)*.00198;
    vec2 drift=vec2(time*.00132,time*.00043);
    vec2 billow=texture2D(grain,p+drift).rg;
    vec2 rim=texture2D(grain,p*2.62+drift*1.6+billow*.058).rg;
    float f=.56*billow.r+.17*billow.g+.22*rim.r+.05*rim.g;
    f=mix(.48,f,smoothstep(.032,.34,downward));
    vec3 ice=mix(vec3(.674,.721,.711),vec3(.962,.946,.883),smoothstep(.13,.78,f));
    return ice-vec3(.065,.055,.049)*rain;
}

#ifdef NAP
// The camera passes into the cloud before the reset. Keep close ledges
// visible even when standing on one of the low balconies.
vec3 campusMist(vec3 col,vec3 ray,float dist){
    float depth=1.-smoothstep(-23.2,-8.,cameraPosition.y);
    float optical=depth*depth*dist*.108;
    vec3 milk=vec3(.918,.937,.92)+vec3(.066,.052,.04)*ray.y;
    return mix(col,milk,1.-exp(-optical));
}
#endif

vec3 horizon(vec3 ray){
    float facing=sat(dot(ray,sunDir));
    float soft=pow(facing,7.);
    vec3 air=mix(vec3(.688,.719,.691),vec3(.384,.462,.467),rain);
    air+=vec3(.145,.111,.073)*soft*(1.-rain*.8);
    return mix(air,air*vec3(.59,.68,.677),smoothstep(.04,.87,ray.y));
}

vec3 haze(vec3 col,vec3 pos,vec3 ray,float dist) {
    float depth=max(0.,dist-2.);
    float layer=1.-smoothstep(-22.,66.,pos.y);
    float fog=.00254+layer*.00295+rain*.0032+.002*smoothstep(155.,490.,depth);
    float air=1.-exp(-depth*fog);
    vec3 veil=horizon(ray);
    float soft=pow(sat(dot(ray,sunDir)),19.);
    vec3 mist=mix(col,veil,air);
    mist+=vec3(.16,.131,.088)*soft*(1.-rain*.91)*smoothstep(2.,112.,depth)*(1.-air);
    if(pos.y<1.){
      vec2 wind=vec2(time*.00185,time*.00049);
      vec2 low=texture2D(grain,pos.xz*.0036+wind).rg;
      float vapour=1.-smoothstep(-36.,.7,pos.y+(low.x-.5)*10.+(low.y-.5)*3.);
      mist=mix(mist,cloudSea(ray),vapour);
    }
    return mist;
}
// A common response curve for a lightly faded, silver-rich print.
vec3 printTone(vec3 color){
    float grey=dot(color,vec3(.267,.627,.106));
    vec3 c=mix(vec3(grey),color,.77);
    c=(c-.38)*1.074+.357;
    c=max(vec3(0.),c);
    c-=max(c-.762,vec3(0.))*.27;
    c+=vec3(.043,.054,.05)*(1.-smoothstep(.015,.31,grey));
    c*=mix(vec3(.95,1.013,1.025),vec3(1.026,1.009,.97),smoothstep(.14,.74,grey));
    float noise=hash21(gl_FragCoord.xy+mod(floor(time*8.),192.)*53.1);
    return c+.032*(noise-.5);
}
