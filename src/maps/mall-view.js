import floorTile from '../../assets/mall-tile.webp';
import plaster from '../../assets/mall-plaster.webp';
import apartments from '../../assets/mall-towers.webp';
import memories from './memories.glsl';
import mall from './mall.glsl';
export {mallShops} from './mall-shops.js';
export const lighting=memories.replace('// MALL',mall);
export const scans={floorTile,plaster,apartments};
