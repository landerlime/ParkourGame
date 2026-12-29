import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {decodeRunner} from '../src/character.js';
import {Body} from '../src/body.js';

const asset=name=>readFileSync(new URL('../assets/'+name,import.meta.url));
export const model=decodeRunner(asset('ch36.bin'),asset('running.bin'));
export function testBody(skin=model){
  const body=new Body({grain:{},irradiance:{value:{image:{data:[]}}},
    leftFoot:{value:new Vector3()},rightFoot:{value:new Vector3()}},skin);
  body.brightness=()=>{};
  return body;
}
