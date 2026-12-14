// Local UI. Never serialize DOM state, player names or the rest of the selected batch.
const byId = (id)=>document.getElementById(id);
const offline = !byId('pick');
const bundle = JSON.parse(byId('payload').textContent);
let sessions = [], active = 0, perspective = 0, busy = false;

function msg(body = '', err = false) {
    const el = byId('message');
    el.hidden = !body;
    el.className = err ? 'warning' : 'notice';
    el.textContent = body;
}

function option(k, label, el) {
    const o = document.createElement('option');
    o.value = k;
    o.textContent = label;
    el.append(o);
}

function compareSessions() {
    const root = byId('summary');
    if (sessions.length < 2) {
        root.replaceChildren();
        return;
    }
    const open = root.querySelector('details')?.open ?? false;
    const rows = sessions.map((s, j)=>{
        const g = s.r;
        let a = s.view;
        if (a == null && g.players.filter((x)=>x.race === 'Prot').length === 1) a = g.players.findIndex((x)=>x.race === 'Prot');
        const p = g.players[a], q = g.players[1 - a];
        const val = (key, f)=>{
            const x = p && lastAt(p, f);
            return x?.f === f ? x[key] : '—';
        };
        return [
            `<button data-order="${j}" class="mini">${esc(s.label ?? g.map)}</button>`,
            p ? raceTitle[p.race] + ' 对 ' + raceTitle[q.race] : '待选视角',
            time(g.last),
            val('w', 6720),
            p?.race === 'Prot' && g.last >= 8064 ? countUnits(p, 'Carrier', 8064) : '—',
            val('u', 13440),
            p ? countOf(p.lost, (x)=>worker(x.u)) : '—'
        ];
    });
    root.innerHTML = '<div class="plain compact">' + detail('对比这 ' + sessions.length + ' 局 · 五分钟工人、六分钟航母、十分钟人口', table([
        '选择对局',
        '视角',
        '时长',
        '5 分工人',
        '6 分航母',
        '10 分人口',
        '工人被杀'
    ], rows, 'summaryTable') + '<p class="muted">工人和人口要求整点有采样。航母按截至 06:00 的累计完成数，工人被杀为全局。每行按该局所选视角统计，短局保留空项。</p>', open) + '</div>';
    root.onclick = (e)=>{
        if (e.target.dataset.order != null) {
            const j = +e.target.dataset.order;
            byId('games').value = j;
            root.querySelector('details').open = false;
            choose(j);
        }
    };
}

function redraw() {
    const s = sessions[active];
    byId('result').innerHTML = reportMarkup(s.r, perspective, s.demo ? '公开样例' : offline ? '去名战报' : '本地录像');
    connectChart(s.r, perspective);
    const intro = byId('subtitle');
    intro.innerHTML = s.demo ? '<div class="notice">公开测试录像 · White Rabbit LE　/　示例数据不来自你的对局。</div>' : s.info ? '<div class="notice">' + esc(s.info) + '</div>' : '';
}

function choose(n) {
    active = n;
    compareSessions();
    const s = sessions[n], r = s.r, who = byId('who');
    who.replaceChildren();
    r.players.forEach((p, i)=>option(i, (p.name ? '席位 ' + p.id + ' · ' + p.name : '席位 ' + p.id) + '（' + raceTitle[p.race] + ' · ' + p.result + '）', who));
    let picks = r.players.map((x, i)=>x.race === 'Prot' ? i : -1).filter((i)=>i >= 0);
    if (s.view == null && picks.length !== 1) {
        who.prepend(new Option('请按名字选择自己', ''));
        who.value = '';
        byId('result').innerHTML = '<section class="panel"><h2>这局你是哪一方？</h2><p class="muted">请在上方「本方」选择自己的名字。不能只靠种族认出你。</p></section>';
        byId('subtitle').replaceChildren();
        for (const k of [
            'json',
            'print',
            'download'
        ])byId(k).disabled = true;
        return;
    }
    perspective = s.view ?? picks[0];
    who.value = perspective;
    for (const k of [
        'json',
        'print',
        'download'
    ])byId(k).disabled = false;
    redraw();
}

function present(list) {
    sessions = list;
    const games = byId('games');
    games.replaceChildren();
    list.forEach((s, j)=>option(j, s.label || s.r.map, games));
    byId('multi').hidden = list.length < 2;
    byId('controls').hidden = false;
    if (!offline) byId('upload').hidden = true;
    byId('newgame').hidden = byId('download').hidden = offline;
    choose(0);
}

function clean(s) {
    return shareRecord(s.r, perspective, s.demo === true);
}

function htmlCopy(s) {
    const src = (id)=>byId(id).textContent;
    const shell = JSON.parse(src('reportShell'));
    return shell.replace('@@SNAPSHOT@@', ()=>packJSON([
            s
        ]));
}

function saveText(text, mime, name) {
    const link = document.createElement('a'), url = URL.createObjectURL(new Blob([
        text
    ], {
        type: mime + ';charset=utf-8'
    }));
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url), 30000);
}

function exportData(html) {
    const a = clean(sessions[active]), tag = '星际复盘-' + (a.demo ? '公开示例' : '第' + (active + 1) + '局') + '-P' + a.r.players[perspective].id;
    if (html) saveText(htmlCopy(a), 'text/html', tag + '.html');
    else saveText(JSON.stringify({
        说明: '所有 f、last、start、end、dead 均为游戏循环数，秒数为循环数 ÷ 22.4。view 从 0 开始。stats 为采样，w 工人，m/g 存矿气，mr/gr 采集率，u/c 人口与有效上限，rawC 原始人口上限，lm/lg 累计军事损失矿气。units 不含初始单位。lost 仅限已识别且归属对手的击杀，by 为击杀来源。',
        单位: BY,
        升级: TECH,
        ...a
    }, null, 2), 'application/json', tag + '.json');
}
byId('games').onchange = (e)=>choose(+e.target.value);
byId('who').onchange = (e)=>{
    if (e.target.value !== '') {
        sessions[active].view = +e.target.value;
        choose(active);
    }
};
byId('help').onclick = ()=>byId('guide').open = true;
byId('print').onclick = ()=>window.print();
byId('json').onclick = ()=>exportData(false);
byId('download').onclick = ()=>exportData(true);
if (offline) present(bundle);
byId('backtop').onclick = ()=>window.scrollTo({
        top: 0,
        behavior: 'auto'
    });
