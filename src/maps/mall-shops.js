import {CanvasTexture} from 'three';
import {random} from '../geometry.js';

// One atlas for the recessed bays. Each cell spans a 9 m storefront between
// the piers. Keep the outermost pixels dark for the smaller mip levels.
const shops=[
  ['针纺织品','#306362','linen'],['钟表修理','#663727','closed'],
  ['家用电器','#275264','tv'],['时装专柜','#833632','coat'],
  ['文化用品','#673d24','books'],['香水专柜','#73504a','bottle'],
  ['照相器材','#34585a','closed'],['绸缎布匹','#85502d','linen'],
  ['皮鞋皮具','#47352d','closed'],['西服专厅','#254248','coat'],
  ['名茶荟萃','#2b5542','bottle'],['图书音像','#8b3023','books'],
  ['电视专柜','#72382c','tv'],['羊毛衫','#69432d','coat'],
  ['床上用品','#3c6157','linen'],['金银首饰','#771f1d','closed']
];

export function mallShops(){
  const canvas=document.createElement('canvas');
  const w=384,h=256;
  canvas.width=w*4;canvas.height=h*4;
  const c=canvas.getContext('2d'),rng=random(1999);
  const pick=a=>a[Math.floor(rng()*a.length)];
  const ink='#142028',brass='#b2a07b',cream='#edeedc';
  const goods=['#b15434','#c69051','#dbcfb2','#54767b','#858155','#854031','#362f27','#5f4942'];
  const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
  function fade(x,y,a,b,colors,side=false){
    const g=c.createLinearGradient(x,y,side?x+a:x,side?y:y+b);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    rect(x,y,a,b,g);
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(x-r,y-r,2*r,2*r,g);
  }
  function text(s,x,y,size,color){
    c.fillStyle=color;
    c.font='bold '+size+'px "Songti SC","SimSun","Noto Serif CJK SC",serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y);
  }
  function stock(type,x,y){
    // A single section of the shelving at the back of the shop.
    if(type==='coat'){
      rect(x,y-69,91,2,brass);
      for(let i=0;i<7;i++){
        const a=x+i*11,b=y-11*rng();
        c.fillStyle=pick(goods);c.beginPath();
        c.moveTo(a+10,y-65);c.lineTo(a,y-59);c.lineTo(a-2,b-13);
        c.lineTo(a+3,b-15);c.lineTo(a+4,b);c.lineTo(a+17,b);c.lineTo(a+18,y-60);c.fill();
        rect(a+12,y-58,3,40,'#100b0945');
        rect(a+5,y-58,3,6,cream);
      }
      return;
    }
    rect(x,y,94,4,'#35291e');rect(x,y,94,1,brass);
    for(let u=x+1;u<x+89;){
      const color=pick(goods);
      if(type==='tv'){
        rect(u,y-28,38,28,ink);rect(u+1,y-27,36,23,'#57514b');
        rect(u+3,y-25,27,19,pick(['#1b2324','#293337','#7ea69e']));
        for(const t of [22,16])rect(u+32,y-t,3,3,brass);
        u+=45;
      }else if(type==='linen'){
        const count=2+Math.floor(rng()*5);
        for(let j=0;j<count;j++){
          rect(u,y-5*j-5,24,5,pick(goods));rect(u,y-5*j-1,24,1,'#1209097a');
        }
        u+=30;
      }else{
        const bottle=type==='bottle',a=bottle?7:3+3*rng(),b=12+rng()*11;
        rect(u,y-b,a,b,color);rect(u+1,y-b+4,a-2,bottle?7:2,'#fff8d4b5');
        if(bottle)rect(u+2,y-b-3,3,3,brass);
        u+=a+(bottle?6:1);
      }
    }
  }
  function display(type,trim,warm,index){
    const door=[192,85,298][index%3];
    const tube=warm?'#ebe9b3':'#cbeeed';
    // Light falls from the recessed ceiling onto shelves and polished tile.
    fade(0,73,w,161,[ink,warm?'#786d47':'#536e77','#333b39',ink]);
    fade(0,223,w,33,['#8c978a','#3b4f53']);
    for(let i=0;i<4;i++){
      const x=8+i*92;
      rect(x,104,3,118,ink);
      if(type==='coat')stock(type,x+4,195);
      else for(let j=0;j<3;j++)stock(type,x+4,147+j*33);
      fade(x,104,93,119,['#150f0caa','#110f0d05','#110f0d5c'],true);
      if((i+index)%5!==0){
        rect(x+26,89,46,3,tube);
        rect(x+40,105,19,2,tube);
        glow(x+48,103,63,warm?'#ffe78577':'#b7f9eb6c');
      }
    }
    // A low wooden showcase either side of the entrance.
    for(const [a,b] of [[8,door-38],[door+38,w-8]]){
      const width=b-a;
      fade(a,184,width,64,[tube,'#585347','#212629']);
      for(let x=a+5;x<b-15;x+=18){
        const y=195+rng()*14;
        rect(x,y,13,217-y,pick(goods));rect(x+2,211,9,4,cream);
      }
      rect(a,218,width,30,trim);
      for(let y of [184,217,243])rect(a,y,width,2,brass);
      for(let x=a;x<b;x+=55)rect(x,184,2,61,brass);
      fade(a,185,width,60,['#fdf5dd57','#19303122','#201d1c99']);
    }
    for(const x of [door-35,door,door+35])rect(x,130,3,118,brass);
    rect(door-35,130,73,3,brass);
    for(const x of [door-5,door+6])rect(x,190,2,15,cream);
    if(index%3!==0){
      const x=index%3===2?48:336;
      rect(x-13,115,26,60,'#913a32');
      [...(index%2?'换季特卖':'优惠酬宾')].forEach((a,i)=>text(a,x,124+14*i,12,cream));
    }
    for(const x of [10,125,256,372]){
      rect(x,75,5,175,ink);rect(x,76,1,171,brass);
    }
    fade(0,76,w,173,['#caeef915','#2542514a','#101c2444']);
  }
  function shutter(index){
    const bottom=index%2?248:213;
    fade(0,74,w,bottom-74,[ink,'#65716b','#334047']);
    for(let y=78;y<bottom-5;y+=5){
      rect(0,y,w,2,'#131d1c6d');rect(0,y+2,w,1,'#ffffd03b');
    }
    rect(0,bottom-7,w,7,'#433732');
    rect(140,159,104,28,'#c5ba99');
    text('暂停营业',192,175,18,'#772c21');
  }
  shops.forEach(([name,trim,type],i)=>{
    c.save();c.translate(i%4*w,Math.floor(i/4)*h);
    c.beginPath();c.rect(0,0,w,h);c.clip();
    const closed=type==='closed',warm=i===3||i===10||i===14;
    rect(0,0,w,h,ink);
    if(closed)shutter(i);
    else display(type,trim,warm,i);
    // Enamel fascia, raised letters and brass reveals.
    rect(0,7,w,61,trim);
    fade(0,7,w,60,['#180b0669','#fff2aa19','#120c094f']);
    for(const y of [9,64])rect(0,y,w,2,brass);
    const pitch=i%2?50:58;
    [...name].forEach((a,j)=>{
      const x=192+(j-(name.length-1)/2)*pitch;
      text(a,x+2,41,38,ink);text(a,x,39,38,closed?brass:warm?'#fff0bb':cream);
    });
    for(const x of [0,w-10])fade(x,7,10,241,[ink,brass,'#543d27',ink],true);
    if(!closed)for(const x of [94,290]){
      rect(x-65,72,130,3,warm?cream:'#e6fff8');
      glow(x,73,91,warm?'#e6e7894d':'#94f4fb40');
    }
    fade(0,0,w,h,['#1917177c','#17181800','#10151508','#12141500','#0b0e0d85']);
    fade(0,0,w,h,['#191511a6','#14161800','#13171700','#14171900','#191610a6'],true);
    // A few fittings have failed, leaving only the corridor's cool spill.
    const unlit=closed||i===4||i===9||i===12;
    rect(0,0,w,h,unlit?'#0e202985':warm?'#1c322b21':'#0d2a3b38');
    c.restore();
  });
  const tex=new CanvasTexture(canvas);
  tex.anisotropy=4;
  return tex;
}
