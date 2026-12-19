/* ══ parsers ════════════════════════════════════════════════════════════ */
function parseDistance(txt,unitDefault){
  if(txt==null) return null;
  let s=String(txt).toLowerCase().replace(/,/g,'');
  if(/\bhalf[- ]?marathon\b|\ba half\b/.test(s)&&!/\d/.test(s)) return {km:21.0975,raw:'half marathon'};
  if(/\bmarathon\b/.test(s)&&!/\d/.test(s)) return {km:42.195,raw:'marathon'};
  const U='kilometres|kilometers|kilometre|kilometer|miles|mile|kms|km|mi|k\\b';
  let m=s.match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(?:-|–|to|or)\\s*(\\d+(?:\\.\\d+)?)\\s*('+U+')?')),val,u,range=false;
  if(m){ val=(parseFloat(m[1])+parseFloat(m[2]))/2; u=m[3]; range=true; }
  else{ m=s.match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*('+U+')?')); if(!m) return null; val=parseFloat(m[1]); u=m[2]; }
  if(!isFinite(val)) return null;
  let km;
  if(!u) km=(unitDefault==='mi')?val*MI:val;
  else if(/^k/.test(u)) km=val;
  else km=val*MI;
  return {km,range,raw:m[0].trim()};
}
function parseTarget(s){
  const t=String(s||'').toLowerCase();
  if(/\b(no time|just finish|don'?t care|doesn'?t matter|no goal|not about (the )?time|whatever it takes|finish at all)\b/.test(t)) return null;
  let m=t.match(/\b(\d{1,2}):(\d{2})\b/);
  if(m) return {h:+m[1],m:+m[2],label:+m[1]+':'+m[2]};
  m=t.match(/\b(?:sub|under|below|beat|inside)[\s-]*(\d{1,2})(?::(\d{2}))?\s*(?:h|hr|hrs|hour|hours)?/);
  if(m) return {h:+m[1],m:m[2]?+m[2]:0,label:'sub-'+(+m[1])+(m[2]?':'+m[2]:'')};
  m=t.match(/\b(\d{1,2})\s*(?:h|hr|hrs|hours?)\s*(?:and\s*)?(\d{1,2})?\s*(?:m|min|mins|minutes)?/);
  if(m) return {h:+m[1],m:m[2]?+m[2]:0,label:(+m[1])+':'+String(m[2]?+m[2]:0).padStart(2,'0')};
  return null;
}
const BODY_RE=/\b(calf|calves|knee|knees|hip|hips|hamstring|achilles|shin|shins|foot|feet|ankle|back|legs|lungs|breathing|sore|soreness|tight|tightness|pain|painful|hurt|hurts|ache|aching|achy|niggle|stiff|tired|exhausted|fatigue|fatigued|wiped|heavy|sleep|slept|cramp|cramped|nausea|sick|blister|felt|feeling)\b/i;
const RUN_RE=/\b(ran|run|running|jogged|did|logged|log|covered|got in|went|clocked|knocked out)\b/i;
function parseRunMessage(t){
  if(!/\d/.test(t)) return null;
  if(!RUN_RE.test(t)&&!/\b(km|kms|k|mi|mile|miles|kilometre|kilometer)\b/i.test(t)) return null;
  const d=parseDistance(t,UNIT());
  if(!d||d.km<=0||d.km>80) return null;
  const when=parseDateText(t,'past')||TODAY;
  return {km:d.km,date:iso(when>TODAY?TODAY:when),note:String(t).trim(),body:BODY_RE.test(t)};
}
function marathonIntent(t){
  const s=' '+String(t).toLowerCase()+' ';
  if(/\bhalf[- ]?marathon\b/.test(s)) return 'half';
  if(/\bmarathon\b|\b26\.2\b|\b42\.2\s*k/.test(s)) return 'marathon';
  return null;
}

/* A question that asks for a figure gets a figure. parseDistance reads a bare
   race word as that race's distance — right for “which race”, wrong here, and
   reachable now that people say “marathon” mid-intake while asking something
   else entirely. No digit, no reading. */
function parseFigureAnswer(t,unitDefault){
  return /\d/.test(String(t))?parseDistance(t,unitDefault):null;
}
/* ══ the message stream ═════════════════════════════════════════════════ */
let QUEUE=[],TYPING=false,REPLAY=false,PEND=false;
function setPending(b){ PEND=b; if(!TYPING) renderStream(PEND); }
function say(html,o){ QUEUE.push(Object.assign({who:'claude',html},o||{})); pump(); }
function userSaid(t){ S.j.msgs.push({who:'user',html:esc(t)}); save(); renderStream(PEND); }
function pump(){
  if(TYPING||!QUEUE.length) return;
  TYPING=true;
  const next=QUEUE[0], wait=REPLAY?0:Math.min(1150,420+next.html.length*1.5);
  renderStream(true);
  setTimeout(()=>{
    const m=QUEUE.shift(); S.j.msgs.push(m); TYPING=false; save(); renderStream(PEND);
    if(m.after) m.after();
    pump();
  },wait);
}
function chipHTML(c,i){
  return '<button class="chip'+(c.go?' go':'')+'" data-chip="'+i+'"'+(c.multi?' data-multi="'+c.val+'"':'')+
    (c.pressed?' aria-pressed="true"':'')+'>'+c.label+'</button>';
}
function renderStream(typing){
  const el=$('#streamin'); if(!el||!S.j) return;
  const ms=S.j.msgs, last=ms.length-1;
  let h='';
  ms.forEach((m,i)=>{
    if(m.who==='user'){ h+='<div class="msg user"><div class="body">'+m.html+'</div></div>'; return; }
    h+='<div class="msg"><div class="gut" data-asterisk></div><div class="body">'+m.html;
    if(m.chips&&i===last&&!typing) h+='<div class="chips" data-chipgroup="'+i+'">'+m.chips.map(chipHTML).join('')+'</div>';
    h+='</div></div>';
  });
  if(typing) h+='<div class="msg"><div class="gut" data-asterisk></div><div class="body"><div class="typing"><i></i><i></i><i></i></div></div></div>';
  el.innerHTML=h;
  el.querySelectorAll('[data-asterisk]').forEach(n=>{ n.innerHTML=asteriskSVG(); const s=n.querySelector('svg'); s.setAttribute('width',17); s.setAttribute('height',17); });
  const st=$('#stream'); if(st) st.scrollTop=st.scrollHeight;
}
function numbersBlock(rows){
  return '<div class="numbers">'+rows.map(r=>nrow(r[0],r[1],r[2])).join('')+'</div>';
}

/* ══ intake ═════════════════════════════════════════════════════════════ */
const QNUM={goal:1,race:2,racename:2,start:2,startwhen:2,good:3,history:4,weekly:4,longrecent:4,
  longever:4,days:5,whichdays:5,constraints:6,verbatim:7};
function stamp(){ return TODAY_ISO; }
function startIntake(){
  newJourney(); save();
  say('This is Journey mode. One goal, held for as long as it takes. Everything I know about it lives in the '+
      'panel on the right &mdash; built only out of what you tell me, and every row of it correctable by you.');
  say('What are we doing together?');
  renderAll();
}
const STEP_ORDER=['goal','race','racename','start','good','history','weekly','longrecent','longever','days',
  'whichdays','constraints','verbatim'];
/* The fixed sequence, and the floor. It advances to the next question in the
   order it has always used, stepping over anything the person has already
   told Claude — so a journey that falls back to it mid-conversation never
   asks again for a row that is in the model. With nothing filled in advance
   (the model off, denied, rate limited or in error from the first message)
   this is exactly the sequence it has always been. */
function askNext(from){
  const i=STEP_ORDER.indexOf(from);
  const seq=(i<0)?STEP_ORDER:STEP_ORDER.slice(i);
  const k=seq.find(x=>!slotHave(x));
  if(!k) return finishIntake();
  return askStep(k);
}
function askStep(step){
  const j=S.j; j.intake.step=step; save();
  switch(step){
    case 'goal': say('So — what are we doing together?'); break;
    case 'race': say('Which race, and when is it?'); break;
    case 'racename': say('What’s it called?'); break;
    case 'start':{
      const nm=nextMonday();
      say('And when does training start? Next Monday &mdash; '+fmtDY(nm)+' &mdash; unless you’ve already begun.',
        {chips:[{label:'Next Monday &middot; '+fmtD(nm),act:'answer',val:fmtDY(nm)},
                {label:'I’ve already started',act:'answer',val:'I have already started'},
                {label:'Today',act:'answer',val:'today'}]});
      break;}
    case 'startwhen': say('When did you start? A date works, so does &ldquo;eight weeks ago&rdquo;.'); break;
    case 'good': say('What does a good day look like? Write it the way you’d say it. I record this one exactly as written, and I don’t interpret it.'); break;
    case 'history': say('Now the running itself. What’s it been like so far &mdash; in your words.'); break;
    case 'weekly': say('How much are you running in a typical week right now?'); break;
    case 'longrecent': say('What’s the longest single run you’ve done in the last twelve weeks?'); break;
    case 'longever': say('And the longest you’ve ever run?',{chips:[{label:'That was the longest',act:'answer',val:'that was the longest'}]}); break;
    case 'days': say('How many days a week can you run?',{chips:[3,4,5,6].map(n=>({label:String(n),act:'answer',val:String(n)}))}); break;
    case 'whichdays':{
      const ch=DOWN.map((d,i)=>({label:d,act:'day',val:String(i),multi:true}));
      ch.push({label:'Use these',act:'daysdone',val:'',go:true});
      ch.push({label:'They move around',act:'answer',val:'they move around'});
      say('Which days? This one is optional &mdash; skip it if they move around.',{chips:ch});
      break;}
    case 'constraints': say('Anything in the way? Work, travel, something you’re managing &mdash; whatever actually shapes the weeks.',
      {chips:[{label:'Nothing right now',act:'answer',val:'Nothing right now'}]}); break;
    case 'verbatim': say('Last one. Anything you want recorded exactly as you say it? If it’s about your body, I record it and I don’t interpret it &mdash; it never triggers anything on its own.',
      {chips:[{label:'Nothing for now',act:'answer',val:'Nothing for now'}]}); break;
  }
  renderAll();
}
/* ── answering ───────────────────────────────────────────────────────────
   One shape for every question: the model may read the answer into fields,
   the engine validates what comes back against the same constraints the
   parsers enforce, and whatever the engine will not believe is re-asked in
   prose. With no model, or a rejected reading, the parsers below run exactly
   as they did before — they are the floor, not the fallback of last resort.
*/
const DAYIDX={sunday:0,monday:1,tuesday:2,wednesday:3,thursday:4,friday:5,saturday:6};
function readName(v){
  if(typeof v!=='string') return null;
  const n=v.replace(/[<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
  return n.length>1?n:null;
}
/* the name-stripping the no-model path has always done */
function nameFromRaceText(t){
  const span=dateSpanIn(t); let name=t;
  if(span) name=name.replace(span,' ');
  name=name.replace(/\b(it'?s|the|on|is|in|at|of|i'?m doing|i am doing|doing|running|race|called|i think|maybe|probably|sometime|some time|around|about|roughly|approximately|early|mid|late|next|this|that|year|month|week|weekend|spring|summer|autumn|fall|winter|marathon|planning|plan|hoping|want|to|run|a|an|i|i'?m|my|first|one|for|,)\b/gi,' ')
           .replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b\.?/gi,' ')
           .replace(/\b\d+(st|nd|rd|th)?\b/gi,' ')
           .replace(/\s+/g,' ').trim().replace(/^[-–,.\s]+|[-–,.\s]+$/g,'');
  return /[a-z]{2,}/i.test(name)?name:'';
}
async function reAsk(facts,fallback){
  return sayW('Tell them plainly what you could not use and ask the question again. Do not guess at what they '+
    'meant and do not offer an alternative.',facts,fallback);
}
/* A question asked instead of an answer. The model flags it on the same
   reading call; with no model, a question mark on a step that wants a figure
   or a date is the only signal there is, and the floor re-asks as it always
   did. Answering it costs the message its second call, so the question is put
   again rather than guessed at. */
function asideGuess(step,t){
  return ['race','start','startwhen','weekly','longrecent','longever','days'].indexOf(step)>=0
    && /\?\s*$/.test(String(t).trim()) && !/\d/.test(t);
}
/* ── the two paths ───────────────────────────────────────────────────────
   NATURAL (14b-slots): Claude is told what is still needed and asks for it in
   whatever order the conversation suggests; one message can fill several rows.
   ORDERED (below): the seven questions, in order, one at a time. It is the
   floor, not the fallback of last resort — with the model off, denied, rate
   limited or in error, or when the person asks to just be asked the
   questions, intake runs here and works exactly as it always did. */
async function handleIntake(text){
  const s=iState();
  if(s&&s.step==='startwhen'&&intakeNaturalOn()) s.step='start';
  if(intakeNaturalOn()) return handleIntakeNatural(text);
  return handleIntakeOrdered(text);
}
async function handleIntakeOrdered(text){
  const j=S.j,step=j.intake.step,t=text.trim();
  const ex=await aiRead(step,t);
  const aside=(ex&&typeof ex.aside==='boolean')?ex.aside:asideGuess(step,t);
  if(aside){
    const got=await aiConverse(t);
    if(got){ say(got,{after:()=>askStep(step)}); return; }
    /* no model, or the guard blocked it: fall through to the step, which
       re-asks in prose rather than pretending to have answered */
  }
  switch(step){
    case 'goal':{
      const r=takeGoal(t,ex?ex.goal_kind:null,!!(ex&&ex.is_bare_yes===true));
      if(r!=='ok'){
        if(r==='bare'){
          say('Then put it in your own words &mdash; what you write is what goes in the model.'); return; }
        say('That’s a real journey, and it’s not one this version can walk. What’s actually built here is a '+
            'first marathon &mdash; the ladder, the rules, the landmarks are all running-shaped.');
        say('Do you want to take that one instead? Say it in your own words and we’ll start there. Otherwise this '+
            'is as far as I go today, and that’s the prototype being small, not you answering wrongly.');
        return;
      }
      const kind=j.raceKind;
      FLASH=['goal']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      return sayW('Say that what they wrote is recorded in their own words as the first row of the panel, that '+
        'everything else gets measured against that row, and that they can correct it there if you have it wrong.',
        {their_words:t,recorded_as:'exactly as written, first row of the panel',
         distance_the_plan_will_use:RACES[kind].label},
        'Recorded, in your words &mdash; first row in the panel. That row is what everything else gets measured '+
        'against. If I’ve got it wrong, correct it there.',{after:()=>askNext('race')});}

    case 'race':{
      let isoD=null,name=null,read=false;
      if(ex){
        const g=dateFrom(ex,'future');
        if(g){ isoD=g.iso; read=true; }
        name=readName(ex.race_name);
      }
      if(!isoD){ const d=parseDateText(t,'future'); if(d){ isoD=iso(d); read=false; name=null; } }
      if(!isoD){
        if(ex) aiReject('no date in the answer');
        return reAsk({question:'which race, and when',problem:'there is no date in what they wrote',
          why_it_matters:'the weeks are counted from the race date'},
          'I need the date &mdash; the weeks are counted from it. When is it?'); }
      if(isoD<=TODAY_ISO){
        if(read) aiReject('a race date already behind us');
        return reAsk({question:'the race date',date_i_read:fmtDY(isoD),today:fmtDY(TODAY_ISO),
          problem:'that date has already gone past'},
          'That date has already gone past. Give me the one ahead of us.'); }
      if(diffD(isoD,TODAY_ISO)>366*3){
        aiReject('a race date more than three years out');
        return reAsk({question:'the race date',date_i_read:fmtDY(isoD),problem:'that is years away'},
          'I read that as '+fmtDY(isoD)+', which is further out than this build plans for. When is it?'); }
      if(name==null) name=nameFromRaceText(t);
      j.race={name:name||'',date:isoD,at:stamp(),by:read?'read':'typed'};
      FLASH=['raceDate','raceName']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      if(!j.race.name) return sayW('Acknowledge the date in one short sentence. Nothing else.',
        {race_date:fmtDY(isoD)},fmtDY(isoD)+'. Noted.',{after:()=>askNext('racename')});
      return sayW('Acknowledge the race and its date in one short sentence. Nothing else.',
        {race:j.race.name,race_date:fmtDY(isoD)},esc(j.race.name)+', '+fmtDY(isoD)+'.',{after:()=>askNext('start')});}

    case 'racename':{
      j.race.name=readName(t)||'Your race'; j.race.by='typed';
      FLASH=['raceName']; renderAll();
      say(esc(j.race.name)+'.',{after:()=>askNext('start')});
      return;}

    case 'start':{
      let isoD=null,read=false,already=false;
      if(ex){
        already=ex.already_started===true;
        const g=dateFrom(ex,already?'past':'any');
        if(g){ isoD=g.iso; read=true; }
      }
      if(!isoD&&!already&&/\balready\b|\bstarted\b|\bweeks? in\b|\bmid\b/i.test(t)&&!parseDateText(t,'past')) already=true;
      if(!isoD){ const d=parseDateText(t,'any'); if(d){ isoD=iso(d); read=false; } }
      if(!isoD){ if(already){ askStep('startwhen'); return; }
        return reAsk({question:'when training starts',problem:'there is no date in what they wrote',
          shapes_that_work:'a date, next Monday, eight weeks ago'},
          'A date, or &ldquo;next Monday&rdquo;, or &ldquo;eight weeks ago&rdquo; &mdash; any of those.'); }
      return setStart(D(isoD),read);}

    case 'startwhen':{
      let isoD=null,read=false;
      if(ex){ const g=dateFrom(ex,'past'); if(g){ isoD=g.iso; read=true; } }
      if(!isoD){ const d=parseDateText(t,'past'); if(d){ isoD=iso(d); read=false; } }
      if(isoD&&isoD>TODAY_ISO){ if(read) aiReject('a start in the future for a start already behind us'); isoD=null; }
      if(!isoD) return reAsk({question:'when they started',problem:'there is no past date in what they wrote'},
        'A date, or something like &ldquo;eight weeks ago&rdquo;.');
      return setStart(D(isoD),read);}

    case 'good':{
      let tg=null,read=false;
      if(ex&&ex.has_time_target===true&&okNum(ex.hours)){
        const hh=Math.round(ex.hours),mm=okNum(ex.minutes)?Math.round(ex.minutes):0;
        if(hh>=1&&hh<=12&&mm>=0&&mm<=59){
          tg={h:hh,m:mm,label:(ex.qualifier==='sub'?'sub-'+hh+(mm?':'+String(mm).padStart(2,'0'):'')
                                                   :hh+':'+String(mm).padStart(2,'0'))};
          read=true;
        } else aiReject('a time target outside anything a race takes');
      }
      if(!tg){ tg=parseTarget(t); read=false; }
      j.good={text:t,at:stamp(),target:tg,by:tg&&read?'read':'typed'};
      FLASH=['good']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      if(tg) return sayW('Say it is recorded exactly as written, that you read a time in it, name the time, and '+
        'that they can correct it in the panel if you read it wrong.',
        {their_words:t,time_target_i_read:tg.label,recorded_as:'exactly as written'},
        'Recorded as written. There’s a time in it &mdash; '+esc(tg.label)+' &mdash; so I’ve put that in the model '+
        'as a target. Correct it there if I’ve read it wrong.',{after:()=>askNext('history')});
      return sayW('Say it is recorded exactly as written, that there is no time in it so no target was built, and '+
        'that the plan will be built to carry them to the distance.',
        {their_words:t,time_target:'none, because there is none in what they wrote'},
        'Recorded as written. There’s no time target in that, so I haven’t built one. The plan will be built '+
        'to carry you to the distance, and the model says plainly that no target exists.',{after:()=>askNext('history')});}

    case 'history':{
      j.history={text:t,at:stamp(),by:'typed'}; FLASH=['history']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      return sayW('Say only that you have kept it as written. Do not summarise it, do not react to it and do not '+
        'say anything about what it means.',{their_words:t,recorded_as:'exactly as written, not interpreted'},
        'Kept as written.',{after:()=>askNext('weekly')});}

    case 'weekly':{
      let km=null,ranged=false,read=false,wrongPeriod=null;
      if(ex){
        if(ex.per&&ex.per!=='week') wrongPeriod=String(ex.per).slice(0,12);
        else { const k=kmFrom(ex); if(k){ km=k.km; ranged=k.range; read=true; } }
      }
      if(km==null&&!wrongPeriod){ const d=parseFigureAnswer(t,UNIT()); if(d&&d.km>0){ km=d.km; ranged=!!d.range; } }
      if(wrongPeriod){ aiReject('a figure for a '+wrongPeriod+', not a week');
        return reAsk({question:'their weekly running',problem:'what they gave is for a '+wrongPeriod+', not a week'},
          'That reads as a '+esc(wrongPeriod)+' rather than a week. Roughly how many '+UW()+' in a typical week?'); }
      const bad=(km==null)
        ?'I need a number for this one &mdash; the plan starts from where you actually are, not from where a plan '+
         'would like you to be. Roughly how many '+UW()+' a week?'
        :vWeekly(km);
      if(bad){ if(read) aiReject('a weekly volume the engine does not believe');
        return reAsk({question:'their weekly running',what_i_read:km==null?'no number':fd(km),
          problem:km==null?'there is no number in it':'that is more than anyone runs in a week'},bad); }
      j.weekly={km,at:stamp(),by:read?'read':'typed'};
      FLASH=['weekly']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      return sayW(ranged?'They gave a range; say you are taking the middle of it, name the figure, and that they '+
          'can correct the row in the panel.':'Acknowledge the weekly figure in one short sentence. Nothing else.',
        {weekly_volume:fd(km),gave_a_range:ranged},
        ranged?('I’ll take the middle of that, '+fd(km)+'. Correct the row in the panel if that’s wrong.')
              :(fd(km)+' a week.'),{after:()=>askNext('longrecent')});}

    case 'longrecent':{
      let km=null,read=false;
      if(ex){ const k=kmFrom(ex); if(k){ km=k.km; read=true; } }
      if(km==null){ const d=parseFigureAnswer(t,UNIT()); if(d&&d.km>0) km=d.km; }
      const bad=(km==null)?'A number for this one too &mdash; the long run ladder starts from it.':vLongRecent(km);
      if(bad){ if(read) aiReject('a longest run the engine does not believe');
        return reAsk({question:'their longest run in the last twelve weeks',what_i_read:km==null?'no number':fd(km),
          weekly_volume_already_recorded:S.j.weekly?fd(S.j.weekly.km):null,problem:bad},bad); }
      j.longRecent={km,at:stamp(),by:read?'read':'typed'};
      FLASH=['longRecent']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      return sayW('Acknowledge the figure and say that is where the ladder starts. Two short sentences at most.',
        {longest_last_12_weeks:fd(km),what_it_sets:'the first rung of the long-run ladder'},
        fd(km)+'. That’s where the ladder starts.',{after:()=>askNext('longever')});}

    case 'longever':{
      let km=null,read=false;
      if(ex){
        if(ex.same_as_recent===true) km=j.longRecent.km;
        else { const k=kmFrom(ex); if(k){ km=k.km; read=true; } }
      }
      if(km==null){
        if(/\bsame|that was|no more|never more|nothing longer|that'?s it\b/i.test(t)) km=j.longRecent.km;
        else { const d=parseFigureAnswer(t,UNIT()); if(d&&d.km>0) km=d.km; }
      }
      const bad=(km==null)?'A number, or tell me it’s the same as the last one.':vLongEver(km);
      if(bad){ if(read) aiReject('a longest-ever the engine does not believe');
        return reAsk({question:'the longest they have ever run',what_i_read:km==null?'no number':fd(km),
          longest_last_12_weeks:fd(j.longRecent.km),problem:bad},bad); }
      j.longEver={km,at:stamp(),by:read?'read':'typed'};
      FLASH=['longEver']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      return sayW('Acknowledge the figure in one short sentence. Nothing else.',{longest_ever:fd(km)},
        fd(km)+'.',{after:()=>askNext('days')});}

    case 'days':{
      let n=null,read=false;
      if(ex&&okNum(ex.days_per_week)){
        const v=Math.round(ex.days_per_week);
        if(v>=3&&v<=6){ n=v; read=true; } else aiReject('a days-a-week outside three to six');
      }
      if(n==null){ const m=t.match(/\b([3-6])\b/); if(m) n=+m[1]; }
      if(n==null) return reAsk({question:'how many days a week they can run',allowed:'three to six'},
        'Three to six. Which is it?');
      j.days={n,at:stamp(),by:read?'read':'typed'};
      FLASH=['days']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      say(n+' days a week.',{after:()=>askNext('whichdays')}); return;}

    case 'whichdays':{
      let list=null,varies=false,read=false;
      if(ex){
        varies=ex.varies===true;
        if(Array.isArray(ex.days)){
          const l=[]; ex.days.forEach(x=>{ const i=DAYIDX[String(x).toLowerCase().trim()];
            if(i!=null&&l.indexOf(i)<0) l.push(i); });
          if(l.length){ list=l.sort((a,b)=>a-b); read=true; }
        }
      }
      if(!list&&!varies){
        if(/move|skip|vary|varies|different|no|not really|whenever/i.test(t)) varies=true;
        else { const l=[]; DOWFULL.forEach((d,i)=>{ if(new RegExp('\\b'+d.slice(0,3)+'\\w*','i').test(t)) l.push(i); });
          if(l.length) list=l; }
      }
      if(!list&&!varies) return reAsk({question:'which days they run',
        problem:'no days in what they wrote',also_allowed:'they can say the days move around'},
        'Name the days, or tell me they move around.');
      if(!list){
        j.whichDays={list:[],at:stamp(),by:'typed'}; renderAll();
        say('Left open. The long run goes on Sunday until you tell me otherwise, and the model says so.',
          {after:()=>askNext('constraints')}); return; }
      j.whichDays={list,at:stamp(),by:read?'read':'typed'};
      FLASH=['whichDays']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      return sayW('Name the days back, then say the long run goes on the day named as the long-run day because it '+
        'is the last day they run in the week.',
        {days_i_read:list.map(i=>DOWFULL[i]).join(', '),long_run_day:longRunDayName()},
        list.map(i=>DOWN[i]).join(', ')+'. The long run goes on '+longRunDayName()+', the last day you run in the week.',
        {after:()=>askNext('constraints')});}

    case 'constraints':{
      j.constraints={text:t,at:stamp(),by:'typed'}; FLASH=['constraints']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
      return sayW('Say it is kept as written, and that if any of it has dates on it they can tell you later and '+
        'you will put it in the weeks. Do not interpret what they said and do not advise.',
        {their_words:t,recorded_as:'exactly as written, not interpreted'},
        'Kept as written. If any of that has dates on it, tell me later and I’ll put it in the weeks.',
        {after:()=>askNext('verbatim')});}

    case 'verbatim':{
      let declines=null;
      if(ex&&typeof ex.declines==='boolean') declines=ex.declines;
      if(declines==null) declines=/^(nothing|no|none|nope|not really)\b/i.test(t);
      if(!declines){ j.verbatim={text:t,at:stamp(),by:'typed'}; FLASH=['verbatimNote']; }
      else settleSlot('verbatim');   /* asked and answered: the slot is not outstanding */
      renderAll(); setTimeout(()=>{FLASH=[];},1700);
      return finishIntake();}
  }
}
function setStart(d,read){
  const j=S.j;
  if(diffD(j.race.date,iso(d))<7){
    return reAsk({question:'when training starts',start_i_read:fmtDY(iso(d)),race_date:fmtDY(j.race.date),
      problem:'that leaves less than a week before the race'},
      'That leaves less than a week before the race. Give me a start at least a week out from it.'); }
  j.start={date:iso(d),at:stamp(),by:read?'read':'typed'};
  FLASH=['startDate']; renderAll(); setTimeout(()=>{FLASH=[];},1700);
  const back=diffD(TODAY,j.start.date);
  if(back>6) return sayW('Say when training started, that they are that many weeks in already, and that you will '+
    'count from there with the weeks behind them included.',
    {training_started:fmtDY(iso(d)),weeks_already_in:Math.floor(back/7)},
    'Started '+fmtDY(d)+' &mdash; you’re '+Math.floor(back/7)+' weeks in already. I’ll count from there, '+
    'weeks behind us included.',{after:()=>askNext('good')});
  return sayW('Say when training starts and how many weeks that leaves to the race. Nothing else.',
    {training_starts:fmtDY(iso(d)),weeks_to_the_race:weekCountBetween(j.start.date,j.race.date)},
    'Training starts '+fmtDY(d)+'. That’s '+weekCountBetween(j.start.date,j.race.date)+' weeks to the race.',
    {after:()=>askNext('good')});
}
