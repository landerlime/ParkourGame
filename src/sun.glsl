uniform highp sampler3D irradiance;
uniform vec3 leftFoot, rightFoot;
uniform highp sampler2D castMap;
uniform mat4 sunView;

float sunTest(vec3 pos,vec3 N,float sky) {
  // Reuse the baked exposure when there is no camera-independent shadow map.
  if(quality<-.5)return .86*smoothstep(.12,.94,sky);
  vec3 q=(sunView*vec4(pos+N*.25,1.)).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.495)return 1.;
  float dep=q.z-.000195;
  if(quality<.5)return step(dep,texture2D(castMap,q.xy).r);
  vec2 s=q.xy*2048.-.5;
  vec2 f=fract(s),u=(floor(s)+.5)/2048.;
  vec2 dx=vec2(1./2048.,0.);
  float a=step(dep,texture2D(castMap,u).r);
  float b=step(dep,texture2D(castMap,u+dx.xy).r);
  float c=step(dep,texture2D(castMap,u+dx.yx).r);
  float d=step(dep,texture2D(castMap,u+dx.xx).r);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}

// Integrate the actual gaps in the shadow map between the lens and the
// visible point. Static, stratified noise breaks up the edges of dusty light.
vec3 shafts(vec3 ray,float dist){
  if(quality<.5 || dist<2.)return vec3(0.);
  float depth=min(dist,54.);
  vec3 origin=(sunView*vec4(cameraPosition,1.)).xyz*.5+.5;
  vec3 delta=(sunView*vec4(ray*depth,0.)).xyz*.5;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float steps=quality>1.5?14.:8.;
  float scatter=0.;
  #if defined(STRAND) || defined(SUMMER) || defined(MALL)
    // The depth texture has only level zero. Issue eight independent taps
    // and one uniform branch for the six extra taps on the highest preset.
    vec3 pos;
    #pragma unroll_loop_start
    for(int i=0;i<8;i++){
      pos=origin+((float(UNROLLED_LOOP_INDEX)+jitter)/steps)*delta;
      scatter+=step(pos.z,textureLod(castMap,pos.xy,0.).r);
    }
    #pragma unroll_loop_end
    if(steps>8.){
      #pragma unroll_loop_start
      for(int i=8;i<14;i++){
        pos=origin+((float(UNROLLED_LOOP_INDEX)+jitter)/steps)*delta;
        scatter+=step(pos.z,textureLod(castMap,pos.xy,0.).r);
      }
      #pragma unroll_loop_end
    }
  #else
    for(int i=0;i<14;i++){
      if(float(i)>=steps) break;
      float t=(float(i)+jitter)/steps;
      vec3 pos=origin+t*delta;
      scatter+=step(pos.z,texture2D(castMap,pos.xy).r);
    }
  #endif
  float forward=sat(dot(ray,directLight));
  float intensity=(.67+.92*sq(forward)+1.13*pow(forward,9.))*(1.-.85*rain);
  return vec3(1.,.898,.695)*intensity*(scatter/steps)*(.13-.13*exp(-depth*.032));
}

vec2 irradianceAt(vec3 v){
  #if defined(NAP) || defined(MALL) || defined(SUMMER) || defined(YEARS)
    vec3 q=vec3(v.x+64.,244.-v.z,v.y+16.)/vec3(352.,480.,48.);
  #elif defined(STRAND)
    vec3 q=vec3(v.x+232.,120.-v.z,v.y+16.)/vec3(352.,480.,48.);
  #else
    vec3 q=vec3(v.x+176.,40.-v.z,v.y+16.)/vec3(352.,480.,48.);
  #endif
  vec2 f=texture(irradiance,q).rg;
  return mix(f,vec2(.95,0.),smoothstep(24.,35.,v.y));
}

