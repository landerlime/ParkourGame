// Recessed window bands on the occupied storeys. Their reveals have depth
// at grazing angles, but never stand proud of a runnable facade.
vec3 bays(vec3 albedo,vec2 uv,vec3 normal,vec3 ray,float dist){
  vec2 id=floor(st),local=fract(st)-.5;
  float face=dot(P,normal);
  float theme=hash21(vec2(face,normal.z+2.45));
  float row=hash21(vec2(id.y,face));
  float column=hash21(vec2(id.x,face));
  float activeBay=step(.228,row)*step(.14,column)*step(.22,theme);
  float centre=P.y-local.y*3.75;
  activeBay*=smoothstep(11.,13.3,abs(centre));
  vec2 halfs=theme<.5?vec2(.438,.108):vec2(.224,.181);
  float aa=clamp((fwidth(st.x)+fwidth(st.y))*.46,.003,.28);
  float cut=max(abs(local.x)-halfs.x,abs(local.y)-halfs.y);
  float windowMask=activeBay*(1.-smoothstep(-aa,aa,cut));
  vec2 along=vec2(abs(normal.x)>.5?ray.z:ray.x,ray.y);
  vec2 inner=local+along/max(.02,dot(-ray,normal))*vec2(abs(normal.x)>.5?-.112:.112,.064);
  vec2 edge=abs(inner)-halfs;
  float wall=smoothstep(-aa,.009+aa,max(edge.x,edge.y));
  float seed=hash21(id+vec2(3.53,12.1)+face);
  float lit=step(.969,seed);
  vec3 dark=vec3(.035,.049,.05)*(1.-local.y);
  vec3 pane=mix(dark,vec3(.99,.752,.467)*(.73+.32*local.y),lit);
  float divider=joint(inner.x*(theme<.5?3.:1.),.015);
  pane*=1.-.62*divider-.18*joint(inner.y+.056,.009);
  float drips=texture2D(grain,uv*vec2(.14,.011)).g;
  float below=(1.-smoothstep(halfs.x-.009,halfs.x+.027,abs(local.x)))*
    smoothstep(-.62,-halfs.y,local.y)*step(local.y,-halfs.y);
  albedo*=1.-.32*below*activeBay*smoothstep(.29,.781,drips);
  albedo*=1.-.1*joint(st.y+.393,.007);
  float tint=smoothstep(.01,.118,cut);
  albedo*=1.-(1.-tint)*(.24-local.y*.29)*activeBay;
  vec3 opening=mix(pane,albedo*(.29-.31*local.y+.08*row),wall);
  float seam=max(0.,1.-abs(cut-.035)/.018)*activeBay;
  return mix(albedo*(1.-.32*seam),opening,windowMask);
}

vec3 concreteLight(vec2 uv,vec3 ray,float dist,vec3 albedo,vec3 n,float kind){
  float incidence=max(0.,dot(directLight,n));
  vec2 l=irradianceAt(P+n*.85);
  vec2 wrap=irradianceAt(P+n*1.82);
  float openAir=clamp(.61*l.x+.39*wrap.x,.0,1.);
  float ao=.73+.27*smoothstep(.015,.78,l.x+.75*l.y);
  float sun=incidence>.01?sunTest(P,n,openAir):0.;
  float key=incidence*sun*(1.-rain*.82);
  float indoor=smoothstep(.045,.57,openAir);
  float sky=.32+.64*sqrt(openAir)+.08*n.x+.17*n.y;
  vec3 shadow=mix(vec3(.39,.446,.443),vec3(.558,.669,.689),indoor);
  vec3 bounce=vec3(.997,.687,.381)*(l.y*.818+wrap.y*.24);
  vec3 warm=vec3(.667,.569,.45)*key;
  vec3 radiance=ao*(sky*shadow+bounce)+warm;
  vec3 surface;
  if(n.y>.65){
    vec3 grit=texture2D(grain,uv*.27).rgb;
    vec2 rough=texture2D(grain,uv*.076+grit.g*.018).rg;
    vec2 pore=texture2D(grain,uv*1.19).gb;
    vec2 panel=(uv+vec2(.71,1.5))/vec2(2.94,4.43);
    vec2 wear=texture2D(grain,mat2(.047,.013,-.013,.047)*uv+rough*.019).rg;
    float groove=max(joint(panel.x,.0025),joint(panel.y,.0019));
    float lip=max(joint(panel.x+.0038,.0024),joint(panel.y+.0028,.0018));
    float mult=.868+.119*hash21(floor(panel))+.085*(grit.r-.5)+.108*(grit.g-.5)+.153*(rough.r-.5)
      +.18*(rough.g-.5)+.268*(pore.x-.5)+.215*(pore.y-.5);
    float stain=smoothstep(.46,.76,wear.x*.64+rough.g*.36);
    float seal=smoothstep(.28,.85,wear.g)*(.44+.56*stain);
    mult*=.98-.11*stain-.093*seal;
    float bevel=max(joint(panel.x,.021),joint(panel.y,.016));
    float chipped=bevel*smoothstep(.54,.72,pore.r*.36+grit.g*.64);
    surface=albedo*mult*radiance*(1.-groove*.58+.18*lip-.18*chipped);
    // Thin patches of condensation pick up the sky and ceiling light.
    float glancing=pow(sat(1.+dot(ray,n)),3.);
    float damp=smoothstep(.426,.68,rough.r*.84+grit.g*.092+wear.g*.12+rain*.16);
    float spec=pow(sat(dot(reflect(ray,n),directLight)),24.)*sun;
    surface+=glancing*(.035+.23*damp)*(vec3(.74,.807,.811)*openAir+bounce*.73);
    surface+=spec*(.056+.203*damp)*vec3(1.,.879,.7);
    if(quality>.5&&rain>.04){
      vec3 r=reflect(ray,n);
      r.xz+=(grit.rg-.5)*.13;
      vec2 nearAir=irradianceAt(P+r*4.+n*.31);
      vec2 farAir=irradianceAt(P+r*10.+n*.31);
      vec2 light=(nearAir+farAir)*.5;
      vec3 mirror=vec3(.48,.577,.571)*light.r+vec3(.75,.565,.311)*light.g;
      surface=mix(surface,mirror,rain*damp*(.106+.47*glancing));
    }
    if(dist<2.6&&leftFoot.y>-100.){
      vec3 a=P-leftFoot,b=P-rightFoot;
      float dd=min(dot(a,a),dot(b,b));
      surface*=1.-.27*exp(-dd*52.)-.29*exp(-dd*195.);
    }
  }else{
    float streak=texture2D(grain,uv*vec2(.347,.022)).r;
    vec2 grit=texture2D(grain,uv*.75).gb;
    float flake=smoothstep(.25,.702,texture2D(grain,uv*vec2(.019,.053)).g);
    float m=.9+.144*flake+.098*(streak-.5)+.16*(grit.x+grit.y-1.);
    surface=slab(uv,kind,albedo,dist)*m*radiance;
    if(kind>12.5&&abs(n.y)<.15)
      surface=bays(surface,uv,n,ray,dist);
  }
  // Gently roll the highlights into ivory. Retain detail on deep reveals.
  return max(vec3(.029,.04,.042),surface-.44*max(vec3(0.),surface-.767));
}
