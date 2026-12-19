/* ══ generation, refusal, and everything after intake ═══════════════════ */
/* The engine decides there is enough, and nothing else does. Called from the
   fixed sequence when the last question is answered, and from the natural
   path the moment the required slots are all filled — never because a
   generated reply said so. */
async function finishIntake(quiet){
  const j=S.j; j.intake.step='done';
  const p=generatePlan(); save();
  renderAll();
  if(p) await sayPlanBuilt(quiet); else await sayRefusal();
  renderAll();
}
async function sayPlanBuilt(quiet){
  const j=S.j,p=j.plan,pk=p.weeks[p.peakIdx-1],f=ruleFigs(RACES[p.raceKind]);
  if(!quiet) await sayW('Say that is everything, and that the plan is built from their own numbers and nothing '+
    'else. Do not describe the plan and do not name any figure.',
    {everything_it_needed:'recorded',built_from:'their own numbers, and nothing else'},
    'That’s everything. The plan is built from your numbers &mdash; nothing in it came from anywhere else.',null,null,2);
  say(numbersBlock([
      ['Weeks',p.N+' &middot; '+p.buildWeeks+' build, '+p.cutbacks+' cutback, 3 taper'],
      ['The ladder starts at',fd(j.longRecent.km)],
      ['Peak long run',fd(pk.long)+' &middot; week '+pk.i+' &middot; '+fmtD(pk.longDate)],
      ['Peak week',fd(p.peakVol)],
      ['Taper begins',fmtD(p.taperStart)+' &middot; week '+(p.N-2)],
      ['Race',fmtD(j.race.date)+' &middot; '+f.dist]])+
    '<p>Six rules built it, and they are printed above the weeks in the panel. The two that bind hardest here: the '+
    'long run rises at most '+f.step+' a step, and it’s never more than 55% of the week it sits in.</p>',
    {chips:[{label:'Open the plan',act:'openplan',go:true},
            {label:UNIT()==='km'?'Show me in miles':'Show me in km',act:'units'}]});
  say('From here, tell me about runs as you do them &mdash; &ldquo;ran 14k easy this morning&rdquo; is enough. Whatever '+
      'you write beside the number is kept exactly as you wrote it.');
}
async function sayRefusal(){
  const j=S.j,r=j.refusal,R=RACES[r.raceKind],f=ruleFigs(R);
  await sayW('Say plainly that you are not going to build this plan and that the numbers which stopped it follow. '+
    'Do not soften it, do not apologise, do not suggest anything and do not name a figure.',
    {decision:'no plan generated',reason:'the long-run ladder does not reach the distance in the weeks available'},
    'I’m not going to build this one. Here are the numbers that stopped it.',null,null,2);
  const rows=[['Weeks to race',r.N+''],['Build weeks before the taper',r.buildWeeks+''],
    ['Cutback weeks in that stretch',r.cutbacks+''],['Long run now',fd(r.startLong)],
    ['Most it may rise a step',f.step],['Longest the ladder reaches',fd(r.reached)],
    ['What a '+R.label+' wants first',fd(r.floor)],['Short by',fd(r.short),true]];
  say(numbersBlock(rows)+
    '<p>The ladder doesn’t reach. I could generate twelve rows of numbers that got there by ignoring rules 1 and 3, '+
    'and they would be a worse lie than saying no.</p>'+
    (r.raceKind==='marathon'?'<p style="font-size:13px;color:var(--mute)">Worth separating two numbers that look alike: '+
      'the floor is a '+(UNIT()==='mi'?'16-mile':'26&nbsp;km')+' long run before the taper. The race is '+f.dist+'. '+
      'Nobody runs the full distance in training.</p>':'')+
    '<p>Three things that would change it. Each of these does something:</p>',
    {chips:refusalChipDefs()});
}
function refusalChipDefs(){
  const r=S.j.refusal,c=[];
  if(r.extraWeeks) c.push({label:'Move the race to '+fmtD(r.laterDate)+' &mdash; '+r.extraWeeks+' more week'+(r.extraWeeks>1?'s':''),act:'opt',val:'later',go:true});
  if(r.shorter) c.push({label:'Run the '+r.shorter.label+' instead',act:'opt',val:'shorter',go:true});
  c.push({label:'Go ahead anyway, with the gap recorded',act:'opt',val:'risk'});
  return c;
}
function takeRefusalOption(which){
  const j=S.j,r=j.refusal; if(!r) return;
  if(which==='later'){
    const from=fmtDY(j.race.date);
    j.race.date=r.laterDate;
    j.revisions.unshift({at:TODAY_ISO,field:'raceDate',label:'Race date',from,to:fmtDY(r.laterDate),
      effect:'Taken from the three options after the plan was refused.'});
    userSaid('Move the race to '+fmtD(r.laterDate)+'.');
    generatePlan(); save();
    if(j.plan){ say('Done. '+r.extraWeeks+' more week'+(r.extraWeeks>1?'s':'')+' is enough for the ladder to reach. '+
      'The race date row in the model now says '+fmtDY(r.laterDate)+', and the change is in revisions with what it was before.');
      sayPlanBuilt(true); } else sayRefusal();
  } else if(which==='shorter'){
    const from=RACES[j.raceKind].label;
    j.raceKind=r.shorter.kind;
    j.revisions.unshift({at:TODAY_ISO,field:'raceKind',label:'Distance',from,to:RACES[j.raceKind].label,
      effect:'Taken from the three options after the plan was refused.'});
    userSaid('Run the '+r.shorter.label+' instead.');
    generatePlan(); save();
    if(j.plan){ say('Changed. Same six rules, lower floor &mdash; a '+RACES[j.raceKind].label+' wants '+
      fd(RACES[j.raceKind].floor)+' before the taper, and the ladder gets there. The distance row in the model says so, '+
      'and the change is in revisions.'); sayPlanBuilt(true); } else sayRefusal();
  } else {
    const r2=Object.assign({},r);
    userSaid('Go ahead anyway.');
    generatePlan({accepted:true}); save();
    say('Built, with the gap written into the model. The ladder peaks at '+fd(r2.reached)+'; a '+RACES[r2.raceKind].label+
      ' wants '+fd(r2.floor)+'. You’re '+fd(r2.short)+' short, and that sentence is now at the top of the plan every '+
      'time it’s open. I won’t quietly stop saying it.',
      {chips:[{label:'Open the plan',act:'openplan',go:true}]});
  }
  renderAll();
}

/* ══ after intake: logging, corrections, questions, conversation ═══════
   Four passes, in this order, and the order is the design:

     1. the model sorts the message; the ENGINE acts on a sort it can act on.
     2. the deterministic parsers get their turn — the floor, which runs in
        every mode. An engine action always beats a chat about one, so
        “log 16k today” is logged even if the sort called it conversation.
     3. CLAUDE talks (15c-talk): the journey rows and the last few turns go
        in the prompt, the reply is guarded and escaped, and a commitment in
        it becomes a proposed row rather than a change.
     4. the written line, which says plainly what this prototype does.

   With the model off, denied or rate limited, 1 and 3 return nothing and 2
   and 4 carry the product exactly as they always did.
*/
let RUNID=1;
function nextRunId(){ const j=S.j; RUNID=Math.max(RUNID,...(j.runs.map(r=>r.id).concat([0])))+1; return RUNID; }
const CAN_DO=['log a run from a sentence','correct any row in the journey model',
  'show the plan and the six rules it was built under','say what it watches for and when it speaks',
  'switch between kilometres and miles'];
async function route(text){
  const t=String(text).trim();
  const cls=await aiRoute(t);
  if(cls&&await routeIntent(cls,t)) return;      /* the engine acts */
  if(routeWordsAction(t,cls)) return;            /* the floor acts */
  if(await converse(t,cls)) return;              /* Claude talks */
  return routeFallback(t);                       /* the written line */
}
/* the engine acts on a sort, or declines it and lets the words route */
async function routeIntent(cls,t){
  const j=S.j;
  if(cls.intent==='refusal_option'&&j.refusal){
    const o=cls.option;
    if(o==='shorter'&&j.refusal.shorter){ takeRefusalOption('shorter'); return true; }
    if(o==='later'&&j.refusal.extraWeeks){ takeRefusalOption('later'); return true; }
    if(o==='risk'){ takeRefusalOption('risk'); return true; }
    return false;
  }
  if(cls.intent==='log_run'&&cls.run){
    const k=kmFrom(cls.run);
    if(k&&!(k.km>0&&k.km<=MAXRUN)){ aiReject('a run distance the engine does not believe'); return false; }
    if(k){
      const d=cls.run.when_phrase?parseDateText(cls.run.when_phrase,'past'):null;
      const when=d?(iso(d)>TODAY_ISO?TODAY_ISO:iso(d)):TODAY_ISO;
      const run={km:k.km,date:when,note:t,body:BODY_RE.test(t),read:true};
      if(!j.plan){ say('I can hold that, but there’s no plan for it to sit against yet.'); return true; }
      await logRun(run); return true;
    }
    return false;
  }
  if(cls.intent==='correct_row'&&cls.field&&FIELDS[cls.field]){
    setPTab('journey'); EDITING=cls.field; renderAll();
    await sayW('Say you have opened that row in the panel, that changing it there goes in as a revision with what '+
      'it was before, and that the plan is rebuilt under the same six rules.',
      {row_opened:FIELDS[cls.field].label,what_happens:'a revision, with the old value kept, and a rebuild'},
      'Opened that row in the panel. Change it there &mdash; it goes in as a revision, with what it was before, '+
      'and the plan is rebuilt under the same six rules.');
    return true;
  }
  if(cls.intent==='switch_units'&&(cls.units==='km'||cls.units==='mi')){
    if(cls.units===UNIT()){ say(UNIT()==='mi'?'Already in miles.':'Already in kilometres.'); return true; }
    setUnits(cls.units);
    await sayW('Say which unit it is showing in now, and that the model stores kilometres and converts only at '+
      'the edge, so nothing was rewritten.',{showing_in:cls.units==='mi'?'miles':'kilometres',
      stored_as:'kilometres, always, converted only where it is shown'},
      cls.units==='mi'?'Miles. The model stores kilometres and converts at the edge, so nothing was rewritten '+
        '&mdash; only re-read.':'Kilometres.');
    return true;
  }
  if(cls.intent==='show_plan'){ sayShowPlan(); return true; }
  if(cls.intent==='what_claude_watches'){ sayWhatWatched(); return true; }
  return false;   /* body notes, commitments, questions and anything else: the conversation has it */
}
function sayShowPlan(){
  const j=S.j; setPTab('plan');
  if(j.plan){ const pk=j.plan.weeks[j.plan.peakIdx-1],wk=planWeekIndex();
    say('Open on the right. You’re '+(wk<1?'not started yet':'in week '+wk+' of '+j.plan.N)+'. The peak is '+
      fd(pk.long)+' in week '+pk.i+'. The chart under the rules puts the weeks you have logged against it.'+
      (j.plan.risk?' The gap you accepted is restated at the top of it.':''));
  } else say('There’s no plan. The refusal and its numbers are in the panel.');
}
function sayWhatWatched(){
  setPTab('journey');
  say('Two reasons, and nothing else. Something in the plan has broken &mdash; a long run far under the step it '+
      'replaces, two weeks well under the ramp, two missed long runs. Or a landmark has arrived &mdash; a personal '+
      'best in the record, the peak long run, the taper, race week. Both cite the rows they came from. '+
      '<em>What Claude watches</em> in the panel lists every predicate, including the one that is not a predicate: '+
      'nothing about your body is ever one.');
}
/* the routing that has always been here. It is the floor, and it runs in
   every mode — an engine action beats a conversation about one, so this pass
   sits between the sort and the talk. It no longer ends the chain: the
   written line below does. The bodily branch moved to sayBody in 15c-talk,
   which records the note the same way and also answers a question about it. */
function routeWordsAction(t,cls){
  const j=S.j;
  /* Where the model sorted the message into the conversation, its read of
     what was meant beats a keyword match, so the soft branches below stand
     down. The hard ones — a run the parser can actually read, a refusal
     option, a unit switch — never do: an engine action with a real value in
     it always wins over a chat about one. */
  const chatty=!!cls&&['ask_journey','ask_running','body_note','body_question','commit'].indexOf(cls.intent)>=0;
  if(j.refusal&&/\b(later|move|push|shorter|half|anyway|risk|go ahead)\b/i.test(t)){
    if(/half|shorter|10k/i.test(t)&&j.refusal.shorter){ takeRefusalOption('shorter'); return true; }
    if(/later|move|push/i.test(t)&&j.refusal.extraWeeks){ takeRefusalOption('later'); return true; }
    if(/anyway|risk|go ahead/i.test(t)){ takeRefusalOption('risk'); return true; }
  }
  const run=parseRunMessage(t);
  if(run&&j.plan){ logRun(run); return true; }
  /* a unit switch carries no number; “16 km, had to cut it short” is a run, not a request */
  if(!/\d/.test(t)){
    if(/\b(miles?|imperial)\b/i.test(t)&&/\b(switch|show|use|in|to|prefer|change)\b/i.test(t)){ setUnits('mi');
      say('Miles. The model stores kilometres and converts at the edge, so nothing was rewritten &mdash; only re-read.');
      return true; }
    if(/\b(km|kilometres?|kilometers?|metric)\b/i.test(t)&&/\b(switch|show|use|in|to|prefer|change|back)\b/i.test(t)){
      setUnits('km'); say('Kilometres.'); return true; }
  }
  if(!chatty&&/\b(plan|weeks?|schedule|ladder)\b/i.test(t)&&/\b(show|open|see|where|look)\b/i.test(t)){ sayShowPlan(); return true; }
  if(!chatty&&/\b(watch|watching|alert|notify|reach out)\b/i.test(t)){ sayWhatWatched(); return true; }
  if(!chatty&&/\b(correct|change|actually|wrong|not right|update|fix)\b/i.test(t)){
    const map=[[/weekly|a week|volume|mileage/i,'weekly'],[/longest ever|ever run/i,'longEver'],
      [/longest|long run/i,'longRecent'],[/race date|date of the race|when/i,'raceDate'],
      [/start/i,'startDate'],[/days/i,'days'],[/goal/i,'goal']];
    const hit=map.find(m=>m[0].test(t));
    if(hit){ setPTab('journey'); EDITING=hit[1]; renderAll();
      say('Opened that row in the panel. Change it there &mdash; it goes in as a revision, with what it was before, '+
          'and the plan is rebuilt under the same six rules.'); return true; }
  }
  if(run&&!j.plan){ say('I can hold that, but there’s no plan for it to sit against yet.'); return true; }
  return false;
}
/* the last word. Reached when the engine had nothing to do and Claude could
   not answer — off, denied, rate limited, or a generation the guard blocked.
   It still says what this prototype does rather than bluffing. */
function routeFallback(t){
  if(BODY_RE.test(t)&&!parseRunMessage(t)) return sayBody(t,looksLikeQuestion(t));
  return sayW('Say plainly that this is a prototype, list what it can do from the FACTS, and say everything else '+
    'is still on paper. Do not offer to do anything that is not in the list.',
    {this_is:'a prototype',it_can:CAN_DO,everything_else:'still on paper'},
    'This is a prototype, so I’ll say plainly what it does. I can log a run from a sentence, correct any row in '+
    'the model, show you the plan and the rules it was built under, and switch between kilometres and miles. '+
    'Everything else is still on paper.',null,null,3);
}
async function logRun(run){
  const j=S.j;
  const pb=run.km>Math.max(j.longEver.km,...(j.runs.map(r=>r.km).concat([0])))+0.05;
  const rec={id:nextRunId(),km:run.km,date:run.date,note:run.note,pb,by:run.read?'read':'typed'};
  j.runs.unshift(rec); save();
  const kept=!!(run.note&&run.note.replace(/[\d.,]/g,'').trim().length>8);
  let m='Logged. '+fd(run.km)+', '+fmtDow(run.date)+'.';
  if(kept) m+=' What you wrote with it is kept as written.';
  if(run.body) m+=' Part of that is about your body: recorded, not interpreted, and not a trigger for anything.';
  await sayW('Say the run is logged and name its distance and day. If a note was kept, say it is kept exactly as '+
    'written. If they wrote about their body, say that part is recorded and not interpreted and triggers nothing. '+
    'Nothing else: no reaction to the run, no advice.',
    {logged_distance:fd(run.km),logged_day:fmtDow(run.date),note_kept_verbatim:kept,
     wrote_about_their_body:!!run.body,their_words:run.note},m,null,null,3);
  renderAll();
  setTimeout(()=>checkOutreach(rec),140);
}
/* ══ reaching out: breaks and landmarks, both citing rows ═══════════════
   Decided in code, written in code, each citing the rows it came from. The
   model is allowed one closing sentence after a landmark and nothing more. */
function speak(e){
  const j=S.j;
  const held=!!(e.kind==='landmark'&&j.lastSpoke&&diffD(TODAY,j.lastSpoke)<7);
  j.outreach.unshift({at:TODAY_ISO,kind:e.kind,title:e.title,cites:e.cites,held});
  if(!held) j.lastSpoke=TODAY_ISO;
  save(); renderAll();
  return !held;
}
function citeHTML(cites){ return '<div class="cites"><b>From</b> '+cites.map(esc).join(' &nbsp;&middot;&nbsp; ')+'</div>'; }
async function checkOutreach(rec){
  const j=S.j,p=j.plan; if(!p) return;
  const wk=p.weeks.find(w=>rec.date>=w.start&&rec.date<=w.end);
  /* break: a long run far under the step it replaces */
  const isLong=wk&&(rec.date===wk.longDate||/\blong run\b/i.test(rec.note||''));
  if(wk&&!wk.isRace&&isLong&&rec.km>=wk.long*TOL.longFloor&&rec.km<wk.long*TOL.long){
    const pct=Math.round((1-rec.km/wk.long)*100);
    const e={kind:'break',title:'Week '+wk.i+' long run came in '+pct+'% under the step',
      cites:['The plan · week '+wk.i+' · rule 1','The log · '+fmtD(rec.date)]};
    if(speak(e)) say('<div class="callout break"><div class="ch">Something in the plan has broken</div>'+
      'Week '+wk.i+' wanted a long run of '+fd(wk.long)+'. The record has '+fd(rec.km)+' &mdash; '+pct+'% under. '+
      'The next step on the ladder is built on '+fd(wk.long)+', so it doesn’t carry from here.'+
      citeHTML(e.cites)+'</div><p>Two ways to keep the rules honest:</p>',
      {chips:[{label:'Rebuild the ladder from the record',act:'rebuild',go:true},
              {label:'Leave it &mdash; it was one run',act:'leaveit'}]});
    return;
  }
  /* landmark: a personal best in the record */
  if(rec.pb){
    const e={kind:'landmark',title:'Longest run in the record &mdash; '+fd(rec.km),
      cites:['You · longest ever · '+fmtD(j.longEver.at),'Observations · longest in the record · '+fmtD(rec.date)]};
    if(speak(e)){
      const head='<div class="callout"><div class="ch">Landmark</div>'+
        fd(rec.km)+' on '+fmtDow(rec.date)+' is the longest run in your record. The model\'s longest-ever row says '+
        fd(j.longEver.km)+', from '+fmtD(j.longEver.at)+' &mdash; the record has gone past it.'+
        citeHTML(e.cites)+'</div>';
      aiGrant(1);
      const line=await aiWrite('Say that the record has gone past a number that was already in the model, and '+
        'that this is not praise and not a streak because there is nothing here to keep up. Do not congratulate.',
        {new_longest_in_the_record:fd(rec.km),longest_ever_row_says:fd(j.longEver.km),
         what_this_is:'the record passing a number already in the model'},2);
      say(head+(line||'<p>That’s the record passing a number that was already in the model. Not praise, and not a '+
        'streak &mdash; there’s nothing here to keep up.</p>'),
        {chips:[{label:'Update longest ever to '+fd(rec.km),act:'pbupdate',val:String(rec.km),go:true}]});
    }
    return;
  }
}
function rebuildFromRecord(){
  const j=S.j,top=[...j.runs].sort((a,b)=>b.km-a.km)[0];
  const from=fd(j.longRecent.km);
  j.longRecent.km=top.km; j.longRecent.at=TODAY_ISO; j.longRecent.by='typed';
  j.revisions.unshift({at:TODAY_ISO,field:'longRecent',label:'Longest run, last 12 weeks',from,to:fd(top.km),
    effect:'Rebuilt from the record after a long run came in under the step.'});
  generatePlan(); save(); renderAll();
  userSaid('Rebuild the ladder from the record.');
  if(j.plan) say('Rebuilt. The ladder now starts from '+fd(top.km)+', the longest run actually in the record, and '+
    'every week after it was recomputed under the same six rules. The old value is in revisions.');
  else { say('Rebuilt from the record, and it no longer reaches. The numbers are in the plan tab.'); sayRefusal(); }
}
