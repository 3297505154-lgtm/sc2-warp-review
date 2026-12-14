// Optional integration run. No local replay search. Only fixed public fixtures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, data, hash, ordered } from './runtime.mjs';

const manifest = JSON.parse(readFileSync(new URL('public.json', import.meta.url),'utf8'));
const dir = process.argv[2];
assert(dir,'Specify a fixture directory or --public');
const source = 'https://raw.githubusercontent.com/ggtracker/sc2reader/382b19359d9031ffbc1efe3cda211c8a91fabd09/test_replays/5.0.15/';

async function input(name) {
  if(dir !== '--public') return readFileSync(join(dir,name));
  const res=await fetch(source+name,{redirect:'error',signal:AbortSignal.timeout(30000)});
  assert(res.ok && Number(res.headers.get('content-length'))<=2**20,name);
  return Buffer.from(await res.arrayBuffer());
}

let events=0;
for(const [stem, row] of Object.entries(manifest)){
  assert(/^[a-zA-Z0-9_]+$/.test(stem));
  const file=await input(stem+'.SC2Replay');
  assert.equal(hash(file),row.original,'Public fixture hash mismatch');
  const d=await app.decode(new Uint8Array(file));
  assert.equal(d.events.length,row.events);
  assert.equal(hash(JSON.stringify(ordered(d.events))),row.sha,'Tracker mismatch');
  assert.equal(JSON.stringify([d.last,d.build,d.map,d.speed,d.flags]),JSON.stringify(row.meta));
  if(stem==='95405_0')assert.throws(()=>app.analyze(d),/1 对 1/);
  else {
    const out=app.analyze(d);
    for(const i of [0,1])assert(app.reportMarkup(out,i,'公开示例').includes('交战与工人损失'));
    if(stem==='96516_1'){
      const p=out.players[0],peak=app.workerWindow(p);
      assert.equal(peak.length,30);
      assert.equal(app.span(peak[0].f,peak.at(-1).f),'06:05–06:19');
      assert.equal(peak.filter(x=>x.by==='SiegeTank').length,20);
      assert.equal(p.stats.find(x=>x.f===13440).u,97);
      assert.equal(p.units.filter(x=>x.u==='VoidRay').length,11);
      assert.equal(app.time(p.tech.find(x=>x.u==='WarpGateResearch').f),'05:01');
      assert.equal(app.time(app.milestones(p)[1].end),'02:11');
      for (const u of out.players) u.name='';
      assert.equal(hash(JSON.stringify(ordered(out))),hash(JSON.stringify(ordered(data('payload')[0].r))),'Embedded example drift');
    }
  }
  await assert.rejects(()=>app.decode(file.subarray(0,Math.floor(file.length/2))));
  events+=row.events;
  console.log('PASS',stem,row.events);
}
assert.equal(events,7408);
console.log('7 public files / 6 reports / 1 team game rejected / '+events+' tracker events');

