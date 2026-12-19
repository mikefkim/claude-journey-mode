/* Runs every suite. t5–t10 assert and print "n/m passed"; t1–t4 are smoke
   scripts from the first wiring pass that print what happened and fail only
   if they throw. Exit code is non-zero if anything fails. */
const {spawnSync}=require('child_process'),path=require('path');
const suites=['t1','t2','t3','t4','t5','t6','t7','t8','t9','t10'];
let bad=0;
for(const s of suites){
  const r=spawnSync(process.execPath,[path.join(__dirname,s+'.js')],{encoding:'utf8'});
  const out=(r.stdout||'')+(r.stderr||'');
  const tally=out.match(/(\d+)\/(\d+) passed/g);
  const last=tally?tally[tally.length-1]:null;
  const failed=r.status!==0&&r.status!==null&&!last ? true
    : /^\s*FAIL\b/m.test(out) || (last&&last.split(' ')[0].split('/')[0]!==last.split(' ')[0].split('/')[1])
    || /Error:|TypeError|ReferenceError/.test(out);
  if(failed) bad++;
  console.log((failed?'FAIL ':'ok   ')+s.padEnd(4)+' '+(last||'smoke'));
  if(failed) console.log(out.split('\n').filter(l=>/FAIL|Error/.test(l)).slice(0,8).join('\n'));
}
process.exit(bad?1:0);
