import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const cwd=fileURLToPath(new URL('../',import.meta.url));
const tests=readdirSync(new URL('../tests/',import.meta.url))
  .filter(name=>name.endsWith('.test.mjs')).sort().map(name=>'tests/'+name);
if (!tests.length) throw Error('No test files');
for (const args of [['tools/build.mjs','--check'], ['--test',...tests]]) {
  const result=spawnSync(process.execPath,args,{cwd,stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

