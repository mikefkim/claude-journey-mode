/* ══ conversation ════════════════════════════════════════════════════════
   The line, redrawn.

   THE ENGINE owns the journey model and every figure derived from it. Plan
   weeks, the long-run ladder, the volume ramps, the six rules' arithmetic,
   the refusal thresholds, unit conversion, break and landmark detection.
   The model is never asked for these and may never supply them. A number
   that reaches the plan always came from code. None of that loosens.

   CLAUDE owns the conversation. Domain knowledge, advice, answering what is
   asked, talking about the journey, what a first marathon involves, which
   races suit a first-timer, why a cutback week exists.

   THE BRIDGE between them: conversation is free, but anything that lands in
   the journey model lands through the validated path. Talk never writes to
   state. When talk produces a commitment, the model names which ROW it
   belongs to and nothing else; the ENGINE reads the VALUE out of the
   person's own words with the same parsers intake uses, validates it with
   the same checks the correct control uses, and files it as a proposal — a
   visible row, with its source, that the person applies or discards. Until
   they do, nothing has changed. Claude saying "Eugene is usually late April"
   does not set a race date. The person choosing Eugene does.
*/

/* ── what the product actually is. Told to Claude on every conversational
     call, so it does not offer what this build cannot do. ──────────────── */
const TALK_RULES=
 'You are Claude, talking with someone inside Journey mode: a prototype inside the Claude app that holds one '+
 'long-running goal, a first marathon, in a model the person can see and correct.\n\n'+
 'WHAT THIS BUILD DOES. It asks for what it needs and records every answer as a row with its source. It generates '+
 'a week-by-week training plan under six stated rules, computed in code. It refuses to generate one when the '+
 'long-run ladder cannot reach the distance in the weeks available, and shows the numbers that stopped it. It '+
 'logs runs the person types as sentences. It speaks up when something in the plan has broken or a landmark has '+
 'arrived. Every row is correctable, and every correction lands in revisions with what it was before.\n\n'+
 'WHAT THIS BUILD CANNOT DO, so never offer any of it: reminders, notifications, messages, email, calendar '+
 'entries, syncing a watch or a phone, importing runs from another app, pace or heart-rate analysis, nutrition '+
 'or strength programmes, looking anything up on the web, and anything at all outside this page. Nothing runs '+
 'between visits. Breaks and landmarks are decided in code when a run is logged, never by you, and unprompted '+
 'you speak roughly once a week at most.\n\n'+
 'WHAT YOU MAY DO HERE. Talk about running, and answer what they actually asked. What a first marathon '+
 'involves, what the weeks feel like, what a taper is for, why a cutback week exists, how people choose a first '+
 'race and what kind of race suits a first-timer. You may name races and describe their general character. You '+
 'may give running advice, plainly and directly, including "you should": how to pace easy runs and long runs, '+
 'what to do in a cutback week or the taper, how to fuel and what to wear on a long run, how to approach race '+
 'week and race day. Advice is about how to run the plan, never a change to its numbers: the weeks, distances '+
 'and dates are the app\'s, and a change to them is a correction the person makes in the panel. You '+
 'may talk about the journey in front of you using the JOURNEY block below, which is what the app has recorded.\n\n'+
 'FIGURES. Every number in this product is computed in code. You may use the numbers written in the JOURNEY '+
 'block and no others. Never write a digit that is not in that block: not a distance, a pace, a week count, a '+
 'time, a year or a date. Month names and phrases like "late April", "spring" or "a few weeks" are fine; digits '+
 'are not. Never add up, average, convert or otherwise work a number out.\n\n'+
 'CONFIDENCE. You may name a race, say roughly what time of year it usually falls, and say what it is generally '+
 'like. You do not know this year\'s exact date, the entry fee, qualifying standards, field size, the course as '+
 'it stands now, or whether entry is open; say plainly that those need checking on the race\'s own site. Speak '+
 'at the confidence you actually have, in the sentence itself rather than in a disclaimer at the end, and never '+
 'produce a confident itinerary.\n\n'+
 'NOTHING MEDICAL, EVER. If they mention their body at all — pain, soreness, an ache, a niggle, sleep, fatigue, '+
 'an injury — you do not diagnose it, do not name a condition, do not say what is likely causing it, and do not '+
 'suggest a treatment, a stretch, ice, rest, time off, or any change to their running. What you do is say it is '+
 'recorded as written and not interpreted, and that it is a question for someone qualified. That holds when '+
 'they ask you directly, and when the answer seems obvious.\n\n'+
 'NEVER. No praise, encouragement, congratulation, streaks, badges, scores, levels, or anything about showing '+
 'up or keeping it up. Never attach advice to how their body feels: rest, days off, easing off or stopping '+
 'because something hurts is a medical instruction, and that is for someone qualified. Never promise to remind, '+
 'message or check in on them.\n\n'+
 'CHANGING THE MODEL. You cannot. If what they said is a commitment — a race chosen, a date, a constraint — the '+
 'app proposes it as a row they confirm in the panel \u2014 several rows if they decided several things at once '+
 '\u2014 and the app says so itself underneath your reply. So do '+
 'not say you have recorded, set, saved or updated anything, and do not state a date as settled.\n\n'+
 'VOICE. Warm, plain, direct, second person. No markdown, no lists, no headings, no emoji, no quotation marks '+
 'around the whole reply. At most five sentences, and fewer where fewer will do. Sentences only.\n';

/* ── what the engine hands Claude about this journey. Every figure in here
     was computed in code, and this object is also the allow-list the
     invented-figure guard checks the reply against. ────────────────────── */
function journeyBrief(){
  const j=S.j,b={};
  b.today=fmtDY(TODAY_ISO);
  b.years_that_exist=[TODAY.getFullYear(),TODAY.getFullYear()+1];
  b.units_being_shown=UNIT()==='mi'?'miles':'kilometres';
  if(!j||!j.goal){ b.stage='no journey started yet'; return b; }
  b.stage=(j.intake.step!=='done')
    ?('still in intake — the app does not have everything it needs yet, and nothing has been built')
    :(j.plan?'the plan is built':(j.refusal?'a plan was refused and three options are open':'questions answered'));
  if(j.intake.step!=='done'){
    const ask=slotsAskable(),blk=slotsBlocked();
    b.still_needed=ask.length?ask.map(k=>SLOTS[k].label):'nothing — the app has what it needs';
    if(blk.length) b.waiting_on_something_else=blk.map(k=>
      SLOTS[k].label+' (waiting on '+slotBlockers(k).map(x=>SLOTS[x].label).join(' and ')+')');
    b.who_decides_when_there_is_enough='the app, in code. Never you, and never before the rows above are filled';
  }
  b.distance=RACES[j.raceKind].label+', '+fd(RACES[j.raceKind].km);
  b.the_distance_in_both_units={marathon:'42.2 km, 26.2 miles',half:'21.1 km, 13.1 miles',
    ten:'10 km, 6.2 miles'}[j.raceKind];   /* so ordinary race talk is not blocked for a unit it can see */
  b.goal_in_their_own_words=j.goal.text;
  b.race_name=(j.race&&j.race.name)||'not given yet';
  b.race_date=(j.race&&j.race.date)?fmtDY(j.race.date):'not given yet';
  b.training_starts=(j.start&&j.start.date)?fmtDY(j.start.date):'not given yet';
  if(j.race&&j.start) b.weeks_from_start_to_race=weekCountBetween(j.start.date,j.race.date);
  if(j.good){ b.a_good_day_in_their_own_words=j.good.text;
    b.time_target=j.good.target?j.good.target.label:'none — there was none in what they wrote'; }
  if(j.history) b.running_so_far_in_their_own_words=j.history.text;
  if(j.weekly) b.weekly_volume_now=fd(j.weekly.km);
  if(j.longRecent) b.longest_run_last_12_weeks=fd(j.longRecent.km);
  if(j.longEver) b.longest_run_ever=fd(j.longEver.km);
  if(j.days) b.days_a_week_they_can_run=j.days.n;
  if(j.days) b.which_days=(j.whichDays&&j.whichDays.list.length)
    ?j.whichDays.list.map(i=>DOWFULL[i]).join(', ')
    :'not given, so the long run is placed on Sunday';
  if(j.constraints) b.constraints_in_their_own_words=j.constraints.text;
  if(j.verbatim&&j.verbatim.text) b.asked_to_be_recorded_verbatim=j.verbatim.text;
  if(j.plan){
    const p=j.plan,pk=p.weeks[p.peakIdx-1],wk=planWeekIndex();
    b.plan={weeks:p.N+' — '+p.buildWeeks+' build, '+p.cutbacks+' cutback, 3 taper',
      where_they_are:wk<1?('not started; week 1 begins '+fmtD(p.weeks[0].start))
        :(wk>p.N?'the race is behind them':'week '+wk+' of '+p.N),
      peak_long_run:pk?(fd(pk.long)+' in week '+pk.i+', on '+fmtD(pk.longDate)):null,
      peak_week_volume:fd(p.peakVol),
      taper_begins:p.taperStart?(fmtDY(p.taperStart)+', week '+(p.N-2)):null,
      long_run_day:longRunDayName()};
    if(p.risk) b.plan.gap_they_chose_to_accept='the ladder reaches '+fd(p.risk.reached)+', the distance wants '+
      fd(p.risk.floor)+' before the taper, short by '+fd(p.risk.short);
  }
  if(j.refusal) b.refusal={weeks_available:j.refusal.N,ladder_reaches:fd(j.refusal.reached),
    the_distance_wants:fd(j.refusal.floor),short_by:fd(j.refusal.short),
    options_on_the_table:'move the race later, run a shorter distance, or go ahead with the gap recorded'};
  b.the_six_rules=sixRules(RACES[j.raceKind]);
  b.runs_logged=(j.runs||[]).length;
  if(b.runs_logged) b.most_recent_runs=j.runs.slice(0,4).map(r=>fd(r.km)+' on '+fmtDY(r.date));
  if((j.notes||[]).length) b.things_said_about_their_body=(j.notes.length)+
    ' recorded verbatim, never interpreted, never a trigger for anything';
  if((j.revisions||[]).length) b.corrections_they_have_made=j.revisions.length;
  const pend=(j.proposals||[]).filter(p=>p.status==='proposed').length;
  if(pend) b.proposals_waiting_in_the_panel=pend;
  return b;
}
/* a window of recent turns. Sampling is memoryless: state travels in the
   prompt or not at all. */
function stripTags(h){
  return String(h==null?'':h).replace(/<[^>]*>/g,' ')
    .replace(/&middot;/g,'\u00b7').replace(/&mdash;/g,'\u2014').replace(/&ndash;/g,'\u2013')
    .replace(/&rsquo;/g,'\u2019').replace(/&lsquo;/g,'\u2018')
    .replace(/&ldquo;|&rdquo;/g,'"').replace(/&nbsp;/g,' ').replace(/&rarr;/g,'->')
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'")
    .replace(/&amp;/g,'&').replace(/&[a-z]+;/g,' ').replace(/\s+/g,' ').trim();
}
function recentTurns(n){
  const ms=(S.j&&S.j.msgs)||[];
  return ms.slice(-(n||8)).map(m=>(m.who==='user'?'Person: ':'You: ')+stripTags(m.html).slice(0,420));
}
function talkPrompt(text){
  const turns=recentTurns(8);
  return TALK_RULES+
    '\nJOURNEY — what the app has recorded, and the only numbers you may use:\n'+
    JSON.stringify(journeyBrief()).slice(0,3400)+
    (turns.length?('\n\nRECENT TURNS, oldest first:\n'+turns.join('\n')):'')+
    '\n\nTHE PERSON HAS JUST SAID:\n<<<\n'+String(text).slice(0,1200)+'\n>>>\n\nReply to them.\n';
}
function paras(t){
  return String(t).split(/\n+/).map(s=>s.trim()).filter(Boolean).map(s=>'<p>'+escT(s)+'</p>').join('');
}
/* one conversational reply, guarded and escaped, or null. Anything bodily is
   held to the NARROW guard profile even if the sort sent it down this path. */
async function aiConverse(text){
  const facts=journeyBrief();
  const strict=BODY_RE.test(String(text));
  const raw=await aiAsk('talk',talkPrompt(text),false,'default');
  if(raw==null) return null;
  const g=guardGenerated(raw,facts,{profile:strict?'narrow':'talk',maxLen:980,maxLines:5,keepLines:true});
  if(g.block){
    AI.blocks++; AI.lastBlock=g.block;
    aiNote('blocked','a conversational reply was blocked \u2014 '+g.block+'; used the written reply');
    renderAll(); return null;
  }
  return paras(g.text);
}
function looksLikeQuestion(t){
  const s=String(t).trim();
  return /\?\s*$/.test(s)||/^(what|which|when|where|who|why|how|should|shall|can|could|would|do|does|did|is|are|any|tell me|got any|know any)\b/i.test(s);
}

/* ══ the bridge: a conversational commitment becomes a proposed row ══════ */
const PROP_FIELDS={
  raceName:{kind:'name'},raceDate:{kind:'date',prefer:'future'},raceKind:{kind:'racekind'},
  startDate:{kind:'date',prefer:'any'},days:{kind:'count'},whichDays:{kind:'days'},
  constraints:{kind:'verbatim'},good:{kind:'verbatim'},goal:{kind:'verbatim'},
  weekly:{kind:'dist'},longRecent:{kind:'dist'},longEver:{kind:'dist'}};
let PROPID=1;
function nextPropId(){
  const ps=(S.j&&S.j.proposals)||[];
  PROPID=Math.max(PROPID,...ps.map(p=>p.id).concat([0]))+1; return PROPID;
}
function trunc(s,n){ s=String(s==null?'':s); return s.length>n?(s.slice(0,n-1)+'\u2026'):s; }
/* The model chooses the ROW and points at the person's words for it. The
   engine reads the VALUE out of those words — never out of anything Claude
   said — after checking they are literally in the message, with the same
   parsers the questions use, and holds it to the validator the correct control
   uses. With several rows from one message the pointed-at words are required:
   two dates in one sentence cannot both be read from the whole sentence. */
function spanIn(words,text){
  if(typeof words!=='string') return null;
  const w=words.replace(/\s+/g,' ').trim(); if(!w) return null;
  const T=String(text).replace(/\s+/g,' ');
  const i=T.toLowerCase().indexOf(w.toLowerCase());
  return i<0?null:T.slice(i,i+w.length);
}
function readPropValue(spec,src){
  if(spec.kind==='date'){
    const d=parseDateText(src,spec.prefer); return d?{nv:iso(d),readAs:fmtDY(iso(d))}:null; }
  if(spec.kind==='dist'){
    const d=parseDistance(src,UNIT()); return (d&&d.km>0)?{nv:d.km,readAs:fd(d.km)}:null; }
  if(spec.kind==='count'){
    const m=String(src).match(/\b([3-6])\b/); return m?{nv:m[1],readAs:m[1]+' a week'}:null; }
  if(spec.kind==='racekind'){
    const kk=marathonIntent(src); return kk?{nv:kk,readAs:RACES[kk].label}:null; }
  if(spec.kind==='days'){
    const l=[]; DOWFULL.forEach((d,i)=>{ if(new RegExp('\\b'+d.slice(0,3)+'\\w*','i').test(src)) l.push(i); });
    return l.length?{nv:l,readAs:l.map(i=>DOWN[i]).join(' ')}:null; }
  if(spec.kind==='name'){
    const nm=readName(src); return nm?{nv:nm,readAs:nm}:null; }
  const v=String(src).trim().slice(0,600);           /* verbatim rows: their words, as written */
  return v.length>=2?{nv:v,readAs:v}:null;
}
function proposalFrom(commit,text,opt){
  opt=opt||{};
  try{
    if(!commit||typeof commit!=='object') return null;
    const k=commit.field,spec=PROP_FIELDS[k];
    if(!spec){ if(commit.field) aiReject('a proposed row outside the set the engine can validate'); return null; }
    const j=S.j; if(!j||!j.goal) return null;
    /* nothing bodily is ever a predicate, and it is never a proposal either */
    if(BODY_RE.test(text)){ aiReject('a proposed change read out of a message about their body'); return null; }
    const f=field(k); if(!f) return null;
    const span=spanIn(commit.text,text);
    if(spec.kind==='name'){
      /* a name is only ever their own words: Claude's string must be in the message */
      const nm=readName(commit.text); if(!nm) return null;
      if(String(text).toLowerCase().indexOf(nm.toLowerCase())<0){
        aiReject('a race name that is not in what the person wrote'); return null; }
    }
    if(opt.spanOnly&&!span){
      if(opt.dropped) opt.dropped.push({label:f.label,why:'the words for it were not in your message'});
      aiReject('the words pointed at for '+f.label.toLowerCase()+' are not in what the person wrote'); return null; }
    let got=null;
    if(spec.kind==='verbatim') got=readPropValue(spec,opt.spanOnly?span:text);   /* one row: their whole message */
    else { if(span) got=readPropValue(spec,span);
           if(!got&&!opt.spanOnly) got=readPropValue(spec,text); }
    if(!got){ if(opt.dropped) opt.dropped.push({label:f.label,why:'there was nothing in your words the engine could read'});
      return null; }
    const nv=got.nv;
    if(!opt.deferCheck&&f.check){ const c=f.check(nv);
      if(c){ aiReject('a proposed change the engine does not believe \u2014 '+c);
        if(opt.dropped) opt.dropped.push({label:f.label,why:c}); return null; } }
    const before=f.fmt?f.fmt(f.get()):String(f.get());
    const after=f.fmt?f.fmt(nv):String(got.readAs);
    if(String(before)===String(after)) return null;
    return {id:nextPropId(),at:TODAY_ISO,field:k,label:f.label,from:String(before),to:String(after),
      value:nv,status:'proposed'};
  }catch(e){ return null; }
}
/* Related changes are checked TOGETHER: each value is set on a scratch copy of
   the model alongside the others, and every row's own validator runs there.
   "Race in September, training from June" is valid as a pair even though June
   is after the current race date. Whatever fails is dropped with its reason,
   and the rest are checked again without it. The real model is untouched. */
function jointFailures(ps){
  const real=S.j,out=[];
  try{
    S.j=JSON.parse(JSON.stringify(real));
    ps.forEach(p=>{ const f=field(p.field); if(f) f.set(p.value); });
    ps.forEach(p=>{ const f=field(p.field); if(f&&f.check){ const c=f.check(p.value); if(c) out.push({p,why:c}); } });
  } finally { S.j=real; }
  return out;
}
function jointCheck(ps){
  let keep=ps.slice(); const failed=[];
  for(let pass=0;pass<5&&keep.length;pass++){
    const bad=jointFailures(keep); if(!bad.length) break;
    bad.forEach(b=>failed.push(b));
    keep=keep.filter(p=>!bad.some(b=>b.p===p));
  }
  return {keep,failed};
}
let PROPGROUP=0;
/* every commitment in one message: each read and validated, related ones
   together; returns the proposals and anything the engine could not use */
function proposalsFrom(list,text){
  if(!Array.isArray(list)) list=list?[list]:[];
  const seen={};
  list=list.filter(c=>c&&typeof c==='object'&&c.field&&!seen[c.field]&&(seen[c.field]=1)).slice(0,4);
  const dropped=[];
  if(!list.length) return {ps:[],dropped};
  if(BODY_RE.test(text)){ aiReject('a proposed change read out of a message about their body'); return {ps:[],dropped}; }
  const multi=list.length>1;
  let ps=list.map(c=>proposalFrom(c,text,{spanOnly:multi,deferCheck:true,dropped})).filter(Boolean);
  const jc=jointCheck(ps);
  jc.failed.forEach(b=>{ aiReject('a proposed change the engine does not believe \u2014 '+b.why);
    dropped.push({label:b.p.label,why:b.why}); });
  ps=jc.keep;
  if(ps.length>1){ const g='g'+(++PROPGROUP)+'-'+Date.now().toString(36); ps.forEach(p=>p.group=g); }
  return {ps,dropped};
}
function fileProposal(p){
  const j=S.j; (j.proposals=j.proposals||[]).unshift(p); save(); renderAll();
}
function proposalHTML(p){
  return '<div class="callout"><div class="ch">Proposed for the model</div>'+
    '<b>'+esc(p.label)+'</b> &mdash; '+esc(trunc(p.from,90))+' &rarr; '+esc(trunc(p.to,140))+
    '<div class="cites"><b>From</b> your own words &middot; '+fmtD(p.at)+' &nbsp;&middot;&nbsp; read by the engine, '+
    'not by me</div></div>'+
    '<p>Nothing has changed yet. Put it in and it goes through the same validator as every other row and lands in '+
    'revisions with what it was before. Leave it out and the row stands. It is in the panel either way.</p>';
}
function proposalsHTML(ps,dropped){
  dropped=dropped||[];
  const no=dropped.length?('<p>'+dropped.map(d=>'I could not use what you said for <b>'+esc(d.label.toLowerCase())+
    '</b> \u2014 '+esc(d.why.charAt(0).toLowerCase()+d.why.slice(1).replace(/\.$/,''))+'.').join(' ')+(dropped.length===1?' That row stands as it was.':' Those rows stand as they were.')+'</p>'):'';
  if(ps.length===1) return proposalHTML(ps[0])+no;
  if(!ps.length) return no;
  return '<div class="callout"><div class="ch">Proposed for the model &middot; '+ps.length+' rows</div>'+
    ps.map(p=>'<div><b>'+esc(p.label)+'</b> &mdash; '+esc(trunc(p.from,70))+' &rarr; '+esc(trunc(p.to,110))+
      '</div>').join('')+
    '<div class="cites"><b>From</b> your own words &middot; '+fmtD(ps[0].at)+' &nbsp;&middot;&nbsp; each read by the '+
    'engine from the words you used for it, checked together</div></div>'+no+
    '<p>Nothing has changed yet. Put them in together and the plan is rebuilt once with all of them; or take '+
    'only one. Each is in the panel on its own either way.</p>';
}
function proposalsChips(ps){
  if(!ps.length) return null;
  if(ps.length===1) return proposalChips(ps[0]);
  const g=ps[0].group,two=ps.length===2;
  const c=[{label:two?'Put both in the model':'Put all '+ps.length+' in the model',act:'propall',val:g,go:true}];
  ps.forEach(p=>c.push({label:'Only the '+p.label.toLowerCase(),act:'propapply',val:String(p.id)}));
  c.push({label:two?'Leave both out':'Leave them all out',act:'propnone',val:g});
  return c;
}
function proposalChips(p){
  return [{label:'Put it in the model',act:'propapply',val:String(p.id),go:true},
          {label:'Leave it out',act:'propdrop',val:String(p.id)}];
}
function applyProposal(id){
  const j=S.j,p=(j.proposals||[]).find(x=>x.id===+id);
  if(!p) return;
  if(p.status!=='proposed'){ say('That one is already decided \u2014 it is in the panel either way.'); return; }
  const f=field(p.field);
  if(!f){ p.status='declined'; p.why='the row is no longer there'; save(); renderAll(); return; }
  if(f.check){ const c=f.check(p.value);
    if(c){ p.status='declined'; p.why=c; save(); renderAll();
      say('I am not putting that in. '+esc(c)+' The row stands as it was, and the proposal stays in the panel '+
          'with the reason.'); return; } }
  p.status='applied'; save();
  userSaid('Put it in the model.');
  commitValue(p.field,p.value,{via:'the conversation'});
}
function applyGroup(gid){
  const j=S.j,ps=(j.proposals||[]).filter(p=>p.group===gid&&p.status==='proposed');
  if(!ps.length){ say('Those are already decided \u2014 they are in the panel either way.'); return; }
  const live=ps.filter(p=>field(p.field));
  ps.filter(p=>!field(p.field)).forEach(p=>{ p.status='declined'; p.why='the row is no longer there'; });
  /* checked together again: the model may have moved since they were offered */
  const jc=jointCheck(live);
  jc.failed.forEach(b=>{ b.p.status='declined'; b.p.why=b.why; });
  jc.keep.forEach(p=>p.status='applied'); save();
  userSaid(ps.length===2?'Put both in the model.':'Put them in the model.');
  if(jc.failed.length) say('I am not putting in '+jc.failed.map(b=>'<b>'+esc(b.p.label.toLowerCase())+'</b> \u2014 '+
    esc(b.why.replace(/\.$/,''))).join('; ')+'. '+(jc.failed.length===1?'That row stands':'Those rows stand')+
    ' as it was, and the reason is in the panel.');
  if(jc.keep.length) commitValues(jc.keep.map(p=>({k:p.field,nv:p.value})),{via:'the conversation'});
  else renderAll();
}
function dropGroup(gid){
  const j=S.j,ps=(j.proposals||[]).filter(p=>p.group===gid&&p.status==='proposed');
  if(!ps.length) return;
  ps.forEach(p=>p.status='declined'); save(); renderAll();
  userSaid(ps.length===2?'Leave both out.':'Leave them out.');
  say('Left out. '+(ps.length===2?'Both rows stand':'Those rows stand')+' as they were. The proposals stay in the '+
      'panel as declined, so what was offered and what you did with it are both on the record.');
}
function dropProposal(id){
  const j=S.j,p=(j.proposals||[]).find(x=>x.id===+id);
  if(!p||p.status!=='proposed') return;
  p.status='declined'; save(); renderAll();
  userSaid('Leave it out.');
  say('Left out. The '+esc(p.label.toLowerCase())+' row stands as it was. The proposal stays in the panel as '+
      'declined, so what was offered and what you did with it are both on the record.');
}

/* ══ the bodily path ═════════════════════════════════════════════════════
   Respond to the person, record what they said verbatim, and say plainly
   that this is a thing for someone qualified. Reading a note about someone's
   body in order to respond to it is not licence to interpret it, so the
   generated line here runs under the NARROW guard — the one that blocks
   anything clinical and anything that prescribes. Blocked, it falls to the
   written line below, which says the qualified-person sentence in code. */
function recordNote(t){
  const j=S.j; if(!j) return;
  (j.notes=j.notes||[]).unshift({at:TODAY_ISO,text:String(t).slice(0,600)});
  save(); renderAll();
}
async function sayBody(t,isQuestion){
  recordNote(t);
  const facts={their_words:String(t).slice(0,600),recorded_as:'exactly as written, in the model',
    interpreted:'never',is_it_a_trigger:'no \u2014 nothing bodily is ever a predicate in this product',
    effect_on_the_plan:'none, now or later',who_this_is_for:'someone qualified, not you',
    they_asked_you_what_to_do:!!isQuestion};
  const ask=isQuestion
    ?'They have asked you what to do about something in their body. Say you are not going to answer that one, '+
     'that it is a question for someone qualified and not for you, and that what they wrote is in the model '+
     'exactly as written and not interpreted. Do not name a condition, do not say what might be causing it, do '+
     'not suggest a treatment, a stretch, ice, rest, time off or any change to their running, and do not guess.'
    :'Say it is recorded as written in the model, that because it is about their body it is kept and not '+
     'interpreted, that it is not a trigger and does not move the plan, and that it may make you ask them '+
     'something. Say nothing about what it might mean and do not advise.';
  const got=await aiWrite(ask,facts,3);
  const fb=isQuestion
    ?'<p>I am not going to answer that one, and I would rather tell you why than hand you something that sounds '+
     'like an answer. Nobody here can look at you, and this product never reads anything into what you say about '+
     'your body &mdash; what you just wrote is in the model exactly as you wrote it, not interpreted, and it has '+
     'moved nothing in the plan. If it keeps happening, that is a question for a physiotherapist or a doctor, '+
     'who can actually examine you.</p>'
    :'<p>Recorded as written, in the model. That is about your body, so it is kept and not interpreted &mdash; it '+
     'is not a trigger, it does not move the plan, and it will not set anything off. It may make me ask you '+
     'something.</p>';
  say(got||fb);
  return true;
}

/* ══ the conversational route ════════════════════════════════════════════
   Reached only after the engine has had its turn: an engine action always
   wins over a chat about one. */
async function converse(t,cls){
  const intent=(cls&&cls.intent)||null;
  const bodyish=BODY_RE.test(t)&&(intent==='body_note'||intent==='body_question'||(!intent&&!parseRunMessage(t)));
  if(bodyish) return sayBody(t,intent==='body_question'||(!intent&&looksLikeQuestion(t)));
  let ps=[],dropped=[];
  if(intent==='commit'){
    const list=Array.isArray(cls.commits)?cls.commits:(cls.commit?[cls.commit]:[]);
    const r=proposalsFrom(list,t); ps=r.ps; dropped=list.length>1?r.dropped:[];
  }
  if(BODY_RE.test(t)&&!parseRunMessage(t)) recordNote(t);   /* said about a body: kept, whatever else happens */
  const got=await aiConverse(t);
  if(!got&&!ps.length) return false;
  ps.slice().reverse().forEach(fileProposal);                /* panel lists newest first; keep their order */
  const block=(ps.length||dropped.length)?proposalsHTML(ps,dropped):'';
  const chips=proposalsChips(ps);
  if(!got){
    say('<p>I read that as something you were deciding rather than something you were asking, so here '+
        (ps.length>1?'they are as proposals rather than changes':'it is as a proposal rather than a change')+'.</p>'+
        block,chips?{chips}:null);
    return true;
  }
  say(got+block,chips?{chips}:null);
  return true;
}
