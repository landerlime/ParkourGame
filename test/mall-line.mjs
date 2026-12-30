// View and key cues only. The runner gets no position or velocity correction.
// Distances are signed coordinates in the current forward direction.
// j jumps, h waits for a landing, s/u crouch/release, w waits for a
// wall before squaring the view, t steers toward a lateral coordinate.
const plans=[
  ['S', [9.58,'j'],[16.4,'h'],[24.85,'s'],[31.4,'u'],[36.2,'j'],[43.5,'h'],[52,'h'],[65.15,'E']],
  ['E',[0,'t',-66],[12.05,'j'],[18,'j',-26],[26,'w'],[34,'j',26],[43,'w'],[51,'j',-22],[60,'t',-63.9],[76.4,'j'],[83.75,'h'],[93,'s'],[99.5,'u'],[105.7,'j'],[112.9,'h'],[123,'t',-66]],
  ['E',[120,'t',-66],[137.16,'j'],[150.48,'j'],[175.12,'S'],[77.85,'j'],[92,'s'],[96.6,'u'],[99.85,'j'],[105,'t',176]],
  ['S',[105,'t',176],[116.19,'j'],[129.5,'j',-27],[135,'w'],[149.4,'j',17],[158,'t',176],[175.12,'W']],
  ['W',[-180,'t',-176],[-164,'s'],[-141.4,'u'],[-138.12,'j'],[-128,'h'],[-117,'s'],[-110.5,'u'],[-107.95,'j'],[-93.85,'N'],[-176,'t',93],[-169.65,'j'],[-162.6,'h'],[-152,'s'],[-148,'u'],[-141.65,'j'],[-135,'t',93]],
  ['N',[-137,'t',93],[-121.53,'j'],[-95,'j',-25],[-89,'w'],[-62,'j',20.36],[-44,'t',97.2]],
  ['N',[-48,'t',97.2],[-37,'s'],[-32.54,'u'],[-29.7,'j'],[-17.2,'j',-23],[-9.65,'w'],[-4.8,'j',19],[6,'t',97.2],[8,'s'],[13.8,'u'],[17.4,'j'],[28,'W']],
  ['W',[-91,'t',28],[-82.45,'j'],[-75.45,'h'],[-64,'s'],[-57.5,'u'],[-54.4,'j'],[-47.32,'h'],[-38.3,'h'],[-20.9,'S'],[-24.45,'j']]
];
// Carrying speed from all ten walls changes where to leave the last
// shop front. A cold restart needs the longer run along the same glass.
const fastVideo=[...plans[6].slice(0,6),[-9.9,'w'],[-9.5,'j',19],[-8,'t',97.2],[7.8,'s'],[13.8,'u'],[17.4,'j'],[20,'W']];
const dirs={N:0,E:Math.PI/2,S:Math.PI,W:-Math.PI/2};
const angle=d=>d*Math.PI/180;
export class MallPilot{
  constructor(cp=0){this.plan=plans[cp];this.direction=this.plan[0];this.i=1;this.cp=cp;this.offset=0;this.crouch=false;}
  drive(p){
    if(p.cp!==this.cp){
      this.cp=p.cp;this.plan=this.cp===6&&p.speed>18?fastVideo:plans[this.cp];
      this.direction=this.plan[0];this.i=1;
      this.offset=0;this.target=null;this.crouch=false;
    }
    let jump=false,slide=false;
    const [x,z]=[p.x,p.z];
    const forward={N:z,E:x,S:-z,W:-x}[this.direction];
    const cue=this.plan[this.i];
    if(cue&&forward>=cue[0]&&(cue[1]!=='h'||p.ground)&&(cue[1]!=='w'||p.wall)){
      const [,op,arg]=cue;
      this.i++;
      if(op in dirs){
        this.direction=op;this.offset=0;this.target=null;
      }else if(op==='j'||op==='h'){
        this.offset=angle(arg??0);this.target=null;jump=true;this.crouch=false;
      }else if(op==='s')slide=this.crouch=true;
      else if(op==='u')this.crouch=false;
      else if(op==='w')this.offset=0;
      else if(op==='t'){this.target=arg;this.offset=0;}
    }
    const delta=this.target===null||this.target===undefined?0:
      {N:this.target-x,E:z-this.target,S:x-this.target,W:this.target-z}[this.direction];
    p.yaw=dirs[this.direction]+this.offset+Math.atan2(delta,p.ground?1.55:4);
    return {jump,forward:1,slide,crouch:this.crouch};
  }
}
