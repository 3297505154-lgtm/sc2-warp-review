import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

export const html = readFileSync(new URL('../WarpReview.html', import.meta.url), 'utf8').replace(/\r\n/g,'\n');
export function script(id) {
  return html.split('<script id="'+id+'">')[1].split('</script>')[0];
}
export function data(id) {
  return JSON.parse(html.split('id="'+id+'">')[1].split('</script>')[0]);
}
export const app = vm.createContext({ TextDecoder, Uint8Array, Int32Array, Uint32Array, DataView, Blob, DecompressionStream });
vm.runInContext(script('common')+'\n'+script('reader')+'\nObject.assign(globalThis,{span,milestones,Wire,Archive,unpack})',app);
export const hash = bytes=> createHash('sha256').update(bytes).digest('hex');
export function ordered(x) {
  if (Array.isArray(x)) return x.map(ordered);
  if (!x || typeof x!=='object') return x;
  return Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])]));
}

