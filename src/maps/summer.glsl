#ifdef SUMMER
  // Warm white light, chalky lime, slightly cool indirect light under the
  // trees. The course surfaces have a separate baked contact atlas.
  if((k==40||k==41)&&texture2D(signs,st).r<.37)discard;
  vec3 sun=normalize(directLight),ref=reflect(ray,n);
  float sky=irradianceAt(P+n*.83).x;
  float m=texture2D(grain,uv*.026).r-.5;
  float dust=flecks(uv);
  float rainmark=texture2D(grain,uv*vec2(.148,.011)).r-.49;
  float shine=.01;
  float ao=(k>=82||k==11||k==12)?light.x:.98;
  float scatter=0.;
  if(k==70||k==71||k==82||k==83){
    vec3 wall=texture2D(plaster,uv*.245).rgb;
    float patina=wall.g-.64;
    c*=.987+patina*1.56+.18*dust+.28*rainmark+.091*m;
    if(k==71||k==83){
      vec2 tile=uv*vec2(5.,9.);
      c*=1.-.19*joint(tile,.026)+.027*hash21(floor(tile));
      shine=.14;
    }
    if(k==82&&an.y<.4){
      float bottom=P.y-(P.y>5.45&&P.x>89.&&P.z<122.?7.:0.);
      float edge=bottom+patina*.09;
      float worn=smoothstep(.62,.72,wall.g+.05*dust);
      vec3 paint=vec3(.359,.594,.529)*(.91+.3*patina+.24*rainmark);
      if(edge<1.28)c=mix(paint,c,.12*worn);
      if(edge>1.225&&edge<1.28)c*=.66;
      if(edge<.135)c*=.51;
      if(bottom<.14&&P.y<-.05)c*=.72;
    }
  }else if(k==73){
    c*=texture2D(flatWindows,st).rgb;
    c+=vec3(.072,.106,.125)*smoothstep(-.21,.6,ref.y)*(.9+.17*m);
    shine=.14;
  }else if(k==74){
    c*=.7+.64*texture2D(grain,st*vec2(1.45,.18)).r+.82*dust;
  }else if(k==75){
    // Prune the part of the canopy inside the covered passage.
    if(P.z>92.&&P.z<124.&&P.x> -3.17&&P.x<5.7&&P.y<5.98)discard;
    vec4 leavesTex=texture2D(leaves,st);
    if(leavesTex.a*smoothstep(.02,.16,abs(dot(n,ray)))<.38)discard;
    c*=leavesTex.rgb;
    scatter=.15;
  }else if(k==85||k==86){
    vec2 pos=uv*.205;
    vec3 road=texture2D(roadScan,pos).rgb;
    float wear=texture2D(pavement,uv*.254).g-.42;
    if(k==85){
      vec2 slab=uv/vec2(1.92,2.76);
      c*=.972+wear*2.6+.51*dust+.15*m+.085*(hash21(floor(slab))-.5);
      c*=1.-.34*joint(slab,.003)-.083*joint(slab-.004,.01);
      shine=.1;
    }else{
      float grit=mix(road.g,texture2D(roadScan,pos.yx*.69+vec2(.1,.6)).r,.36);
      float mottling=texture2D(grain,uv*.012).g;
      c*=.906+wear*2.24+(grit-.354)*1.56+.225*m+.175*(mottling-.5);
      shine=.04;
    }
  }else if(k==87){
    vec3 brick=texture2D(brickScan,uv*.435).rgb;
    c=mix(brick*vec3(1.03,.79,.68),c,.23)*(.96+.15*m+.19*rainmark);
  }else if(k==88||k==89){
    float u=uv.y;
    c*=.89+.19*rainmark+.061*sin(62.*u)-.24*joint(u*10.,.044)+.37*dust;
    shine=.17;
  }else if(k==11){
    vec3 lawn=texture2D(grassScan,uv*.22).rgb;
    c=mix(lawn*vec3(.87,1.03,.66),vec3(.4,.54,.18),.25)*(.88+.22*m);
  }else if(k==37){
    c*=.68+.35*rainmark;
    c+=vec3(.105,.154,.174)*smoothstep(-.4,.66,ref.y);
    shine=.4;
  }else{
    c*=.982+.49*dust+.16*rainmark;
    if(k==35||k==72||k==84){
      float chips=texture2D(plaster,uv*.338).r;
      c*=.995+(.47+.64*step(.6,an.y))*(chips-.67);
      c=mix(c,vec3(.65,.57,.419),.42*(1.-smoothstep(.37,.55,chips+.28*dust)));
    }
    if(k==84||k==36||k==72)shine=.153;
    if(k==77)c*=.87+.13*smoothstep(.2,.61,texture2D(grain,uv*.29).g);
  }

  float lit=sunTest(P,n,sky);
  float sunSide=max(0.,dot(n,sun));
  vec3 bounce=mix(vec3(.236,.298,.298),vec3(.564,.641,.667),sky)*(.91+.092*n.y);
  vec3 direct=vec3(.817,.695,.479)*sunSide;
  if(k==75){
    // Sun passing through the leaves brightens their yellow edges.
    float trans=pow(sat(dot(ray,sun)),3.);
    bounce=vec3(.63,.698,.561)*(.7+.33*sky);
    direct=vec3(.7,.61,.311)+vec3(.38,.23,.019)*trans;
    c*=1.+.12*sin(P.y*.79+P.z*.85);
  }
  vec3 bulb=k>=82?vec3(.73,.471,.17)*light.y:vec3(0.);
  c*=ao*bounce+direct*(lit+scatter)+bulb;
  if(k==40)c=V.rgb*.96;
  if(k==44)c=mix(c,V.rgb,.69);
  if(k==47)c=mix(c,V.rgb,.43+.31*sin(time*3.8+P.x*.6));
  if(k==78){
    c=mix(c,V.rgb,.88);
    c+=vec3(.323,.275,.137)*pow(.5+.5*sin(time*4.-length(st)*3.),6.);
  }
  if(k==42)c=vec3(1.45,1.21,.76);
  float glancing=pow(1.-sat(-dot(n,ray)),4.);
  c+=shine*(vec3(.72,.863,.893)*glancing*sky+
    vec3(1.,.93,.69)*lit*pow(sat(dot(ref,sun)),33.));
  float veil=1.-exp(-.0083*max(0.,dist-5.));
  c=mix(c,mix(vec3(.839,.855,.772),vec3(1.,.972,.823),sat(dot(ray,sun))),veil);
  c+=shafts(ray,dist)*1.22+vec3(.052,.038,.011)*pow(sat(dot(ray,sun)),6.);
#endif
