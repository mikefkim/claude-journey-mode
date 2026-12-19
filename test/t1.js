const t=require('./drive.js');
(async()=>{
  t.install();

  /* ── T2: a first-marathon recommendation AFTER a plan exists ────────── */
  t.journeyWithPlan();
  t.setNext({sort:{intent:'ask_running',run:null,field:null,units:null,option:null,commit:null},
    text:'A first marathon with flat roads and a generous cutoff is the kind people tend to pick, and a '+
      'late-spring race in a temperate place is usually kinder than a summer one. Eugene and Vienna both have '+
      'that reputation, though you would want to check this year\'s date and whether entry is open on the race\'s '+
      'own site. Your race is already in the model, so if you are weighing a swap, say which one and I will put '+
      'it up as a proposal rather than a change.'});
  await t.send('can you recommend a good first marathon?');
  console.log('\n=== T2 recommendation after plan ===');
  console.log(t.lastSaid(1)[0]);
  console.log('calls:', t.seen().map(x=>x.kind).join(','), '| tiers:', t.seen().map(x=>x.opts&&x.opts.modelTier).join(','));
  console.log('journey block carried?', /weekly_volume_now/.test(t.seen().find(x=>x.kind==='text').prompt));
  console.log('recent turns carried?', /RECENT TURNS/.test(t.seen().find(x=>x.kind==='text').prompt));
  console.log('proposals:', (S.j.proposals||[]).length);

  /* ── T3: an engine action must not be chatted about ──────────────────── */
  t.setNext({sort:{intent:'ask_running',run:null,field:null,units:null,option:null,commit:null},
    text:'SHOULD NOT BE USED'});
  const before=S.j.runs.length;
  await t.send('log 16k today');
  console.log('\n=== T3 "log 16k today" with a WRONG sort ===');
  console.log('runs before/after:', before, S.j.runs.length, '| logged:', S.j.runs[0] && fd(S.j.runs[0].km), S.j.runs[0] && S.j.runs[0].date);
  console.log(t.lastSaid(1)[0].slice(0,160));

  /* ── T3b: the sort gets it right ─────────────────────────────────────── */
  t.setNext({sort:{intent:'log_run',run:{value:18,unit:'km',when_phrase:'yesterday'},field:null,units:null,option:null,commit:null},
    text:'Logged.'});
  await t.send('ran 18k yesterday, felt fine');
  console.log('\n=== T3b log via the sort ===');
  console.log('top run:', fd(S.j.runs[0].km), S.j.runs[0].date, '| by:', S.j.runs[0].by);
})();
