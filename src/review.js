// Rules operate on reported observations. In-game frames are the source of truth, never inferred queue timing.
const mm = (n)=>String(Math.floor(n)).padStart(2, '0');

function time(f) {
    if (f == null) return '—';
    const s = Math.floor(f * 5 / 112);
    return mm(s / 60) + ':' + mm(s % 60);
}
const span = (a, b)=>time(a) === time(b) ? time(a) : time(a) + '–' + time(b);
const lastAt = (p, f)=>p.stats.findLast((x)=>x.f <= f);
const nearest = (p, f)=>p.stats.reduce((a, x)=>Math.abs(x.f - f) < Math.abs(a.f - f) ? x : a);
const countOf = (arr, pred)=>arr.reduce((n, x)=>n + (pred(x) ? 1 : 0), 0);
const countUnits = (p, u, t = Infinity)=>countOf(p.units, (a)=>a.u === u && a.f <= t);
const tot = (arr, func = (x)=>x.u)=>{
    let x = new Map();
    for (let a of arr){
        const k = func(a);
        x.set(k, (x.get(k) || 0) + 1);
    }
    return [
        ...x
    ].sort((a, b)=>b[1] - a[1]);
};
const describe = (ls, fn = (x)=>BY[x.u] + (x.incomplete ? '（在建）' : ''))=>tot(ls, fn).map(([t, n])=>t + '×' + n).join('、') || '—';
const bestOf = (a, score)=>a.reduce((b, x)=>!b || score(x) > score(b) ? x : b, null);

function runs(a, ok) {
    const out = [];
    let part = [];
    for (const x of a){
        if (!ok(x)) {
            part = [];
            continue;
        }
        if (!part.length || x.f - part.at(-1).f > FPS * 10) out.push(part = []);
        part.push(x);
    }
    return out;
}

function workerWindow(p) {
    const arr = p.lost.filter((x)=>worker(x.u));
    let first = 0, size = 0, i = 0;
    for(let j = 0; j < arr.length; j++){
        while(arr[j].f - arr[i].f > FPS * 15)i++;
        if (j - i + 1 > size) {
            first = i;
            size = j - i + 1;
        }
    }
    return arr.slice(first, first + size);
}

function fights(p, q) {
    const all = p.lost.map((x)=>({
            ...x,
            side: 0
        })).concat(q.lost.map((x)=>({
            ...x,
            side: 1
        }))).sort((a, b)=>a.f - b.f);
    let out = [], cur;
    for (const x of all){
        if (!cur || x.f - cur.z > 10 * FPS || x.f - cur.a > 40 * FPS) {
            cur = {
                a: x.f,
                z: x.f,
                ls: [
                    [],
                    []
                ]
            };
            out.push(cur);
        }
        cur.z = x.f;
        cur.ls[x.side].push(x);
    }
    return out;
}

function review(r, i) {
    const p = r.players[i], q = r.players[1 - i], items = [], econ = p.stats, wr = workerWindow(p);
    const add = (t, title, fact, act)=>items.push({
            t,
            title,
            fact,
            act
        });
    const battle = fights(p, q);
    if (r.last < 90 * FPS) return {
        items: [
            {
                t: time(r.last),
                title: '对局太短，先看记录',
                fact: '这局不足 90 秒，样本不足以评价发育或运营。',
                act: '换一局完整的对战，再比较开局与交战。'
            }
        ],
        battle
    };
    if (wr.length >= 3) {
        const first = wr[0].f, killers = tot(wr, (x)=>x.by), kind = killers[0][0], a = lastAt(p, first - 1), b = p.stats.find((x)=>x.f > wr.at(-1).f);
        const text = killers.map(([u, n])=>(u ? BY[u] + '击杀 ' : '击杀单位未识别 ') + n + ' 个').join('、');
        let action = '先看小地图上何时能发现来敌。练一次框走工人、把附近部队调回矿线，再把工人送回采集。';
        if (p.race === 'Prot') {
            if (kind === 'SiegeTank') action = '用本方视野看坦克何时进入射程。先把探机拉到安全矿区，再看是否有其他方向的火力封住退路。';
            else if ([
                'Liberator',
                'Banshee',
                'Oracle',
                'Mutalisk',
                'Phoenix',
                'VoidRay'
            ].includes(kind)) action = (kind === 'Liberator' ? '先把探机拉出解放者的攻击圈，再调对空部队。' : '先拉走受攻击的探机，再调对空部队回防。') + '回看当时哪座矿的对空覆盖有空隙。';
            else if ([
                'Hellion',
                'HellionTank',
                'Zergling',
                'Zealot',
                'Adept',
                'Reaper',
                'Cyclone'
            ].includes(kind)) action = '先找对方进矿线的路线。下次先把探机往安全一侧拉，主力出门前在这条路上留兵或补视野。';
        }
        add(span(first, wr.at(-1).f), '先保住这 ' + wr.length + ' 个' + UNIT[wr[0].u], text + '。' + (a && b && b.f - a.f < 35 * FPS ? '活跃工人从 ' + time(a.f) + ' 的 ' + a.w + ' 变为 ' + time(b.f) + ' 的 ' + b.w + '。' : ''), '从 ' + time(Math.max(0, first - 15 * FPS)) + ' 开始看。' + action);
    }
    const deaths = p.lost.filter((x)=>worker(x.u));
    const repeats = tot(deaths.filter((x)=>x.by), (x)=>x.by)[0];
    if (repeats && repeats[1] >= 8 && repeats[1] > countOf(wr, (x)=>x.by === repeats[0]) + 3) {
        const [who, n] = repeats, set = deaths.filter((x)=>x.by === who), first = set[0];
        const act = who === 'Liberator' ? '看到解放者架起攻击圈，先把探机拉出圈，再调对空部队。第二次来袭前，检查另一侧矿线的视野。' : who === 'Phoenix' ? '把追猎者或其他对空部队放在对手能反复切入的两片矿区之间，先打退骚扰，再恢复采集。' : '逐次回看工人遇袭的位置。下一局提前在相同入口留视野，先拉走工人再组织防守。';
        add(span(first.f, set.at(-1).f), '重点防范' + BY[who], '全局被对手击杀的 ' + deaths.length + ' 个工人中，有 ' + n + ' 个能追溯到' + BY[who] + '。标记时间是首末击杀。', p.race === 'Prot' ? act : '回看每一次进矿的路线，检查预警和回防速度。');
    }
    const money = bestOf(runs(econ, (x)=>x.f >= 120 * FPS && x.f <= 600 * FPS && x.m >= 800 && x.u < 180).filter((a)=>a.length >= 4), (a)=>a.length);
    const cap = bestOf(runs(econ, (x)=>x.f > 60 * FPS && x.c > 0 && x.c < 200 && x.u >= x.c).filter((a)=>a.length >= 2), (a)=>a.length);
    if (money) {
        const peak = bestOf(money, (x)=>x.m);
        const at = money[0], end = money.at(-1);
        const made = p.units.filter((x)=>x.f >= at.f && x.f <= end.f && !worker(x.u));
        add(span(at.f, end.f), '检查这笔矿有没有用途', '连续 ' + money.length + ' 次采样存矿都不低于 800，' + time(peak.f) + ' 达到 ' + peak.m + '。这段新完成的部队' + (made.length ? '有' + describe(made) + '。' : '为 0。'), p.race === 'Prot' ? '先确认是否在攒钱开矿或转科技。若没有明确用途，下一局每轮操作后检查人口和生产建筑，优先用现有产能补兵。' : '回看当时的生产队列。若没有在攒钱，优先补充现有建筑的生产队列。');
    }
    if (cap) {
        const start = cap[0], end = cap.at(-1);
        const lostSupply = p.lost.filter((x)=>[
                'Pylon',
                'Nexus',
                'Overlord',
                'SupplyDepot',
                'CommandCenter',
                'Hatchery'
            ].includes(x.u) && x.f >= start.f - 20 * FPS && x.f <= end.f);
        add(span(start.f, end.f), '检查人口上限', '连续 ' + cap.length + ' 个采样点人口触顶或超限，首个为 ' + start.u + '/' + start.c + '。' + (lostSupply.length ? '附近还损失了' + describe(lostSupply) + '。' : '不能从这些点推定停产秒数。'), '从 ' + time(Math.max(0, start.f - 25 * FPS)) + ' 回看。' + (p.race === 'Prot' ? '检查下一根水晶塔何时开工，以及当时是否已经准备折跃。' : '核对补人口的时间与生产队列。'));
    }
    if (p.race === 'Prot') {
        const probes = p.units.filter((x)=>x.u === 'Probe' && x.f <= 360 * FPS), d = [
            0,
            ...probes.map((x)=>x.f)
        ];
        const gaps = d.slice(1).map((z, j)=>({
                a: d[j],
                z
            })).filter((x)=>x.a > 0 && x.z - x.a >= 24 * FPS && (lastAt(p, x.a)?.w ?? 99) < 45);
        const gap = bestOf(gaps, (x)=>x.z - x.a);
        if (gap) add(span(gap.a, gap.z), '回看前期补探机的节奏', '这两个时间点相隔约 ' + Math.round(sec(gap.z - gap.a)) + ' 秒，其间没有探机完成记录。间隔包含生产用时。', '回放时点开基地，检查当时是否在攒二矿、遭遇骚扰或忘了续探机。若没有战术停农计划，出门前先检查基地队列。');
    }
    const swing = bestOf(battle.filter((b)=>b.ls[0].filter((x)=>isUnit(x.u) && !worker(x.u)).length >= 4), (b)=>b.ls[0].filter((x)=>isUnit(x.u) && !worker(x.u)).length);
    if (swing) {
        const heavy = swing.ls[0].filter((x)=>isUnit(x.u) && !worker(x.u));
        add(span(swing.a, swing.z), '回看单位损失集中的片段', '本方损失' + describe(heavy) + '。同期对手的已记录损失' + (swing.ls[1].length ? '有' + describe(swing.ls[1]) + '。' : '为 0。'), '从 ' + time(Math.max(0, swing.a - 12 * FPS)) + ' 开始，先用本方视野看接战前的位置和增援。' + (heavy.some((x)=>x.u === 'Carrier') ? '特别看航母前面还有没有掩护，以及何时能撤出。' : '再切全图看是否有分兵或多处同时交战。'));
    }
    if (items.length === 0) {
        const a = p.units.find((x)=>!worker(x.u)), b = q.units.find((x)=>!worker(x.u));
        if (a && b) add(time(a.f), '对比第一批出兵', '本方第一条非工人单位记录为' + UNIT[a.u] + '，对方为 ' + time(b.f) + ' 的' + UNIT[b.u] + '。', '切回本方视野，核对第一次接触前你掌握了哪些信息。不要把复盘里的对手信息当作当时已经看到的情报。');
        else add(time(r.last), '只看已记录的事件', '没有足够证据触发本页的复盘提示。', '建议先对照双方建筑与出兵时间。');
    }
    for (const hint of items){
        const [m, s] = hint.t.split('–')[0].split(':').map(Number);
        hint.frame = Math.round((60 * m + s) * FPS);
    }
    return {
        items,
        battle
    };
}
