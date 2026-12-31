import model from '../../assets/strand-cat.bin';
import color from '../../assets/strand-cat.webp';
import {catLoader} from './strand-cat.js';
export {causticMap} from './strand-cord.js';

export const loadCat=catLoader(model,color);
