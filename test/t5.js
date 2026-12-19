/* ── multi-slot extraction. The regression the emulator cannot catch: one
     message must land several rows, and anything the engine does not believe
     must be dropped without taking the rest of the message with it. ─────── */
const t=require('./drive.js');
const F=[];
function ck(name,got,want){ const ok=String(got)===String(want); F.push(ok);
  console.log((ok?'  PASS  ':'  FAIL  ')+name+'  got='+JSON.stringify(got)+(ok?'':'  want='+JSON.stringify(want))); }

(async()=>{
  t.install();

  /* ── A. four rows from one sentence ─────────────────────────────────── */
  t.freshIntake();
  t.setNext({slots:{fills:{
      goal:{goal_kind:'marathon',quote:'run my first marathon',is_bare_yes:false},
      race:{race_name:'Eugene',when_phrase:'25 April 2027',iso_date:null},
      weekly:{value:30,unit:'km',range:null,per:'week'},
      longrecent:{value:15,unit:'km',range:null}},
    aside:false,wants_the_questions:false,next:'start'},
    intake:'Eugene on 25 Apr 2027 it is, and 30 km a week with a longest of 15 km is in the model. '+
      'When does training start?'});
  await t.send('I want to run my first marathon — Eugene, 25 April 2027. I am doing about 30k a week and my '+
               'longest so far is 15.');
  console.log('=== A. one message, four slots ===');
  ck('goal row',           S.j.goal&&S.j.goal.text.slice(0,24), 'I want to run my first m');
  ck('race kind',          S.j.raceKind, 'marathon');
  ck('race date',          S.j.race&&S.j.race.date, '2027-04-25');
  ck('race name',          S.j.race&&S.j.race.name, 'Eugene');
  ck('weekly km',          S.j.weekly&&S.j.weekly.km, 30);
  ck('longest recent km',  S.j.longRecent&&S.j.longRecent.km, 15);
  ck('weekly source',      S.j.weekly.by, 'read');
  ck('goal source',        S.j.goal.by, 'typed');
  ck('calls this message', t.seen().map(x=>x.kind).join(','), 'slots,intake');
  ck('next target is start', S.j.intake.step, 'start');
  ck('start was blocked before the date landed, askable now', slotAskable('start'), true);
  ck('no plan yet',        S.j.plan, null);

  /* ── B. the whole outstanding set is offered, and only that ─────────── */
  const p=t.seen().find(x=>x.kind==='slots').prompt;
  ck('prompt offers goal',       /"goal"/.test(p), true);
  ck('prompt offers longever',   /"longever"/.test(p), true);
  ck('prompt says what blocks',  /cannot check this until it knows/.test(p), true);

  /* ── C. a second message fills three more, out of dependency order ──── */
  t.setNext({slots:{fills:{
      longever:{same_as_recent:false,value:18,unit:'km'},
      days:{days_per_week:4},
      start:{when_phrase:'next Monday',iso_date:null,already_started:false},
      whichdays:{days:['tuesday','thursday','saturday','sunday'],varies:false}},
    aside:false,wants_the_questions:false,next:'good'},
    intake:'Training from next Monday, four days a week. What does a good day look like?'});
  await t.send('starting next Monday, 4 days a week — Tue Thu Sat Sun, and the furthest I have ever gone is 18k');
  console.log('\n=== C. four more, applied in dependency order ===');
  ck('start date set',  !!(S.j.start&&S.j.start.date), true);
  ck('longest ever',    S.j.longEver&&S.j.longEver.km, 18);
  ck('days',            S.j.days&&S.j.days.n, 4);
  ck('which days',      (S.j.whichDays&&S.j.whichDays.list||[]).join(','), '0,2,4,6');
  ck('still no plan',   S.j.plan, null);

  /* ── D. what multi-slot extraction rejects ──────────────────────────── */
  t.freshIntake();
  S.j.goal={text:'run my first marathon',at:TODAY_ISO,by:'typed'};
  AI.rejects=0;
  t.setNext({slots:{fills:{
      race:{race_name:null,when_phrase:'last March',iso_date:null},        /* behind us */
      weekly:{value:400,unit:'km',range:null,per:'week'},                  /* nobody runs that */
      days:{days_per_week:9},                                             /* outside 3..6 */
      good:{quote:'a thing they never wrote',has_time_target:false,hours:null,minutes:null,qualifier:null},
      history:{quote:'on and off for two years'},                          /* IS in the message */
      elevation:{value:5}},                                               /* not a slot */
    aside:false,wants_the_questions:false,next:'race'},
    intake:'I could not use some of that. When is the race?'});
  await t.send('it was last March, I run 400 a week, 9 days, on and off for two years');
  console.log('\n=== D. rejections ===');
  ck('race date not set',   S.j.race, null);
  ck('weekly not set',      S.j.weekly, null);
  ck('days not set',        S.j.days, null);
  ck('a good day not set from words they never wrote', S.j.good, null);
  ck('constraints not set either — nothing asked for it and no span was verified', S.j.constraints, null);
  ck('history IS set from a real quote', S.j.history&&S.j.history.text, 'on and off for two years');
  ck('engine logged rejections', AI.rejects>=3, true);

  /* ── D2. a verbatim row the engine DID ask for takes the whole message ── */
  t.freshIntake();
  S.j.goal={text:'run my first marathon',at:TODAY_ISO,by:'typed'};
  S.j.intake.step='good';
  t.setNext({slots:{fills:{good:{quote:null,has_time_target:false,hours:null,minutes:null,qualifier:null}},
    aside:false,wants_the_questions:false,next:'race'},intake:'Kept as written. When is the race?'});
  await t.send('getting out of the door before the kids wake up');
  console.log('\n=== D2. the row that was asked for takes the whole message ===');
  ck('a good day, as written', S.j.good&&S.j.good.text, 'getting out of the door before the kids wake up');

  /* ── E. a figure that contradicts the row it is checked against ─────── */
  t.freshIntake();
  S.j.goal={text:'run my first marathon',at:TODAY_ISO,by:'typed'};
  AI.rejects=0;
  t.setNext({slots:{fills:{
      longrecent:{value:28,unit:'km',range:null},
      weekly:{value:20,unit:'km',range:null,per:'week'}},
    aside:false,wants_the_questions:false,next:'race'},intake:'One of those two is wrong.'});
  await t.send('longest was 28k, I run about 20 a week');
  console.log('\n=== E. a long run inside a shorter week ===');
  ck('weekly kept',            S.j.weekly&&S.j.weekly.km, 20);
  ck('long recent taken back', S.j.longRecent, null);
  ck('rejected',               AI.rejects>=1, true);

  /* ── F. a range still goes through kmFrom, and miles still convert ──── */
  t.freshIntake();
  S.j.goal={text:'run my first marathon',at:TODAY_ISO,by:'typed'};
  t.setNext({slots:{fills:{weekly:{value:null,unit:'mi',range:{low:18,high:22},per:'week'}},
    aside:false,wants_the_questions:false,next:'race'},intake:'Taking the middle of that.'});
  await t.send('somewhere between 18 and 22 miles a week');
  console.log('\n=== F. a range in miles ===');
  ck('middle of the range, in km', Math.round(S.j.weekly.km*10)/10, 32.2);

  /* ── G. the whole message goes to the row the QUESTION was for, not the
       row the engine happened to be targeting ───────────────────────── */
  t.freshIntake();
  S.j.goal={text:'run my first marathon',at:TODAY_ISO,by:'typed'};
  S.j.intake.step='good';                                   /* the engine's target */
  S.j.msgs.push({who:'claude',html:'Anything in the way? Work, travel, something you are managing?'});
  t.setNext({slots:{fills:{constraints:{quote:null},
      good:{quote:null,has_time_target:false,hours:null,minutes:null,qualifier:null}},
    aside:false,wants_the_questions:false,next:'good'},intake:'Kept as written. What does a good day look like?'});
  await t.send('I travel for work most of February');
  console.log('\n=== G. a whole message lands in the row the question was for ===');
  ck('constraints took it',   S.j.constraints&&S.j.constraints.text, 'I travel for work most of February');
  ck('a good day untouched',  S.j.good, null);

  console.log('\n'+F.filter(Boolean).length+'/'+F.length+' passed');
  process.exit(F.every(Boolean)?0:1);
})();
