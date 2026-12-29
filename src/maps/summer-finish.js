const sides=[-1,1],metal=36,luminous=40,bulb=42,enamel=44;
const chalk=0xd9d5bf,cream=0xffefc5,mint=0x5c8b7c,jade=0x30675f,
  iron=0x3b4946,brass=0xb58543,gold=0xffcf65,red=0xd72c19,oxblood=0x8a2218;

function flag({box,face},s){
  const x=s*4.98,top=s<0?12.28:11.86;
  box(x,(top+7)*.5,.057,.094,top-7,.094,iron,metal);
  box(x,top,.057,.17,.2,.17,gold,metal);
  box(x,7.49,.057,.266,.64,.266,brass,metal);
  // The free edge inherits the cloth motion of the drying yard. Here the
  // vertical UV represents distance to the pole rather than cloth height.
  function fly(h,length,height,col,trim){
    const point=(u,v)=>{
      const t=u*(1-.23*Math.min(v,1-v)*2);
      const fold=Math.sin(t*9+v*.56+s)*t;
      return [x+s*t*length,h-v*height-.305*t+.177*fold,
        .057+.31*fold+.118*Math.sin(t*14-v)*t];
    };
    for(let i=0;i<13;i++){
      const a=i/13,b=(i+1)/13;
      for(const [l,r,c] of [[0,.43,col],[.43,.5,trim],[.5,.57,trim],[.57,1,col]]){
        const cloth=[point(a,l),point(a,r),point(b,r),point(b,l)];
        for(const t of sides)face(cloth,c,[x+s*a*length,h,5*t],76,
          [l,1-a,r,1-a,r,1-b,l,1-b]);
      }
    }
  }
  fly(top-.22,3.96,1.82,0xff321d,0xffba3a);
  fly(top-2.37,2.61,.79,0xffbe35,0xf45921);
}

// The plaque rises above the concrete lintel but its lower lip is flush
// with the opening. Pinstripes follow the actual curved edge of the sign.
function plaque({box,pane,text,face}){
  const crown=t=>8.129-1.366*t*t;
  const bottom=5.045,w=4.791;
  const edge=[0,6,-.45];
  for(let i=0;i<28;i++){
    const l=i/14-1,r=(i+1)/14-1;
    const at=(t,d,z)=>[t*w,crown(t)-d,z];
    const strip=(a,b,c)=>face([at(l,a,-1.044),at(r,a,-1.044),
      at(r,b,-1.044),at(l,b,-1.044)],c,edge,enamel);
    face([at(l,0,-.656),at(r,0,-.656),at(r,0,-1.044),at(l,0,-1.044)],oxblood,edge,metal);
    face([at(l,0,-.656),at(r,0,-.656),[r*w,bottom,-.656],[l*w,bottom,-.656]],oxblood,[0,6,-.85],metal);
    strip(0,.089,oxblood);strip(.089,.171,gold);strip(.171,.25,red);strip(.25,.286,0xffaf52);
    face([at(l,.286,-1.044),at(r,.286,-1.044),[r*w,bottom,-1.044],[l*w,bottom,-1.044]],
      red,edge,enamel);
  }
  box(0,5.075,-.861,w*2,.112,.432,oxblood,metal);
  pane(0,5.173,-1.052,9.426,.068,gold,enamel);
  for(const s of sides){
    box(s*w,5.9,-.851,.065,1.716,.42,oxblood,metal);
    pane(s*(w-.104),5.9,-1.056,.061,1.506,gold,enamel);
    for(let i=0;i<3;i++){
      const x=s*(2.41+i*.582),y=6.112;
      for(const v of sides){
        face([[x,y,-1.06],[x+s*.34,y+v*.408,-1.06],[x+s*.663,y+v*.408,-1.06],
          [x+s*.322,y,-1.06]],i===2?0xfdad3b:cream,edge,enamel);
      }
    }
  }
  text('梧桐里',.032,6.426,-1.072,4.971,2.838,0x812112);
  text('梧桐里',0,6.493,-1.093,4.971,2.838,0xfff6d5,luminous);
}

function gate(m){
  const {box,light,child}=m;
  box(0,6,0,11.1,2,1.4,chalk,71);
  box(0,6.874,0,11.422,.214,1.626,jade,71);
  box(0,7.051,0,11.726,.159,1.834,chalk,71);
  box(0,7.169,0,11.816,.077,1.846,iron,metal);
  box(0,5.083,0,11.24,.154,1.466,mint,71);
  for(const s of sides){
    const x=5*s;
    box(x,2.5,0,1.1,5,1.4,chalk,71);
    box(x,.354,0,1.1,.708,1.467,jade,71);
    box(x,.077,0,1.1,.154,1.545,iron,70);
    box(x,.737,0,1.1,.079,1.521,0x9f9c89,70);
    box(x,4.772,0,1.1,.422,1.548,mint,71);
    box(x,4.961,0,1.1,.078,1.597,jade,metal);
    box(x,2.65,-.731,.818,3.65,.088,mint,71);
    box(x,2.65,-.786,.652,3.44,.032,chalk,70);
    for(const h of [1.18,1.346,1.512])box(x,h,-.826,.436,.052,.071,brass,metal);
    // Brass porch lights with a milk glass centre.
    box(x,3.471,-.888,.407,.951,.201,iron,metal);
    box(x,3.474,-1.013,.292,.77,.246,cream,bulb);
    for(const d of sides){
      box(x+d*.172,3.474,-1.086,.038,.8,.172,brass,metal);
      box(x,3.474+d*.419,-1.047,.471,.103,.366,iron,metal);
    }
    light(x,3.457,-1.186,1.01,1.34,0xffbb57);
    child(x,0,0).contact(.91,.58);
    flag(m,s);
  }
  plaque(m);
}

function panel({face},x,y,z,w,h,id){
  const u=(id%8+.015)/8,v=1-(Math.floor(id/8)+.985)/6;
  const a=u+((id>=32?2:1)-.03)/8,b=v+.97/6;
  face([[x-w/2,y,z],[x-w/2,y+h,z],[x+w/2,y+h,z],[x+w/2,y,z]],
    0xf3f0e3,[x,y,z+1],73,[u,v,u,b,a,b,a,v]);
}

function flats(block){
  const {box:solid,child:part}=block;
  const rear=part(0,0,17.959,Math.PI);
  solid(0,8.114,14.5,4.2,9.392,6.918,0xb9b9a7,71);
  solid(0,12.905,14.5,19,.19,7,chalk,70);
  solid(0,12.674,11.085,19,.203,.174,jade,71);
  for(let i=1;i<4;i++){
    panel(block,0,3.09*i+.777,11.012,1.35,1.942,i+1);
    panel(rear,0,3.09*i+.777,-.028,1.35,1.942,i+3);
    solid(0,3.09*i+.703,10.891,1.624,.141,.362,0xacae9e,71);
  }
  // Set the wings back a metre. Even the projecting balconies stay
  // within the apartment's collision footprint.
  const m=part(0,0,1),{box,child}=m;
  for(const s of sides){
    box(s*5.787,6.405,13.98,7.374,12.81,5.958,0xe6deca,70);
    box(s*5.787,.699,13.976,7.392,1.398,5.976,mint,70);
    box(s*5.787,.118,13.969,7.398,.236,5.996,iron,70);
    const end=child(s*9.474,0,13.98,-s*Math.PI/2);
    const drain=s*2.475;
    box(drain,6.333,10.909,.119,12.666,.145,0x988f7f,metal);
    for(let i=0;i<4;i++){
      const h=i*3.09+.375;
      box(drain,h+.247,10.9,.159,.082,.181,0x7a5141,metal);
      panel(end,0,h+.715,-.024,1.73,1.58,i+1);
      for(const x of [4,7.64])panel(rear,s*x,h+.684,-.032,1.902,1.536,i+3);
      panel(m,s*4.043,h+.702,10.972,1.93,1.555,i===0?11:i+(s>0?2:0));
      box(s*4.043,h+.644,10.827,2.145,.096,.38,0xbdbdaf,71);
      if(i===1||i===2&&s<0){
        box(s*4.315,h+.253,10.764,.885,.58,.445,0xc5c5b9,metal);
        panel(m,s*4.315,h-.021,10.528,.863,.545,20);
        box(s*4.315,h-.087,10.749,.91,.064,.467,0x79584c,metal);
      }
      const x=s*7.343;
      box(x,h+.149,10.602,3.187,1.038,.821,i?chalk:mint,71);
      panel(m,x,h+.665,10.175,3.187,2.085,i?32+(s<0?i:4+i)*2:12);
      box(x,h+2.729,10.577,3.287,.148,.941,chalk,71);
      box(x,h+.666,10.168,3.254,.087,.163,0xb6b9ae,71);
      for(const d of sides){
        const side=child(x+d*1.59,0,10.575,-d*Math.PI/2);
        panel(side,0,h+.665,-.003,.808,2.085,i+4);
      }
    }
  }
}

function plant({face,box},x,z,r){
  const h=r*1.74;
  box(x,h*.5,z,r*1.62,h,r*1.62,0xa54c2e,70);
  box(x,h-.035,z,r*1.884,.087,r*1.884,0xc57448,70);
  box(x,h,z,r*1.65,.032,r*1.65,0x4c3628,70);
  for(let j=0;j<22;j++){
    const a=j*2.4,k=r*(1.7+.62*Math.sin(j*7));
    const p=(t,y,u)=>[x+k*t*Math.sin(a)+u*Math.cos(a),y,z+k*t*Math.cos(a)-u*Math.sin(a)];
    const crest=h+r*(2.76+.72*Math.cos(11*j));
    const leaf=[p(0,h,0),p(.46,crest,-.065),p(1,crest-1.04*r,0),p(.46,crest,.077)];
    for(const s of sides)face(leaf,j%3===0?0x96ae47:0x4a7a32,[x,h+s*3,z]);
  }
}

function frontDoor(m){
  const {box,pane,child,text,light}=m;
  const wood=0x834627,ochre=0xb96e38;
  // An open leaf, warm transom and a second wall deeper in the apartment
  // give the light in the doorway a real parallax as the runner approaches.
  box(0,1.71,17.93,4.2,3.42,.14,0xffbf66,enamel);
  box(0,2.974,14.802,4.2,.89,.195,0xe5b680,enamel);
  box(0,2.719,14.667,1.72,.395,.118,wood,metal);
  pane(0,2.714,14.601,1.565,.281,0xffcb63,bulb);
  for(const s of sides){
    box(s*.329,2.71,14.579,.041,.325,.088,brass,metal);
    box(s*1.44,1.267,14.8,1.32,2.534,.198,0xe8b57d,enamel);
    box(s*1.44,.602,14.777,1.32,1.204,.249,0x7e997b,enamel);
    box(s*.796,1.282,14.683,.135,2.564,.261,wood,metal);
    box(s*1.034,1.434,14.619,.225,1.986,.079,red,enamel);
    const couplet=s<0?'福满家门':'春风入户';
    for(let j=0;j<4;j++)text(couplet[j],s*1.034,2.156-j*.475,14.57,.202,.25,gold,luminous);
  }
  box(0,2.475,14.644,1.753,.14,.259,wood,metal);
  box(-1.509,1.828,14.661,.534,.241,.117,0x24506c,metal);
  text('101',-1.509,1.828,14.596,.47,.211,cream,luminous);
  const door=child(-.742,0,14.729,-.925);
  door.box(.731,1.211,0,1.459,2.377,.095,wood,metal);
  for(const x of [.399,1.058])for(const [y,h] of [[.522,.78],[1.655,1.223]]){
    door.box(x,y,-.055,.57,h,.045,ochre,metal);
    door.pane(x,y,-.083,.504,h-.08,0x975332,metal);
  }
  door.face([[.73,1.19,-.092],[1.105,1.57,-.092],[.73,1.948,-.092],[.35,1.57,-.092]],
    red,[.73,1.57,1],enamel);
  door.text('福',.73,1.571,-.103,.425,.425,gold,luminous);
  door.box(1.294,1.018,-.125,.106,.214,.074,brass,metal);
  door.box(1.242,1.051,-.18,.19,.049,.059,gold,metal);
  box(.91,.433,16.667,1.66,.861,.627,wood,metal);
  box(.91,.887,16.66,1.75,.078,.682,ochre,metal);
  plant(m,.512,16.656,.136);
  light(.439,1.566,14.42,2.3,3.16,0xffa438);
}

function mailboxes({box,pane,text}){
  box(0,1.513,-.134,1.472,.884,.242,iron,metal);
  for(let i=0;i<8;i++){
    const x=(i%2-.5)*.721,y=1.824-Math.floor(i/2)*.208;
    box(x,y,-.265,.701,.193,.055,i===3?mint:jade,metal);
    pane(x-.061,y+.026,-.297,.416,.038,0x242825);
    box(x+.268,y,-.299,.028,.043,.052,brass,metal);
    text(String((1+Math.floor(i/2))*100+i%2+1),x-.258,y-.048,-.298,.142,.067,cream);
    if(i===2||i===7){
      box(x-.06,y+.03,-.325,.287,.023,.069,chalk);
      pane(x-.06,y-.027,-.361,.285,.12,cream);
      pane(x-.166,y-.006,-.363,.039,.036,0x9c4930);
    }
  }
}

function porch(m){
  const {box,pane,text,light}=m;
  box(0,3.538,10.45,5.56,.255,1.47,0xc3c0ae,71);
  box(0,3.534,9.698,5.62,.183,.083,jade,71);
  box(0,3.682,10.461,5.68,.08,1.611,chalk,71);
  box(0,3.541,9.619,1.565,.472,.103,0x22566b,metal);
  pane(0,3.541,9.561,1.503,.405,cream);
  pane(0,3.541,9.553,1.462,.374,0x22566b,metal);
  text('一单元',0,3.554,9.537,1.196,.38,cream,luminous);
  for(const s of sides){
    box(s*2.059,1.704,11.543,.316,3.408,1.006,chalk,71);
    box(s*2.059,.691,11.54,.33,1.382,1.032,mint,71);
    box(s*2.055,.065,11.544,.359,.13,1.071,iron,70);
    box(s*2.061,.691,12.835,.179,1.382,3.595,0x738e74,enamel);
    box(s*2.06,1.383,12.835,.188,.047,3.595,iron,metal);
    plant(m,s*2.856,11.413,s===1?.355:.277);
  }
  for(const z of [11.58,13.96]){
    box(0,3.306,z,.097,.231,.097,iron,metal);
    box(0,3.155,z,.371,.074,.371,brass,metal);
    box(0,3.059,z,.27,.156,.27,cream,bulb);
    light(0,2.881,z,1.62,1.56,0xffca75);
  }
  mailboxes(m.child(-2.022,0,12.917,-Math.PI/2));
  // Three pairs of summer sandals on a low shoe rack beside the door.
  const rack=m.child(1.55,0,14.328);
  for(const s of sides)rack.box(s*.329,.257,0,.046,.514,.368,0x77533b);
  for(let i=0;i<3;i++){
    const y=.073+i*.207,x=.105*Math.sin(i*3.7),c=[0xaa4e38,0x458587,0xf0a22c][i];
    rack.box(0,y,0,.665,.034,.357,0xb38253);
    for(const s of sides){
      const shoe=rack.child(x+s*.079,y+.021,0,s*.14,i===2?.73:1);
      shoe.box(0,.013,0,.107,.025,.265,c);
      shoe.box(0,.049,.042,.119,.053,.087,c);
      shoe.box(0,.075,.042,.121,.011,.026,cream);
    }
  }
  frontDoor(m);
}

// Local origin on the finish line. The platform and collisions are
// supplied by the course, leaving a clear 8.9 × 5 metre opening.
export function finish(m){
  gate(m);

  flats(m);
  porch(m);
}
