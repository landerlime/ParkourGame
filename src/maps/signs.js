import {CanvasTexture} from 'three';

// One sheet for the whole level, including the clock faces and shop windows.
// The sign layer has its own UVs and doesn't cast a rectangular sun shadow.
const cols=16,cell=64;
export function signTexture(glyphs){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=cols*cell;
  const c=canvas.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,canvas.width,canvas.height);
  c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';
  for(const [symbol,id] of glyphs){
    const digit=/^[0-9]+$/.test(symbol);
    c.font=digit?'bold 53px Georgia,serif':'bold 51px "Songti SC","SimSun","Noto Serif CJK SC",serif';
    c.fillText(symbol,(id%cols+.5)*cell,(Math.floor(id/cols)+.53)*cell,57);
  }
  const tex=new CanvasTexture(canvas);
  tex.anisotropy=4;
  return tex;
}

