varying vec3 skyRay;
// A deep clear upper sky and separate, low banks of sunlit cumulus.
float banks(vec2 uv){
  vec2 a=texture2D(grain,uv).rg;
  vec2 b=texture2D(grain,uv*2.7+a*.072).rg;
  vec2 c=texture2D(grain,uv*7.65+b*.057).rg;
  return .58*a.r+.195*b.r+.125*c.r+.06*a.g+.04*b.g;
}
void main(){
  #if defined(BACKROOMS) || defined(LOOP)
    gl_FragColor=vec4(nearSky(normalize(skyRay)),1.);
    return;
  #endif
  if(quality<-.5){
    gl_FragColor=vec4(nearSky(normalize(skyRay)),1.);
    return;
  }
  vec3 r=normalize(skyRay);
  float h=max(0.,r.y);
  vec3 sun=normalize(directLight);
  float facing=sat(dot(r,sun));
  #ifdef SUMMER
    vec2 area=r.xz/(h+.19)*.199+vec2(.287+time*.00093,.046);
    float shape=banks(area);
    vec3 high=mix(vec3(.982,.949,.799),vec3(.282,.66,.86),smoothstep(-.05,.64,h));
    vec3 cloud=mix(vec3(.85,.865,.832),vec3(1.08,1.04,.983),smoothstep(.39,.69,shape));
    high=mix(high,cloud,smoothstep(.47,.596,shape)*smoothstep(.02,.15,h));
    high+=vec3(1.,.903,.677)*(.21*pow(facing,5.)+.44*pow(facing,45.)+pow(facing,427.));
    gl_FragColor=vec4(high+.012*(hash21(gl_FragCoord.xy)-.5),1.);
    return;
  #endif
  #ifdef MALL
    // Rays through the open wells meet the same blue-black haze as the
    // last gallery, while the roof lights look out on an overcast sky.
    vec3 mist=vec3(.045,.079,.094);
    vec3 lightbox=mix(vec3(.55,.73,.79),vec3(.88,1.01,1.02),smoothstep(.03,.74,r.y));
    gl_FragColor=vec4(mix(mist,lightbox,smoothstep(-.08,.16,r.y)),1.);
    return;
  #endif
  #ifdef NAP
    // A broad, overcast light source with a slightly warmer opening in
    // the cloud sheet. The lower cloud bank continues under the school.
    vec2 p=r.xz/(h+.21)*.116+vec2(time*.00048,.197);
    float f=banks(p);
    float detail=quality>.5?banks(p*2.02+vec2(f*.26,.1)):f;
    float depth=smoothstep(-.16,.27,(f-.45)*.74+(detail-.46)*.41);
    vec3 cloud=mix(vec3(.573,.678,.727),vec3(.901,.941,.931),depth);
    vec3 horizonCol=vec3(.762,.875,.901);
    vec3 overcast=mix(horizonCol,cloud,smoothstep(-.05,.65,h))+
                  vec3(.20,.156,.111)*pow(facing,5.);
    if(r.y<0.)overcast=mix(overcast,cloudSea(r)*vec3(.957,1.064,1.12),smoothstep(.0,.26,-r.y));
    overcast=campusMist(overcast,r,100.);
    gl_FragColor=vec4(overcast+.012*(hash21(gl_FragCoord.xy)-.5),1.);
  #else
  #ifdef DREAM
    vec3 horizonCol=vec3(.956,.893,.762);
    vec3 blue=mix(vec3(.27,.617,.902),vec3(.078,.279,.608),smoothstep(.16,.92,h));
  #else
    vec3 horizonCol=vec3(.838,.883,.876);
    vec3 blue=mix(vec3(.106,.344,.563),vec3(.021,.093,.222),smoothstep(.14,.76,h));
  #endif
  vec3 c=mix(horizonCol,blue,1.-exp(-6.8*h));
  c+=vec3(.28,.25,.17)*pow(facing,6.);
  #ifdef DREAM
    vec3 m=normalize(vec3(.21,.356,-1.));
    vec3 delta=r-m;
    float radius=length(delta)/.155;
    vec2 p=delta.xy*1.42+vec2(.45,.751);
    vec2 dust=texture2D(grain,p).rg;
    float face=1.-smoothstep(.988,1.,radius);
    float rock=.91+.07*dust.r+.07*dust.g+.08*delta.y-.1*delta.x;
    vec3 milk=vec3(1.044,.992,.868)*rock;
    c=mix(c,milk,face*.91)+vec3(.117,.08,.053)*exp(-1.12*radius);
  #endif
  if(r.y>-.04){
    vec2 uv=r.xz*vec2(.25,.216)/(.194+h)+vec2(.026+time*.0012,.172);
    float f=banks(uv);
    float silhouette=smoothstep(.435,.641,f);
    float rim=banks(uv+vec2(.021,-.019));
    float billow=smoothstep(.37,.76,1.-rim)*.75+smoothstep(.47,.82,f)*.32;
    vec3 cloud=mix(vec3(.673,.746,.796),vec3(1.08,1.054,.998),billow);
    cloud+=.23*smoothstep(.29,.5,f-rim+.29);
    float fade=smoothstep(-.02,.13,h)*(1.-smoothstep(.46,.93,h)*.7);
    #ifdef DREAM
      fade*=1.-.73*face;
    #endif
    c=mix(c,cloud,silhouette*fade);
    c+=vec3(1.,.884,.67)*(.35*pow(facing,42.)+.64*pow(facing,371.));
  }
  if(r.y<0.){
    #ifdef DREAM
      c=mix(c,cloudSea(r)*1.08,1.-smoothstep(-.2,.0,r.y));
    #elif defined(STRAND)
      c=mix(c,openSea(r),smoothstep(-.001,.006,-r.y));
    #else
      vec2 p=r.xz*(cameraPosition.y+10.)/max(.001,-r.y)+cameraPosition.xz;
      vec2 n=texture2D(grain,p*vec2(.023,.071)+vec2(time*.004,.0)).rg;
      vec3 deep=mix(vec3(.14,.425,.476),vec3(.048,.219,.282),smoothstep(.01,.68,-r.y));
      deep+=.088*(n.x+n.y-1.)+.148*pow(n.y,6.);
      c=mix(c,deep,smoothstep(-.001,.006,-r.y));
    #endif
  }

  gl_FragColor=vec4(c+.022*(hash21(gl_FragCoord.xy)-.5),1.);
  #endif
}
