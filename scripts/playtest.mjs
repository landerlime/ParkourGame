import {mkdir,writeFile} from 'node:fs/promises';
import {bundle} from './build.mjs';

// Keep this development-only file outside both release packages.
await mkdir('previews',{recursive:true});
await writeFile('previews/playtest.html',await bundle(true));
console.log('Built previews/playtest.html');
