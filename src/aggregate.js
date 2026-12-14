// Match Init / Done / Born / Died by the full (index, recycle) tag. Keep history for same-loop trades.
function analyze(g) {
    requireThat(g.usable, '当前只分析 1 对 1。团队、合作或观战席不明确的录像已跳过。');
    requireThat(g.speed === 4, '此局不是「更快」速度，已停止以免时间轴失真。');
    const r = {
        ...g,
        nEv: g.events.length
    };
    delete r.events;
    r.players = g.players.map((x)=>({
            ...x,
            stats: [],
            builds: [],
            tech: [],
            otherTech: [],
            units: [],
            lost: [],
            skipped: 0,
            transitions: []
        }));
    const P = new Map(r.players.map((x)=>[
            x.id,
            x
        ]));
    requireThat(P.size === 2 && r.players.every((p)=>Number.isInteger(p.id) && p.id > 0 && p.race), '玩家位置或种族无法可靠对应，已跳过。');
    const live = new Map(), history = new Map();
    const key = (a, b)=>a + '#' + b;
    const morph = new Set([
        'Lair',
        'Hive',
        'GreaterSpire',
        'OrbitalCommand',
        'PlanetaryFortress',
        'WarpGate',
        'Archon',
        'Ravager',
        'Baneling',
        'Overseer',
        'BroodLord',
        'OverlordTransport',
        'LurkerMP'
    ]);
    for (const { f, k, e } of g.events){
        const p = P.get(e.playerId);
        if (k === 0 && p) {
            const s = e.stats, m = s.scoreValueFoodMade / 4096, u = s.scoreValueFoodUsed / 4096;
            const a = {
                f,
                m: s.scoreValueMineralsCurrent,
                g: s.scoreValueVespeneCurrent,
                w: s.scoreValueWorkersActiveCount,
                mr: s.scoreValueMineralsCollectionRate,
                gr: s.scoreValueVespeneCollectionRate,
                u,
                c: Math.min(200, m),
                rawC: m,
                lm: s.scoreValueMineralsLostArmy,
                lg: s.scoreValueVespeneLostArmy
            };
            requireThat([
                a.w,
                a.u,
                a.c
            ].every((v)=>Number.isFinite(v) && v >= 0 && v <= 500), '人口或工人数超出常规范围，未套用天梯分析。');
            if (p.stats.at(-1)?.f === f) p.stats.pop();
            p.stats.push(a);
        } else if (k === 5 && p && f > 0) {
            const u = e.upgradeTypeName;
            if (typeof u === 'string' && !/^(Spray|Reward|Skin|Voice|Emote|Banner)/i.test(u)) {
                if (techName(u)) p.tech.push({
                    f,
                    u
                });
                else if (p.otherTech.length < 60) p.otherTech.push({
                    f,
                    u: u.slice(0, 100)
                });
            }
        } else if (k >= 1 && k <= 7 && k !== 5) {
            const tag = key(e.unitTagIndex, e.unitTagRecycle);
            let a = live.get(tag);
            if (k === 1 || k === 6) {
                const u = norm(e.unitTypeName);
                const q = P.get(e.controlPlayerId);
                a = {
                    p: q,
                    u,
                    ready: k === 1,
                    row: null
                };
                live.set(tag, a);
                history.set(tag, a);
                if (q && isBuild(u)) {
                    a.row = {
                        u,
                        start: k === 6 ? f : null,
                        end: k === 1 ? f : null
                    };
                    q.builds.push(a.row);
                } else if (q && k === 1 && f > 0 && isUnit(u)) q.units.push({
                    f,
                    u
                });
            } else if (k === 2) {
                if (a?.p && a.row) a.row.dead = f;
                if (a?.p && e.killerPlayerId !== a.p.id && P.has(e.killerPlayerId)) {
                    // The source can already have died in this loop.
                    const b = history.get(key(e.killerUnitTagIndex, e.killerUnitTagRecycle));
                    const by = b && b.p?.id === e.killerPlayerId && Object.hasOwn(BY, b.u) ? b.u : null;
                    if (isBuild(a.u) || a.ready && isUnit(a.u)) a.p.lost.push({
                        f,
                        u: a.u,
                        by,
                        incomplete: !a.ready
                    });
                    else a.p.skipped++;
                }
                live.delete(tag);
            } else if (a && k === 7 && !a.ready) {
                a.ready = true;
                if (a.row) a.row.end = f;
                if (a.p && isUnit(a.u) && f > 0) a.p.units.push({
                    f,
                    u: a.u
                });
            } else if (a && k === 3) {
                a.p = P.get(e.controlPlayerId);
            } else if (a && k === 4) {
                const to = norm(e.unitTypeName);
                if (a.p && to !== a.u && morph.has(to)) a.p.transitions.push({
                    f,
                    u: to
                });
                a.u = to;
            }
        }
    }
    for (let p of r.players){
        requireThat(p.stats.length <= 4500 && p.units.length + p.builds.length + p.lost.length + p.tech.length + p.transitions.length <= 25000, '记录过多，已停止生成报告。');
        requireThat(p.stats.length, '缺少一方经济采样，未生成比较。');
        requireThat(p.builds.some((b)=>base(b.u) && b.end === 0), '没有常规开局基地，可能是特殊地图。已跳过。');
    }
    r.matches = !!(g.flags?.[0] && g.flags?.[1] && g.flags?.[2]);
    return r;
}
