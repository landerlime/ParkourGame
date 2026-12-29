export const PI=Math.PI,north=0,south=PI,east=PI/2,west=-east;
export const both=[-1,1],paper=0xece6ce,teal=0x467975,iron=0x433e37,red=0xb3362d,brass=0xbe9751;
export const flat=35,metal=36,glass=37,screen=39,luminous=40,print=41,boxLight=42,fluoro=43;
export const sin=Math.sin,cos=Math.cos;

// Turned enamel dial. 2:18 in the school, 8:44 in the shuttered mall.
export function clock({line,face,text,box,hand},mall=false){
  const casing=mall?0x75381f:0x507c75,ivory=mall?0xeddeb9:0xf7f4e3;
  const pt=(t,r,z)=>[sin(t)*r,cos(t)*r,z];
  for(let i=0;i<60;i++){
    const t=i*PI/30,u=(i+1)*PI/30;
    face([pt(t,1,.115),pt(t,1,0),pt(u,1,0),pt(u,1,.115)],casing,[0,0,0],metal);
    face([[0,0,.115],pt(t,1,.115),pt(u,1,.115)],casing,[0,0,0]);
    face([pt(t,1,0),pt(t,.948,-.021),pt(u,.948,-.021),pt(u,1,0)],casing,[0,0,.4],metal);
    face([pt(t,.948,-.021),pt(t,.912,0),pt(u,.912,0),pt(u,.948,-.021)],mall?brass:0xbdc3aa,[0,0,.54],metal);
    face([[0,0,.001],pt(t,.912,.001),pt(u,.912,.001)],ivory,[0,0,.2],mall?boxLight:flat);
    const thick=i%5===0;
    face([pt(t-.011,.88,-.003),pt(t+.011,.88,-.003),pt(t+.011,thick?.78:.837,-.003),pt(t-.011,thick?.78:.837,-.003)],iron,[0,0,.2]);
    if(thick){
      const [u,h]=pt(t,.685,0),s=String(i/5||12);
      text([s],u,h,-.005,s.length>1?.195:.154,.185,0x2c302e);
    }
  }
  for(const [a,l,w,depth,col] of [[mall?8.73:2.3,.54,.055,-.017,iron],[mall?8.8:3.6,.79,.038,-.031,iron]])
    line(pt(a*PI/6,-.106,depth),pt(a*PI/6,l,depth),w,col,metal,.01);
  const angle=(mall?3:11)*PI/6;
  hand(pt(angle,-.106,-.045),pt(angle,.85,-.045),.013,red);
  box(0,0,-.05,.08,.08,.018,red,metal);
}

