// Match landmarks by completed entities, never by queue orders or estimated build time.
function landmark(p, kinds, nth = 1) {
  const all = p.builds.filter(b => b.end != null && kinds.includes(b.u)).sort((a,b)=>a.end-b.end);
  return all[nth - 1];
}

function opening(r,p,q) {
  if (r.last < FPS * 90) return '';
  const cut = Math.min(r.last, FPS * 360);
  const infantry = player => player.units.find(t => !worker(t.u) && !['Overlord','Overseer','OverlordTransport','Observer','WarpPrism','Medivac'].includes(t.u));
  const first = x => x ? time(x.f)+' '+UNIT[x.u] : '—';
  const moment = player => player.tech[0] ? time(player.tech[0].f)+' '+techName(player.tech[0].u) : '—';
  const bases = ['Nexus','CommandCenter','Hatchery'];
  const completion = (player,n) => time(landmark(player,bases,n)?.end);
  const rows = [
    ['第二座基地完成',completion(p,2),completion(q,2)],
    ['第三座基地完成',completion(p,3),completion(q,3)],
    ['首个常规作战单位',first(infantry(p)),first(infantry(q))],
    ['首项已识别升级',moment(p),moment(q)],
    ['截至 '+time(cut)+' 工人被杀',...[p,q].map(player=>countOf(player.lost,x=>worker(x.u)&&x.f<=cut))]
  ];

  let focus = '';
  if (p.race === 'Prot') {
    const gates = p.builds.filter(x => x.u==='Gateway' && x.end!=null && x.end<=cut);
    const stars = p.builds.filter(x => x.u==='Stargate' && x.end!=null && x.end<=cut);
    const warp = p.tech.find(t => t.u==='WarpGateResearch');
    const units = p.units.filter(x => x.u==='Carrier');
    const star = landmark(p,['Stargate']);
    const beacon = landmark(p,['FleetBeacon']);
    const warpEvent = p.transitions.find(x=>x.u==='WarpGate'&&warp&&x.f>=warp.f);
    const next = warpEvent ? p.units.find(x=>x.f>warpEvent.f&&['Zealot','Stalker','Sentry','Adept','HighTemplar','DarkTemplar'].includes(x.u)) : null;
    const delta = next ? '随后 '+time(next.f)+' 完成'+UNIT[next.u]+'。不能据此认定来自哪座门。' : '未见后续可对应的传送门兵种完成记录。';
    focus = `<div class="introgrid">
      <div><b>地面开局</b><strong>${time(cut)} 前完成 ${gates.length} 座传送门</strong>
      <p>折跃门研究 ${time(warp?.f)}　首次转门 ${time(warpEvent?.f)}</p>
      <p>${warpEvent?delta:'没有可核对的首次转门记录。'}</p></div>
      <div><b>空军开局</b><strong>${time(cut)} 前完成 ${stars.length} 座星门</strong>
      <p>首座星门 ${time(star?.end)}　舰队航标 ${time(beacon?.end)}</p>
      <p>首艘航母 ${time(units[0]?.f)}　第二艘 ${time(units[1]?.f)}</p></div></div>`;
  }

  const probeLoss = p.lost.filter(t=>worker(t.u))[0];
  let response = '';
  if (probeLoss?.by && p.race==='Prot') {
    // This is a replay-only interval. It is not the defender's actual warning time.
    const attacker = q.units.find(u=>u.u===probeLoss.by && u.f<=probeLoss.f);
    if(attacker) {
      response=`<p class="muted">首个探机在 ${time(probeLoss.f)} 被${BY[probeLoss.by]}击杀。对方第一条该兵种的完成记录在 ${time(attacker.f)}。回看这段时间，核对本方何时获得了预警。</p>`;
    }
  }
  return section('opening','↳','开局对照','以完工时间对照双方。对手时间线只供赛后核查。',focus+
    '<h3 class="subtitle">双方节点</h3>'+table(['节点','本方 · '+raceTitle[p.race],'对手 · '+raceTitle[q.race]],rows)+response+
    '<p class="muted">建筑数按累计完工计算，含后来被毁的建筑。破折号代表无对应记录。部队统计排除初始单位，出生时间不能用来推断首次侦察或出门时间。</p>');
}
