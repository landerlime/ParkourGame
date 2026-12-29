import walls from '../walls.glsl';
import shell from '../surface.glsl';
import sun from '../sun.glsl';
export {default as sky} from '../sky.glsl';
export const surface=shell.replace('// CONCRETE',sun+walls);
