// User-supplied text must be escaped before inserting it in HTML. Keep numbers and labels typed.
const esc = (t)=>String(t ?? '').replace(/[&<>"']/g, (c)=>({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[c]);
const nobreak = (v)=>`<span class="num">${v}</span>`;
const table = (labels, rows, cls = '')=>rows.length ? `<div class="scroll"><table class="${cls}"><thead><tr>${labels.map((x)=>'<th>' + x + '</th>').join('')}</tr></thead><tbody>${rows.map((row)=>'<tr>' + row.map((x)=>'<td>' + x + '</td>').join('') + '</tr>').join('')}</tbody></table></div>` : '<p class="muted">没有符合条件的记录。</p>';
const section = (id, n, title, lead, body)=>`<section id="${id}" class="panel"><header class="section"><h2><small>${n}</small>${title}</h2><p>${lead}</p></header>${body}</section>`;
const pairCols = (p, q, fn)=>`<div class="cols">${[
        p,
        q
    ].map((x, i)=>`<div class="side"><h3><i class="dot ${i ? 'enemy' : ''}"></i>${i ? '对手' : '本方'} · ${raceTitle[x.race]}</h3>${fn(x, i)}</div>`).join('')}</div>`;
const detail = (title, body, open = false)=>`<details${open ? ' open' : ''}><summary>${title}</summary><div class="inside">${body}</div></details>`;
const chip = (label, value, hint)=>`<div class="metric"><div>${label}</div><b>${value}</b><span>${hint}</span></div>`;
const score = (x)=>x ? x.u + '/' + x.c : '—';
const milestones = (p)=>p.builds.filter((x)=>base(x.u) && x.end != null).sort((x, y)=>x.end - y.end);

function headline(r, p, q, mode) {
    const wr = p.lost.filter((x)=>worker(x.u)), pk = bestOf(p.stats, (x)=>x.u), wp = bestOf(p.stats, (x)=>x.w), b = milestones(p)[1];
    return `<section class="hero">
 <div class="stamp">${mode}　 /　 ${r.matches ? '自动匹配 · 竞技标记开启' : '1 对 1 · 排位未核实'}　 /　 ${esc(r.version)}</div>
 <h1>${raceTitle[p.race]} <em>对</em> ${raceTitle[q.race]} <span class="badge ${p.result === '胜' ? 'win' : ''}">${p.result === '胜' ? '胜利' : p.result === '负' ? '失利' : p.result}</span></h1>
 <div class="mapline">${esc(r.map)}　·　${time(r.last)}　·　${r.nEv.toLocaleString('zh-CN')} 条追踪事件</div>
 <div class="metrics">${chip('第二座基地完成', b ? time(b.end) : '—', b?.start != null ? time(b.start) + ' 开工' : '无完成记录')}${chip('最高活跃工人', wp.w, time(wp.f) + ' 首次采到')}${chip('最高已用人口', pk.u, time(pk.f) + ' 首次采到')}${chip('工人被击杀', wr.length, '对手同期损失 ' + countOf(q.lost, (x)=>worker(x.u)))}</div>
 </section>`;
}

function coaching(r, p, q, items) {
    const first = items[0];
    const prompt = (item)=>`<div class="cue"><time>${item.t}${item.frame == null ? '' : `<br><button class="seek noprint" data-frame="${item.frame}">看当时经济</button>`}</time><div><h3>${esc(item.title)}</h3><p>${esc(item.fact)}</p><p class="action">${esc(item.act)}</p></div></div>`;
    const carrier = p.units.filter((x)=>x.u === 'Carrier'), six = 360 * FPS, ten = 600 * FPS;
    const at = nearest(p, ten);
    const ground = r.last < ten ? '对局不足 10 分钟' : Math.abs(at.f - ten) > 8 * FPS ? '附近没有采样' : time(at.f) + ' 采到 ' + at.u + ' 人口' + (at.f === ten ? at.u < 130 ? '，距目标还差 ' + (130 - at.u) : '，已达标' : '');
    const sky = r.last < six ? '对局不足 6 分钟' : '到 06:00 完成 ' + countUnits(p, 'Carrier', six) + ' 艘' + (carrier[1] ? '，第 2 艘在 ' + time(carrier[1].f) + ' 完成' : '，未记录第二艘');
    const goals = p.race === 'Prot' ? detail('对照自己的练习目标 · 地面一波 / 黄金舰队', `<div class="goal"><p><b>10 分钟 130 人口</b><br>${ground}</p><p><b>6 分钟双航母</b><br>${sky}</p></div><p class="muted">两套不同开局的练习目标。只看你本局采用的那套。航母统计完成数，不能证明何时出击。</p>`) : '';
    return section('watch', '01', '先看哪一段', '按下方时间回到游戏录像，核对当时发生了什么。', `<div class="priority">${prompt(first)}</div>${items.slice(1, 2).map(prompt).join('')}${items.length > 2 ? detail('其余 ' + (items.length - 2) + ' 条复盘提示', items.slice(2).map(prompt).join('')) : ''}${goals}`);
}

function chartHTML(r, i, field, at) {
    const p = r.players[i], q = r.players[1 - i], s = p.stats[at], o = nearest(q, s.f);
    const left = 55, right = 955, top = 20, bottom = 180;
    const keys = field === 'u' ? [
        'u',
        'c'
    ] : [
        field
    ];
    let high = 1;
    for (const x of [
        ...p.stats,
        ...q.stats
    ])for (const key of keys)high = Math.max(high, x[key]);
    const inc = high <= 40 ? 10 : high <= 100 ? 25 : high <= 200 ? 50 : high <= 1000 ? 250 : high <= 3000 ? 500 : 1000;
    high = Math.ceil(high / inc) * inc;
    const X = (f)=>left + (right - left) * f / Math.max(1, r.last), Y = (v)=>bottom - v / high * (bottom - top);
    let svg = '';
    for(let t = 0; t <= 4; t++){
        let y = top + t * (bottom - top) / 4;
        svg += `<path d="M${left} ${y}H${right}" stroke="#dfe7ed"/><text x="44" y="${y + 5}" text-anchor="end">${+(high * (4 - t) / 4).toFixed(1)}</text>`;
    }
    for(let t = 0; t <= 5; t++){
        const f = Math.floor(r.last * t / 5);
        svg += `<text x="${X(f)}" y="207" text-anchor="middle">${time(f)}</text>`;
    }
    const line = (who, key, color, dash = '')=>`<polyline vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-width="${dash ? 1.25 : 2.5}" stroke="${color}" stroke-dasharray="${dash}" fill="none" points="${who.stats.map((z)=>X(z.f).toFixed(2) + ',' + Y(z[key]).toFixed(2)).join(' ')}"/>`;
    if (field === 'u') svg += line(p, 'c', '#558d9b', '5 5');
    svg += line(q, field, '#d47734') + line(p, field, '#007d79');
    svg += `<path d="M${X(s.f)} 15V180" stroke="#50667d" stroke-dasharray="3 4"/>`;
    for (const x of [
        s,
        o
    ])svg += `<circle cx="${X(x.f)}" cy="${Y(x[field])}" r="5" fill="${x === s ? '#007d79' : '#d47734'}" stroke="white" stroke-width="2"/>`;
    return `<svg viewBox="0 0 998 222" class="plot" role="img" aria-label="双方的经济采样对比，数值可在表格逐行查看">${svg}</svg>`;
}
const econHead = [
    '时间',
    '工人',
    '人口 / 上限',
    '存矿',
    '存气',
    '矿 / 分',
    '气 / 分'
];
const econRow = (x)=>[
        nobreak(time(x.f)),
        x.w,
        score(x),
        x.m,
        x.g,
        x.mr,
        x.gr
    ];

function econ(r, i) {
    const p = r.players[i], q = r.players[1 - i], w = workerWindow(p);
    const at = Math.max(0, p.stats.indexOf(nearest(p, w.length >= 3 ? w.at(-1).f + 80 : r.last * 0.5)));
    const fields = [
        [
            'w',
            '活跃工人'
        ],
        [
            'u',
            '人口'
        ],
        [
            'm',
            '存矿'
        ],
        [
            'g',
            '存气'
        ],
        [
            'mr',
            '采矿率'
        ],
        [
            'gr',
            '采气率'
        ]
    ];
    const controls = fields.map(([k, n])=>`<button data-key="${k}" aria-pressed="${k === 'w'}">${n}</button>`).join('');
    const ecoTable = (x)=>table(econHead, x.stats.map(econRow), 'numbers');
    const points = p.stats.filter((x, j, a)=>j === 0 || j === a.length - 1 || Math.floor(x.f / 1344) !== Math.floor(a[j - 1].f / 1344));
    return section('eco', '02', '经济与人口', '切换指标，拖动滑块或点击曲线定位采样点。', `
 <div class="seg" id="keybar">${controls}</div>
 <div class="legend"><b><i class="dot"></i>本方 · ${raceTitle[p.race]}</b><b><i class="dot enemy"></i>对手 · ${raceTitle[q.race]}</b><span id="legendHint"></span></div>
 <div id="chart">${chartHTML(r, i, 'w', at)}</div>
 <label class="range"><span>回看时间</span><input aria-label="回看时间" type="range" min="0" max="${p.stats.length - 1}" value="${at}" id="scrub"><b id="cursorTime">${time(p.stats[at].f)}</b></label>
 <div id="snap"></div>
 <p class="muted">双方分别显示最接近的真实采样。连线只表示变化趋势，采集率取录像字段。上限按普通对战最高 200 人口展示。</p>
 ${detail('本方每分钟首个采样与结尾', table(econHead, points.map(econRow), 'numbers'))}
 ${detail('本方完整采样 · ' + p.stats.length + ' 条', ecoTable(p))}
 ${detail('对手完整采样 · ' + q.stats.length + ' 条', ecoTable(q))}`);
}

function buildingTable(x, all) {
    const seen = new Set();
    const rows = x.builds.slice().sort((a, b)=>all ? (a.start ?? a.end) - (b.start ?? b.end) : (a.end ?? Infinity) - (b.end ?? Infinity)).filter((b)=>{
        if (all) return true;
        if (b.end == null) return false;
        if (!base(b.u) && seen.has(b.u)) return false;
        seen.add(b.u);
        return true;
    }).sort((a, b)=>(a.start ?? a.end) - (b.start ?? b.end)).map((b)=>[
            BUILD[b.u],
            b.end === 0 ? '初始' : time(b.start),
            b.end != null ? time(b.end) : b.dead != null ? '未完成，' + time(b.dead) + ' 消失' : '未见完成'
        ]);
    return table([
        '建筑',
        '开工',
        '完成'
    ], rows);
}

function tech(r, p, q) {
    return section('tech', '03', '建筑与科技', '按开工顺序列出各类首个完工项目及全部完工基地。', pairCols(p, q, (x)=>buildingTable(x, false)) + detail('全部建筑 · 包括在建与未完成项目', pairCols(p, q, (x)=>buildingTable(x, true))) + `<h3 class="subtitle">升级完成时间</h3>` + pairCols(p, q, (x)=>table([
            '时间',
            '升级'
        ], x.tech.map((t)=>[
                time(t.f),
                techName(t.u)
            ]))) + (p.transitions.length + q.transitions.length ? detail('形态变化 · 包括折跃门与部分变形', pairCols(p, q, (x)=>table([
            '时间',
            '转为'
        ], x.transitions.map((t)=>[
                time(t.f),
                BY[t.u]
            ])))) : '') + (p.otherTech.length + q.otherTech.length ? detail('未归类升级事件 · 可能包含装饰效果', pairCols(p, q, (x)=>table([
            '时间',
            '原始标识'
        ], x.otherTech.map((t)=>[
                time(t.f),
                esc(t.u)
            ])))) : '') + '<p class="muted">开工和完成按同一单位编号匹配。未出现完成事件时不推算完工时间。升级只列完成时间，形态变化单列。</p>');
}
const firsts = (x)=>table([
        '单位',
        '首次完成',
        '完成总数',
        '对手击杀'
    ], tot(x.units).map(([u, n])=>[
            UNIT[u],
            time(x.units.find((t)=>t.u === u).f),
            n,
            countOf(x.lost, (t)=>t.u === u)
        ]));

function production(r, p, q) {
    const rows = [];
    for(let k = 0; k * 1344 < r.last; k++){
        const beg = k * 1344, end = Math.min(r.last, beg + 1344);
        const during = (x)=>x.units.filter((a)=>a.f >= beg && (a.f < end || end === r.last && a.f <= end));
        const a = during(p), b = during(q);
        rows.push([
            nobreak(span(beg, end)),
            countOf(a, (x)=>worker(x.u)),
            describe(a.filter((x)=>!worker(x.u))),
            describe(b.filter((x)=>!worker(x.u)))
        ]);
    }
    const stream = (x)=>table([
            '时间',
            '单位'
        ], x.units.map((t)=>[
                time(t.f),
                UNIT[t.u]
            ]));
    return section('army', '04', '出兵节奏', '按单位完成或直接出生的时间统计，排除开局已有单位。', pairCols(p, q, firsts) + `<h3 class="subtitle">每分钟完成了什么</h3>` + table([
        '时段',
        '本方新增工人',
        '本方非工人单位',
        '对手非工人单位'
    ], rows, 'timeline') + detail('逐个单位的完成时间', pairCols(p, q, stream)) + '<p class="muted">不含开局赠送单位、拦截机、幼虫及临时召唤物。变形、合并和模式切换可能不产生新单位记录。击杀列可包括开局单位，不能相减推算存活量。</p>');
}

function combat(p, q, battle) {
    const loss = (x)=>{
        const s = x.stats.at(-1), army = Number.isInteger(s.lm) && Number.isInteger(s.lg) && s.lm >= 0 && s.lg >= 0;
        return `<div class="loss"><b>${countOf(x.lost, (a)=>worker(a.u))} 工人　${countOf(x.lost, (a)=>isUnit(a.u) && !worker(a.u))} 其他单位　${countOf(x.lost, (a)=>isBuild(a.u))} 建筑</b><p>${army ? time(s.f) + ' 累计军事损失为 ' + s.lm + ' 矿、' + s.lg + ' 气。' : '军事资源损失字段缺失或异常，未汇总。'}</p></div>`;
    };
    const lostRow = (x)=>table([
            '时间',
            '损失',
            '击杀来源'
        ], x.lost.map((a)=>[
                time(a.f),
                BY[a.u] + (a.incomplete ? '（在建）' : ''),
                a.by ? BY[a.by] : '未识别'
            ]));
    const workerBy = (x)=>describe(x.lost.filter((a)=>worker(a.u)), (a)=>a.by ? BY[a.by] : '未识别');
    const parts = battle.map((b)=>[
            nobreak(span(b.a, b.z)),
            describe(b.ls[0]),
            describe(b.ls[1])
        ]);
    return section('fight', '05', '交战与工人损失', '只计对手有击杀归属的已识别单位与建筑。', pairCols(p, q, loss) + '<p class="muted">军事损失取双方末次统计中的军队损失字段，可能含其他来源，与下表的击杀口径不同。矿和气分别显示。</p>' + `<h3 class="subtitle">谁击杀了工人</h3><p class="muted">按受损方列出对手的击杀单位和次数。</p>` + pairCols(p, q, (x)=>`<p class="by">${workerBy(x)}</p>`) + '<h3 class="subtitle">按时间归并的损失</h3>' + table([
        '时间',
        '本方损失',
        '对手损失'
    ], parts, 'timeline') + '<p class="muted">相邻击杀相隔不超过 10 秒合并，单段最长 40 秒。可能涵盖多处交战，也可能把一场长战分开。破折号表示没有符合口径的事件。</p>' + detail('核对每一笔击杀来源', pairCols(p, q, lostRow)) + `<p class="muted">未计入表格的其他对手击杀事件（如拦截机或未完成的单位）共本方 ${p.skipped} 条、对手 ${q.skipped} 条。击杀单位无法匹配时标记为未识别。</p>`);
}

function notes(r) {
    return `<div class="panel notes">${detail('读数方法与局限', `<ul>
 <li>以「更快」速度每秒 22.4 个游戏循环换算，时间显示到整秒并向下取整。经济值来自周期采样，人口字段除以 4096。活跃工人并不等同于正在采矿的人数。</li>
 <li>通过玩家设置事件与详情里的席位对应双方。自动匹配和竞技标记不证明双方都选择了排位。没有标记时只作 1 对 1 对局处理。</li>
 <li>追踪数据来自暴雪协议中可读取的事件。本工具没有还原视野、鼠标操作、生产队列、订单、移动路径或出击指令，不判断断农秒数、精确卡人口时长和唯一败因。</li>
 <li>只把能匹配的常规单位、建筑和有对手归属的死亡纳入损失。用编号与回收序号匹配击杀者的最后已知类型，保留同一时刻的互换记录，同型单位合并。复活、幻象、转化及特殊地图可能导致漏记或偏差。</li>
 <li>复盘提示使用启发式规则。取 15 秒内工人损失最多的窗口（至少 3 个）、前 10 分钟内连续至少 4 个高存矿采样、首分钟后连续至少 2 次触顶采样、前 6 分钟探机完成间隔和部队集中损失。它们是回看线索，不是段位标准。</li>
 <li>基础版本 ${r.build}。${knownBuilds.includes(r.build) ? '该版本已有实录测试。' : '该版本未单独实测，按兼容字段读取，重要时间请对照游戏复核。'} 数值为「—」时没有可用记录。</li>
 </ul>`)} </div>`;
}

function reportMarkup(r, i, label) {
    const p = r.players[i], q = r.players[1 - i], v = review(r, i);
    const op = opening(r, p, q);
    return headline(r, p, q, esc(label)) + (!knownBuilds.includes(r.build) ? '<p class="warning">这个基础版本尚未单独实测，请用游戏回放核对关键事件。</p>' : '') + '<nav class="jump"><a href="#watch">复盘建议</a>' + (op ? '<a href="#opening">开局对照</a>' : '') + '<a href="#eco">经济人口</a><a href="#tech">建筑科技</a><a href="#army">出兵节奏</a><a href="#fight">交战损失</a></nav>' + coaching(r, p, q, v.items) + op + econ(r, i) + tech(r, p, q) + production(r, p, q) + combat(p, q, v.battle) + notes(r);
}

function connectChart(r, i) {
    const scrub = document.getElementById('scrub'), root = document.getElementById('chart'), bar = document.getElementById('keybar');
    let field = 'w';
    const p = r.players[i], q = r.players[1 - i];
    function update() {
        const at = +scrub.value, x = p.stats[at], y = nearest(q, x.f);
        root.innerHTML = chartHTML(r, i, field, at);
        document.getElementById('cursorTime').textContent = time(x.f);
        document.getElementById('legendHint').textContent = field === 'u' ? '虚线为本方人口上限' : '';
        document.getElementById('snap').innerHTML = table([
            '视角',
            ...econHead
        ], [
            [
                '本方',
                ...econRow(x)
            ],
            [
                '对手',
                ...econRow(y)
            ]
        ], 'numbers');
    }
    scrub.oninput = update;
    for (const button of document.querySelectorAll('[data-frame]')){
        button.onclick = ()=>{
            scrub.value = p.stats.indexOf(nearest(p, Number(button.dataset.frame)));
            update();
            document.getElementById('eco').scrollIntoView({
                block: 'start'
            });
            scrub.focus({
                preventScroll: true
            });
        };
    }
    bar.onclick = (e)=>{
        if (!e.target.dataset.key) return;
        field = e.target.dataset.key;
        for (let b of bar.children)b.setAttribute('aria-pressed', b.dataset.key === field);
        update();
    };
    root.onclick = (e)=>{
        const svg = root.querySelector('svg'), m = svg.getScreenCTM();
        if (!m) return;
        const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
        scrub.value = p.stats.indexOf(nearest(p, (pos.x - 55) / 900 * r.last));
        update();
    };
    update();
}
