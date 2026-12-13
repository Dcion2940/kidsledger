import {buildSync} from 'esbuild';import {mkdtempSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';import{spawnSync}from'node:child_process';
const dir=mkdtempSync(join(tmpdir(),'kidsledger-stocks-'));
try{const file=join(dir,'tests.mjs');buildSync({entryPoints:['tests/stock-agent.test.ts'],outfile:file,bundle:true,platform:'node',format:'esm',packages:'external'});const r=spawnSync(process.execPath,['--test',file],{stdio:'inherit'});process.exitCode=r.status||0;}finally{rmSync(dir,{recursive:true,force:true});}
