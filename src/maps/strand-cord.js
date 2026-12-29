import {CatmullRomCurve3,DataTexture,LinearFilter,Vector3} from 'three';
import {strandGoal} from './strand.js';

// Map coordinates in metres. The light keeps travelling even under a landing.
export function cordPath(){
  const [x,,z,half]=strandGoal;
  return [
    // West edge of the starting ledge and the three takeoffs.
    [-3.77,15.69],[-3.82,16.42],[-3.99,18.5],
    [-4.64,21.74],[-4.32,25.1],[-4.52,28.7],[-5.28,32.9],
    [-5.04,36.16],[-3.87,40.53],[-3.65,44.91],
    [-3.29,47.64],[-2.76,51.7],[-2.81,54.03],
    [-3.06,56.4],[-3.6,61.12],[-3.97,65.06],[-3.52,69.02],
    [-1.64,72.35],[.26,74.52],[.52,77.94],[.26,81.4],
    // Narrow pool under the bridges. Alternate sides at the open spans.
    [.44,84.92],[.93,87.26],[1.58,90.5],[1.31,94.7],
    [-.34,99.76],[.18,104.43],[1.34,108.28],[1.44,110.95],
    [1.26,114.35],[1.58,117.74],[2.37,120.69],
    [2.18,124.33],[.52,129.5],[.34,133.02],[.78,135.91],
    [1.48,137.41],[2.23,138.89],[2.8,141.73],
    [2.28,146.2],[.68,149.93],[.15,152.6],
    // The north turn and the water between the low diving platforms.
    [-.36,161],[-6.31,171.54],[-14.25,173.82],
    [-17.19,173.9],[-20.13,173.66],[-24.15,174.42],
    [-28.94,175.82],[-32.04,175.66],[-36.4,174.21],
    [-39.93,173.16],[-42.66,172.57],[-45.67,172.86],
    [-47.96,173.82],[-52.83,174.12],[-57.52,174.9],
    [-60.51,175.74],[-63.93,174.29],[-68.94,173.71],
    [-73.72,172.43],[-76.23,172.05],[-80.05,172.35],
    [-85.32,174.94],[-88.5,175.67],[-93.74,175.15],
    [-98.01,175.49],[-101.26,175.74],[-106.61,174.34],
    [-112.39,174.58],[-117.37,175.54],[-122.42,175.16],
    [-126.33,176.39],[-130.57,176.61],[-135.65,175.2],
    [-140.44,174.16],[-143.24,173.97],[-149.06,176.26],
    [-153.22,176.51],[-155.49,176.02],
    // West return, where the camera is much higher above the water.
    [-160.86,170.21],[-161.5,159.96],[-160.68,156.31],
    [-158.43,151.22],[-157.94,146.03],[-159.62,140.83],
    [-158.11,135.02],[-156.88,130.46],[-158.76,123.19],
    [-157.47,119.24],[-155.83,115.71],[-156.42,110.55],
    [-155.24,104.64],[-154.02,101.51],[-153.25,97.13],
    [-153.69,91.46],[-152.93,84.04],[-153.29,81.06],
    [-154.09,78.54],[-154.73,73],[-154.04,67.46],
    [-152.02,63.91],[-149.66,57.92],[-150.82,51.69],
    [-152.33,47.48],[-151.58,42.1],[-149.22,38.27],
    // Slip along the slim channel beside the low gate, then round the ramp.
    [-148.58,35.88],[-148.5,32.75],[-148.55,29.04],
    [-148.48,24.67],[-148.51,20.55],[-149.41,17.27],[-149,14.15],
    [-148.16,11.91],[-147.88,10.75],[-146.43,9.12],
    [-144.68,4.84],[-144.95,-1.58],[-146.41,-7.4],
    [-146.28,-13.63],[-145.13,-19.49],[-145.69,-24.63],
    // Open sea. Stay to the east of the last launch pier, then fold back
    // towards the exposed face of the little red pool.
    [-147.14,-29.87],[-146.64,-34.86],[-148.72,-40.37],
    [-150.42,-46.35],[-149.08,-52.62],[-148.96,-57.11],
    [-150.81,-61.72],[-150.67,-66.33],[-152.58,-70.12],
    [-155.48,-73.14],[-159.42,-75.38],[x+half+1.66,z-.86],
    [x+half+.74,z-.49],[x+half,z-.35],[x+.79,z-.155],[x,z]
  ];
}

// Two texels per metre. Pack the three arms of the U into 360 KiB,
// overlapping at z=158 so linear sampling matches across both turns.
const width=192,height=480;
export function causticMap(){
  const knots=cordPath().map(([x,z])=>new Vector3(x,0,z));
  const points=new CatmullRomCurve3(knots).getPoints(6*(knots.length-1));
  const pixels=new Uint8Array(width*height*4);
  const nearest=new Float32Array(width*height).fill(9);
  function paint(u,v,d2,side,along,cap){
    const i=v*width+u;
    if(d2>=nearest[i])return;
    nearest[i]=d2;
    // R is the signed offset, GB the distance to the finish in 1/64 m.
    // Decoding after filtering is linear even across a low-byte wrap.
    const d=Math.sqrt(d2),s=Math.round(along*64);
    pixels[4*i]=Math.round(127.5+(side<0?-42.5:42.5)*d);
    pixels[4*i+1]=s>>8;
    pixels[4*i+2]=s&255;
    // Fade at the ends instead of projecting a spurious thin tail where
    // the signed distances on opposite sides of an end cap interpolate.
    pixels[4*i+3]=Math.round(255*Math.min(cap?.7:1,3-d));
  }
  let travelled=0;
  for(let i=points.length-1;i>0;i--){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
    const length=Math.hypot(dx,dz);
    const x0=Math.floor(2*Math.min(a.x,b.x))-6,x1=Math.ceil(2*Math.max(a.x,b.x))+6;
    const z0=Math.floor(2*Math.min(a.z,b.z))-6,z1=Math.ceil(2*Math.max(a.z,b.z))+6;
    for(let iz=z0;iz<z1;iz++)for(let ix=x0;ix<x1;ix++){
      const x=(ix+.5)*.5,z=(iz+.5)*.5;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(length*length)));
      const rx=x-a.x-t*dx,rz=z-a.z-t*dz,d2=rx*rx+rz*rz;
      if(d2>=9)continue;
      const side=rx*dz-rz*dx,along=travelled+(1-t)*length;
      const cap=(i===1&&t===0)||(i===points.length-1&&t===1);
      if(z>=-80&&z<160){
        if(x>=-176&&x< -136)paint(ix+352,iz+160,d2,side,along,cap);
        if(x>=-12&&x<12)paint(ix+104,iz+160,d2,side,along,cap);
      }
      if(z>=156&&z<184&&x>=-176&&x<12)paint(iz-176,23-ix,d2,side,along,cap);
    }
    travelled+=length;
  }
  const tex=new DataTexture(pixels,width,height);
  tex.magFilter=tex.minFilter=LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
