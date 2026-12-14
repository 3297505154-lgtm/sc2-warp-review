// MPQ tables and fixed-size sector decoding. Adapted from mpyq (BSD-2-Clause). See THIRD_PARTY_NOTICES.txt.
const fail = (msg = '文件内容不完整，或格式不受支持。')=>{
    throw new Error(msg);
};
const requireThat = (ok, msg)=>{
    if (!ok) fail(msg);
};
const utf = new TextDecoder();
const LIMIT = 16 * 1024 * 1024;
const blockKeys = (()=>{
    const tab = new Uint32Array(1280);
    let s = 0x100001;
    const step = ()=>(s = (s * 125 + 3) % 0x2aaaab) & 65535;
    for(let x = 0; x < 256; x++)for(let j = x; j < 1280; j += 256)tab[j] = step() << 16 | step();
    return tab;
})();

function mpqHash(name, kind) {
    let a = 0x7fed7fed, b = 0xeeeeeeee;
    for (const c of name.toUpperCase()){
        const k = c.charCodeAt(0);
        a = (blockKeys[256 * kind + k] ^ a + b) >>> 0;
        b = b * 33 + a + k + 3 >>> 0;
    }
    return a;
}

function cryptTable(raw, label) {
    const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    const out = new Uint32Array(raw.length / 4);
    let key = mpqHash(label, 3), seed = 0xeeeeeeee;
    for(let i = 0; i < out.length; i++){
        seed = seed + blockKeys[1024 + (key & 255)] >>> 0;
        out[i] = v.getUint32(4 * i, true) ^ key + seed;
        key = ((~key << 21) + 0x11111111 | key >>> 11) >>> 0;
        seed = seed * 33 + out[i] + 3 >>> 0;
    }
    return out;
}
let bzScratch;

function bunzip(raw, dst) {
    let pos = 0, w = 0;
    function bits(n) {
        if (n === null) {
            pos = pos + 7 & ~7;
            return 0;
        }
        if (pos + n > raw.length * 8) fail();
        let v = 0;
        while(n){
            const rem = 8 - (pos & 7), c = Math.min(rem, n);
            v = v << c | raw[pos >> 3] >> rem - c & (1 << c) - 1;
            pos += c;
            n -= c;
        }
        return v;
    }
    const cap = 100000 * BZ.header(bits);
    if (!bzScratch || bzScratch.length < cap) bzScratch = new Int32Array(cap);
    let crc = 0;
    const emit = (b)=>{
        if (w >= dst.length) fail();
        dst[w++] = b;
    };
    do {
        crc = BZ.decompress(bits, emit, bzScratch, cap, crc);
    }while (crc !== null)
    requireThat(w === dst.length);
}
async function unpack(raw, dst) {
    if (raw.length === dst.length) {
        dst.set(raw);
        return;
    }
    requireThat(raw.length > 1 && raw.length < dst.length);
    if (raw[0] === 16) {
        try {
            bunzip(raw.subarray(1), dst);
        } catch  {
            fail('录像的压缩块校验失败。请用游戏保存的完整原件。');
        }
    } else if (raw[0] === 2) {
        requireThat(typeof DecompressionStream !== 'undefined', '请用新版 Edge 或 Chrome 打开。');
        const rd = new Blob([
            raw.subarray(1)
        ]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
        let n = 0;
        for(;;){
            const { done, value } = await rd.read();
            if (done) break;
            if (n + value.length > dst.length) {
                await rd.cancel();
                fail();
            }
            dst.set(value, n);
            n += value.length;
        }
        requireThat(n === dst.length);
    } else fail('暂不支持该录像的压缩方式。');
}
class Archive {
    constructor(bytes){
        requireThat(bytes.length <= LIMIT && bytes.length >= 48, '请选择完整的 .SC2Replay 原件，单个文件限 16 MB。');
        this.b = bytes;
        this.v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
        requireThat(this.u(0) === 0x1b51504d, '文件头不符。请选 .SC2Replay 录像，视频或压缩包不能直接读取。');
        const off = this.off = this.u(8);
        requireThat(off >= 16 && off + 32 <= bytes.length && this.u(off) === 0x1a51504d);
        const shift = this.v.getUint16(off + 14, true);
        requireThat(shift <= 12);
        this.step = 512 << shift;
        const table = (col, type)=>{
            const n = this.u(off + 24 + col);
            requireThat(n > 0 && n <= 65536);
            return cryptTable(this.cut(off + this.u(off + 16 + col), 16 * n), '(' + type + ' table)');
        };
        this.hash = table(0, 'hash');
        this.blocks = table(4, 'block');
    }
    cut(start, n) {
        requireThat(n >= 0 && start >= 0 && start + n <= this.b.length);
        return this.b.subarray(start, start + n);
    }
    u(i) {
        return this.v.getUint32(i, true);
    }
    async get(name, limit = LIMIT) {
        const a = mpqHash(name, 1), b = mpqHash(name, 2);
        let ix = -1;
        for(let i = 0; i < this.hash.length; i += 4)if (this.hash[i] === a && this.hash[i + 1] === b) {
            ix = this.hash[i + 3] * 4;
            break;
        }
        if (ix < 0) return null;
        const [offset, packed, size, flags] = this.blocks.subarray(ix, ix + 4);
        requireThat(flags & 0x80000000 && !(flags & 0x10100) && size <= limit && size > 0, '该录像的存档结构不受支持或内容超出上限。');
        const raw = this.cut(this.off + offset, packed);
        if (!(flags & 512)) {
            requireThat(packed === size);
            return raw;
        }
        const data = new Uint8Array(size);
        if (flags & 0x1000000) {
            await unpack(raw, data);
            return data;
        }
        const count = Math.ceil(size / this.step), v = new DataView(raw.buffer, raw.byteOffset, packed);
        requireThat(count <= 4096 && packed >= (count + 1) * 4);
        let lo = v.getUint32(0, true);
        requireThat(lo >= (count + 1) * 4);
        for(let i = 0; i < count; i++){
            const hi = v.getUint32(4 * (i + 1), true);
            requireThat(hi > lo && hi <= packed);
            await unpack(raw.subarray(lo, hi), data.subarray(i * this.step, (i + 1) * this.step));
            lo = hi;
        }
        return data;
    }
}
