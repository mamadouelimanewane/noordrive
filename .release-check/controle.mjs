import {spawnSync} from 'node:child_process';
import {existsSync, readdirSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(process.argv[2] || 'dist');
const home=dirname(fileURLToPath(import.meta.url));
const cli=join(home,'node_modules/bla-agents/dist/cli.js');
if (!existsSync(join(root,'index.html'))) throw Error('Dossier web statique attendu avec index.html');
function check(dir){
 for(const f of readdirSync(dir,{withFileTypes:true})){
  if(f.isSymbolicLink() || /\.map(?:\.gz|\.br)?$/i.test(f.name)) throw Error('Publication bloquée : '+join(dir,f.name));
  if(f.isDirectory()) check(join(dir,f.name));
 }
}
check(root);
const scan=spawnSync(process.execPath,[cli,'inspect-release',root,'--json'],{encoding:'utf8',timeout:120000,maxBuffer:16000000});
if(scan.status!==0) throw Error('Analyse BLA impossible');
const result=JSON.parse(scan.stdout);
console.log(root,result.status,result.filesInspected,result.findings.length);
if(result.status!=='complete'||!result.filesInspected||result.findings.length||result.limitations.length) process.exitCode=1;
