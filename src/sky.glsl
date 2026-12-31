varying vec3 skyRay;
void main(){
    vec3 ray=normalize(skyRay);
    if(quality<-.5){
        gl_FragColor=vec4(nearSky(ray),1.);
        return;
    }
    float y=max(0.,ray.y);
    float facing=sat(dot(ray,sunDir));
    float edge=pow(facing,5.);
    float opening=edge*(1.-rain*.94);
    vec2 drift=vec2(time*.00101,time*.00023);
    vec2 uv=ray.xz/(.214+y)*vec2(.137,.169);
    vec2 a=texture2D(grain,uv+drift).rg;
    vec2 b=texture2D(grain,uv*2.5+drift*1.8+a*.091+.23).rg;
    vec2 wisp=texture2D(grain,uv*vec2(1.7,5.82)+drift*2.32+b*.035).rg;
    float cloud=.52*a.r+.23*b.r+.088*b.g+.09*a.g+.072*wisp.r;
    float mass=smoothstep(.33,.824,cloud+rain*.148);
    vec3 ambient=horizon(ray);
    vec3 blue=mix(vec3(.431,.506,.509),vec3(.174,.225,.24),smoothstep(.14,.87,y)+.12*rain);
    vec3 diffuse=mix(blue,vec3(.855,.818,.715),opening);
    vec3 sheet=mix(vec3(.396,.482,.482),vec3(.152,.182,.187),sat(y+mass*.34));
    sheet=mix(sheet,vec3(.69,.65,.546),opening*.75);
    vec3 sky=mix(diffuse,sheet,mass*.84);
    sky+=(wisp.r-.5)*.046+(wisp.g-.5)*.024;
    float light=pow(facing,23.)*.185+pow(facing,179.)*.166;
    sky+=vec3(1.,.955,.84)*(1.-.66*mass)*light*(1.-rain*.94);
    sky=mix(ambient,sky,smoothstep(.0,.32,y));
    // Earthshine and the worn, pale edge of an old moon.
    vec3 moon=normalize(vec3(.361,.485,-1.));
    float r=distance(ray,moon);
    float shadow=distance(ray,normalize(moon+vec3(.012,.009,0.)));
    float disc=1.-smoothstep(.045,.0467,r);
    float lit=disc*smoothstep(.045,.047,shadow);
    float veil=(1.-.74*rain)*(1.-mass*.54);
    sky+=vec3(.908,.861,.724)*(lit*.69+.14*exp(-19.*r)+disc*.026)*veil;
    if(ray.y<0.)sky=mix(sky,cloudSea(ray),1.-smoothstep(-.215,0.,ray.y));
    gl_FragColor=vec4(printTone(sky),1.);
}
