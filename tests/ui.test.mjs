// Minimal DOM adapter. Exercise the real scripts and exported report without a browser dependency.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { html, data } from './runtime.mjs';

function boot(page = html) {
  class Element {
    constructor(text = '', value = '') {
      this.textContent = text;
      this.value = value;
      this.children = [];
      this.innerHTML = '';
    }
    append(el) { this.children.push(el); }
    prepend(el) { this.children.unshift(el); }
    replaceChildren() { this.children = []; this.innerHTML = ''; }
    querySelector() { return null; }
  }
  const elements = new Map();
  const get = id => {
    if (id === 'pick' && !page.includes('id="pick"')) return null;
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  for (const [, id, content] of page.matchAll(/<script type="application\/json" id="([^"]+)">([\s\S]*?)<\/script>/g)) {
    get(id).textContent = content;
  }
  get('scrub').value = '0';
  const env = vm.createContext({
    document: {getElementById:get, createElement:()=>new Element(), querySelectorAll:()=>[]},
    window: {scrollTo(){}, addEventListener(){}}, Option:Element, crypto:webcrypto,
    TextDecoder, Uint8Array, Int32Array, Uint32Array, DataView, DecompressionStream, Blob, setTimeout
  });
  for (const [, source] of page.matchAll(/<script id="[^"]+">([\s\S]*?)<\/script>/g)) vm.runInContext(source,env);
  return {env, get, run: expr=> vm.runInContext(expr,env)};
}

test('select demo, switch perspective, reset and reopen in Protoss view',()=>{
  const {get,run} = boot();
  get('try').onclick();
  assert.match(get('result').innerHTML,/先保住这 30 个探机/);
  get('who').onchange({target:{value:'1'}});
  assert.equal(run('perspective'),1);
  get('newgame').onclick();
  assert.equal(get('result').innerHTML,'');
  get('try').onclick();
  assert.equal(run('perspective'),0);
});

test('mirror match requires an explicit side before exporting',()=>{
  const {env,get,run}=boot();
  const s=data('payload')[0].r;
  s.players[1].race='Prot';
  env.present([{r:s}]);
  assert(get('download').disabled);
  assert.match(get('result').innerHTML,/哪一方/);
  get('who').onchange({target:{value:'1'}});
  assert.equal(run('perspective'),1);
  assert(!get('download').disabled);
});

test('a clean HTML report reopens, omits all other games and preserves the chosen perspective',()=>{
  const {env,get,run}=boot();
  const s=data('payload')[0].r;
  s.players[0].name = s.map = 'secret-one';
  env.present([{r:s,label:'secret-file'},{r:{...s,map:'secret-two'},label:'secret-batch'}]);
  get('who').onchange({target:{value:'1'}});
  const copy=run('htmlCopy(clean(sessions[active]))');
  assert(!copy.includes('secret-'));
  assert(!copy.includes('id="reader"'));
  const report=boot(copy);
  assert.equal(report.run('perspective'),1);
  assert.equal(report.run('sessions.length'),1);
  assert.match(report.get('result').innerHTML,/地图名已隐藏/);
  assert(report.get('newgame').hidden);
  assert.match(report.get('snap').innerHTML,/本方/);
});

test('failed replacement clears prior game and resets the file picker',async()=>{
  const {get,env,run}=boot();
  get('try').onclick();
  await env.importFiles([{name:'bad.mp4'}]);
  assert.equal(run('sessions.length'),0);
  assert.equal(get('result').innerHTML,'');
  assert(!get('upload').hidden);
  assert.equal(get('pick').value,'');
  assert.match(get('message').textContent,/SC2Replay/);
});

test('one read per byte-identical pair in a batch with Web Crypto',async()=>{
  const {env,get,run}=boot();
  env.fake=data('payload')[0].r;
  run('decode = async () => fake; analyze = x => x;');
  const f={name:'copy.SC2Replay',size:3,arrayBuffer:async()=>Uint8Array.of(1,2,3).buffer};
  await env.importFiles([f,{...f,name:'second.SC2Replay'}]);
  assert.equal(run('sessions.length'),1);
  assert.match(get('message').textContent,/跳过 1 份/);
});

