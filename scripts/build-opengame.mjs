import fs from 'node:fs/promises';
const output='mountain-export';
await fs.mkdir(`${output}/src`,{recursive:true});await fs.mkdir(`${output}/vendor`,{recursive:true});
await fs.copyFile('index.html',`${output}/index.html`);
for(const name of ['parts.js','levels.js','attachments.js','mountain-course.js','mountain-simulation.js','mountain-environment.js','mountain-foliage.js','mountain-main.js','mountain.css','vehicle.js','audio.js','effects.js'])await fs.copyFile(`src/${name}`,`${output}/src/${name}`);
for(const name of ['three.module.js','THREE-LICENSE.txt'])await fs.copyFile(`vendor/${name}`,`${output}/vendor/${name}`);
console.log('Built mountain salvage game with local dependencies.');
