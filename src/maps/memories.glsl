
#if defined(NAP) || defined(MALL)
  // One static light atlas for the structure. Props receive the same sky
  // occlusion, sun visibility and fog as the surfaces around them.
  #if defined(MALL) || defined(CAMPUS_SIGN)
    if((k==40||k==41)&&texture2D(signs,st).r<.34)discard;
  #endif
  vec3 sun=normalize(directLight),R=reflect(ray,n);
  float sky=irradianceAt(P+.76*n).x;
  float direct=max(0.,dot(n,sun));
  if(direct>0.)direct*=sunTest(P,n,sky);
  float edge=pow(1.-sat(dot(-ray,n)),4.);
  float sparkle=pow(sat(dot(R,sun)),72.);
  #ifdef NAP
    // Reuse one noise lookup for surface wear, streaks and the wet areas
    // on the two lighter presets. Keep lane markings at full resolution.
    bool detail=quality>.5&&k!=28&&k!=44&&k!=45;
    vec3 weather=texture2D(grain,uv*vec2(.062,.136)).rgb;
    bool blueConcrete=k==64;
    bool masonry=k==52||k==32||k==29||k==62||k==63||k==53||k==54||k==18||k==13||k==51||blueConcrete;
    bool paved=masonry||k==50;
    // Rendered masonry replaces the base colour. Chalk and track
    // paint retain theirs, including all fine grain at the higher presets.
    float flecking=detail&&(!masonry||k==51)?.26*fleck(uv*.457):.14*(weather.b-.5);
    float macro=detail?texture2D(grain,uv*.018).r:weather.r;
    float streak=detail&&!paved?texture2D(grain,uv*vec2(.112,.006)).r:weather.g;
  #else
    float flecking=flecks(uv);
    float macro=texture2D(grain,uv*.018).r;
    float streak=texture2D(grain,uv*vec2(.112,.006)).r;
  #endif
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
    bool woodSurface=k==15||k==48;
    bool glassSurface=k==37||k==44||k==60;
    vec2 warp=weather.rg-.5;
    float film=.16*warp.y,grit=0.,grainMask=0.;
    if(detail){
      if(paved||k==35||k==36||k==12||woodSurface||glassSurface)film=texture2D(patinaScan,wash).g-.514;
      if(paved||k==35||k==36||k==12||woodSurface)grit=texture2D(cementScan,uv*.282).g-.511;
    }else if(masonry){
      grit=texture2D(cementScan,uv*.282).g-.511;
    }
    if((k==50||(detail&&masonry))&&n.y>.7)grainMask=texture2D(rubberScan,uv*.362).g-.498;
    float puddle=0.,glaze=0.,jointMask=0.;
    float exposure=sat(.12+.89*sky);
    float lightSide=.5+.5*dot(n,sun);
    float shadow=sat(1.-occlusion);
    // The grass mesas share the campus palette. Fade their blade texture
    // out before skipping its lookup, without changing the playable field.
    if(k==11||k==45){
      float fade=k==45?smoothstep(12.,32.,dist):0.;
      c=vec3(.298,.39,.232)*(.81+.38*macro);
      if(fade<1.){
        vec3 blades=texture2D(grassScan,uv*.326+.033*warp).rgb;
        float shoots=detail?texture2D(grassScan,vec2(-uv.y,uv.x)*.097).g:.52;
        float variety=dot(blades-vec3(.592,.515,.349),vec3(.35,1.1,.15));
        float growth=sat(.47+1.64*(shoots-.52)+.97*(blades.g-blades.r+.077)+1.4*(macro-.5));
        vec3 grass=mix(vec3(.187,.26,.173),vec3(.391,.512,.298),growth);
        c=mix(grass*(.968+1.28*variety+flecking*.15),c,fade);
      }
      spec=.034;
    }else if(k==46){
      vec2 lp=P.xz*vec2(.22,.27)+P.y*vec2(.16,-.21)+st.y*vec2(.13,.23);
      vec2 leaves=texture2D(grain,lp).rg;
      c*=.39+1.15*leaves.g+.19*leaves.r;
      exposure=.88;lightSide=.53+.12*n.y;
      c*=vec3(.81,.91,.94);
      spec=.047;
    }else if(k==47){
      c*=.7+.45*texture2D(grain,uv*vec2(.7,.049)).g;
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
          float width=.081+fwidth(P.x);
          #pragma unroll_loop_start
          for(int i=0;i<8;i++){
            mark=max(mark,1.-smoothstep(.047,width,abs(P.x-feet[i])));
          }
          #pragma unroll_loop_end
          mark*=step(abs(across),1.78);
        }else if(P.x<10.){
          mark=max(1.-smoothstep(.04,.09,abs(P.z+19.92)),joint(P.z*.5,.047)*step(1.8,abs(across)));
        }
        c=mix(c,vec3(.92,.914,.821),sat(max(mark,lane)*(.86+grainMask*.95+film)));
      }
    }else if(masonry){
      bool tile=k==52||k==32,wall=an.y<.4;
      vec2 grid=uv/(tile?(wall?vec2(.21,.104):vec2(.31)):vec2(2.48,3.98));
      jointMask=joint(grid,tile?.019:.002);
      if(wall||blueConcrete){
        float stripe=tile?4.6:4.;
        float base=mod(P.y-(k==62?.5:0.),stripe);
        float band=1.-smoothstep(1.12,1.148,base+grit*.14);
        float line=1.-smoothstep(.004,.025,abs(base-1.215)+fwidth(P.y)*.32);
        if(k==51)c=vec3(.156,.302,.311);
        else if(k==63||k==53||k==54||k==18){
          // Blanked-in outside bays and piers receive a coarser grey render.
          float seam=joint(uv/vec2(1.26,3.98),.004);
          float course=hash21(floor(uv/vec2(1.26,3.98)));
          c=mix(V.rgb,vec3(.639,.652,.625),.76)*(.9+.09*course-.19*seam);
        }else{
          float chip=smoothstep(.064,.155,film+grit*1.03-.08*(1.-shadow));
          // The beams wear the same weathered blue across every face.
          float coat=(blueConcrete?1.:sat(band+.81*line))*(1.-chip*.71);
          c=mix(vec3(.807,.816,.776),vec3(.244,.441,.524),coat);
        }
        float waterStain=shadow*.24;
        if(detail){
          float damp=texture2D(patinaScan,uv*vec2(.46,.051)+.021*warp).g-.514;
          float runs=texture2D(grain,uv*vec2(.71,.009)).r;
          float bleed=sat((.53-runs)*3.3-damp*1.62);
          waterStain+=bleed*(.052+.21*exp(-.99*min(base,stripe-base)))-.43*damp;
        }else waterStain+=.05;
        c*=(1.-waterStain)*(1.+1.56*grit+.69*film);
      }else{
        if(k!=51)c=tile?vec3(.648,.666,.639):vec3(.61,.62,.581);
        c*=.88+1.72*grit+.65*film+grainMask*.43;
        glaze=tile?.84:.59;
      }
      if(tile){
        float ridge=detail?joint(grid-.021,.018)*(1.-jointMask):0.;
        c*=.961+.078*hash21(floor(grid))-.36*jointMask+.071*ridge;
      }else c*=1.-.087*jointMask;
      spec=tile?.117:.054;
    }else if(woodSurface){
      vec2 wood=vec2(uv.x*.18,uv.y*1.6+.09*film);
      c*=.83+.35*texture2D(grain,wood).r+.63*film+grit*1.84;
      spec=.134;glaze=.32;
    }else if(glassSurface){
      float pane=hash21(floor(uv*vec2(.71,.38)));
      c=mix(c*.69,vec3(.136,.222,.261),.29);
      c*=.84+.22*pane+film*.31;
      // Thin glass picks up the bright overcast, broken by rain trails.
      float trail=detail?texture2D(patinaScan,uv*vec2(1.23,.094)).r-.514:film;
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
    if(k==29||k==52||k==62||k==63||blueConcrete)illum+=light.y*vec3(.181,.246,.196);
    c*=illum;
    c+=vec3(.68,.83,.87)*spec*(.49*sparkle*direct+.31*edge)*exposure;
    if(k==38||k==40||k==42||k==43)c=V.rgb*(1.02+.081*macro);
    if(k==43)c*=1.24;
    if(n.y>.72&&glaze>0.){
      float incidence=pow(1.-sat(-dot(ray,n)),2.35);
      float wet=glaze*(.13+.44*puddle+.4*incidence);
      vec3 sheen=mix(vec3(.138,.196,.209),vec3(.673,.831,.877),sky);
      sheen+=vec3(.104,.14,.163)*incidence*(.43+.57*occlusion);
      c=mix(c,sheen,wet*.63);
    }
    float air=1.-exp(-max(0.,dist-4.)*(.0107+.0027*(1.-smoothstep(2.,28.,P.y))));
    vec3 veil=mix(vec3(.632,.757,.802),vec3(.777,.903,.94),sat(.41+ray.y));
    c=mix(c,veil,air);
    if(P.y< -7.)c=mix(c,cloudSea(ray)*vec3(.957,1.064,1.12),(1.-smoothstep(-24.,-7.,P.y+macro*3.))*smoothstep(.7,7.,dist));
    c=campusMist(c,ray,dist);
  #else
    // MALL
  #endif
#endif
