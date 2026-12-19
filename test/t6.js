/* ── never re-ask, engine authority over the build, and the escape hatch.
     The other regression the emulator cannot catch: a slot volunteered early
     must never come back as a question, and that has to hold structurally —
     not because a prompt asked nicely. ──────────────────────────────────── */
const t=require('./drive.js');
const F=[];
function ck(name,got,want){ const ok=String(got)===String(want); F.push(ok);
  console.log((ok?'  PASS  ':'  FAIL  ')+name+'  got='+JSON.stringify(got)+(ok?'':'  want='+JSON.stringify(want))); }
const prompts=k=>t.seen().filter(x=>x.kind===k).map(x=>x.prompt).join('\n');

(async()=>{
  t.install();

  /* ── A. volunteered on turn one, and never asked for again ─────────── */
  t.freshIntake();
  t.setNext({slots:{fills:{
      goal:{goal_kind:'marathon',quote:null,is_bare_yes:false},
      constraints:{quote:'I cannot travel in March'},
      days:{days_per_week:4}},
    aside:false,wants_the_questions:false,next:'race'},
    intake:'Recorded. Which race, and when is it?'});
  await t.send('my first marathon. I cannot travel in March, and I can run 4 days a week');
  console.log('=== A. three slots volunteered up front ===');
  ck('constraints filled',  S.j.constraints&&S.j.constraints.text, 'I cannot travel in March');
  ck('days filled',         S.j.days&&S.j.days.n, 4);
  ck('constraints is not outstanding', slotsOutstanding().indexOf('constraints'), -1);
  ck('days is not outstanding',        slotsOutstanding().indexOf('days'), -1);

  /* every later turn: the engine never offers them to the reading call, and
     never names them as the thing to ask for */
  const targets=[],stillNeeded=[];
  const script=[
    [{race:{race_name:'Eugene',when_phrase:'25 April 2027',iso_date:null}},'start'],
    [{start:{when_phrase:'next Monday',iso_date:null,already_started:false}},'good'],
    [{good:{quote:null,has_time_target:false,hours:null,minutes:null,qualifier:null}},'history'],
    [{history:{quote:null}},'weekly'],
    [{weekly:{value:30,unit:'km',range:null,per:'week'}},'longrecent'],
    [{longrecent:{value:15,unit:'km',range:null}},'longever'],
    [{longever:{same_as_recent:false,value:18,unit:'km'}},'verbatim']];
  for(const [fills,next] of script){
    t.setNext({slots:{fills,aside:false,wants_the_questions:false,next},intake:'Noted. Next, then?'});
    /* the message has to contain what the reading claims: a race name the
       person did not write is dropped by the engine */
    await t.send(fills.race?'Eugene, 25 April 2027':'answering that one');
    stillNeeded.push(prompts('slots'));
    targets.push(S.j.intake.step);
  }
  console.log('\n=== B. seven turns later ===');
  ck('never offered constraints for reading again', /"constraints"/.test(stillNeeded.join('')), false);
  ck('never offered days for reading again',        /"days":\{/.test(stillNeeded.join('')), false);
  ck('never targeted constraints or days',          targets.filter(x=>x==='constraints'||x==='days').length, 0);
  ck('targets ran in a sensible order',             targets.join(','), 'start,good,history,weekly,longrecent,longever,verbatim');
  ck('constraints listed as ALREADY KNOWN',         /ALREADY KNOWN:[\s\S]*constraints/.test(stillNeeded[0]), true);
  ck('still no plan — verbatim outstanding',        S.j.plan, null);
  ck('two required slots left — which days is now required', requiredOutstanding().join(','), 'whichdays,verbatim');

  /* ── C. a generated reply that asks again is thrown away ───────────── */
  AI.blocks=0;
  t.setNext({slots:{fills:{},aside:false,wants_the_questions:false,next:'verbatim'},
    intake:'Before we go on — anything in the way? Work, travel, something you are managing?'});
  await t.send('hmm');
  console.log('\n=== C. the model re-asks a filled row ===');
  ck('generation blocked',      AI.blocks, 1);
  ck('block names the slot',    /already in the model \(constraints\)/.test(AI.lastBlock||''), true);
  ck('engine asked its own question instead',
     /Anything you want recorded exactly as you say it/.test(t.lastSaid(1)[0]), true);

  /* ── D. a reading for a row already in the model is stripped ───────── */
  AI.rejects=0;
  t.setNext({slots:{fills:{constraints:{quote:'hmm'},days:{days_per_week:6}},
    aside:false,wants_the_questions:false,next:'verbatim'},intake:'Noted. Anything to record word for word?'});
  await t.send('hmm');
  console.log('\n=== D. a reading aimed at a row that is already filled ===');
  ck('constraints untouched', S.j.constraints.text, 'I cannot travel in March');
  ck('days untouched',        S.j.days.n, 4);
  ck('engine rejected it',    AI.rejects>=1, true);

  /* ── E. the engine, not the model, decides the plan is built ───────── */
  console.log('\n=== E. engine authority ===');
  AI.blocks=0;
  t.setNext({slots:{fills:{},aside:false,wants_the_questions:false,next:'verbatim'},
    intake:'Here is your plan: eighteen weeks, starting next Monday.'});
  await t.send('are we done?');
  ck('a plan announced by the model is blocked', AI.blocks>=1, true);
  ck('no plan was built',                        S.j.plan, null);
  ck('step is still intake',                     S.j.intake.step!=='done', true);

  /* which days is required now: answered, but the plan still waits on verbatim */
  t.setNext({slots:{fills:{whichdays:{days:['tuesday','thursday','saturday','sunday'],varies:false}},
    aside:false,wants_the_questions:false,next:'verbatim'},intake:'Tuesday, Thursday, Saturday and Sunday. Anything you want kept word for word?'});
  await t.send('tuesday thursday saturday sunday');
  ck('which days filled',              S.j.whichDays&&S.j.whichDays.list.join(','), '0,2,4,6');  // Sunday-first indexing
  ck('no plan yet — verbatim still outstanding', S.j.plan, null);

  /* the last required slot lands, and the ENGINE builds */
  t.setNext({slots:{fills:{verbatim:{quote:null,declines:true}},
    aside:false,wants_the_questions:false,next:null},intake:'MUST NOT BE USED'});
  await t.send('nothing for now');
  ck('ready to build',  readyToBuild(), true);
  ck('intake done',     S.j.intake.step, 'done');
  ck('plan weeks computed in code', S.j.plan&&S.j.plan.N>0, true);
  ck('the engine printed the weeks', /Weeks 18 .* build, .* cutback, 3 taper/.test(t.lastSaid(3).join(' ')), true);
  ck('the engine printed the ladder start', /The ladder starts at 15/.test(t.lastSaid(3).join(' ')), true);

  /* ── F. "just ask me the questions" restores the ordered path ──────── */
  console.log('\n=== F. the escape hatch ===');
  t.freshIntake();
  t.setNext({slots:{fills:{goal:{goal_kind:'marathon',quote:null,is_bare_yes:false}},
    aside:false,wants_the_questions:false,next:'race'},intake:'Recorded. Which race, and when is it?'});
  await t.send('my first marathon');
  t.setNext({slots:{fills:{},aside:true,wants_the_questions:true,next:'race'},
    intake:'MUST NOT BE USED'});
  await t.send('can you just ask me the questions one at a time?');
  ck('mode is ordered',          S.j.intake.mode, 'ordered');
  ck('natural path is off',      intakeNaturalOn(), false);
  ck('the fixed question asked', /Which race, and when is it/.test(t.lastSaid(2).join(' ')), true);
  /* and from here the fixed sequence carries it, with no further slot reads */
  t.setNext({read:{race_name:'Eugene',when_phrase:'25 April 2027',iso_date:null,aside:false},
    slots:'MUST NOT BE REACHED',text:'Eugene, 25 Apr 2027.'});
  await t.send('Eugene, 25 April 2027');
  ck('ordered path read it',     S.j.race&&S.j.race.date, '2027-04-25');
  ck('no slot call was made',    t.seen().filter(x=>x.kind==='slots').length, 0);
  ck('next fixed question',      S.j.intake.step, 'start');

  /* ── G. the regex escape hatch works with no model reading at all ──── */
  ck('plain words recognised', wantsOrdered('just ask me the questions',false), true);
  ck('ordinary words are not', wantsOrdered('what should I ask the doctor',false), false);

  console.log('\n'+F.filter(Boolean).length+'/'+F.length+' passed');
  process.exit(F.every(Boolean)?0:1);
})();
