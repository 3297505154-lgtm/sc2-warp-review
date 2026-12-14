import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import vm from 'node:vm';
import { app, script, data, html } from './runtime.mjs';
const sample=()=>data('payload')[0].r;
const event=(f,k,e)=>({f,k,e});
const tag=(n,r=1)=>({unitTagIndex:n,unitTagRecycle:r});
const born=(f,i,u,id,recycle=1)=>event(f,1,{...tag(i,recycle),unitTypeName:u,controlPlayerId:id});
const hit=(f,i,by,playerId,recycle=1)=>event(f,2,{...tag(i),killerPlayerId:playerId,killerUnitTagIndex:by,killerUnitTagRecycle:recycle});
function match(extra=[]) {
  const stats={scoreValueFoodMade:220*4096,scoreValueFoodUsed:12*4096,scoreValueWorkersActiveCount:12};
  const events=[born(0,1,'Nexus',1),born(0,2,'CommandCenter',2),event(0,0,{playerId:1,stats}),event(0,0,{playerId:2,stats}),...extra];
  return {usable:true,speed:4,last:9000,players:[{id:1,race:'Prot'},{id:2,race:'Terr'}],events};
}
test('Faster clock floors game seconds including minute edges',()=>{
  assert.equal(app.time(1343),'00:59');assert.equal(app.time(1344),'01:00');
  assert.equal(app.time(13440),'10:00');assert.equal(app.time(null),'—');
});
test('supply conversion and effective cap',()=>{
  const s=app.analyze(match()).players[0].stats[0];
  assert.equal(s.u,12);assert.equal(s.c,200);assert.equal(s.rawC,220);
});
test('warp-in counts exactly once and incomplete construction stays incomplete',()=>{
  const e=[event(5,6,{...tag(4),unitTypeName:'Stalker',controlPlayerId:1}),
    event(10,7,tag(4)),event(11,7,tag(4)),
    event(23,6,{...tag(5),unitTypeName:'Pylon',controlPlayerId:1}),hit(30,5,6,2)];
  const p=app.analyze(match(e)).players[0];
  assert.equal(p.units.length,1);assert.equal(p.units[0].f,10);
  assert.equal(p.builds.at(-1).end,null);assert.equal(p.lost[0].incomplete,true);
});
test('same-loop trade and recycled index keep distinct killer tags',()=>{
  const e=[born(0,3,'Probe',1),born(0,4,'Probe',1),born(1,5,'Liberator',2),
    event(2,4,{...tag(5),unitTypeName:'LiberatorAG'}),hit(5,5,1,1),hit(5,3,5,2),
    born(6,5,'Marine',2,2),hit(7,4,5,2,2)];
  const p=app.analyze(match(e)).players[0];
  assert.equal(p.lost[0].by,'Liberator');assert.equal(p.lost[1].by,'Marine');
});
test('enemy only, no self-kill, temporary units or unknown owners',()=>{
  const p=app.analyze(match([born(1,3,'Probe',1),hit(4,3,1,1),born(5,6,'Interceptor',1),hit(6,6,2,2)])).players[0];
  assert.equal(p.lost.length,0);assert.equal(p.skipped,1);
});
test('unstable slots, unsupported speed, missing stats stop analysis',()=>{
  const g=match();g.players[0].id=2;
  assert.throws(()=>app.analyze(g));assert.throws(()=>app.analyze({...match(),speed:3}));
  assert.throws(()=>app.analyze({...match(),events:match().events.slice(0,3)}));
});
test('loss window includes exact 15-second boundary',()=>{
  const p={lost:[0,336,337].map(f=>({f,u:'Probe'}))};
  assert.equal(app.workerWindow(p).length,2);
});
test('very short games receive no macro grade',()=>{
  const s=sample();s.last=345;assert.equal(app.review(s,0).items.length,1);
  assert.match(app.review(s,0).items[0].title,/太短/);
});
test('name, map, source filename and unrecognized payloads do not survive export',()=>{
  const r=sample(),secret='PRIVATE-TEST-TAG';
  r.players[0].name=r.map=r.path=secret;
  r.players[0].stats[0].note=secret;r.players[1].otherTech.push({u:secret,f:2});
  const safe=app.shareRecord(r,1);
  assert(!JSON.stringify(safe).includes(secret));assert.equal(safe.view,1);
  assert.equal(safe.r.players[0].stats[0].u,12);assert.equal(safe.r.players[0].units[0].u,'Probe');
  assert(!JSON.stringify(data('payload')).includes(secret));
});
test('rendering escapes replay-controlled text and inline payloads',()=>{
  const r=sample();r.map='<img src=x>';r.players[0].otherTech.push({u:'<button>',f:3});
  const report=app.reportMarkup(r,0,'<b>');
  assert(!report.includes('<img'));assert(report.includes('&lt;button&gt;'));
  assert(!app.packJSON({t:'</script>'}).includes('<'));
});
test('distribution and exported shell only allow hashed code',()=>{
  for (const doc of [html,data('reportShell')]){
    assert(!doc.includes("'unsafe-inline'") && doc.includes("connect-src 'none'"));
    assert(!/<(?:script|iframe|link|img)[^>]*\s(?:src|href)=/i.test(doc));
    for (const [,body] of doc.matchAll(/<(?:script id="[^"]+"|style)>([\s\S]*?)<\/(?:style|script)>/g)){
      const hash=createHash('sha256').update(body).digest('base64');
      assert(doc.includes("'sha256-"+hash+"'"));
    }
  }
  assert(!data('reportShell').includes('id="pick"'));
  assert(!data('reportShell').includes('id="reader"'));
  for (const id of ['app','loader'])new vm.Script(script(id));
});
test('decoder rejects invalid MPQs, nested or truncated fields and wrong compression',async()=>{
  await assert.rejects(()=>app.decode(new Uint8Array(100)));
  assert.throws(()=>new app.Wire(Uint8Array.of(9,128)).item());
  assert.throws(()=>new app.Wire(Uint8Array.from(Array(64).fill([4,1]).flat())).item());
  await assert.rejects(()=>app.unpack(Uint8Array.of(16,1,2),new Uint8Array(256)));
  await assert.rejects(()=>app.unpack(Uint8Array.of(33,1),new Uint8Array(256)));
});
test('deflate must exactly match its expected sector length',async()=>{
  const raw=Buffer.concat([Buffer.from([2]),deflateSync(Buffer.alloc(1000,12))]);
  const target=new Uint8Array(1000);await app.unpack(raw,target);
  assert.equal(target[999],12);
  await assert.rejects(()=>app.unpack(raw,new Uint8Array(999)));
});

