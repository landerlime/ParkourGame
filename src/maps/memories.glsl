
#if defined(NAP) || defined(MALL)
  // One static light atlas for the structure. Props receive the same sky
  // occlusion, sun visibility and fog as the surfaces around them.
  if((k==40||k==41)&&texture2D(signs,st).r<.34)discard;
  vec3 sun=normalize(directLight),R=reflect(ray,n);
  float sky=irradianceAt(P+.76*n).x;
  float direct=sunTest(P,n,sky)*max(0.,dot(n,sun));
  float edge=pow(1.-sat(dot(-ray,n)),4.);
  float sparkle=pow(sat(dot(R,sun)),72.);
  float flecking=flecks(uv);
  float macro=texture2D(grain,uv*.018).r;
  float streak=texture2D(grain,uv*vec2(.112,.006)).r;
  float spec=.021;
  float occlusion=light.x;
  if(k==33||k==36||k==55||k==61){
    c*=.76+.21*streak+.21*flecking+.48*sat(R.y+.3);
    spec=.65;
  }else if(k==37||k==60){
    c*=.57+.17*macro+.22*streak;
    c+=mix(vec3(.03,.055,.07),vec3(.34,.45,.49),smoothstep(-.3,.72,R.y))*(.78+edge);
    spec=.9;
  }else if(k==15){
    c*=.73+.32*texture2D(grain,uv*vec2(.035,.58)).r+.25*flecking;
  }else if(k==6||k==49){
    // Rolled steel, fluted every 8 cm.
    float visible=1.-smoothstep(.018,.061,fwidth(uv.y));
    c*=.86+visible*(.086*sin(uv.y*78.54)-.24*joint(uv.y/.08,.043))+.19*streak+.38*flecking;
    #ifdef MALL
      if(an.y<.5){
        float h=mod(P.y-(P.y>=13.&&P.y<17.9?14.:0.),6.);
        float paint=1.-smoothstep(.067,.084,abs(h-1.23)+.029*flecking);
        paint=max(paint,1.-smoothstep(.014,.022,abs(h-1.075)));
        c*=mix(vec3(1.),vec3(.81,.39,.29),paint*sat(.83+flecking));
      }
    #endif
    spec=.23;
  }else if(k==44){
    vec2 grid=uv/vec2(1.3,2.5);
    c*=1.-.68*joint(grid,.027)-.24*joint(grid*vec2(2.,1.),.02);
    c*=.79+.27*hash21(floor(grid));
    spec=.68;
  }else{
    c*=.936+.11*macro+.44*flecking;
  }
  #ifdef NAP
    // Retain warm paint against the cold, almost shadowless sky. The
    // photographic scans are in display space like the rest of the atlas.
    vec2 wash=uv*.143+vec2(.04,-.016)*macro;
    float film=texture2D(patinaScan,wash).g-.514;
    float grit=texture2D(cementScan,uv*.282).g-.511;
    float grainMask=texture2D(rubberScan,uv*.362).g-.498;
    float puddle=0.,glaze=0.,jointMask=0.;
    float exposure=sat(.12+.89*sky);
    float lightSide=.5+.5*dot(n,sun);
    float shadow=sat(1.-occlusion);
    vec2 warp=texture2D(grain,uv*vec2(.062,.136)).rg-.5;
    if(k==11||k==45){
      vec3 blades=texture2D(grassScan,uv*.326+.033*warp).rgb;
      vec3 shoots=texture2D(grassScan,vec2(-uv.y,uv.x)*.097).rgb;
      float variety=dot(blades-vec3(.592,.515,.349),vec3(.35,1.1,.15));
      float growth=sat(.47+1.64*(shoots.g-.52)+.97*(blades.g-blades.r+.077)+1.4*(macro-.5));
      c=mix(vec3(.187,.26,.173),vec3(.391,.512,.298),growth);
      c*=.968+1.28*variety+flecking*.15;
      spec=.034;
    }else if(k==46){
      vec2 lp=P.xz*vec2(.22,.27)+P.y*vec2(.16,-.21)+st.y*vec2(.13,.23);
      vec2 leaves=texture2D(grain,lp).rg;
      float twig=texture2D(grain,lp*1.94).g;
      if(.69*leaves.g+.31*twig<st.x*.78)discard;
      c*=.36+1.06*leaves.g+.44*(twig-.5)+.19*leaves.r;
      exposure=.88;lightSide=.53+.12*n.y;
      c*=vec3(.81,.91,.94);
      spec=.047;
    }else if(k==47){
      c*=.7+.45*texture2D(grain,uv*vec2(.7,.049)).g+grit*2.;
    }else if(k==12){
      c=mix(c,vec3(.338,.322,.256),.4)*(.72+.51*streak+2.3*film+grit*1.5);
    }else if(k==50){
      c*=vec3(.87,.85,.86)*(.96+grainMask*2.04+film*.61+warp.y*.12);
      glaze=.43;
      if(n.y>.7){
        // Lanes are painted in metres. The eight faded start marks coincide
        // with ideal contacts on the final, westbound stretch of track.
        bool westbound=P.z> -22.&&P.x>65.&&P.x<190.;
        bool bend=P.x>140.&&P.x<175.&&P.z< -34.;
        float across=westbound?P.z+10.:P.x-(P.x>190.?212.:0.);
        // Continuous lane markings around the banked curve above the pitch.
        if(bend)across=length(max(vec2(P.x-162.,P.z+47.),vec2(0.)))-6.5;
        float lane=joint(across/1.22+.5,.022);
        float mark=0.;
        if(westbound){
          const float feet[8]=float[8](176.8,164.15,151.1,137.7,123.9,109.6,94.8,79.5);
          for(int i=0;i<8;i++)mark=max(mark,1.-smoothstep(.047,.081+fwidth(P.x),abs(P.x-feet[i])));
          mark*=step(abs(across),1.78);
        }else if(P.x<10.){
          mark=max(1.-smoothstep(.04,.09,abs(P.z+19.92)),joint(P.z*.5,.047)*step(1.8,abs(across)));
        }
        c=mix(c,vec3(.92,.914,.821),sat(max(mark,lane)*(.86+grainMask*.95+film)));
      }
    }else if(k==52||k==29||k==53||k==13||k==51||k==18||k==54||k==62||k==63||k==32){
      bool tile=k==52||k==32,wall=an.y<.4,paint=k==51;
      vec2 grid=uv/(tile?(wall?vec2(.21,.104):vec2(.31)):vec2(2.48,3.98));
      jointMask=joint(grid,tile?.019:.002);
      float ridge=joint(grid-.021,.018)*(1.-jointMask);
      float damp=texture2D(patinaScan,uv*vec2(.46,.051)+.021*warp).g-.514;
      if(wall){
        float stripe=tile?4.6:4.;
        float base=mod(P.y-(k==62?.5:0.),stripe);
        float band=1.-smoothstep(1.12,1.148,base+grit*.14);
        float line=1.-smoothstep(.004,.025,abs(base-1.215)+fwidth(P.y)*.32);
        if(paint)c=vec3(.156,.302,.311);
        else if(k==63||k==53||k==54||k==18){
          // Blanked-in outside bays and piers receive a coarser grey render.
          float seam=joint(uv/vec2(1.26,3.98),.004);
          float course=hash21(floor(uv/vec2(1.26,3.98)));
          c=mix(V.rgb,vec3(.639,.652,.625),.76)*(.9+.09*course-.19*seam);
        }else{
          float chip=smoothstep(.064,.155,film+grit*1.03-.08*(1.-shadow));
          float coat=sat(band+.81*line)*(1.-chip*.71);
          c=mix(vec3(.807,.816,.776),vec3(.244,.441,.524),coat);
        }
        float runs=texture2D(grain,uv*vec2(.71,.009)).r;
        float bleed=sat((.53-runs)*3.3-damp*1.62);
        float waterStain=bleed*(.052+.21*exp(-.99*min(base,stripe-base)))+shadow*.24;
        c*=1.-waterStain;
        c*=1.+1.56*grit+.69*film+.43*damp;
      }else{
        if(!paint)c=tile?vec3(.648,.666,.639):vec3(.61,.62,.581);
        c*=.88+1.72*grit+.65*film+grainMask*.43;
        glaze=tile?.84:.59;
      }
      if(tile){
        c*=.961+.078*hash21(floor(grid))-.36*jointMask+.071*ridge;
      }else c*=1.-.087*jointMask;
      spec=tile?.117:.054;
    }else if(k==15||k==48){
      vec2 wood=vec2(uv.x*.18,uv.y*1.6+.09*film);
      c*=.83+.35*texture2D(grain,wood).r+.63*film+grit*1.84;
      spec=.134;glaze=.32;
    }else if(k==37||k==44||k==60){
      float pane=hash21(floor(uv*vec2(.71,.38)));
      c=mix(c*.69,vec3(.136,.222,.261),.29);
      c*=.84+.22*pane+film*.31;
      // Thin glass picks up the bright overcast, broken by rain trails.
      float trail=texture2D(patinaScan,uv*vec2(1.23,.094)).r-.514;
      float sill=1.-smoothstep(-.27,.33,R.y+.16*streak);
      c+=vec3(.18,.265,.318)*(.11+.89*sill)*(.18+.82*sky)*(.74+.51*pane+trail);
      c*=1.+.46*trail;
      spec=.23;
    }else if(k==35||k==36){
      c*=.981+.56*grit+.34*film;
      spec=k==36?.118:.021;
    }
    // Patches of water settle in the low parts of the pavement. The
    // rough rubber and the glazed ceramic respond differently at grazing angles.
    if(n.y>.72&&glaze>0.){
      float trough=warp.x*.52+warp.y*.51+.47*(macro-.51)-.49*film+.17*grit;
      puddle=smoothstep(-.034,.053,trough)*(1.-.6*jointMask);
      c*=1.-(.08+.18*puddle)*glaze;
    }
    vec3 ambient=mix(vec3(.201,.254,.276),vec3(.748,.852,.913),exposure);
    ambient*=.636+.42*lightSide+.168*n.y;
    ambient+=vec3(.075,.081,.067)*max(0.,-n.y);
    vec3 illum=ambient*pow(max(.1,occlusion),1.18)+vec3(.221,.203,.169)*direct*exposure;
    if(k==29||k==52||k==62||k==63)illum+=light.y*vec3(.181,.246,.196);
    c*=illum;
    c+=vec3(.68,.83,.87)*spec*(.49*sparkle*direct+.31*edge)*exposure;
    if(k==38||k==40||k==42||k==43)c=V.rgb*(1.02+.081*macro);
    if(k==43)c*=1.24;
    if(n.y>.72&&glaze>0.){
      float incidence=pow(1.-sat(-dot(ray,n)),2.35);
      float wet=glaze*(.13+.44*puddle+.4*incidence);
      vec3 sheen=mix(vec3(.138,.196,.209),vec3(.673,.831,.877),sky);
      sheen+=vec3(.104,.14,.163)*incidence*(.43+.57*occlusion);
      float amount=wet*.63;
      if(mirrorClip< -100.&&abs(P.y-mirrorFloor)<.045&&dist<48.){
        vec4 proj=mirrorVP*vec4(P,1.);
        vec2 m=proj.xy/proj.w*.5+.5;
        vec2 noise=texture2D(grain,uv*vec2(.12,.46)).rg-.5;
        vec2 ripple=vec2(0.);
        if(quality>.5&&dist<14.&&puddle>.06){
          ripple=(drops(uv,0.)+drops(uv*.827+1.72,.53))*sky*(1.-smoothstep(5.,14.,dist));
        }
        m+=noise*vec2(.007,.017)+.007*ripple+vec2(grit,grainMask)*.022;
        vec2 blur=vec2(.0014,.003+.009*(1.-puddle));
        vec3 ref=texture2D(reflection,m).rgb*.46+.27*(texture2D(reflection,m+blur).rgb+texture2D(reflection,m-blur).rgb);
        float bounds=min(min(m.x,1.-m.x),min(m.y,1.-m.y));
        float hit=smoothstep(.0,.072,bounds)*(1.-smoothstep(18.,48.,dist));
        hit*=1.-smoothstep(4.6,7.,cameraPosition.y-mirrorFloor);
        sheen=mix(sheen,ref,hit);
        amount=wet*mix(.63,1.,hit);
      }
      c=mix(c,sheen,amount);
    }
    float air=1.-exp(-max(0.,dist-4.)*(.0107+.0027*(1.-smoothstep(2.,28.,P.y))));
    vec3 veil=mix(vec3(.632,.757,.802),vec3(.777,.903,.94),sat(.41+ray.y));
    c=mix(c,veil,air);
    if(mirrorClip< -100.&&quality>.5)c+=shafts(ray,dist)*.23;
    if(P.y< -7.)c=mix(c,cloudSea(ray)*vec3(.957,1.064,1.12),(1.-smoothstep(-24.,-7.,P.y+macro*3.))*smoothstep(.7,7.,dist));
    c=campusMist(c,ray,dist);
  #else
    // MALL
  #endif
#endif
