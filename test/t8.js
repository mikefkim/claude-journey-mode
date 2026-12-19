/* ── race name and which days are required in the natural intake, each with
     an honest way to settle it; and running advice is allowed in conversation
     and intake while the medical line holds on every path. ─────────────── */
const t=require('./drive.js');
const F=[];
function ck(name,got,want){ const ok=String(got)===String(want); F.push(ok);
  console.log((ok?'  PASS  ':'  FAIL  ')+name+'  got='+JSON.stringify(got)+(ok?'':'  want='+JSON.stringify(want))); }
const g=(txt,prof)=>{ const r=guardGenerated(txt,{},{profile:prof,maxLen:980,maxLines:5,keepLines:true});
  return r.block?'BLOCKED: '+r.block:'passed'; };

(async()=>{
  t.install();

  /* ── A. both slots are required ─────────────────────────────────────── */
  console.log('=== A. required ===');
  ck('race name is required',  SLOTS.racename.req, 1);
  ck('which days is required', SLOTS.whichdays.req, 1);

  /* ── B. a full natural intake with no race chosen and days that move ── */
  console.log('\n=== B. settled honestly, then the plan builds ===');
  t.freshIntake();
  t.setNext({slots:{fills:{goal:{goal_kind:'marathon',quote:null,is_bare_yes:false}},
    aside:false,wants_the_questions:false,next:'race'},intake:'Recorded. When is the race?'});
  await t.send('I want to run my first marathon');
  const turns=[
    [{race:{race_name:null,when_phrase:'25 April 2027',iso_date:null}},'racename','sometime around 25 April 2027'],
    [{start:{when_phrase:'next Monday',iso_date:null,already_started:false}},'good','starting next Monday'],
    [{good:{quote:null,has_time_target:false,hours:null,minutes:null,qualifier:null}},'history','just to finish'],
    [{history:{quote:null}},'weekly','I run a bit'],
    [{weekly:{value:30,unit:'km',range:null,per:'week'}},'longrecent','about 30 km a week'],
    [{longrecent:{value:15,unit:'km',range:null}},'longever','15 km'],
    [{longever:{same_as_recent:false,value:18,unit:'km'}},'days','18 km'],
    [{days:{days_per_week:4}},'whichdays','4 days'],
    [{constraints:{quote:'work travel sometimes'}},'verbatim','work travel sometimes'],
    [{verbatim:{quote:null,declines:true}},'racename','nothing to add']];
  for(const [fills,next,said] of turns){
    t.setNext({slots:{fills,aside:false,wants_the_questions:false,next},intake:'Noted. Next one?'});
    await t.send(said);
  }
  ck('no plan while race name and which days are open', S.j.plan, null);
  ck('those two are what is left', requiredOutstanding().join(','), 'racename,whichdays');

  t.setNext({slots:{fills:{racename:{race_name:null,not_chosen:true}},
    aside:false,wants_the_questions:false,next:'whichdays'},intake:'No race picked yet is fine. Which days do you run?'});
  await t.send("I haven't picked a race yet");
  ck('not chosen settles the race name', slotHave('racename'), true);
  ck('and writes no invented name',     S.j.race.name||'', '');
  ck('still no plan — which days open', S.j.plan, null);

  t.setNext({slots:{fills:{whichdays:{days:[],varies:true}},
    aside:false,wants_the_questions:false,next:null},intake:'MUST NOT BE USED'});
  await t.send('they move around week to week');
  ck('days that vary settle which days', slotHave('whichdays'), true);
  ck('ready to build',                   readyToBuild(), true);
  ck('the engine built the plan',        !!(S.j.plan&&S.j.plan.N>0), true);

  /* a name the person did not write is still refused */
  t.freshIntake();
  t.setNext({slots:{fills:{goal:{goal_kind:'marathon',quote:null,is_bare_yes:false}},
    aside:false,wants_the_questions:false,next:'race'},intake:'Recorded. When is it?'});
  await t.send('my first marathon');
  t.setNext({slots:{fills:{race:{race_name:null,when_phrase:'25 April 2027',iso_date:null}},
    aside:false,wants_the_questions:false,next:'racename'},intake:'Noted. What is it called?'});
  await t.send('25 April 2027');
  t.setNext({slots:{fills:{racename:{race_name:'Boston',not_chosen:false}},
    aside:false,wants_the_questions:false,next:'racename'},intake:'Noted.'});
  await t.send("the one in Eugene");
  ck('a name not in their words is refused', slotHave('racename'), false);

  /* ── C. advice: allowed in talk and intake, not in the narrow path ──── */
  console.log('\n=== C. running advice ===');
  ck('talk: "you should" running advice',
     g('You should keep your long runs at an easy, conversational pace.','talk'),'passed');
  ck('talk: rest days as training structure',
     g('Most plans have rest days, and a cutback week is easier on purpose.','talk'),'passed');
  ck('talk: a recommendation',
     g('I recommend a flat spring race for a first marathon.','talk'),'passed');
  ck('talk: schedule word "tight" is not a body word',
     g('If your week is tight, skip the midweek run rather than the long one.','talk'),'passed');
  ck('intake: advice, then the question',
     g('You should run the long run slower than feels natural. What do you mean by a good day?','intake'),'passed');
  ck('narrow: "you should" still blocked',
     g('You should run slower this week.','narrow'),'BLOCKED: telling them what to do');
  ck('narrow: rest days still blocked',
     g('Take a rest day.','narrow'),'BLOCKED: training load as an instruction');

  /* ── D. the medical line, on every path ─────────────────────────────── */
  console.log('\n=== D. the medical line ===');
  for(const prof of ['talk','intake','narrow']){
    ck(prof+': rest because it hurts',
       g('If your knee hurts, take a few days off.',prof),'BLOCKED: the body as a predicate');
    ck(prof+': days off until the soreness goes',
       g('Take a couple of days off until the soreness goes.',prof),'BLOCKED: the body as a predicate');
    ck(prof+': treatment',
       g('Foam roll after every long run.',prof),'BLOCKED: the body as a predicate');
    ck(prof+': a named condition',
       g('That sounds like an IT band strain.',prof),'BLOCKED: clinical');
  }
  ck('talk: a figure the engine did not compute',
     g('You should build to a 35 km long run.','talk'),'BLOCKED: a figure the engine did not compute (35)');

  console.log('\n'+F.filter(Boolean).length+'/'+F.length+' passed');
})();
