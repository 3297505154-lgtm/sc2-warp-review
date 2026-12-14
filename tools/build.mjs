import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => fs.readFileSync(path.join(root,name), 'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
const json = data => JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
const dataTag = (id,text) => `<script type="application/json" id="${id}">${text}</script>`;
const hash = text => "'sha256-"+createHash('sha256').update(text).digest('base64')+"'";
const combine = names => '"use strict";\n'+names.map(name=>read('src/'+name+'.js')).join('\n')+'\n';
const sources = {
  common: (read('LICENSE')+'\n\n'+read('THIRD_PARTY_NOTICES.txt')).split('\n').map(line=>'// '+line).join('\n')+'\n'+combine(['constants','catalog','aggregate','review','privacy','opening','report']),
  reader: read('vendor/bzip2.js')+'\n'+combine(['protocol','archive','decode']),
  app: combine(['app']),
  loader: combine(['loader'])
};
const css=read('src/ui.css');
const demo=JSON.parse(read('examples/white-rabbit.json'));
if(demo.map!=='White Rabbit LE'||demo.version!=='5.0.15.96516'||demo.players.some(p=>p.name)) throw Error('Unexpected demo');

function documentFor(tool){
  const ids = tool ? ['common','reader','app','loader'] : ['common','app'];
  const csp = "default-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'; object-src 'none'; style-src "+hash(css)+"; script-src "+ids.map(id=>hash(sources[id])).join(' ');
  const scripts=ids.map(id=>{
    if(/<\/script/i.test(sources[id])) throw Error('Unescaped script terminator in '+id);
    return `<script id="${id}">${sources[id]}</script>`;
  }).join('\n');
  const payload=tool ? json([{r:demo,view:0,demo:true}]) : '@@SNAPSHOT@@';
  const template=tool ? dataTag('reportShell',json(documentFor(false))) : '';
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>折跃复盘 · WarpReview${tool?'':' · 去名战报'}</title><style>${css}</style></head>
<body>${read('src/top.html')}${tool?read('src/import.html'):''}${read('src/controls.html')}
${template}
${dataTag('payload',payload)}
${scripts}
</body></html>
`;
}

const file=path.join(root,'WarpReview.html');
const html=documentFor(true);
if(process.argv.includes('--check')){
  if(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')!==html)throw Error('Run node tools/build.mjs and commit the result.');
}else fs.writeFileSync(file,html);
console.log('WarpReview.html',Buffer.byteLength(html),'bytes',createHash('sha256').update(html).digest('hex'));

