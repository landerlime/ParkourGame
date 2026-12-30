varying vec3 P,N;
varying vec4 V;
varying vec2 st;
uniform sampler2D signs,baked;
uniform vec3 leftFoot,rightFoot;

// Filter joints at grazing angles so the ceiling grid and mullions stay
// still when running or looking along the length of a window.
float joint(float x,float w){
  float a=clamp(.53*fwidth(x),.0001,.49);
  return (1.-smoothstep(w-a,w+a,abs(fract(x+.5)-.5)))*(1.-smoothstep(.18,.48,a));
}
float grid(vec2 p,float w){return max(joint(p.x,w),joint(p.y,w));}
float panel(vec3 r,float blur){
  vec2 p=P.xz+r.xz*(3.81-P.y)/max(.012,r.y);
  vec2 q;
  // Project into the same luminaire rows as the room above the tile.
  float z=-p.y;
  if(p.x>6.&&p.x<62.&&z>70.&&z<76.)q=vec2(mod(p.x-10.8+2.4,4.8)-2.4,z-73.);
  else if(p.x>75.&&p.x<105.&&abs(z-9.)<3.)q=vec2(mod(p.x-78.+2.4,4.8)-2.4,z-9.);
  else if((p.x<6.||abs(p.x-68.)<6.)&&abs(z-73.)<6.||abs(p.x-68.)<6.&&abs(z-9.)<6.){
    vec2 d=vec2(p.x-(p.x>6.?68.:0.),z-(z>15.?73.:9.));
    q=mod(d+1.8,3.6)-1.8;
    if(abs(d.x)<1.8&&abs(d.y)>1.8)q=vec2(5.);
  }else if(p.x<6.6&&z<67.&&z> -8.){
    float row=z<32.?1.8:35.4;
    q=vec2(z<32.?mod(p.x+1.8,3.6)-1.8:p.x,mod(z-row+2.4,4.8)-2.4);
  }else if(abs(p.x-68.)<6.&&z<67.&&z>15.)q=vec2(mod(p.x-68.+1.8,3.6)-1.8,mod(z-18.6+2.4,4.8)-2.4);
  else q=vec2(5.);
  vec2 d=abs(q);
  float a=blur+min(.4,length(fwidth(p))*.32);
  return smoothstep(.085,.38,r.y)*(1.-smoothstep(-a,a,max(d.x-.59,d.y-.29)));
}

#ifdef GLAZING
void main(){
  vec3 dir=normalize(P-cameraPosition),n=normalize(N),r=reflect(dir,n);
  float edge=pow(1.-sat(-dot(dir,n)),3.);
  vec2 uv=vec2(dot(P.xz,n.zx),P.y);
  float dirt=texture2D(grain,uv*vec2(.29,.048)).g;
  float glow=panel(r,.045);
  float stripe=abs(P.y-1.04);
  float etched=(1.-smoothstep(.014,.019,abs(stripe-.046)))+.29*(1.-smoothstep(.0,.024,stripe));
  vec3 c=mix(vec3(.27,.36,.45),vec3(.87,.774,.58),.65*smoothstep(-.3,.63,r.y)+.035*dirt);
  float fade=quality<-.5?1.-smoothstep(nearFog.x,nearFog.y,length(P-cameraPosition)):1.;
  gl_FragColor=vec4(mix(c,vec3(1.,.97,.85),glow),
                    fade*(.067+.205*edge+.044*dirt+.29*glow+.21*etched));
}
#else
// Recessed illuminated windows. Neighbouring desks share lighting circuits,
// with drawn blinds, dark spandrels and a handful of warm apartments.
vec3 facade(vec2 uv,vec3 n,bool residential){
  vec2 g=uv/(residential?vec2(3.52,3.2):vec2(1.78,3.86));
  float seed=dot(P.xz,abs(n.xz))*.97;
  vec2 id=floor(g)+seed;
  vec2 p=abs(fract(g)-.5);
  float row=hash21(vec2(seed,id.y));
  float group=hash21(floor(g*vec2(.28,1.))+seed);
  float unit=hash21(id+2.37);
  vec2 span=residential?vec2(.297,.292):vec2(.461,.363);
  vec2 aa=clamp(fwidth(g)*.52,vec2(.0001),vec2(.5));
  vec2 pane=1.-smoothstep(span-aa,span+aa,p);
  vec3 color=V.rgb*(.57+.13*n.x+.06*n.z+.27*unit);
  float on=residential?step(.79,unit):step(.669,.6*group+.22*row+.18*unit);
  float blind=(1.-smoothstep(.74,1.,unit)*smoothstep(.44,.53,fract(g.y)))*(.9+.1*fract(g.y));
  vec3 light=mix(vec3(.58,.83,1.),vec3(1.,.769,.458),residential?.91:smoothstep(.28,.79,group));
  vec3 window=mix(vec3(.046,.088,.156)+.058*row,light*blind*(.59+.51*unit),on);
  window*=1.-.38*joint(g.x+.5,.017)-.21*joint(g.y+.31,.018);
  return mix(color,window,pane.x*pane.y*(1.-abs(n.y)));
}
void main(){
  int k=int(V.a+.1);
  vec3 n=normalize(N),delta=P-cameraPosition;
  float dist=length(delta);
  vec3 ray=delta/max(.001,dist),r=reflect(ray,n);
  float edge=pow(1.-sat(-dot(n,ray)),3.);
  vec2 uv=abs(n.y)>.68?P.xz:vec2(abs(n.x)>.65?P.z:P.x,P.y);
  vec3 c=V.rgb;
  vec3 haze=vec3(.164,.226,.346);
  bool outside=k==110||k==111||P.y< -5.81||P.y>4.22||dist>90.;
  if(k==110||k==111)c=facade(uv,n,k==111);
  else if(k==40||k==42||k==43)c*=1.1;
  else if(outside)c*=vec3(.48,.6,.8)*(.65+.27*n.y+.11*n.x);
  else if(k==41){
    float a=texture2D(signs,st).r;
    if(a<.236)discard;
    c*=.69+.31*smoothstep(.23,.88,a);
  }else if(k==44){
    // A framed ink landscape, printed on warm paper. A red chop and
    // the same distant sun recur in both lift lobbies.
    vec2 p=vec2(st.x*2.41,st.y);
    c=vec3(.888,.847,.722);
    c=mix(c,vec3(.723,.268,.143),1.-smoothstep(.104,.112,length(p-vec2(1.67,.71))));
    for(int l=0;l<4;l++){
      float i=float(l);
      float h=texture2D(grain,vec2(.37*p.x,.13+i*.159)).r;
      h+=texture2D(grain,vec2(1.13*p.x,.33+i*.34)).g*.137;
      h=.476-.163*i+h*.432;
      c=mix(c,vec3(.177,.252,.234),(.26+.115*i)*smoothstep(-.004,.024,h-p.y)*(1.-.59*smoothstep(.0,.3,h-p.y)));
    }
    c+=.087*(texture2D(grain,uv*.48).g-.5);
  }else if(k==39){
    vec2 a=abs(st-.5);
    vec2 cell=st*vec2(46.,19.);
    float row=floor(cell.y);
    float letters=step(.34,hash21(floor(cell)))*step(.31,fract(cell.y))*step(.2,fract(cell.x));
    float text=letters*step(.04,st.x)*step(st.x,.21+.68*hash21(vec2(row,1.)))*step(.28,st.y)*step(st.y,.88);
    float cursor=step(.21,st.y)*step(st.y,.23)*step(.046,st.x)*step(st.x,.119)*step(.0,sin(time*4.8));
    c=(.21+text*.5+cursor*.73+.094*st.y)*c*(1.01-dot(a,a))+.042;
    c+=.019*sin(st.y*420.)+.028*sin(st.y*7.+time*2.2);
  }else{
    vec3 noise=texture2D(grain,uv*.149).rgb-.5;
    float fibre=noise.g*.14+noise.b*.102;
    float sheen=0.;
    if(k==120){
      c*=1.+fibre*.46-.045*joint(uv.x*32.,.16)-.054*joint(uv.x/1.2,.003);
    }else if(k==121){
      c*=.96+fibre*.58-.38*grid(uv/.6,.012)+.095*grid((uv+.012)/.6,.01);
      c*=1.-.21*step(.38,noise.b);
    }else if(k==38||k==122||k==125){
      vec2 grainUV=k==125?uv.yx:uv;
      float wood=texture2D(grain,grainUV*vec2(.72,.029)+noise.r*.025).g;
      c*=.86+.28*wood+fibre*.46;
      if(k==125){
        vec2 boards=uv/vec2(.203,1.69);
        boards.y+=floor(boards.x)*.528;
        c*=.91+.14*hash21(floor(boards))-.24*grid(boards,.011);
      }
      sheen=.12;
    }else if(k==123||k==129){
      vec2 tile=floor(uv/.6);
      float turn=mod(tile.x+tile.y,2.);
      float nap=texture2D(grain,mix(uv,uv.yx,turn)*vec2(.48,.11)).g;
      c*=.86+.236*nap+fibre*1.58-.076*grid(uv/.6,.006);
      if(k==129)c*=.939+hash21(tile)*.114+.058*edge;
    }else if(k==126){
      float marble=texture2D(grain,uv*.08+noise.g*.013).r;
      c*=.88+.194*marble+fibre*.45-.24*grid(uv/1.2,.004);
      sheen=.243;
    }else if(k==36||k==127){
      float streak=texture2D(grain,uv*vec2(.062,.87)).g;
      c*=.82+.19*streak+.082*sin(uv.x*3.8+ray.x)+.18*edge;
      sheen=.36;
    }else if(k==37){
      c+=vec3(.109,.143,.197)*(.4+edge+.51*r.y);
      sheen=.39;
    }else{
      c*=1.+fibre*.49;
      if(k==124||k==128)sheen=.1;
    }
    vec2 bake=k>=120?texture2D(baked,st).rg:vec2(.98,.56);
    vec3 bounce=vec3(.278,.318,.387)*(.79+.22*n.y+.096*n.x-.073*n.z);
    vec3 tube=vec3(1.09,.973,.744)*(.87+.18*n.y)*bake.y;
    if(k==121)tube*=1.29;
    c*=bounce+tube;
    if(sheen>.0)c+=vec3(1.,.94,.776)*sheen*(.52+.71*edge)*panel(r,.13);
    c*=bake.x;
    if(k<120)c*=.81+.19*smoothstep(-.06,.74,P.y);
    if(P.y<-.55)c*=mix(vec3(.46,.545,.664),vec3(1.),smoothstep(-4.9,-.55,P.y));
    if(dist<4.&&n.y>.5){
      vec3 a=P-leftFoot,b=P-rightFoot;
      c*=1.-.48*exp(-64.*min(dot(a,a),dot(b,b)));
    }
  }
  if(outside)c=mix(c,haze,1.-exp(-max(0.,dist-12.)*.0039));
  else c=mix(c,vec3(.52,.49,.395),1.-exp(-max(.0,dist-4.)*.0071));
  gl_FragColor=vec4(nearFade(c,ray,dist)+.014*(hash21(gl_FragCoord.xy)-.5),1.);
}
#endif
