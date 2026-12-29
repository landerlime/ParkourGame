// Cool daylight falls through the glass roof into pockets of old tube
// lighting. The blue-green bounce is strongest near exposed balconies.
float bulb=hash21(floor(P.xz*.127));
float flicker=1.-.016*sin(time*39.+bulb)-.085*smoothstep(.964,.999,bulb)*step(.94,hash21(vec2(floor(time*9.),bulb)));
float lamp=light.g*flicker;
float air=smoothstep(-56.,3.,P.y);
float well=smoothstep(-16.,14.,P.y);
float polish=0.;
float grout=0.;
float damp=texture2D(plaster,uv*.193).g-.638;
if(k>=33&&k<50){
  // The passage lighting alternates between dark shopfronts and bright
  // fluorescent fixtures. The old cabinets have their own local lights.
  lamp*=(.51+.46*sky)*(.77+.33*macro);
  if(k==34||k==45)lamp*=.53;
  if(k==35&&n.y<-.9)lamp*=.12;
}
if(k==34||k==45||k==56||k==57){
  // Real chipped edges under a clear film of wax. Keep the scan's
  // staggered joints, including on the returns at the jump islands.
  vec2 tileUV=uv/(k==57?4.6:2.48);
  vec3 stone=texture2D(floorTile,tileUV).rgb;
  float tone=dot(stone,vec3(.25,.60,.15))-.659;
  grout=1.-smoothstep(-.15,-.067,tone);
  c*=vec3(.88,.993,1.134)*(.962+tone*1.94-.14*grout+.74*damp+.048*macro);
  if(k==34){
    float rim=abs(st.y-.08);
    c*=mix(vec3(.34,.58,.6),vec3(1.),smoothstep(.029,.04,rim));
    c*=.8+.2*smoothstep(.0,.2,st.y)-.22*smoothstep(.78,1.,st.y);
  }
  if(k==56&&an.y<.5){
    float h=mod(P.y,6.);
    if(h<.22||h>5.41)c*=vec3(.33,.58,.64);
  }
  spec=k==57?.82:.56;
  if(n.y>.98&&(k==56||k==57))polish=sat(.74+1.6*damp+.42*macro-1.4*grout);
}else if(k==59){
  vec2 grid=uv/vec2(1.2,.6);
  c*=.81+.18*hash21(floor(grid))-.28*joint(grid,.012)-.11*joint(uv*28.,.066)+damp*2.;
}else if(k==58){
  c*=.76+.28*streak;
  spec=.34;
}else if(k==60||k==37){
  // Aluminium divisions and dark, streaked glass. Pick up the windows
  // across the well instead of a flat patch of sky on the wall runs.
  float along=an.x>.5?R.z:R.x;
  vec2 q=uv+vec2(along,R.y)*(8./max(.18,abs(dot(n,R))));
  float strip=smoothstep(2.,4.,q.y)*(1.-smoothstep(9.,15.,q.y));
  float frame=joint(q/vec2(2.2,3.3),.029);
  c+=vec3(.18,.31,.335)*(.42+edge)*strip*(1.-frame);
  if(k==60&&an.y<.5)c*=1.-.38*joint(uv/vec2(1.58,3.48),.007)+damp;
}else if(k==48){
  float stripe=joint(st.y,.055);
  c=mix(c,vec3(.98,.74,.31),stripe*.86);
  c*=1.-.29*joint(st.x*50.,.21);
  spec=.43;
}else if(k==35||k==36||k==6||k==61){
  c*=.965+damp*1.78+.06*streak;
}
vec3 bounce=vec3(.263,.364,.416)*(.68+.33*sky+.22*n.y-.075*n.x+.066*n.z)*(.51+.49*air);
vec3 tube=vec3(.615,.73,.68)*lamp;
vec3 window=vec3(.47,.61,.68)*direct*air;
if(abs(P.x)<3.55&&P.z> -6.&&P.z<59.9&&P.y>-.78){
  // Spill from the high windows along the west wall. Every fifth
  // section has been boarded up, breaking the rows of cold highlights.
  float bank=(P.z+3.091)/5.451;
  float board=1.-smoothstep(.21,.68,abs(mod(bank-.5,5.)-2.5));
  float gap=1.-smoothstep(.28,.55,abs(fract(bank+.5)-.5));
  float spill=(1.-board)*(.52+.48*gap)*(.78+.22*macro);
  window+=vec3(.084,.195,.24)*spill*(.79-.52*n.x+.14*n.y);
}
c*=occlusion*(bounce+tube)+window;
if(k==34){
  // Pools of fluorescent light and window spill across the gallery floor.
  float pool=pow(.5+.5*cos(st.x*.72),3.)*smoothstep(.19,.87,macro);
  c*=.76+.26*pool+.08*exp(-abs(st.y-.19)*9.);
  c+=vec3(.043,.072,.068)*pool;
}
if(k==44){
  // Parallax behind the frame, seen through weathered, rain-streaked glass.
  vec2 panes=uv/vec2(2.4,3.28);
  float frame=max(joint(panes,.018),.68*joint(panes.x*3.,.008));
  vec2 outside=uv+(an.x>.5?ray.zy:ray.xy)*13./max(.12,abs(dot(n,ray)));
  float rivulet=texture2D(grain,uv*vec2(.33,.025)+vec2(0.,time*.018)).g;
  outside+=vec2(.077,.127)*(rivulet-.5)+.087*flecking;
  vec3 house=texture2D(apartments,outside/vec2(41.,61.5)).rgb;
  float fogged=.29+.22*streak+.10*rivulet;
  vec3 skyline=mix(vec3(.66,.96,1.02)*dot(house,vec3(.26,.62,.12)),vec3(.925,1.06,1.09),fogged);
  c=mix(skyline,vec3(.11,.19,.21),frame);
  c*=.81+.19*smoothstep(.02,.18,st.y);
  if(P.y<7.)c*=1.-smoothstep(.58,.97,edge)*.54;
}else if(k==46){
  vec3 display=texture2D(shops,st).rgb;
  c=display*V.r*vec3(.91,1.,1.03)+vec3(.043,.091,.104)*(.34+edge+.41*streak);
}else if(k==47){
  // Brass cap, slim posts, smoked kick panel and recessed fluorescent cove.
  float h=st.y,post=joint(st.x,.033);
  if(h>.72&&h<.954&&post<.35)discard;
  vec3 trim=vec3(.435,.392,.292)*(.67+.23*streak+.53*edge);
  c=vec3(.168,.306,.334)*(.59+.23*streak+.36*edge);
  if(h<.03)c=vec3(.39,.48,.48)*(.81+damp*2.-.24*joint(st.x*.5,.009));
  if(h>.95||abs(h-.71)<.03||abs(h)<.067||abs(h+.72)<.052)c=trim;
  if(h>0.)c=mix(c,trim,post);
  float strip=1.-smoothstep(.034,.098+fwidth(h)*.38,abs(h+.57));
  c+=vec3(.38,.62,.61)*strip*(.22+.55*bulb);
}
if(k==38||k==40||k==42||k==43){
  c=V.rgb*(k==43?1.26:k==42?.92:1.03)*flicker;
  if(k==43)c*=vec3(.83,1.,1.12);
}
if(k==39)c=vec3(.51,.722,.794)*(.42+hash21(floor(uv*204.)+floor(time*17.))+.14*sin(uv.y*290.+time));
if(polish>0.&&quality<.5){
  // The low preset avoids a second scene draw. Project the overcast
  // transoms onto the tiles at the same intervals as the shop bays.
  float grazing=pow(1.-sat(-ray.y),2.);
  vec3 shine=vec3(.15,.254,.29)*(.47+.39*macro+.1*streak);
  if(abs(P.x)<3.5&&P.z<60.&&P.z> -6.&&R.x<-.01){
    vec2 wall=P.zy+R.zy*(-3.5-P.x)/R.x;
    wall.y+=1.3*flecking+.34*(streak-.5);
    float glass=smoothstep(3.12,4.31,wall.y)*(1.-smoothstep(5.,6.5,wall.y));
    glass*=1.-smoothstep(17.,39.,wall.x);
    shine+=glass*vec3(.32,.49,.56)*(.85+.23*macro-.74*joint((wall.x+3.091)/1.817+.5,.075));
  }
  c=mix(c,shine,polish*(.15+.52*grazing));
}else if(spec>.1&&R.y>.03&&k!=34&&k!=45&&k!=44&&k!=48){
  vec2 point=P.xz+R.xz*(an.y>.5?6.4:4.4)/R.y;
  point+=.32*vec2(streak,macro)+.19*flecking;
  vec2 tubes=abs(fract(point/vec2(4.,6.))-.5);
  vec2 blur=clamp(fwidth(point)*.23,.024,.27);
  float glint=(1.-smoothstep(.03,.03+blur.x,tubes.x))*(1.-smoothstep(.14,.14+blur.y,tubes.y));
  glint*=1.-smoothstep(.06,.25,blur.x);
  float shine=.16+.58*hash21(floor(point/vec2(4.,6.)));
  if(abs(P.y-mirrorFloor)>.01||mirrorClip> -100.)
    c+=spec*vec3(.342,.56,.521)*glint*(.19+lamp)*smoothstep(.09,.35,R.y)*shine;
  c+=spec*edge*vec3(.098,.16,.175);
}
// The same mirrored camera used by the pool, clipped at the active deck.
// Stretch the sampled lights along the surface on scuffed, uneven tiles.
if(polish>0.&&mirrorClip< -100.&&abs(P.y-mirrorFloor)<.01&&dist<50.){
  vec4 projected=mirrorVP*vec4(P,1.);
  vec2 m=.5+.5*projected.xy/projected.w;
  vec2 offset=texture2D(grain,uv*vec2(.22,.42)).rg-.5;
  m+=vec2(offset.x*.006,offset.y*.014+damp*.04);
  vec2 spread=vec2(.0009,.0035+.006*abs(offset.x));
  vec3 reflected=texture2D(reflection,m).rgb*.5+
    .25*(texture2D(reflection,m-spread).rgb+texture2D(reflection,m+spread).rgb);
  float border=min(min(m.x,m.y),min(1.-m.x,1.-m.y));
  float amount=polish*(.29+.47*edge)*smoothstep(.0,.052,border)*(1.-smoothstep(26.,50.,dist));
  c=mix(c,reflected,amount)+amount*max(reflected-.52,vec3(0.));
}
c+=vec3(.64,.84,.89)*direct*spec*sparkle;
// Downward rays keep their contrast longer than views across the mall.
// Only the lowest lit shops disappear entirely into the open well.
float haze=1.-exp(-mix(.0064,.0101,well)*max(0.,dist-5.));
vec3 mist=mix(vec3(.102,.209,.244),vec3(.318,.483,.511),well);
c=mix(c,mist,haze);
c+=shafts(ray,dist)*vec3(.53,.95,1.18)*well;
c=mix(vec3(.032,.067,.082),c,smoothstep(-85.,-13.,P.y)*(.68+.32*air));
