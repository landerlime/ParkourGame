import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import {decodeRunner} from '../src/character.js';
import {Ghost} from '../src/ghost.js';
import {Runner,DT,tune} from '../src/physics.js';
import {testBody} from './character.mjs';

const asset=name=>readFileSync(new URL('../assets/'+name,import.meta.url));
const clip=asset('running.bin');
const cam=new PerspectiveCamera(100,16/9,.024,5);
const point=new Vector3();
function pose(body,p,dt=DT){
  cam.position.set(p.x,p.y+p.eye+p.impact*.75,-p.z);
  cam.rotation.set(p.pitch,-p.yaw,p.roll*.75,'YXZ');
  cam.updateMatrixWorld();
  body.prepare(cam,p,dt,{limbs:true,motion:.75},0);
}

for(const id of ['ch15','ch24','akai']){
  const model=decodeRunner(asset(id+'.bin'),clip);
  function vertices(part,filter){
    const {drawRange:{start,count},index,attributes}=model.parts[part];
    return [...new Set(index.array.subarray(start,start+count))].filter(i=>filter(attributes.position,i));
  }

  test(`${model.name} ghost keeps its boots above a flat landing and makes ground contact`,()=>{
    const ghost=new Ghost(new Scene(),model),player=new Runner();
    const soles=vertices('full',(pos,i)=>pos.getY(i)<.15);
    for(const low of [0,100]){
      let gap=Infinity;
      for(let i=0;i<model.run.frames;i++){
        const phase=Math.round(200*Math.PI*i/model.run.frames);
        const sample=[0,0,350,0,phase,low,0,0,0],next=sample.slice();
        next[2]+=40;
        ghost.render({samples:[sample,next]},player,true);
        assert.ok(ghost.pivot.visible);
        for(const v of soles){
          ghost.pivot.getVertexPosition(v,point);
          gap=Math.min(gap,point.y+ghost.pivot.position.y);
        }
      }
      assert.ok(gap>=-.001&&gap<.01,`boot clearance ${gap}`);
    }
  });

  test(`${model.name} gloves contact the wall on both sides and during a climb`,()=>{
    const gloves=vertices('wall',(pos,i)=>Math.abs(pos.getX(i))>.66);
    for(const x of [11.92,-12.02,-.89]){
      const climb=x===-.89,body=testBody(model);
      const p=Object.assign(new Runner(),climb?{x,z:13,yaw:-Math.PI/2}:
        {x,y:22,z:80,ground:false,coyote:0,vz:9.5});
      if(climb)p.tick({jump:true});
      for(let i=0;i<35;i++)p.tick({forward:1});
      pose(body,p,.45);
      const plane=climb?p.scramble.o.x1:p.wall.face;
      const sign=climb?1:-p.wall.ix;
      let gap=Infinity;
      for(const i of gloves){
        body.attached.getVertexPosition(i,point).applyMatrix4(cam.matrixWorld);
        gap=Math.min(gap,(point.x-plane)*sign);
      }
      assert.ok(gap>=0&&gap<.017,`glove clearance ${gap} at ${x}`);
    }
  });

  test(`${model.name} boots clear the slide sightline and fold short of a sill`,()=>{
    const boots=vertices('lower',(pos,i)=>pos.getY(i)<.135);
    assert.ok(boots.length);
    for(const sill of [false,true]){
      const body=testBody(model);
      const p=Object.assign(new Runner(),sill?
        {x:1,y:-.45,floor:-.45,z:34,yaw:Math.PI/2,pitch:-.16,vx:tune.ground}:
        {x:0,y:0,z:-8,yaw:0,pitch:0,vz:tune.ground});
      for(let tick=0;tick<36;tick++){
        p.tick({forward:1,crouch:true,slide:tick===0});
        pose(body,p);
        if(tick<20)continue;
        assert.ok(body.lower.visible);
        for(const i of boots){
          body.lower.getVertexPosition(i,point);
          if(sill)assert.ok(point.applyMatrix4(cam.matrixWorld).x<4.4);
          else if(point.z<-.024)assert.ok(point.y/-point.z<-.3*Math.tan(cam.fov*Math.PI/360));
        }
      }
    }
  });
}
