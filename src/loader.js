// Read only explicitly selected Files. Keep duplicate detection in memory for this batch only.
const picker = byId('pick');

function reset() {
    sessions = [];
    byId('summary').onclick = null;
    msg();
    byId('controls').hidden = true;
    byId('upload').hidden = false;
    for (const id of [
        'games',
        'who',
        'result',
        'subtitle',
        'summary'
    ])byId(id).replaceChildren();
    window.scrollTo(0, 0);
}
byId('browse').onclick = ()=>picker.click();
byId('newgame').onclick = reset;
byId('try').onclick = ()=>{
    msg();
    present(bundle.map(s => ({...s, view: 0})));
};
async function importFiles(files) {
    if (busy) return;
    let batch = Array.from(files);
    if (!batch.length) return;
    if (batch.length > 20) {
        msg('一次最多选 20 局，请分批导入。', true);
        return;
    }
    reset();
    busy = true;
    byId('browse').disabled = byId('try').disabled = true;
    const out = [], errors = [], seen = new Set();
    let skipped = 0;
    try {
        for (const file of batch){
            msg('正在读取 ' + (out.length + errors.length + skipped + 1) + ' / ' + batch.length + '　' + file.name);
            await new Promise((k)=>setTimeout(k, 12));
            try {
                requireThat(/\.sc2replay$/i.test(file.name), '请选择 .SC2Replay 文件。');
                requireThat(file.size <= LIMIT, '单局不得超过 16 MB。');
                const raw = await file.arrayBuffer();
                if (globalThis.crypto?.subtle) {
                    const fingerprint = new Uint8Array(await crypto.subtle.digest('SHA-256', raw)).join('.');
                    if (seen.has(fingerprint)) {
                        skipped++;
                        continue;
                    }
                    seen.add(fingerprint);
                }
                const r = analyze(await decode(new Uint8Array(raw)));
                out.push({
                    r,
                    label: file.name.replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
                });
            } catch (e) {
                errors.push(file.name + '　' + (e instanceof Error && /[\u3400-\u9fff]/.test(e.message) ? e.message : '数据不完整或版本不兼容。换一份游戏保存的原始录像试试。'));
            }
        }
        if (out.length) present(out);
        else reset();
        msg(errors.length ? '已读取 ' + out.length + ' 局，跳过 ' + errors.length + ' 局。' + errors.slice(0, 3).join('　/　') + (errors.length > 3 ? ' 等。' : '') : skipped ? '已跳过 ' + skipped + ' 份完全相同的录像。' : '', !!errors.length);
        window.scrollTo(0, 0);
    } finally{
        busy = false;
        byId('browse').disabled = byId('try').disabled = false;
        picker.value = '';
    }
}
picker.onchange = ()=>importFiles(picker.files);
window.addEventListener('dragover', (e)=>{
    e.preventDefault();
    document.body.classList.add('dragging');
});
window.addEventListener('dragleave', (e)=>{
    if (!e.relatedTarget) document.body.classList.remove('dragging');
});
window.addEventListener('drop', (e)=>{
    e.preventDefault();
    document.body.classList.remove('dragging');
    importFiles(e.dataTransfer.files);
});
