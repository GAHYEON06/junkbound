import fs from 'node:fs/promises';
await fs.mkdir('dist',{recursive:true});
for(const item of ['index.html','src','vendor'])await fs.cp(item,`dist/${item}`,{recursive:true});
const data=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const modules={};
const version=JSON.parse(await fs.readFile('package.json','utf8')).version;
for(const name of ['parts','levels','attachments','mountain-course','mountain-simulation','mountain-foliage','mountain-environment','vehicle','audio','effects','mountain-main']){
 let code=await fs.readFile(`src/${name}.js`,'utf8');
 for(const [dependency,url]of Object.entries(modules))code=code.replaceAll(`'./${dependency}.js'`,JSON.stringify(url)).replaceAll(`'./${dependency}.js?v=${version}'`,JSON.stringify(url));
 modules[name]=data(code);
}
let html=await fs.readFile('index.html','utf8');
html=html.replace(`<link rel="stylesheet" href="./src/mountain.css?v=${version}">`,`<style>${await fs.readFile('src/mountain.css','utf8')}</style>`);
html=html.replace(`./vendor/three.module.js?v=${version}`,data(await fs.readFile('vendor/three.module.js','utf8')));
html=html.replace('./vendor/three.module.js',data(await fs.readFile('vendor/three.module.js','utf8')));
html=html.replace(`<script type="module" src="./src/mountain-main.js?v=${version}"></script>`,`<script type="module">import ${JSON.stringify(modules['mountain-main'])};</script>`);
html=html.replace(`'./src/mountain-main.js?v=${version}'`,JSON.stringify(modules['mountain-main']));
if(html.includes(`./src/mountain-main.js?v=${version}`)||html.includes('./vendor/three.module.js'))throw new Error('Standalone game still references an external runtime module.');
await fs.writeFile('dist/JUNKBOUND.html',html);
console.log(`Built static game and standalone JUNKBOUND.html (${Buffer.byteLength(html)} bytes).`);
