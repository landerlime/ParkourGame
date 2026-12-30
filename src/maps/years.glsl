varying vec3 P,N;
varying vec4 V;
varying vec2 st;
uniform sampler2D signs,baked,cementScan,patinaScan,grassScan;
uniform float mirrorClip;
#ifdef MONUMENT
uniform sampler2D leaves;
uniform float mirrorFloor;
uniform mat4 mirrorVP;
uniform sampler2D reflection;
vec2 rainRing(vec2 p){
  vec2 id=floor(p),q=fract(p)-.5;
  float seed=hash21(id);
  float t=fract(time*1.63+5.*seed);
  q+=vec2(seed-.5,hash21(id+5.)-.5)*.28;
  float r=length(q),d=r-.355*t;
  return q/max(.025,r)*(sin(d*85.)*exp(-450.*d*d)*(1.-t));
}
#endif
float line(float x,float w){
  float a=clamp(fwidth(x)*.55,.0003,.5);
  return (1.-smoothstep(w-a,w+a,abs(fract(x+.5)-.5)))*(1.-smoothstep(.22,.5,a));
}
void main(){
  if(P.y<mirrorClip)discard;
  vec3 n=normalize(N),delta=P-cameraPosition;
  float dist=length(delta);
  vec3 ray=delta/max(.001,dist),ref=reflect(ray,n);
  vec2 uv=abs(n.y)>.68?P.xz:vec2(abs(n.x)>.65?P.z:P.x,P.y);
  float fresnel=pow(1.-sat(-dot(n,ray)),3.);
  int k=int(V.a+.1);
  vec3 c=V.rgb;
  vec2 light=k>=90?texture2D(baked,st).rg:vec2(1.,.0);
  vec3 noise=texture2D(grain,uv*.127).rgb-.5;
  float grainy=noise.g*.18+noise.b*.12;
  float tone=texture2D(grain,uv*.027).r;
  float sky=irradianceAt(P+n*.8).r;
  float shadow=sunTest(P,n,sky),diffuse=shadow*sat(dot(directLight,n));
  float spec=pow(sat(dot(ref,directLight)),56.)*shadow;
  float wet=0.;
  #ifdef MONUMENT
  if(k==75){
    vec4 sampleLeaf=texture2D(leaves,st);
    if(sampleLeaf.a<.39)discard;
    c*=.18+.94*sampleLeaf.g;
  }else
  #endif
  if(k==41){
    float ink=texture2D(signs,st).r;
    if(ink<.37)discard;
  }else if(k==90||k==91||k==92||k==38){
    vec3 scan=texture2D(cementScan,uv/4.65).rgb;
    float age=texture2D(patinaScan,uv/6.).r;
    c*=.64+.41*scan.r+.22*age+grainy;
    if(k==90){
      vec2 grid=uv/vec2(1.35,.71);
      grid.x+=mod(floor(grid.y),2.)*.5;
      c*=.92+.13*hash21(floor(grid))-.43*max(line(grid.x,.006),line(grid.y,.011));
    }
    if(k==92)c+=.07*sat(ref.y+.4)+.044*noise.b;
    wet=n.y>.9?smoothstep(.18,.68,tone+.22*noise.r):0.;
  }else if(k==93){
    float clod=texture2D(grain,uv*.45).g;
    c*=.62+.48*tone+grainy*1.78+.37*clod;
    if(abs(n.y)<.45)c*=.7+.12*sin(P.y*14.+tone*5.+noise.g)+.21*noise.r;
  }else if(k==94){
    c*=.59+texture2D(grassScan,uv/2.4).g*.96+.28*tone;
  }else if(k==95){
    vec2 swell=texture2D(grain,P.xz*vec2(.05,.26)+vec2(time*.005,time*.013)).rg;
    c+=.115*(swell.x+swell.y-1.);
    #ifdef DUSK
      c=mix(c,vec3(1.,.686,.381),fresnel*.73);
      float path=dot(normalize(ray.xz),normalize(directLight.xz));
      c+=vec3(1.,.715,.45)*smoothstep(.986,1.,path)*smoothstep(.37,.68,swell.g);
    #endif
    wet=.94;
  }else if(k==97||k==37){
    c=mix(c,vec3(.73,.821,.83),.12+.25*fresnel+.22*ref.y);
    if(k==97)c*=1.-.55*max(line(uv.x/2.1,.017),line(uv.y/1.55,.023));
  }else if(k==98){
    c*=.97-.14*line(uv.y*6.,.061)+grainy;
  }else if(k==99){
    c*=.96-.29*max(line(uv.x/1.01,.018),line(uv.y/.54,.021))+grainy;
  }else if(k==106){
    c*=.86+texture2D(grain,uv*vec2(.035,.48)).r*.28-.32*line(uv.y*4.,.03);
  }else if(k==46){
    #ifndef MONUMENT
    if(st.x>.61&&texture2D(grain,uv*.36).g<st.x-.42)discard;
    #endif
    c*=.84+.24*noise.r+.44*noise.g+.31*tone;
  }else if(k!=41)c*=.93+grainy+.1*tone;
  #ifdef MONUMENT
    vec3 fog=vec3(.687,.736,.743);
    float mist=.019+(.009+.009*texture2D(grain,P.xz*.006+time*.0012).r)*(1.-smoothstep(3.,13.,P.y));
    c*=vec3(.75,.817,.857)*(.72+.27*n.y+.126*n.x-.073*n.z+.235*sky+.115*diffuse);
    if(k==93){
      c*=.45+.47*smoothstep(3.52,6.,P.y);
      if(n.y>.95&&P.y>5.9){
        float turf=smoothstep(1.42,2.94,abs(P.x)+tone*.95+noise.g+max(.0,-P.z-145.)*.63);
        c=mix(c,vec3(.214,.276,.182)*(.51+texture2D(grassScan,uv/1.94).g),turf);
      }
    }
    if(wet>.0){
      vec2 ring=rainRing(P.xz*1.9);
      vec3 skyColor=vec3(.652,.697,.705);
      if(quality>.5&&abs(P.y-mirrorFloor)<.055&&mirrorClip< -100.){
        vec4 q=mirrorVP*vec4(P,1.);
        vec2 p=q.xy/q.w*.5+.5+.024*ring+.007*noise.rg;
        float inFrame=smoothstep(.0,.11,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
        skyColor=mix(skyColor,texture2D(reflection,p).rgb,inFrame);
      }
      c=mix(c*.84,skyColor,(.11+fresnel*.5)*wet)+.102*ring.x*wet;
    }
  #else
    #ifdef DUSK
      vec3 fog=vec3(.99,.741,.488);
      float mist=.009;
      if(k==46)c*=vec3(1.56,1.,.68);
    #else
      vec3 fog=vec3(1.,.878,.702);
      float mist=.0079;
    #endif
    if(k!=95){
      c*=vec3(.557,.624,.721)*(.68+.27*sky+.18*n.y+.08*n.x)+vec3(.982,.683,.378)*diffuse;
      c+=vec3(.83,.648,.447)*spec*((k==36||k==97||k==37)?.52:.11);
      c+=shafts(ray,dist)*.39;
    }
  #endif
  c*=light.r;
  if(k==40||k==42||k==43)c=V.rgb*1.14;
  if(k==41)c=V.rgb*(.79+.28*sky);
  if(dist<4.&&n.y>.5){
    vec3 a=P-leftFoot,b=P-rightFoot;
    c*=1.-.48*exp(-64.*min(dot(a,a),dot(b,b)));
  }
  c=mix(c,fog,1.-exp(-max(.0,dist-2.6)*mist));
  gl_FragColor=vec4(nearFade(c,ray,dist)+.016*(hash21(gl_FragCoord.xy)-.5),1.);
}
