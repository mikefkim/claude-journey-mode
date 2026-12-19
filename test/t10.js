/* ── several commitments from one message. Each value is read from the words
     the model pointed at — checked to be literally in the message — related
     changes are validated together, and confirming several rebuilds once. ── */
const t=require('./drive.js');
const F=[];
function ck(name,got,want){ const ok=String(got)===String(want); F.push(ok);
  console.log((ok?'  PASS  ':'  FAIL  ')+name+'  got='+JSON.stringify(got)+(ok?'':'  want='+JSON.stringify(want))); }
const sort=commits=>({intent:'commit',run:null,field:null,units:null,option:null,commits});
const pend=()=>(S.j.proposals||[]).filter(p=>p.status==='proposed');
/* actions taken outside send() are run the way send() runs a message: replayed,
   so replies are not typed out on real timers that later sections queue behind */
const act=async f=>{ REPLAY=true; f(); await t.drain(); REPLAY=false; };

(async()=>{
  t.install();
  /* count rebuilds */
  let builds=0; const gp=generatePlan; global.generatePlan=function(){ builds++; return gp.apply(this,arguments); };

  /* ── A. name and date from one message ─────────────────────────────── */
  console.log('=== A. "let us do Eugene on 25 April 2027" ===');
  t.journeyWithPlan();
  const raceBefore=S.j.race.date, nameBefore=S.j.race.name;
  t.setNext({sort:sort([{field:'raceName',text:'Eugene'},{field:'raceDate',text:'25 April 2027'}]),
    text:'Eugene is a good first one.'});
  await t.send("let's do Eugene on 25 April 2027");
  const A=pend();
  ck('two proposals',                  A.length, 2);
  ck('same group',                     !!A[0].group&&A[0].group===A[1].group, true);
  ck('date read from its own words',   (A.find(p=>p.field==='raceDate')||{}).value, '2027-04-25');
  ck('name read from its own words',   (A.find(p=>p.field==='raceName')||{}).value, 'Eugene');
  ck('model unchanged: date',          S.j.race.date, raceBefore);
  ck('model unchanged: name',          S.j.race.name, nameBefore);
  await t.drain(); ck('chat offers "Put both"',         /Put both in the model/.test(JSON.stringify(S.j.msgs.slice(-2))), true);
  ck('panel offers "Put both"',        /data-prop="all:/.test(renderJourneyTab()), true);

  /* ── B. confirm both: one rebuild, two revisions ───────────────────── */
  console.log('\n=== B. put both in ===');
  const revs=S.j.revisions.length; builds=0;
  await act(()=>applyGroup(A[0].group));
  ck('race date set',                  S.j.race.date, '2027-04-25');
  ck('race name set',                  S.j.race.name, 'Eugene');
  ck('one rebuild, not two',           builds, 1);
  ck('two revisions',                  S.j.revisions.length-revs, 2);
  ck('both confirmed from the chat',   S.j.revisions.slice(0,2).every(r=>r.via==='the conversation'), true);
  ck('none still waiting',             pend().length, 0);

  /* ── C. two dates in one sentence: each read from its own words, and
         valid only as a pair (June is after the current race date) ───── */
  console.log('\n=== C. two dates, checked together ===');
  t.journeyWithPlan();
  t.setNext({sort:sort([{field:'raceDate',text:'26 September 2027'},{field:'startDate',text:'7 June 2027'}]),
    text:'An autumn race gives you more time.'});
  await t.send("I'm moving to the 26 September 2027 race and starting training on 7 June 2027");
  const C=pend();
  ck('two proposals',                  C.length, 2);
  ck('race date is September',         (C.find(p=>p.field==='raceDate')||{}).value, '2027-09-26');
  ck('start is June, not the first date in the sentence', (C.find(p=>p.field==='startDate')||{}).value, '2027-06-07');
  ck('June alone would fail',          !!field('startDate').check('2027-06-07'), true);
  builds=0; await act(()=>applyGroup(C[0].group));
  ck('both in',                        S.j.race.date+' / '+S.j.start.date, '2027-09-26 / 2027-06-07');
  ck('one rebuild',                    builds, 1);

  /* ── D. an impossible pair is dropped, with the reason said ────────── */
  console.log('\n=== D. a pair that fails together ===');
  t.journeyWithPlan();
  t.setNext({sort:sort([{field:'raceDate',text:'1 March 2027'},{field:'startDate',text:'1 April 2027'}]),
    text:'Got it.'});
  await t.send('race on 1 March 2027, start training 1 April 2027');
  ck('nothing proposed',               pend().length, 0);
  await t.drain(); ck('the reason is in the reply',     /could not use/.test(t.lastSaid(1)[0]), true);

  /* ── E. words that are not in the message are dropped; the rest stands ─ */
  console.log('\n=== E. pointed-at words not in the message ===');
  t.journeyWithPlan();
  t.setNext({sort:sort([{field:'raceName',text:'Eugene'},{field:'raceDate',text:'30 April 2027'}]),
    text:'Eugene, then.'});
  await t.send('Eugene, the last Sunday in April 2027');
  const E=pend();
  ck('only the name proposed',         E.map(p=>p.field).join(','), 'raceName');
  ck('a lone survivor has no group',   !!E[0].group, false);
  await t.drain(); ck('the dropped date is named',      /race date/.test(t.lastSaid(1)[0]), true);

  /* ── F. "only the race date" leaves the other waiting ──────────────── */
  console.log('\n=== F. take only one ===');
  t.journeyWithPlan();
  t.setNext({sort:sort([{field:'raceName',text:'Eugene'},{field:'raceDate',text:'25 April 2027'}]),text:'Noted.'});
  await t.send('Eugene on 25 April 2027');
  const Fp=pend(), d=Fp.find(p=>p.field==='raceDate');
  await act(()=>applyProposal(d.id));
  ck('date in',                        S.j.race.date, '2027-04-25');
  ck('name still waiting',             pend().map(p=>p.field).join(','), 'raceName');
  ck('panel no longer offers "both"',  /data-prop="all:/.test(renderJourneyTab()), false);

  /* ── G. leave both out ─────────────────────────────────────────────── */
  console.log('\n=== G. leave both out ===');
  t.journeyWithPlan();
  const keep=S.j.race.date;
  t.setNext({sort:sort([{field:'raceName',text:'Eugene'},{field:'raceDate',text:'25 April 2027'}]),text:'Noted.'});
  await t.send('Eugene on 25 April 2027');
  await act(()=>dropGroup(pend()[0].group));
  ck('both declined',                  (S.j.proposals||[]).filter(p=>p.status==='declined').length, 2);
  ck('model unchanged',                S.j.race.date, keep);

  /* ── H. a bodily message proposes nothing, however many rows ───────── */
  console.log('\n=== H. bodily ===');
  t.journeyWithPlan();
  t.setNext({sort:sort([{field:'constraints',text:'knee pain'},{field:'days',text:'3 days'}]),text:'Noted.'});
  await t.send('knee pain so put me down for 3 days and add it to constraints');
  ck('nothing proposed',               pend().length, 0);

  /* ── I. the model moved between offer and confirm ──────────────────── */
  console.log('\n=== I. re-checked at confirm ===');
  t.journeyWithPlan();
  t.setNext({sort:sort([{field:'raceDate',text:'26 September 2027'},{field:'startDate',text:'7 June 2027'}]),text:'Ok.'});
  await t.send('the 26 September 2027 race, starting 7 June 2027');
  const I=pend();
  await act(()=>commitValue('raceDate','2027-06-10',{}));      /* they correct the race by hand first */
  const st=S.j.start.date;
  /* now only the start proposal remains pending in the group (race date one still pending too) */
  await act(()=>applyGroup(I[0].group));
  ck('still a consistent pair after confirm', diffD(S.j.race.date,S.j.start.date)>=7, true);

  console.log('\n'+F.filter(Boolean).length+'/'+F.length+' passed');
})();
