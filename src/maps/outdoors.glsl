#if defined(POOL) || defined(DREAM)
  vec3 sun=normalize(directLight);
  vec3 r=reflect(ray,n);
  float fre=pow(1.-sat(-dot(ray,n)),4.);
  float shine=pow(sat(dot(sun,r)),62.);
  float sky=irradianceAt(P+n*.92).x;
  float sunLit=max(0.,dot(sun,n))*sunTest(P,n,sky);
  float dirt=flecks(uv);
  float macro=texture2D(grain,uv*.029).r;
  #ifdef POOL
    #ifdef RACE
      float waterline=-2.35;
    #else
      float waterline=P.z< -222.?2.22:-.14;
    #endif
    vec2 grid=uv/.4;
    float seams=joint(grid,.008);
    float bevel=joint(grid+.014,.01);
    float glaze=hash21(floor(grid));
    float gloss=.82+.11*glaze+.07*macro+.43*dirt;
    vec3 material=c*(gloss-.38*seams-.08*bevel+.061*joint(grid-.015,.009));
    #ifdef RACE
      if(an.y<.5){
        // Cracked and re-glazed pool courses. The border follows the actual
        // water level, including inside the recessed bays of the court.
        float row=floor(P.y/.4);
        float border=(row== -2.||row==10.||row==38.)?1.:0.;
        float damp=1.-smoothstep(-2.3,-.25,P.y+.35*macro+.22*glaze);
        float trail=(texture2D(grain,uv*vec2(.082,.008)).r-.5);
        material*=1.+.095*trail;
        material*=mix(vec3(1.),vec3(.61,.845,.84),damp);
        material*=mix(vec3(1.),vec3(.39,.68,.69),border*.77);
      }
    #endif
    vec3 indirect=vec3(.535,.573,.568)*(.94+.22*sky+.21*n.y+.082*n.x-.068*n.z);
    vec3 sunBeam=vec3(.91,.836,.693)*sunLit;
    #ifdef STRAND
      // Untiled canvas, timber and glossy vinyl. Use the primitive's own
      // UVs so the welded panels follow the tilted pole of each ball.
      if(k==32){
        material=V.rgb*(.97+.36*dirt+.06*macro);
        shine*=.08;
      }else if(k==33||k==34){
        vec3 cream=vec3(.98,.93,.805),red=vec3(.88,.22,.105);
        if(k==33){
          float panel=st.x*6.;
          vec3 dye=panel<2.?red:panel<4.?vec3(.13,.585,.69):vec3(.99,.68,.12);
          material=mod(panel,2.)<1.?dye:cream;
          material*=1.-.17*joint(panel,.005);
          float pole=min(st.y,1.-st.y);
          if(pole<.077)material=cream;
          if(pole<.02)material=red;
        }else{
          float band=st.x*4.;
          material=mix(red,cream,joint(band,.14));
          material*=1.-.13*joint(st.y*2.,.009);
        }
        material*=.96+.16*dirt;
        shine*=1.35;
        indirect+=vec3(.15,.21,.22)*fre;
      }
    #endif
    c=material*(indirect*light.r+sunBeam);
    c+=vec3(.43,.512,.49)*shine*sunLit;
    if(k==25)c=mix(c,vec3(.92,.933,.883),.4+fre*.3);
    float below=waterline-P.y;
    float shallow=smoothstep(-2.,.65,below);
    vec2 waterUV=P.xz+n.xz*P.y+vec2(P.y*.65,-P.y*.32);
    vec2 t=vec2(time*.018,time*.008);
    vec2 shift=texture2D(grain,waterUV*.043+t*.5).rg;
    float line=texture2D(grain,waterUV*.171+shift*.125-t).r;
    float caustic=pow(max(0.,1.-abs(line-.48)*3.8),3.);
    c+=vec3(.067,.151,.137)*caustic*shallow*(.45+.86*sunLit);
    #ifdef RACE
      c+=vec3(.026,.094,.094)*(.44+.56*caustic)*(1.-smoothstep(.3,8.,P.y))*(1.-sunLit);
    #endif
    if(below>0.)c=mix(c,c*vec3(.4,1.03,1.08)+vec3(.052,.178,.157),smoothstep(.01,.48,below));
    if(quality>-.5&&k<32&&n.y>.8&&mirrorClip< -100.&&below<-.01&&dist<65.){
      vec4 projected=mirrorVP*vec4(P,1.);
      vec2 m=.5+.5*projected.xy/projected.w+.017*(shift-.5);
      float fade=smoothstep(.0,.12,min(min(m.x,m.y),min(1.-m.x,1.-m.y)));
      vec3 reflected=texture2D(reflection,m).rgb;
      c=mix(c,reflected,(.058+.39*fre)*fade*light.r*(1.-.61*seams));
    }
    c=mix(c,vec3(.736,.82,.835),1.-exp(-max(0.,dist-5.)*.0055));
    c+=shafts(ray,dist)*.44;
    #ifdef STRAND
      // A warm reflected band under the starting canopy and on the
      // last three isolated columns. Keep the blue line visible.
      float arrival=smoothstep(24.,66.,P.z)*(1.-smoothstep(-134.,-125.,P.x));
      float shelter=(1.-smoothstep(-6.,23.,-P.z))*(1.-sky);
      float throb=tidePulse(time-P.y*.014);
      if(k<32)c+=vec3(.132,.028,.014)*(.29+.75*throb)*(arrival+shelter);
      if(k==31){
        vec2 tiles=uv/.12;
        float tone=.9+.12*hash21(floor(tiles))+.07*macro;
        c=vec3(.81,.111,.074)*(tone-.38*joint(tiles,.015));
        c*=vec3(.63,.61,.64)+vec3(.62,.42,.37)*sunLit;
        c+=vec3(.145,.044,.031)*throb+.22*shine+.11*fre+.063*joint(tiles+.024,.02);
      }
      // Spill onto wet tiles, letting dry decks hide the light beneath them.
      bool lastPier=P.x< -160.8&&P.z>68.;
      float wet=lastPier?1.:shallow*(1.-smoothstep(.12,1.4,below));
      if(k<32&&wet>.01&&dist<75.&&mirrorClip< -100.){
        vec3 band=strandLight(P,line);
        float spill=lastPier?1.:.62;
        c=strandRed(c,band.xy*wet*spill*(.84+.41*caustic)*(1.-.46*seams));
      }
    #endif
  #endif
  #ifdef DREAM
    if(k==11||k==27||k==28){
      float grass=texture2D(grain,uv*.175).g;
      float blades=texture2D(grain,uv*.457).b;
      float meadow=texture2D(grain,uv*.012).r;
      if(k!=27)c=mix(vec3(.313,.481,.094),vec3(.756,.799,.242),sat(meadow*.54+grass*.23+macro*.29));
      c*=.682+.225*grass+.297*blades+.23*macro+1.2*dirt;
      if(k==27){sunLit=.57;light.r=.82;}
    }else if(k==12){
      float dirtline=texture2D(grain,uv*vec2(.044,.244)).r;
      c*=.756+.23*dirtline+.24*macro+dirt;
    }else if(k==14){
      vec2 grid=uv/vec2(.33,.43);
      c*=.85+.14*hash21(floor(grid))+.12*macro+.95*dirt-.33*joint(grid,.024);
      c+=.06*sin(grid.x*6.283);
    }else if(k==29&&n.y<.5){
      vec2 grid=(uv-vec2(.09,1.66))/vec2(3.25,4.2);
      vec2 p=abs(fract(grid)-.5);
      float a=clamp(fwidth(grid.x)+fwidth(grid.y),.004,.09);
      float rim=max(p.x-.316,p.y-.255);
      float opening=1.-smoothstep(-a,a,rim);
      float mullion=max(joint(grid.x-.5,.013),joint(grid.y-.566,.009));
      vec3 glass=mix(vec3(.091,.134,.149),vec3(.495,.625,.694),.31+.23*r.y);
      glass*=.48+.55*hash21(floor(grid));
      c*=.924+.132*macro+dirt-.25*joint(grid.y,.036);
      c=mix(c,vec3(.99,.91,.74),1.-smoothstep(.018,.039,rim));
      c=mix(c,glass,opening*(1.-mullion));
    }else if(k==18&&an.y<.45){
      float plank=joint(uv.x/.214,.027);
      c*=.96-.25*plank-.22*joint(uv.y*2.84,.013)+dirt*.66;
    }else if(k==13){
      c*=.897+.17*macro+.65*dirt-.068*joint(uv.y/.195,.019);
    }else if(k==26){
      c+=vec3(.184,.249,.284)*smoothstep(-.25,.11,r.y);
    }else c*=.954+.122*macro+.74*dirt;
    vec3 ambient=vec3(.484,.552,.618)*(.81+.24*sky+.1*n.y+.086*n.x);
    c*=ambient*light.r+vec3(.923,.792,.596)*sunLit;
    float depth=1.-exp(-max(dist-6.,0.)*.0052);
    c=mix(c,vec3(.88,.868,.768),depth);
    c+=.48*shafts(ray,dist);
    c=mix(c,cloudSea(ray),1.-smoothstep(-24.,-7.9,P.y+macro*3.));
  #endif
#endif
