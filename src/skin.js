import * as THREE from 'three';

// Keep the shading in the same display space as the concrete pass. The
// underlying diffuse and normal textures are the artist's non-PBR maps.
const vertex=`
  #include <skinning_pars_vertex>
  varying vec2 st;
  varying vec3 n,t,rest,eye;
  varying float signUV;
  void main(){
    vec3 transformed=position;
    vec3 objectNormal=normal;
    #ifdef USE_TANGENT
    vec3 objectTangent=tangent.xyz;
    #endif
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    n=normalMatrix*objectNormal;
    #ifdef USE_TANGENT
    t=normalMatrix*objectTangent;
    signUV=tangent.w;
    #endif
    st=uv;
    rest=position;
    vec4 mv=modelViewMatrix*vec4(transformed,1.);
    eye=-mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`;
const fragment=`
  uniform sampler2D albedo,detail,grain;
  uniform vec3 light;
  uniform float wet;
  #ifdef TAG_RUNNER
  uniform vec3 team;
  #endif
  varying vec2 st;
  varying vec3 n,t,rest,eye;
  varying float signUV;
  void main(){
    vec3 N=normalize(n);
    vec3 V=normalize(eye);
    vec3 raw=texture2D(albedo,st).rgb;
    #ifndef COLOR_ONLY
    vec2 grainUV=vec2(rest.x-rest.z*.74,rest.y+rest.z*.53);
    vec3 fleck=texture2D(grain,grainUV*1.93).rgb;
    #endif
    #ifndef USE_TANGENT
    vec3 base=raw;
    float cloth=0.;
    #else
    vec3 T=normalize(t-N*dot(t,N));
    vec3 B=cross(N,T)*signUV;
    vec3 dn=texture2D(detail,st).xyz*2.-1.;
    vec3 base=mix(raw,vec3(dot(raw,vec3(.30,.55,.15))),.155);
    // Hem, binding and waistband are in the bind pose so they follow
    // both legs without a second skin shell or intersections at the hip.
    float seam=abs(rest.x);
    float bottom=rest.y-.792-.021*smoothstep(.045,.16,seam)+.055*rest.z;
    float top=1.017-rest.y+.065*rest.z;
    float edge=min(bottom,top);
    float aa=clamp(fwidth(edge),.00045,.012);
    float cloth=smoothstep(-aa,aa,edge);
    if(cloth>0.){
      float band=1.-smoothstep(.025,.028,top);
      float rib=sin(1510.*rest.x+rest.z*590.)*(1.-smoothstep(.0005,.003,aa));
      float line=1.-smoothstep(.0004,.0016+aa,min(abs(edge-.005),abs(top-.025)));
      float thread=texture2D(grain,grainUV*vec2(6.,.8)).g;
      float fold=.65+.35*smoothstep(.008,.072,seam+abs(rest.y-.878));
      float weave=.92+.08*thread+.052*fleck.g+.025*band*rib-.17*line;
      base=mix(base,vec3(.935,.915,.873)*weave*fold*(.63+.37*raw.g/.55),cloth);
    }
    float micro=.78-cloth*.60;
    N=normalize(N*dn.z+micro*(T*dn.x+B*dn.y));
    #endif
    vec3 L=normalize(vec3(.43,.79,.46));
    float nl=dot(N,L);
    float wrap=.66+.27*smoothstep(-.63,.68,nl)+.14*smoothstep(.15,.93,nl);
    float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float shine=pow(max(0.,dot(normalize(L+V),N)),23.+wet*18.);
    vec3 lightTint=mix(vec3(.90,.953,1.035),vec3(1.055,1.008,.944),.5+.5*nl);
    vec3 c=base*wrap*light*lightTint;
    c+=light*(shine*(.046+.08*wet)*(1.-.8*cloth)+vec3(.088,.103,.113)*rim);
    #ifndef COLOR_ONLY
    c*=.961+.046*fleck.r+.034*fleck.b;
    #endif
    #ifdef FLIGHT_SUIT
    // The wrist display and visor are emissive even in deep shade.
    vec3 emit=texture2D(detail,st).rgb;
    c=sqrt(c*c+1.7*emit*emit);
    #endif
    #ifdef TAG_RUNNER
    // The same suit and gait in both teams. Leave the joints and visor dark.
    float plate=smoothstep(.17,.28,rest.y)*(1.-smoothstep(1.46,1.52,rest.y));
    float value=dot(c,vec3(.3,.55,.15));
    c=mix(c*.84,team*(.32+value*1.19)+c*.13,plate*.91);
    c+=team*(.08+.52*rim);
    #endif
    gl_FragColor=vec4(c,1.);
  }`;

export function runnerMaterial(model,grain,light,wet){
  return new THREE.ShaderMaterial({
    defines:{USE_TANGENT:model.name==='Ch36',FLIGHT_SUIT:model.name==='Ch15',
      COLOR_ONLY:model.name==='Ch24'||model.name==='Akai'},
    uniforms:{light:{value:light},wet,grain,albedo:{value:model.diffuse},detail:{value:model.normal??model.emissive}},
    vertexShader:vertex,fragmentShader:fragment
  });
}
