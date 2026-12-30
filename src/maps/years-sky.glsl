varying vec3 skyRay;
void main(){
  if(quality<-.5){
    gl_FragColor=vec4(nearSky(normalize(skyRay)),1.);
    return;
  }
  vec3 ray=normalize(skyRay);
  float h=max(0.,ray.y);
  vec2 p=ray.xz*.124/(h+.17)+vec2(.23+time*.00072,.422);
  float f=.62*texture2D(grain,p).r+.26*texture2D(grain,p*2.55).r+.12*texture2D(grain,p*7.1).r;
  float facing=sat(dot(ray,directLight));
  #ifdef MONUMENT
    vec3 sky=mix(vec3(.687,.736,.743),mix(vec3(.355,.421,.463),vec3(.778,.81,.805),f),smoothstep(.01,.61,h));
    sky+=vec3(.105,.104,.096)*pow(facing,10.);
  #else
    #ifdef DUSK
      vec3 glow=vec3(.99,.741,.488),high=vec3(.273,.456,.64);
    #else
      vec3 glow=vec3(1.,.878,.702),high=vec3(.167,.472,.685);
    #endif
    vec3 sky=mix(glow,high,smoothstep(.03,.8,h));
    sky=mix(sky,glow*.96+.18*(f-.5),smoothstep(.436,.635,f)*.86);
    sky+=vec3(1.,.75,.4)*(.21*pow(facing,7.)+.33*pow(facing,118.)+smoothstep(.998,.9985,facing));
  #endif
  gl_FragColor=vec4(sky+.016*(hash21(gl_FragCoord.xy)-.5),1.);
}
