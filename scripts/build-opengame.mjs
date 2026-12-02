import fs from 'node:fs/promises';
const output='cliff-export';
await fs.mkdir(`${output}/src`,{recursive:true});
await fs.mkdir(`${output}/vendor`,{recursive:true});
await fs.copyFile('index.html',`${output}/index.html`);
for(const name of ['climb-main.js','climb-simulation.js','climb-view.js','climb.css','audio.js'])await fs.copyFile(`src/${name}`,`${output}/src/${name}`);
for(const name of ['three.module.js','THREE-LICENSE.txt'])await fs.copyFile(`vendor/${name}`,`${output}/vendor/${name}`);
console.log('Built cliff-only OpenGame export with local runtime dependencies.');
