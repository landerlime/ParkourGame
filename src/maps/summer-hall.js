// Coordinates are relative to the corner pickup, on the existing terrace.
// Each wall has its own local x axis with positive z pointing into the hall.
const turn=Math.PI/2,sides=[-1,1],deck=4,height=5.94,depth=.42;
const walls=[
  {x:-8,z:0,q:1,half:6.58,door:true,windows:[[-5.111,1.896],[5.111,1.896]]},
  {x:0,z:7,q:2,half:8,door:true,windows:[[-5.797,2.81],[5.797,2.81]]},
  {x:8,z:0,q:3,half:6.58,windows:[[-4.178,3.62],[4.178,3.62]]},
  {x:0,z:-7,q:0,half:8,windows:[[-5.316,3.4],[0,3.42],[5.316,3.4]]}
];
const tables=[[4.36,-.285,1],[.595,-4.446,0]],benchXs=[-5.166,5.166];
const metal=36,lit=40,lamp=42,fanBlade=45;
const white=0xf6f2dc,teal=0x326c67,mint=0x679684,iron=0x30403e,
  steel=0xb0b1a1,wood=0x99603b,red=0xb82618,navy=0x23506a,yellow=0xffc650,brass=0xbf9d4f;

export function hallLayout(g){
  const a=g.turn(128,-152,0,'activity');
  // gallery.turn rotates x and z only. Both shell and furniture stand
  // on the four metre terrace, matching the model origin in hall().
  const block=part=>(id,l,r,b,t,y,h,skin)=>part.box(id,l,r,b,t,deck+y,deck+h,skin);
  const box=block(a);
  for(const {x,z,q,half,door,windows} of walls){
    const wall=block(a.turn(x,z,q,'wall'+q));
    const openings=windows.map(([u,w])=>[u-w/2,u+w/2,1.32,4.312]);
    if(door)openings.splice(1,0,[-3.44,3.44,0,4.806]);
    let p=-half;
    for(const [l,r,b,t] of openings){
      wall('pier',p,l,0,depth,0,height,'lime');
      wall('lintel',l,r,0,depth,t,height,'lime');
      if(b){
        wall('sill',l,r,0,depth,0,b,'lime');
        wall('window',l,r,.15,.27,b,t,'grille');
      }
      p=r;
    }
    wall('pier',p,half,0,depth,0,height,'lime');
    if(door){
      for(const x of [-3.44,3.2])wall('jamb',x,x+.24,0,.48,0,4.714,'grille');
      wall('track',-3.44,3.44,0,.48,4.714,4.806,'grille');
    }
  }
  // The glazed opening admits sunlight from the south-east. Its centre
  // is offset from the pickup to match the angle of the summer sun.
  for(const [l,r,b,t] of [[-8,.27,-7,7],[6.44,8,-7,7],[.27,6.44,-7,.08],[.27,6.44,4.886,7]])
    box('roof',l,r,b,t,height,height+.345,'oldTile');
  box('skylight',.27,6.44,.08,4.886,height,height+.345,'grille');
  for(const [x,z,q] of tables){
    const t=block(a.turn(x,z,q,'table'));
    t('top',-1.37,1.37,-.763,.763,0,.76,'grille');
    t('net',-.024,.024,-.841,.841,.76,.923,'grille');
  }
  for(const x of benchXs)box('bench',x-1.39,x+1.39,5.637,6.079,0,.455,'grille');
  box('bag',5.255,5.981,5.692,6.058,.455,.93,'grille');
  box('flask',-6.15,-5.66,5.78,5.957,.455,.97,'grille');
  box('cabinet',6.94,7.56,-1.838,1.838,0,2.075,'grille');
}

function windowFrame({box},x,w){
  for(const s of sides)box(x+s*(w-.068)*.5,2.816,.219,.068,2.992,.113,iron,metal);
  for(const y of [1.358,3.573,4.276])box(x,y,.21,w,.074,.127,iron,metal);
  const n=Math.ceil(w/.808);
  for(let i=1;i<n;i++)box(x+w*(i/n-.5),2.816,.21,.041,2.94,.089,iron,metal);
  box(x,1.328,.202,w+.191,.108,.633,0xb6b4a8,71);
}

function curtains({face,box},x,w){
  box(x,4.404,.55,w+.412,.054,.05,wood,metal);
  for(const s of sides){
    const point=(u,j)=>{
      const across=[.605,.227,.444][j],inset=[.095,.12,.062][j];
      const z=.585+(j===1?.036:.093)*Math.cos(u*Math.PI*8);
      return [x+s*(w/2+inset-across*u),[4.399,2.25,1.198][j],z];
    };
    for(let i=0;i<8;i++)for(let j=0;j<2;j++){
      const a=i/8,b=(i+1)/8;
      const pleat=[point(a,j),point(b,j),point(b,j+1),point(a,j+1)];
      for(const d of sides)face(pleat,i%2?0xcdad77:0xe3cb96,[pleat[0][0],2.4,d*6],
        76,[a,1-j/2,b,1-j/2,b,.5-j/2,a,.5-j/2]);
    }
    box(x+s*w/2,2.257,.582,.287,.092,.145,0x9d5e38);
  }
}

function portal({box,pane,text,child},entry){
  // Folded steel doors stack on the jambs, clear of both running lines.
  for(const s of sides){
    box(s*3.443,2.404,.215,.207,4.808,.504,teal,metal);
    for(let j=0;j<4;j++)box(s*(3.355-.037*j),2.351,.062+j*.121,.094,4.7,.091,
      j%2?mint:iron,metal);
    box(s*3.219,1.121,.008,.048,.497,.13,steel,metal);
    box(s*3.608,1.431,-.069,.186,.28,.098,0xbab8a2,metal);
    pane(s*3.608,1.438,-.124,.076,.111,iron);
  }
  box(0,4.796,.217,6.932,.164,.522,teal,metal);
  box(0,5.893,-.319,7.369,.163,.978,0xb7ae95,71);
  box(0,5.323,-.108,5.67,.95,.254,0x742819,metal);
  pane(0,5.335,-.241,5.55,.836,white);
  pane(0,5.335,-.253,5.49,.777,red);
  text('乒 乓 球 室',0,5.332,-.277,3.754,.83,white,lit);
  const back=child(0,0,.46,Math.PI);
  back.box(0,5.349,0,3.864,.771,.101,teal,metal);
  back.text(entry?'车 棚 巷':'三 号 院',0,5.351,-.061,2.537,.612,white,lit);
}

function structure({child,box}){
  for(const {x,z,q,half,door,windows} of walls){
    const wall=child(x,0,z,q*turn);
    for(const [u,w] of windows){
      windowFrame(wall,u,w);
      if(q===3||q===0&&u===0)curtains(wall,u,w);
    }
    if(door)portal(wall,q===1);
    for(const [l,r] of door?[[-half,-3.445],[3.445,half]]:[[-half,half]]){
      wall.box((l+r)/2,.617,.21,r-l,1.234,.457,mint,70);
      wall.box((l+r)/2,1.257,.21,r-l,.052,.469,teal,metal);
      wall.box((l+r)/2,.09,.21,r-l,.18,.488,iron,70);
    }
    wall.box(0,6.231,.176,half*2,.161,.547,teal,71);
    wall.box(0,5.752,.442,half*2,.184,.289,0xb8b5a4,70);
  }
  for(const x of [.27,6.44])box(x,6.322,2.48,.185,.164,5.06,teal,metal);
  for(const z of [.08,4.886])box(3.356,6.322,z,6.198,.164,.198,teal,metal);
  for(let i=1;i<6;i++)box(.27+6.17*i/6,6.286,2.484,.067,.105,4.826,iron,metal);
  for(const z of [1.312,2.847,4.225])box(3.356,6.258,z,6.195,.099,.063,iron,metal);
  for(const x of [-5.877,-1.483,6.448])box(x,5.811,0,.254,.256,13.33,0xcecab4,70);
}

function fan({box,face}){
  box(0,5.873,0,.249,.153,.249,mint,metal);
  box(0,5.544,0,.049,.644,.049,iron,metal);
  box(0,5.208,0,.306,.148,.306,teal,metal);
  box(0,5.109,0,.208,.072,.208,0xb8b498,metal);
  // Blade UVs are radial offsets in rendered XZ coordinates, after the
  // game Z axis is mirrored on upload. A slight pitch catches the light.
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3,p=(r,w)=>[r*Math.cos(a)-w*Math.sin(a),5.205+.194*w,r*Math.sin(a)+w*Math.cos(a)];
    const blade=[p(.085,-.049),p(.14,.071),p(1.085,.158),p(1.181,-.096)];
    for(const s of sides)face(blade,0x528473,[0,5.2+s,0],fanBlade,blade.flatMap(([x,y,z])=>[x,-z]));
  }
}

function pendant({box,light}){
  for(const s of sides){
    box(s*.639,5.702,0,.019,.484,.019,iron,metal);
    box(0,5.347,s*.087,1.502,.057,.046,white,lamp);
  }
  box(0,5.429,0,1.744,.117,.288,0x95a498,metal);
  light(0,5.271,0,1.417,.813,0xffdd96);
}

function paddle({box,face},c){
  const p=(i,h)=>[.078*Math.cos(i*Math.PI/7),h,.085*Math.sin(i*Math.PI/7)];
  for(let i=0;i<14;i++){
    face([[0,.019,0],p(i,.019),p(i+1,.019)],c,[0,0,0]);
    face([p(i,.019),p(i+1,.019),p(i+1,0),p(i,0)],0xc3915b,[0,.01,0]);
  }
  box(0,.012,.123,.031,.023,.127,wood);
  box(0,.025,.132,.016,.003,.107,0xe7bc79);
}

function ball({face},x,y,z){
  const p=i=>[x+.022*Math.cos(i*Math.PI/4),y,z+.022*Math.sin(i*Math.PI/4)];
  for(let i=0;i<8;i++)for(const s of sides)
    face([p(i),p(i+1),[x,y+s*.023,z]],yellow,[x,y,z]);
}

function table(m,index){
  const {box,face,child}=m;
  const paint=index?0x256360:0x215577;
  box(0,.729,0,2.74,.062,1.526,paint,metal);
  box(0,.639,0,2.594,.127,1.411,iron,metal);
  const stripe=(l,r,a,b)=>face([[l,.762,a],[r,.762,a],[r,.762,b],[l,.762,b]],white,[0,0,0]);
  stripe(-1.34,1.34,-.006,.006);
  for(const s of sides){
    stripe(s*1.327,s*1.365,-.759,.759);
    stripe(-1.329,1.329,s*.722,s*.759);
    box(0,.72,s*.765,2.736,.016,.01,white,metal);
    box(s*.94,.29,0,.048,.047,1.154,teal,metal);
    for(const d of sides){
      const x=s*.94,z=d*.563;
      box(x,.317,z,.062,.634,.062,teal,metal);
      box(x,.038,z,.077,.076,.083,iron,metal);
      child(x,0,z).contact(.159,.62);
    }
    box(0,.818,s*.821,.036,.235,.038,iron,metal);
    box(0,.683,s*.763,.082,.029,.165,iron,metal);
  }
  // Open weave net with a stitched white tape along the top edge.
  box(0,.913,0,.016,.023,1.673,white);
  const net=(l,r,a,b)=>{
    for(const s of sides)face([[0,a,l],[0,b,l],[0,b,r],[0,a,r]],iron,[s,.737,0],metal);
  };
  for(let i=0;i<33;i++)net(i*.05-.804,i*.05-.796,.762,.902);
  for(let i=0;i<5;i++)net(-.818,.818,.768+i*.03,.776+i*.03);
  paddle(child(-.951,.764,.279,.907),0xc33b27);
  if(!index)paddle(child(.969,.764,-.396,-.562),0x252728);
  ball(m,.266,.784,-.219);
  m.contact(1.13,.42);
}

function bench(m){
  const {box,child}=m;
  for(let j=-1;j<=1;j++)box(0,.429,j*.151,2.78,.052,.14,j?wood:0xab7546);
  box(0,.307,0,2.409,.074,.056,teal,metal);
  for(const s of sides){
    box(s*1.113,.21,0,.071,.42,.324,teal,metal);
    box(s*1.113,.025,0,.148,.05,.418,iron,metal);
    child(s*1.113,0,0).contact(.248,.51);
  }
}

function thermos({box}){
  box(0,.207,0,.165,.414,.165,0xbd4935,metal);
  box(0,.422,0,.137,.06,.137,steel,metal);
  box(0,.477,0,.106,.067,.106,0x8d3527,metal);
  for(const h of [.105,.338]){
    box(.107,h,0,.095,.024,.039,iron,metal);
    box(0,h,0,.17,.017,.17,yellow,metal);
  }
  box(.147,.223,0,.028,.242,.039,iron,metal);
  box(-.29,.063,0,.11,.126,.11,white,metal);
  box(-.29,.123,0,.122,.011,.122,navy,metal);
  box(-.358,.075,0,.039,.059,.023,white,metal);
}

function cabinet(m){
  const {box,pane,child}=m;
  // An old varnished equipment cupboard faces players coming up the ramp.
  box(0,1.036,.261,3.667,2.072,.089,0x61402b);
  for(const y of [.091,.557,1.071,1.54,2.046])box(0,y,0,3.661,.056,.613,wood);
  for(const x of [-1.802,-.942,0,.942,1.802])box(x,1.044,0,.068,2.037,.585,wood);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.893;
    box(x,.568,-.296,.87,.94,.042,0xa87146);
    pane(x,.568,-.322,.741,.818,0x885537);
    box(x+(i%2?-.313:.313),.817,-.341,.054,.057,.042,brass,metal);
  }
  for(let i=0;i<12;i++){
    const x=-1.687+i*.061,h=.264+Math.sin(i*17)*.051;
    box(x,1.098+h*.5,-.102,.057,h,.232,[navy,0xad4934,0xbfa575,teal][i%4]);
    pane(x,1.152,-.223,.05,.037,white);
  }
  for(let i=0;i<4;i++){
    const h=1.129+.072*i;
    box(1.374,h,-.06,.519,.065,.344,i%2?0xeac994:0xe6daba);
    pane(1.374,h,-.239,.487,.016,red);
  }
  thermos(child(-1.356,1.568,-.053,0,.861));
  child(.34,0,0).contact(1.07,.57);
  child(-1,0,0).contact(.735,.48);
}

function bannerAndClock({box,pane,text,face,line}){
  box(0,5.008,-.093,11.971,.96,.085,red);
  pane(0,5.008,-.145,11.801,.841,0xc33422);
  text('友 谊 第 一   比 赛 第 二',0,5.021,-.172,10.282,.786,0xffe9aa,lit);
  for(const s of sides)box(5.906*s,5,-.126,.041,1.133,.073,wood);
  // A faded cream wall clock, stopped shortly after four.
  const p=(i,r,z)=>[r*Math.sin(i*Math.PI/12),4.068+r*Math.cos(i*Math.PI/12),z];
  for(let i=0;i<24;i++){
    const c=[0,4.068,0];
    face([p(i,.351,-.164),p(i+1,.351,-.164),p(i+1,.31,-.173),p(i,.31,-.173)],teal,c,metal);
    face([p(i,.31,-.174),p(i+1,.31,-.174),p(0,0,-.174)],white,c);
    if(i%2===0)face([p(i-.123,.233,-.179),p(i-.123,.293,-.179),
      p(i+.123,.293,-.179),p(i+.123,.233,-.179)],iron,c);
  }
  line(p(0,0,-.192),p(8.56,.165,-.192),.021,iron,metal);
  line(p(0,0,-.2),p(6.4,.237,-.2),.013,iron,metal);
}

function gymBag({line,box,pane}){
  box(0,.163,0,.608,.326,.304,navy);
  box(0,.344,0,.531,.062,.264,navy);
  box(0,.378,0,.485,.014,.031,brass,metal);
  for(const s of sides){
    box(s*.326,.132,0,.057,.211,.24,teal);
    box(s*.157,.178,0,.058,.355,.321,white);
    line([s*.157,.329,-.142],[s*.082,.47,-.054],.036,white);
  }
  line([-.087,.466,-.054],[.087,.466,-.054],.041,iron);
  pane(0,.169,-.155,.181,.083,red);
  for(let i=-1;i<=1;i++)pane(i*.037,.169,-.159,.018,.051,white);
}

export function hall(m){
  const room=m.child(128,deck,-152);
  structure(room);
  for(const [x,z] of [[-3.651,1.379],[2.55,-3.526]])fan(room.child(x,0,z));
  for(const [x,z] of [[-4.58,-3.77],[-3.52,4.662],[1.795,-1.13],[5.217,-4.471]])
    pendant(room.child(x,0,z));
  for(const [i,[x,z,q]] of tables.entries())table(room.child(x,0,z,q*turn),i);
  for(const x of benchXs)bench(room.child(x,0,5.858));
  thermos(room.child(-5.808,.46,5.869));
  gymBag(room.child(5.617,.459,5.875,-.124));
  cabinet(room.child(7.25,0,0,turn));
  bannerAndClock(room.child(7.58,0,0,turn));
}
