import {CanvasTexture} from 'three';
import {random} from '../geometry.js';
import glazing from '../../assets/summer-flats.webp';

// Last two rows are eight rectified window swatches. Source: Nikolamikovic82,
// "Shanghai, apartment building 2" (CC0), Wikimedia Commons, 6 August 2024.
// https://commons.wikimedia.org/wiki/File:Shanghai,_apartment_building_2.jpg
// The rest are drawn at load time so this atlas costs one texture sampler.
export async function flatWindows(){
  const photo=new Image();
  photo.src=glazing;
  await photo.decode();
  const canvas=document.createElement('canvas'),s=256;
  canvas.width=s*8;canvas.height=s*6;
  const c=canvas.getContext('2d'),rng=random(1996);
  function cell(i,width=1){
    c.save();c.translate(i%8*s,Math.floor(i/8)*s);
    c.scale(width,1);
    c.beginPath();c.rect(0,0,s,s);c.clip();
  }
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function wash(x,y,w,h,stops,horizontal=false){
    const g=c.createLinearGradient(x,y,horizontal?x+w:x,horizontal?y:y+h);
    stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));
    rect(x,y,w,h,g);
  }
  function text(label,x,y,size,col){
    c.fillStyle=col;
    c.font='bold '+size+'px "Songti SC","Noto Serif CJK SC",serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(label,x,y);
  }
  function trim(x,y,w,h,color){
    rect(x,y,w,h,color);
    rect(x,y,w,1,'#e6e3ccc5');rect(x,y,1,h,'#fdfad7aa');
    rect(x+w-2,y,2,h,'#181d1a66');rect(x,y+h-2,w,2,'#161a1bae');
  }
  function shade(){
    wash(0,0,s,s,['#090f10aa','#07151a00','#7f9f9d0f','#a6b3a528','#10181430']);
    wash(0,0,s,s,['#1415166e','#14151600','#14151600','#14151600','#242b3247'],true);
  }
  function grille(){
    for(let i=0;i<13;i++)trim(12+i*19.4,0,3.15,256,'#485050');
    for(const y of [11,62,193,246])trim(0,y,256,4,'#5c615d');
  }
  function window(i){
    const frame=['#c6c4b3','#858f8e','#9ab7b4','#625b50'][i%4];
    const curtain=['#968d76','#625f63','#6a7363','#995f52','#576b70','#b5ae9a'][i%6];
    const cols=i%3===2?2:3;
    rect(0,0,s,s,'#191d1f');
    wash(8,8,240,240,['#253536','#263834','#121d20','#161918']);
    const left=12+80*rng(),right=i%4===1?left+3:125+107*rng();
    for(let x=11;x<248;x++){
      if(x>left&&x<right)continue;
      const t=x/15+Math.sin(x/27)*.32;
      rect(x,34,1,210,curtain);
      rect(x,34,1,210,'rgba(15,23,22,'+(.27+.22*Math.cos(6.28*t)+.05*Math.cos(26*t))+')');
    }
    for(let j=0;j<4;j++){
      const x=96+rng()*115,h=18+28*rng();
      rect(x,242-h,12+21*rng(),h,['#6a6051','#5e6b6f','#313a31','#38474a'][j]);
      rect(x,248-h,12,4,'#bbab855c');
    }
    for(let j=0;j<cols;j++){
      const x=8+j*240/cols,w=240/cols;
      const opening=j===i%cols&&i%3!==1;
      if(!opening){
        const leaf=['#679bb74a','#cfdbcf32','#759ca373','#7691aa5e'][i%4];
        wash(x,9,w,235,['#12253840',leaf,'#b4cdc528','#20323626']);
        rect(x+4,20,w*.7,190,'#a2b8ad1c');
        for(let j=0;j<26;j++)rect(x+rng()*w,60+rng()*70,1,rng()*140,'#d3e7db11');
      }else rect(x,57,w,188,'#071211aa');
      trim(x-4,9,8,238,frame);
      trim(x,48,w,6,frame);
    }
    for(const y of [2,244])trim(0,y,s,11,frame);
    for(const x of [3,243])trim(x,0,10,256,frame);
    trim(0,245,s,8,'#bcb9a9');
    shade();
    if(i>=8)grille();
  }
  function door(index){
    const body=['#456b65','#335450','#595c56','#486667'][index];
    rect(0,0,s,s,'#151918');
    for(let j=0;j<2;j++){
      const x=6+j*122;
      trim(x,3,121,249,body);
      rect(x+9,14,103,105,'#151b1a');
      wash(x+12,17,97,99,['#202d2c','#425250','#212925']);
      for(let k=0;k<7;k++)trim(x+17+k*14,13,4,107,body);
      for(const y of [49,87])trim(x+8,y,105,5,body);
      for(let y=134;y<225;y+=53){
        rect(x+9,y,103,47,'#181d1c');
        trim(x+12,y+2,97,44,body);
      }
      trim(x+(j===0?104:11),109,6,28,'#aba590');
      if(index!==2){
        c.save();c.translate(x+60,93);c.rotate(Math.PI/4);
        rect(-23,-23,46,46,'#a13627');c.restore();
        text('福',x+60,93,27,'#d79a54');
      }
    }
    shade();
  }
  function fan(){
    wash(0,0,256,256,['#d9d7c8','#bbb9ab','#a7a89c']);
    rect(185,0,2,256,'#73766e');
    trim(196,25,48,20,'#46798d');
    for(let i=0;i<8;i++)rect(200,138+9*i,40,3,'#555956');
    c.save();c.translate(94,126);c.scale(.72,1);
    c.beginPath();c.arc(0,0,109,0,Math.PI*2);c.fillStyle='#282d29';c.fill();
    for(let i=0;i<3;i++){
      c.rotate(2.0944);
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(93,4,92,-94,36,-98);
      c.lineTo(-6,5);c.fillStyle='#4f5550';c.fill();
    }
    for(let i=0;i<31;i++){
      c.rotate(Math.PI*2/31);rect(0,0,110,2,'#c7c7ba');
    }
    c.strokeStyle='#9a9c96';c.lineWidth=3;
    for(let r=17;r<113;r+=8){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}
    c.restore();
  }
  for(let i=0;i<48;i++){
    cell(i,i>=32?2:1);
    if(i<16||i>=32)window(i%16);
    else if(i<20)door(i-16);
    else if(i===20)fan();
    else if(i<24){
      rect(0,0,s,s,['#c87065','#719295','#e4e4d1'][i-21]);
      for(let y=2;y<256;y+=14)rect(0,y,256,3,'#e9ece35c');
      for(let x=14;x<256;x+=32)rect(x,0,4,256,'#4e414238');
      for(let x=1;x<256;x++)rect(x,0,1,256,'rgba(23,34,37,'+(.09+.08*Math.sin(x*.11+Math.sin(x*.088)))+')');
    }else{
      rect(0,0,s,s,'#183853');
      rect(5,5,246,246,'#efede0');
      rect(10,10,236,236,'#245570');
      if(i<27){
        c.scale(1,2.7);
        text((i-23)+'单元',128,46,73,'#f2efdf');
      }else{
        text('梧桐里',128,60,42,'#f2efdf');
        text(''+[9,12,15,18,21][i-27],128,162,128,'#f7f5e9');
      }
    }
    c.restore();
    if(i>=32)i++;
  }
  const tex=new CanvasTexture(canvas);
  tex.anisotropy=4;
  for(let i=0;i<8;i++){
    cell(32+2*i,2);
    c.drawImage(photo,i%4*384,Math.floor(i/4)*208,384,208,0,0,s,s);
    shade();
    for(const x of [0,250])trim(x,0,6,256,'#b9b9ae');
    for(const y of [0,246])trim(0,y,s,10,'#989b91');
    c.restore();
  }
  return tex;
}
