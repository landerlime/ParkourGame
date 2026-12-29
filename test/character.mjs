import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {decodeCh36} from '../src/character.js';
import {Body} from '../src/body.js';

const asset=name=>readFileSync(new URL('../assets/'+name,import.meta.url));
export const model=decodeCh36(asset('ch36.bin'),asset('running.bin'));
export function testBody(){
  const body=new Body({grain:{},irradiance:{value:{image:{data:[]}}},
    leftFoot:{value:new Vector3()},rightFoot:{value:new Vector3()}},model);
  body.brightness=()=>{};
  return body;
}
