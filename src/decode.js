// Versioned tracker records and the bit-packed match flags. Blizzard/s2protocol (MIT).
class Wire {
    constructor(b){
        this.b = b;
        this.i = 0;
        this.budget = 3000000;
    }
    byte() {
        if (this.i >= this.b.length) fail('录像在事件中途截断。');
        return this.b[this.i++];
    }
    len(n) {
        requireThat(Number.isSafeInteger(n) && n >= 0 && n <= this.b.length - this.i);
        return n;
    }
    blob(n) {
        const j = this.i;
        this.i += this.len(n);
        return this.b.subarray(j, this.i);
    }
    vint() {
        let b = this.byte(), neg = b & 1, x = b >>> 1 & 63, m = 64;
        while(b & 128){
            if (m > 2 ** 62) fail();
            b = this.byte();
            x += (b & 127) * m;
            m *= 128;
        }
        return neg ? -x : x;
    }
    item(depth = 0) {
        if (depth > 24 || --this.budget < 0) fail('数据结构过大。');
        const tag = this.byte();
        switch(tag){
            case 0:
                {
                    const n = this.len(this.vint());
                    requireThat(n <= 65536);
                    let a = [];
                    for(let k = 0; k < n; k++)a.push(this.item(depth + 1));
                    return a;
                }
            case 1:
                {
                    const n = this.vint();
                    requireThat(n >= 0);
                    this.blob(Math.ceil(n / 8));
                    return null;
                }
            case 2:
                return utf.decode(this.blob(this.vint()));
            case 3:
                {
                    const choice = this.vint();
                    return {
                        choice,
                        value: this.item(depth + 1)
                    };
                }
            case 4:
                return this.byte() ? this.item(depth + 1) : null;
            case 5:
                {
                    const o = Object.create(null), count = this.len(this.vint());
                    requireThat(count <= 1024);
                    for(let j = 0; j < count; j++){
                        const key = this.vint();
                        requireThat(!(key in o));
                        o[key] = this.item(depth + 1);
                    }
                    return o;
                }
            case 6:
                return this.byte();
            case 7:
                this.blob(4);
                return null;
            case 8:
                this.blob(8);
                return null;
            case 9:
                return this.vint();
            default:
                fail('遇到无法识别的录像字段，已停止分析。');
        }
    }
}

function named(o, type) {
    requireThat(o && typeof o === 'object' && !Array.isArray(o));
    const t = PROTOCOL.tags[type], r = Object.create(null);
    for(let key in o)if (t[key] !== undefined) r[t[key]] = o[key];
    return r;
}

function flagsFrom(b) {
    let p = 0;
    function bits(n) {
        requireThat(p + n <= b.length * 8);
        let v = 0;
        while(n){
            const c = Math.min(n, 8 - (p & 7));
            v = v * 2 ** c + (b[p >> 3] >> (p & 7) & (1 << c) - 1);
            n -= c;
            p += c;
        }
        return v;
    }
    function read(i) {
        const [k, s] = PROTOCOL.init[i], bounds = ()=>s[0][0] + bits(s[0][1]);
        if (k === '_int') return bounds();
        if (k === '_bool') return !!bits(1);
        if (k === '_blob') {
            let n = bounds();
            p = (p + 7 & ~7) + n * 8;
            requireThat(p <= b.length * 8);
            return;
        }
        if (k === '_optional') return bits(1) ? read(s[0]) : null;
        if (k === '_array') {
            let n = bounds();
            requireThat(n < 64);
            while(n--)read(s[1]);
            return;
        }
        if (k === '_struct') {
            const o = {};
            for (let [name, id] of s[0])o[name] = read(id);
            return o;
        }
        fail();
    }
    read(50);
    read(6);
    read(29);
    const o = read(51);
    return [
        o.m_amm,
        o.m_competitive,
        o.m_battleNet
    ];
}
async function decode(bytes) {
    const arc = new Archive(bytes), hdr = named(new Wire(arc.cut(16, arc.u(12))).item(), 'header');
    const v = named(hdr.version, 'version'), last = hdr.elapsedGameLoops;
    requireThat(/^StarCraft II replay/.test(hdr.signature), '请选择星际争霸Ⅱ的录像。');
    requireThat([
        v.major,
        v.minor,
        v.revision,
        v.build,
        v.baseBuild
    ].every((x)=>Number.isSafeInteger(x) && x >= 0), '版本字段无效。');
    const version = [
        v.major,
        v.minor,
        v.revision,
        v.build
    ].join('.');
    requireThat(v.major === 5 && v.minor === 0 && v.revision >= 0 && v.revision <= 17 && v.build <= 98745 && v.baseBuild > 0 && v.baseBuild <= 98745, '此版本 ' + version + ' 尚未验证协议。暂时仅支持 5.0 系列至 5.0.17.98745。');
    requireThat(Number.isSafeInteger(last) && last >= 0 && last <= 22.4 * 3600 * 6, '录像时长缺失或超过 6 小时。');
    const rawDetails = await arc.get('replay.details', 1048576);
    requireThat(rawDetails, '录像缺少对局详情。');
    const d = named(new Wire(rawDetails).item(), 'details');
    requireThat(Array.isArray(d.playerList) && d.playerList.length <= 32, '缺少可核对的玩家列表。');
    const users = d.playerList.map((o)=>named(o, 'player')).filter((p)=>p.observe === 0);
    const usable = users.length === 2 && users.every((p)=>Number.isInteger(p.teamId) && Number.isInteger(p.workingSetSlotId)) && users[0].teamId !== users[1].teamId;
    const raw = await arc.get('replay.tracker.events');
    requireThat(raw, '这份录像没有追踪事件，无法提取经济和交战信息。');
    let meta = null, flags = null;
    try {
        meta = JSON.parse(utf.decode(await arc.get('replay.gamemetadata.json', 1048576)));
    } catch  {}
    try {
        flags = flagsFrom(await arc.get('replay.initData', 1048576));
    } catch  {}
    const log = new Wire(raw), events = [], setup = new Map();
    let frame = 0;
    while(log.i < raw.length){
        const delta = log.item(), type = log.item(), obj = log.item();
        requireThat(delta && Number.isSafeInteger(delta.value) && delta.value >= 0 && Number.isInteger(delta.choice) && delta.choice >= 0 && delta.choice <= 3);
        frame += delta.value;
        requireThat(frame <= last + 32 && events.length < 180000 && Number.isInteger(type) && type >= 0 && type <= 9, '事件版本或时间不一致，未生成可能失真的报告。');
        let e = named(obj, type);
        if (type === 0) {
            requireThat(e.stats && typeof e.stats === "object");
            e.stats = named(e.stats, 'stats');
            for (const value of Object.values(e.stats))requireThat(Number.isSafeInteger(value), '经济字段格式异常。');
            for (const key of [
                'MineralsCurrent',
                'VespeneCurrent',
                'WorkersActiveCount',
                'FoodMade',
                'FoodUsed',
                'MineralsCollectionRate',
                'VespeneCollectionRate'
            ])requireThat(Number.isSafeInteger(e.stats['scoreValue' + key]), '录像的经济字段不完整，已停止。');
        }
        if (type === 9 && e.slotId != null) {
            requireThat(Number.isSafeInteger(e.slotId) && Number.isSafeInteger(e.playerId) && e.playerId >= 0 && e.playerId <= 32, '席位无效。');
            requireThat(!setup.has(e.slotId) || setup.get(e.slotId) === e.playerId, '玩家映射冲突，已停止。');
            setup.set(e.slotId, e.playerId);
        }
        if ([
            1,
            2,
            3,
            4,
            6,
            7
        ].includes(type)) {
            requireThat([
                e.unitTagIndex,
                e.unitTagRecycle
            ].every((x)=>Number.isSafeInteger(x) && x >= 0), '缺少有效的单位标识。');
            if ([
                1,
                4,
                6
            ].includes(type)) requireThat(typeof e.unitTypeName === 'string' && e.unitTypeName.length <= 256);
        }
        events.push({
            f: frame,
            k: type,
            e
        });
    }
    const players = users.map((p)=>{
        const id = setup.get(p.workingSetSlotId);
        const pm = Array.isArray(meta?.Players) ? meta.Players.find((x)=>x?.PlayerID === id) : null;
        const r = pm?.AssignedRace;
        const race = Object.hasOwn(raceTitle, r) ? r : /神族|星灵|星靈|Protoss|프로토스/i.test(p.race) ? 'Prot' : /异虫|異蟲|虫族|蟲族|Zerg|저그/i.test(p.race) ? 'Zerg' : /人类|人類|人族|Terran|테란/i.test(p.race) ? 'Terr' : '';
        const name = String(p.name || '').slice(0, 256).replace(/<[^>]*>/g, '').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 64);
        return {
            id,
            name,
            race,
            result: Number.isInteger(p.result) && p.result >= 0 && p.result <= 3 ? [
                '未知',
                '胜',
                '负',
                '平'
            ][p.result] : '未知',
            team: p.teamId
        };
    });
    return {
        last,
        version,
        build: v.baseBuild,
        map: String(d.title || meta?.Title || '未知地图').slice(0, 95).replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, ''),
        speed: d.gameSpeed,
        usable,
        flags,
        players,
        events
    };
}
