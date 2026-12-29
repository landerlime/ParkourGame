uniform sampler2D grain,cementScan,patinaScan;
uniform float clock;
varying vec3 P,N;
varying vec2 slab;

void main(){
  vec3 ray=normalize(P-cameraPosition);
  vec2 point=ray.xy/(-ray.z);
  // Three broad banks sliding at different speeds. Sample along the
  // same ray on the stone and in the void so no base can show through.
  vec2 wind=vec2(clock*.007,clock*.001);
  vec2 cloud=texture2D(grain,point*vec2(.33,.52)+.56+wind).rg-.5;
  vec2 drift=texture2D(grain,point*vec2(.65,2.05)+cloud.x*.06-wind*1.54).rg-.5;
  float wisp=texture2D(grain,point*vec2(1.58,4.3)+drift.x*.11+wind*2.18).r-.5;
  float billow=.68*cloud.r+.25*drift.r+.09*wisp;
  float light=exp(-1.7*dot(point-vec2(.32,.22),point-vec2(.32,.22)));
  vec3 mist=vec3(.637,.708,.748)+vec3(.31,.26,.203)*light;
  mist+=.185*billow+.021*cloud.g+.007*drift.g;
  mist-=.10*smoothstep(.28,.93,abs(ray.y));
  vec3 col=mist;
  if(slab.y>.5){
    vec3 n=normalize(gl_FrontFacing?N:-N);
    vec2 uv=vec2(P.x+.61*P.z,P.y);
    float granite=texture2D(cementScan,uv*.35).r;
    float weather=texture2D(patinaScan,uv*.18).r;
    vec2 mineral=texture2D(grain,uv*.4).rg-.5;
    float grainTone=granite*.17+weather*.055+.022*mineral.x+.031*mineral.y;
    float diffuse=max(0.,dot(n,vec3(.68,.73,-.077)));
    float edge=pow(1.-clamp(dot(n,-ray),0.,1.),3.);
    vec3 stone=vec3(.017,.029,.037)+vec3(.91,.964,1.)*
      (slab.x*(grainTone+.11*diffuse)+diffuse*.12+edge*.12);
    float distanceFog=max(0.,-P.z-5.7);
    float visibility=exp(-.085*distanceFog-.0049*distanceFog*distanceFog);
    float y=P.y+1.16*billow+.52*drift.x+.32*wisp;
    float bank=smoothstep(-1.62,.82,y);
    col=mix(mist,stone,bank*visibility);
  }
  col+=.017*(texture2D(grain,gl_FragCoord.xy/512.).b-.5);
  gl_FragColor=vec4(col,1.);
}
