/* ── the floor: a cold intake must complete in all four degraded modes, by
     the fixed sequence, one question at a time. And a digression mid-intake
     must come back to what is still missing. ──────────────────────────── */
const t=require('./drive.js');
const F=[];
function ck(name,got,want){ const ok=String(got)===String(want); F.push(ok);
  console.log((ok?'  PASS  ':'  FAIL  ')+name+'  got='+JSON.stringify(got)+(ok?'':'  want='+JSON.stringify(want))); }

const ANSWERS=[
  'I want to run my first marathon',
  'Eugene, 25 April 2027',
  'next Monday',
  'getting out of the door before the kids wake up',
  'on and off for two years, never raced',
  '30k',
  '15k',
  '18k',
  '4',
  'Tuesday, Thursday, Saturday, Sunday',
  'work travel, cannot travel in March',
  'nothing for now'];

(async()=>{
  /* ── A. four degraded modes, cold, start to plan ────────────────────── */
  for(const mode of ['off','denied','limited','error']){
    t.install(); t.freshIntake();
    /* warm the capability the way a real visit does, then put it in the state
       a real failure would leave it in */
    t.setNext({slots:null,read:null,text:'warm'});
    await t.send('hello'); t.freshIntake();
    if(mode==='off'){ global.window.claude=undefined; AI_USE=null; AI.fn=null; AI.mode='off'; }
    else if(mode==='denied'){ aiFail({code:'not_granted'}); }
    else if(mode==='limited'){ aiFail({code:'rate_limited'}); }
    else { t.setNext({throwCode:'upstream_error'}); aiFail({code:'upstream_error'}); }
    AI.told=false;
    t.setNext({slots:'MUST NOT BE REACHED',intake:'MUST NOT BE REACHED'});
    const steps=[];
    for(const a of ANSWERS){
      if(S.j.intake.step==='done') break;
      steps.push(S.j.intake.step);
      await t.send(a);
    }
    console.log('\n=== '+mode.toUpperCase()+' === cold intake by the fixed sequence');
    ck('mode held',            AI.mode, mode);
    ck('natural path never on', intakeNaturalOn(), false);
    ck('questions in the fixed order',steps.join(','),
       'goal,race,start,good,history,weekly,longrecent,longever,days,whichdays,constraints,verbatim');
    ck('intake finished',      S.j.intake.step, 'done');
    ck('plan built in code',   !!(S.j.plan&&S.j.plan.N>0), true);
    ck('every row filled',     slotsOutstanding().join(','), '');
    ck('nothing read by a model', ['race','start','weekly','longRecent','longEver','days','whichDays']
       .filter(k=>S.j[k]&&S.j[k].by==='read').join(','), '');
    if(mode==='error') t.setNext({throwCode:null});
  }

  /* ── B. a digression mid-intake, and the return to what is missing ──── */
  t.install(); t.freshIntake();
  t.setNext({slots:{fills:{goal:{goal_kind:'marathon',quote:null,is_bare_yes:false}},
      aside:false,wants_the_questions:false,next:'race'},
    intake:'Recorded, in your words. Which race, and when is it?'});
  await t.send('my first marathon');
  const t0=S.j.intake.step;

  t.setNext({slots:{fills:{},aside:true,wants_the_questions:false,next:'race'},
    intake:'For a first one people tend to look for flat roads, a generous cutoff and a temperate month. '+
      'Which month suits you decides more than which race does.'});
  await t.send('hold on, which marathon makes a good first one?');
  console.log('\n=== B. a digression ===');
  ck('target before the digression',   t0, 'race');
  ck('nothing was filled',             S.j.race, null);
  ck('target unchanged',               S.j.intake.step, 'race');
  ck('digression answered',            /flat roads/.test(t.lastSaid(2).join(' ')), true);
  ck('and the engine asked plainly',   /Which race, and when is it/.test(t.lastSaid(2).join(' ')), true);
  ck('idle counter moved',             S.j.intake.idle, 1);

  /* a second digression: the engine now presses the model to ask plainly */
  t.setNext({slots:{fills:{},aside:true,wants_the_questions:false,next:'race'},
    intake:'A cutoff is the time the course closes. Which race, and when is it?'});
  await t.send('what is a cutoff anyway?');
  const pressPrompt=t.seen().find(x=>x.kind==='intake').prompt;
  ck('the engine pressed',             /ask_plainly/.test(pressPrompt), true);
  ck('still on the same target',       S.j.intake.step, 'race');

  /* and the answer finally lands, picking up exactly where it was */
  t.setNext({slots:{fills:{race:{race_name:'Eugene',when_phrase:'25 April 2027',iso_date:null}},
      aside:false,wants_the_questions:false,next:'start'},
    intake:'Eugene, 25 Apr 2027. When does training start?'});
  await t.send('Eugene then, 25 April 2027');
  console.log('\n=== B2. back to what was missing ===');
  ck('race date landed',  S.j.race&&S.j.race.date, '2027-04-25');
  ck('idle reset',        S.j.intake.idle, 0);
  ck('target moved on',   S.j.intake.step, 'start');

  /* ── C. a reading said back, and said back by the engine if not by it ─ */
  t.freshIntake();
  S.j.goal={text:'run my first marathon',at:TODAY_ISO,by:'typed'};
  t.setNext({slots:{fills:{race:{race_name:'Eugene',when_phrase:'25 April 2027',iso_date:null}},
      aside:false,wants_the_questions:false,next:'start'},
    intake:'Eugene it is. When does training start?'});     /* no date said back */
  await t.send('Eugene, 25 April 2027');
  console.log('\n=== C. the engine says the reading back when Claude did not ===');
  ck('date read',             S.j.race&&S.j.race.date, '2027-04-25');
  ck('source says read',      S.j.race.by, 'read');
  ck('engine said it back',   /I read the race date as 25 Apr 2027/.test(t.lastSaid(1)[0]), true);

  /* ── D. the person's words win over the model's date ─────────────────
     This section used to assert a rejection, because the phrase below was
     misread as a past date by a weekday bug. The engine reads it now; what
     this checks is that when the model's ISO date disagrees with the phrase,
     the engine's own reading of the person's words is the one that lands. */
  t.freshIntake();
  S.j.goal={text:'run my first marathon',at:TODAY_ISO,by:'typed'};
  t.setNext({slots:{fills:{race:{race_name:null,when_phrase:'the last Sunday in April next year',
      iso_date:'2027-05-02'}},aside:false,wants_the_questions:false,next:'start'},
    intake:'The last Sunday in April. When does training start?'});
  await t.send('the last Sunday in April next year');
  console.log('\n=== D. the engine reads the person\u2019s words, not the model\u2019s date ===');
  ck('date from their phrase, not the model\u2019s 2 May', S.j.race&&S.j.race.date, '2027-04-25');
  ck('source says read',                                   S.j.race&&S.j.race.by, 'read');

  console.log('\n'+F.filter(Boolean).length+'/'+F.length+' passed');
  process.exit(F.every(Boolean)?0:1);
})();
