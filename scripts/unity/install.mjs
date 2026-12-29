import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {unityScene} from './scene.mjs';

const root=resolve(process.argv[2]||'.');
const manifest=JSON.parse(readFileSync(join(root,'Packages/manifest.json')));
if(!manifest.dependencies['com.unity.probuilder'])throw Error('Unity 工程未安装 ProBuilder');
const folder=join(root,'Assets/ParkourRace/Editor');
mkdirSync(folder,{recursive:true});
const file=join(folder,'race.source.json'),scene=unityScene();
if(existsSync(file)&&JSON.parse(readFileSync(file)).stamp!==scene.stamp)
  throw Error('Unity 已有不同的原图。请先保存已编辑场景和原始数据。');
writeFileSync(file,JSON.stringify(scene));
copyFileSync(new URL('./PoolCircuit.cs',import.meta.url),join(folder,'PoolCircuit.cs'));
mkdirSync(new URL('../../.cache/unity-race/',import.meta.url),{recursive:true});
writeFileSync(new URL('../../.cache/unity-race/exchange-path.txt',import.meta.url),join(root,'Exports/ParkourRace/race.edited.json'));
console.log(folder,scene.blocks.length,scene.props.length);
