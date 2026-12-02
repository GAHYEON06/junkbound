import fs from 'node:fs/promises';
await fs.mkdir('opengame-dist',{recursive:true});
for(const item of ['index.html','src','vendor'])await fs.cp(item,`opengame-dist/${item}`,{recursive:true});
console.log('Built OpenGame static export with local module dependencies.');
