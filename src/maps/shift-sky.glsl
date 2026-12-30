varying vec3 skyRay;
void main(){
  if(quality<-.5){
    gl_FragColor=vec4(nearSky(normalize(skyRay)),1.);
    return;
  }
  vec3 ray=normalize(skyRay);
  vec2 p=ray.xz*.095/(max(.0,ray.y)+.12)+vec2(.26+time*.00041,.422);
  float f=.62*texture2D(grain,p).r+.26*texture2D(grain,p*2.55).r+.12*texture2D(grain,p*7.1).r;
  vec3 sky=mix(vec3(.235,.313,.455),vec3(.028,.059,.154),smoothstep(-.05,.5,ray.y));
  sky+=.093*(f-.5)+vec3(.092,.037,.008)*exp(-abs(ray.y)*11.);
  gl_FragColor=vec4(sky+.016*(hash21(gl_FragCoord.xy)-.5),1.);
}
