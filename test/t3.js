const t=require('./drive.js');
(async()=>{
  t.install();

  /* ── T1: a question asked mid-intake ─────────────────────────────────── */
  t.journeyWithPlan();
  S.j.intake.step='weekly'; S.j.weekly=null; S.j.plan=null; S.j.msgs=[];
  t.setNext({slots:{fills:{},aside:true,wants_the_questions:false,next:'weekly'},
    read:{value:null,unit:null,range:null,per:null,aside:true},
    text:'For a first one, people tend to look for flat roads, a generous cutoff and a temperate month. Which '+
      'month suits you matters more than which race, and your own weeks are the thing that decides it.'});
  await t.send('hold on, which marathon would be a good first one?');
  console.log('=== T1 mid-intake question ===');
  console.log('step still:', S.j.intake.step, '| weekly row:', S.j.weekly);
  console.log(t.lastSaid(2).join('\n--\n'));
  console.log('calls:', t.seen().map(x=>x.kind).join(','));

  /* then the actual answer still lands */
  t.setNext({slots:{fills:{weekly:{value:30,unit:'km',range:null,per:'week'}},aside:false,
      wants_the_questions:false,next:'longrecent'},
    read:{value:30,unit:'km',range:null,per:'week',aside:false},text:'30 km a week. And the longest single run you have done in the last twelve weeks?'});
  await t.send('about 30k a week');
  console.log('\nafter answering:', S.j.weekly && fd(S.j.weekly.km), '| step:', S.j.intake.step);

  /* ── T6: the three degraded modes ────────────────────────────────────── */
  for(const mode of ['off','denied','limited']){
    t.journeyWithPlan(); S.j.msgs=[];
    AI.mode=mode; AI.told=false; AI.hold=(mode==='limited')?Date.now()+90000:0;
    if(mode==='off'){ global.window.claude=undefined; AI_USE=null; AI.fn=null; }
    const runsBefore=S.j.runs.length;
    await t.send('can you recommend a good first marathon?');
    console.log('\n=== T6 '+mode+' : a recommendation ===');
    console.log(t.lastSaid(1)[0].slice(0,300));
    await t.send('log 16k today');
    console.log('[log]', 'runs:', runsBefore, '->', S.j.runs.length, '|', t.lastSaid(1)[0].slice(0,110));
    await t.send('my knee hurts on the outside after long runs, what should I do?');
    console.log('[body]', t.lastSaid(1)[0].slice(0,220));
    console.log('[notes]', (S.j.notes||[]).length, '| mode now:', AI.mode);
    t.install();
  }
})();
