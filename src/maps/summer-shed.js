const steel=36,chrome=0xb8b9ad,oxide=0x755844,coal=0x262b2a,teal=0x406c66;
const sides=[-1,1];

// A wheel lies in the yz plane. A black tread and two bands on each
// side leave an open centre so the spokes cast their own thin shadows.
function wheel({face,box,line},z,paint){
  const p=(t,x,r)=>[x,.34+r*Math.cos(t),z+r*Math.sin(t)];
  const step=Math.PI/9,hub=[0,.34,z];
  for(let i=0;i<18;i++){
    const a=i*step,b=(i+1)*step;
    const band=(x,r,u,s,c,center=hub)=>
      face([p(a,x,r),p(b,x,r),p(b,u,s),p(a,u,s)],c,center,steel);
    band(-.018,.34,.018,.34,0x191c1b);
    for(const sign of sides){
      const x=sign*.018;
      band(x,.34,x,.316,coal);
      band(x,.316,x,.302,chrome);
    }
    band(-.018,.302,.018,.302,0x838781,p(a,0,.42));
    if(i<3||i>14){
      band(-.032,.362,.032,.362,paint);
      band(-.032,.362,.032,.362,0x54564f,p(a,0,.44));
    }
    if(i<9){
      const spoke=[p(a-.009,0,.306),p(a+.009,0,.306),
        p(a+Math.PI-.009,0,.306),p(a+Math.PI+.009,0,.306)];
      for(const s of sides)face(spoke,0x96998f,[s,.34,z],steel);
    }
  }
  box(0,.34,z,.122,.045,.045,chrome,steel);
  for(const s of sides)line([s*.045,.34,z],p(Math.PI/3,s*.03,.362),.012,chrome,steel);
}

function basket({line,face,box},wire){
  // The flared sides are strips rather than solid panels.
  box(0,.732,-.599,.319,.019,.234,wire,steel);
  for(let i=0;i<4;i++){
    const x=i%2?.16:-.16,z=i%2?-.116:.116;
    const p=(t,h)=>[(i<2?x*t:x)*(1+.22*h),.733+.224*h,
      -.6+(i<2?z:z*t)*(1+.22*h)];
    line(p(-1,1),p(1,1),.016,wire,steel);
    const inside=[0,.85,-.6],outside=p(0,.5);
    outside[0]*=2;outside[2]=2*outside[2]+.6;
    for(const c of [inside,outside]){
      for(let j=-3;j<=3;j++){
        const u=j*.326;
        face([p(u-.023,0),p(u+.023,0),p(u+.023,1),p(u-.023,1)],wire,c,steel);
      }
      for(const v of [.34,.66])
        face([p(-1,v),p(1,v),p(1,v+.03),p(-1,v+.03)],wire,c,steel);
    }
  }
  line([0,.73,-.545],[0,.74,-.419],.035,chrome,steel);
}

function bicycle(m,id){
  const {line,box,face}=m;
  const paint=[0x245a55,0x34373c,0x92392d,0x395d73,0x232924][id];
  const tube=(a,b,d=.032,c=paint)=>line(a,b,d,c,steel);
  const fork=[0,.704,-.437],head=[0,.853,-.387],seat=[0,.823,.213],crank=[0,.303,.106];
  wheel(m,-.54,paint);wheel(m,.54,paint);
  tube(fork,head,.049);tube(fork,crank,.041);tube(crank,seat,.04);
  tube(head,id%2?seat:[0,.51,.15]);
  tube(seat,[0,.922,.232],.032,chrome);
  box(...fork,.129,.04,.042,paint,steel);
  for(const s of sides){
    const back=[s*.048,.34,.54];
    tube([s*.049,.34,-.54],[s*.049,.704,-.437],.026);
    tube(back,seat,.019);tube(back,crank,.024);
    tube(back,[s*.061,.774,.667],.016,chrome);
    tube([0,1.013,-.342],[s*.253,1.055,-.287],.025,chrome);
    tube([s*.253,1.055,-.287],[s*.255,1.047,-.149],.035,coal);
  }
  tube(head,[0,1.013,-.342],.029,chrome);
  box(.154,1.062,-.307,.052,.041,.055,chrome,steel);
  box(0,.926,.238,.169,.058,.159,0x3f342f);
  box(0,.929,.131,.083,.048,.109,0x3f342f);
  // Rear luggage rack, red reflector, enclosed chain and crank.
  box(0,.771,.52,.153,.026,.494,0x777c76,steel);
  box(0,.747,.757,.096,.061,.028,0xac3020,steel);
  const guard=[[.012,.231],[-.003,.343],[.081,.397],[.57,.378],[.579,.309],[.127,.212]];
  const cover=x=>guard.map(([z,h])=>[x,h,z]);
  const inside=cover(.048),outside=cover(.071),center=[.06,.31,.26];
  for(let j=0;j<6;j++){
    const k=(j+1)%6;
    face([inside[j],inside[k],outside[k],outside[j]],paint,center,steel);
  }
  for(const p of [inside,outside]){
    face([p[0],p[1],p[2],p[5]],paint,center,steel);
    face([p[5],p[2],p[3],p[4]],paint,center,steel);
  }
  for(const s of sides){
    tube([s*.083,.303,.106],[s*.083,.303+s*.126,.106+s*.097],.021,chrome);
    box(s*.131,.303+s*.126,.106+s*.097,.114,.032,.071,coal);
  }
  box(0,.303,.106,.176,.066,.06,chrome,steel);
  tube([-.027,.281,.223],[-.201,.009,.34],.019,oxide);
  if(id!==1)basket(m,id===2?0x928369:0x474e49);
  else{
    box(0,.809,-.482,.093,.09,.142,chrome,steel);
    m.pane(0,.809,-.555,.078,.074,0xf4e0b0);
  }
  m.contact(.525,.65);
}

export function shed(m,i){
  const {box,line,face}=m;
  const cream=0xe6dec1,edge=i===1?0x647e7e:teal;
  // The solid posts and walkable roofing are supplied by the course.
  for(const s of sides){
    box(s*2.35,2.293,3.075,.177,.148,6.15,edge,steel);
    box(s*2.435,2.338,3.075,.118,.06,6.15,chrome,steel);
    for(const z of [.28,5.87]){
      box(s*2.29,.11,z,.228,.22,.228,0x6b756a,70);
      box(s*2.29,.313,z,.19,.118,.19,cream,steel);
      line([s*2.29,1.79,z],[s*1.72,2.308,z],.065,edge,steel);
    }
  }
  for(const z of [.28,3.075,5.87])box(0,2.304,z,4.62,.125,.113,edge,steel);
  const x=-2.435,z=5.87;
  box(x,1.236,z,.093,2.242,.093,0x928f81,steel);
  for(const h of [.34,1.65,2.19])box(x,h,z,.119,.047,.117,oxide,steel);
  line([x,.16,z],[x,.077,z+.196],.089,0x928f81,steel);
  box(-1.432,2.226,.21,1.29,.279,.043,0x275b57,steel);
  m.pane(-1.432,2.226,.186,1.235,.232,cream);
  m.text('自行车棚',-1.432,2.226,.182,.99,.188,0x24534c);

  const stripe=(a,b,u,v)=>face([[a,.007,u],[b,.007,u],[b,.007,v],[a,.007,v]],
    0xc9bc8b,[a,-1,u],35);
  for(const a of [-2.425,-1.588])stripe(a,a+.046,.596,5.54);
  for(const v of [.596,3.041,5.494])stripe(-2.379,-1.588,v,v+.046);
  bicycle(m.child(-2.014,0,i===1?2.41:1.726,.038),[0,2,3][i]);
  if(i!==1)bicycle(m.child(-1.997,0,4.397,Math.PI-.046),i===0?1:4);
}
