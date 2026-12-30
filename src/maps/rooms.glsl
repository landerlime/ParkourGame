varying vec3 P,N;
varying vec4 V;
varying vec2 st;
uniform sampler2D baked;
#if defined(NAP) || defined(MALL) || defined(SUMMER)
uniform sampler2D signs;
#endif
#ifdef SUMMER
uniform sampler2D flatWindows,leaves,plaster,grassScan,roadScan,brickScan,pavement;
#endif

uniform float mirrorClip,passage;
#if defined(POOL) || defined(MALL) || defined(NAP)
uniform sampler2D reflection;
uniform mat4 mirrorVP;
#endif
#ifdef MALL
uniform sampler2D floorTile,plaster,apartments,shops;
#endif
#if defined(MALL) || defined(NAP)
uniform float mirrorFloor;
#endif
#ifdef NAP
uniform sampler2D grassScan,rubberScan,cementScan,patinaScan;
// World-space impacts keep their rings fixed on the paving as the camera turns.
vec2 drops(vec2 pos,float phase){
  vec2 uv=pos*2.65;
  vec2 cell=floor(uv);
  float seed=hash21(cell);
  float life=fract(time*1.18+phase+seed*12.);
  vec2 q=fract(uv)-.5+.33*(vec2(seed,hash21(cell+13.5))-.5);
  float d=length(q);
  float v=d-.32*life;
  return q/max(.01,d)*(sin(v*113.)*exp(-680.*v*v)*(1.-life)*smoothstep(.0,.12,life));
}
#endif
float joint(float p,float r){
  float a=clamp(.6*fwidth(p),.0001,.5);
  return (1.-smoothstep(r-a,r+a,abs(fract(p+.5)-.5)))*(1.-smoothstep(.24,.5,a));
}
float joint(vec2 grid,float r){return max(joint(grid.x,r),joint(grid.y,r));}
float fleck(vec2 p){return texture2D(grain,p).g-.5;}
float grainy(vec2 p){return texture2D(grain,p).b-.5;}
float flecks(vec2 p){return .15*fleck(p*.457)+.18*grainy(p*.8)+.13*fleck(p*.036);}
vec3 indoor(vec3 albedo,vec3 n,vec3 ray,vec2 uv,int k,vec2 light,float dist){
  vec3 c=albedo;
  float shine=0.;
  float grit=flecks(uv);
  float wear=texture2D(grain,uv*.026).r-.5;
  if(k==1){
    // Printed paired fronds and alternate columns on discoloured paper.
    vec2 grid=uv/vec2(.15,.228);
    grid.y+=.5*mod(floor(grid.x),2.);
    vec2 p=fract(grid)-.5;
    float x=abs(p.x);
    float leaf=abs(p.y+.214-.89*x);
    float tip=abs(p.y-.003-.96*x);
    float wide=1.-smoothstep(.16,.43,x);
    float motif=wide*(1.-smoothstep(.032,.124,min(leaf,tip)));
    motif+=.42*(1.-smoothstep(.018,.075,x))*smoothstep(.0,.17,.14-p.y);
    motif=mix(motif,.19,smoothstep(.13,.78,max(fwidth(uv.x),fwidth(uv.y))/.15));
    float stain=texture2D(grain,uv*vec2(.17,.009)).r;
    c*=.944-.195*motif+.071*wear+grit*.45+.119*(stain-.46)-.04*joint(uv.x/.6,.003);
    float h=P.y;
    if(P.x>82.99&&P.x<109.01&&P.z>-8.)h-=2.8;
    if(h>=0.&&h<.126)c*=.49+.26*smoothstep(.093,.12,h);
  }else if(k==2){
    vec2 rough=texture2D(grain,uv*.181).rg;
    float traffic=texture2D(grain,uv*vec2(.012,.028)).r;
    c*=.9+grit*1.48+.22*rough.x+.15*(rough.y-.48)+.124*wear-.143*traffic;
    c*=1.-.039*joint(uv/1.2,.003);
  }else if(k==3){
    vec2 grid=uv/.6+.5;
    #ifdef LOOP
      grid=uv/1.2;
      c*=vec3(.72,.817,.787);
    #endif
    c*=.964+.056*hash21(floor(grid))+grit*.73;
    c*=1.-.4*joint(grid,.013)-.13*joint(grid+.018,.006);
  }else if(k==4||k==6||k==5){
    float seam=k==4?joint(uv/vec2(.64,.34),.01):joint(uv.y*9.,.041);
    c*=.97-seam*.38+grit*.76;
    if(k==4&&abs(n.y)<.01){
      vec2 p=abs(fract(uv/vec2(.64,.34))-.5);
      c*=1.-.49*(1.-smoothstep(.04,.08,p.y))*step(p.x,.22);
    }
  }else if(k==7){
    float polished=texture2D(grain,uv*.026).r;
    c*=.93+grit*1.27+polished*.13-.32*joint(uv/.76,.004);
    vec3 r=reflect(ray,n);
    if(r.y>.04){
      vec2 u=P.xz+r.xz*(6.28-P.y)/r.y;
      float across=min(abs(u.x),abs(u.x-64.));
      float along=abs(abs(u.y)-32.);
      float band=across<along?across:along;
      float zone=across<along?u.y:u.x;
      float center=abs(fract(zone/8.)-.5);
      shine=(.18+.42*polished)*exp(-band*band*.85)*(1.-smoothstep(.17,.44,center));
      shine*=.45+.55*pow(1.-r.y,2.);
    }
  }else if(k==8){
    float panel=joint(uv.x/1.2,.003);
    float dado=step(uv.y,1.28);
    c*=1.-.16*panel+grit*.58+.14*wear;
    c*=mix(vec3(1.),vec3(.54,.64,.624),dado);
    c*=1.-.5*joint(uv.y/1.28,.014)*step(uv.y,1.4);
    c*=1.-.28*step(uv.y,.12);
    if(uv.y>1.38&&uv.y<1.425)c*=.38;
  }else if(k==9){
    // A second run of windows is set well behind the glazed shaft wall.
    // The apparent depth follows the eye as the player rounds a corner.
    float q=abs(n.x)>.5?ray.z:ray.x;
    vec2 pane=uv/vec2(3.1,6.4);
    float frame=max(joint(pane.x,.014),joint(pane.y,.09));
    frame=max(frame,.8*joint(pane.x*3.,.015));
    vec2 farUV=(uv+vec2(q,ray.y)*13./max(.06,abs(dot(n,ray))))/vec2(3.7,4.4);
    vec2 opening=abs(fract(farUV)-.5);
    float lightOn=step(.81,hash21(floor(farUV)));
    float win=1.-smoothstep(.267,.31,max(opening.x,opening.y));
    vec3 distanceWall=vec3(.075,.132,.146)+(.09+lightOn*.47)*vec3(.95,.83,.62)*win;
    distanceWall*=.56+.44*smoothstep(-6.,6.,farUV.y);
    float fresnel=pow(1.-sat(abs(dot(n,ray))),3.);
    c=mix(distanceWall+vec3(.196,.29,.28)*fresnel,vec3(.19,.21,.19),frame);
    return c*(.65+.67*light.g);
  }else if(k==24){
    c*=.95+.3*fleck(uv*vec2(.33,.018))+.26*grainy(uv*.166);
  }else c*=.98+grit*.55;
  #ifdef BACKROOMS
    float lamps=light.g;
    float lum=.46+1.03*lamps+.07*n.y+.033*n.x+.029*n.z;
    float mottling=texture2D(grain,P.xz*.016).r;
    vec3 col=c*(lum*(.94+mottling*.14))*vec3(1.016,.991,.875);
    col+=vec3(.25,.186,.077)*pow(sat(lamps),2.);
    col*=.965+.034*light.r;
  #else
    float lamps=light.g;
    float lum=.258+.98*lamps+.096*n.y-.024*n.z;
    vec3 col=c*lum*vec3(.87,1.012,1.03);
    float edge=min(min(abs(P.x+7.2),abs(P.x-71.2)),abs(abs(P.z)-39.2));
    col+=vec3(.295,.136,.042)*exp(-edge*.57)*(.17+lamps);
    col+=vec3(.42,.57,.55)*shine*(.55+.45*light.r);
    col*=.964+.035*sin(P.z*.118+P.x*.175+passage*1.75);
  #endif
  return col*light.r;
}
vec3 finishPrint(vec3 c){
  c=max(c,vec3(.006));
  c-=.58*max(c-.867,vec3(0.));
  c+=.013*(1.-smoothstep(vec3(.02),vec3(.242),c));
  float grain=hash21(gl_FragCoord.xy+mod(floor(time*7.),163.)*2.65);
  #ifdef SUMMER
    float value=dot(c,vec3(.25,.64,.11));
    c=mix(vec3(value),c,.91);
    return c*1.017+vec3(.027,.043,.039)*(1.-smoothstep(.1,.6,value))+.019*(grain-.5);
  #endif
  #ifdef NAP
    float value=dot(c,vec3(.25,.65,.10));
    c=mix(vec3(value),c,.86);
    c=c*1.108+vec3(.015,.029,.04)*(1.-smoothstep(.09,.52,value))-.052;
    return c+.015*(grain-.5);
  #else
    return c+.031*(grain-.5);
  #endif
}
void main(){
  if(P.y<mirrorClip)discard;
  vec3 n=normalize(N),an=abs(n),delta=P-cameraPosition;
  float dist=length(delta);
  vec3 ray=delta/max(.001,dist);
  vec2 uv=an.y>.67?P.xz:vec2(an.x>.65?P.z:P.x,P.y);
  int k=int(floor(V.a+.1));
  vec3 c=V.rgb;
  vec2 light=k<20||k==29||k>=50?texture2D(baked,st).rg:vec2(.94,.433);
  if(k==21||k==22||k==23||k==19){
    if(k==22)c*=1.27-.179*joint(uv*67.,.13);
    if(k==23)c*=1.36-.24*smoothstep(.31,.54,length(st-.5));
    gl_FragColor=vec4(nearFade(c,ray,dist),1.);return;
  }
  // OUTDOORS
  // SUMMER
  #if defined(BACKROOMS) || defined(LOOP)
    c=indoor(c,n,ray,uv,k,light,dist);
    #ifdef BACKROOMS
      c=mix(c,vec3(.515,.424,.234),1.-exp(-dist*.0063));
    #else
      c=mix(c,vec3(.148,.21,.213),1.-exp(-dist*.0092));
    #endif
  #endif
  if(n.y>.5&&dist<4.){
    vec3 a=P-leftFoot,b=P-rightFoot;
    float nearFoot=min(dot(a,a),dot(b,b));
    c*=1.-.21*exp(-nearFoot*45.)-.35*exp(-nearFoot*154.);
  }
  gl_FragColor=vec4(nearFade(finishPrint(c),ray,dist),1.);
}
