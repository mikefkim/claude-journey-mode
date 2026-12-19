/* ══ the journey model: eight sections, every row with its source ════════ */
let EDITING=null, FLASH=[];
function src_you(d){ return 'You &middot; '+fmtD(d||TODAY_ISO); }
/* a row whose figure was read out of a sentence says so. A figure you typed
   into the correct control, or that the parsers read, says only You. */
function src_of(o,d){
  const at=(o&&o.at)||d||TODAY_ISO;
  const by=o&&o.by;
  return 'You &middot; '+fmtD(at)+(by==='read'?' &middot; as I read it'
    :by==='confirmed'?' &middot; confirmed by you from the chat':'');
}
/* which part of the journey a correctable field writes to, so a correction can
   stamp the row as typed rather than read */
const FIELD_OF={goal:'goal',raceName:'race',raceDate:'race',raceKind:'race',startDate:'start',good:'good',
  history:'history',weekly:'weekly',longRecent:'longRecent',longEver:'longEver',days:'days',
  whichDays:'whichDays',constraints:'constraints',verbatimNote:'verbatim'};
function markBy(k,v){ const o=S.j[FIELD_OF[k]]; if(o&&typeof o==='object'&&!Array.isArray(o)) o.by=v; }
function markTyped(k){ markBy(k,'typed'); }
function anyRead(){ const j=S.j; return !!j&&['race','start','good','weekly','longRecent','longEver','days','whichDays']
  .some(k=>j[k]&&j[k].by==='read'); }
function drv(t){ return 'Derived from '+t; }
const VERBNOTE='Recorded as written. Claude does not interpret this row.';

function row(k,v,source,o){
  o=o||{};
  const fl=FLASH.includes(o.edit)?' fl':'';
  const cls='v'+(o.verbatim?' verb':'')+(o.num?' num':'');
  let s='<div class="row'+fl+'" data-row="'+(o.edit||'')+'"><div class="k">'+k+'</div><div class="vwrap">'+
    '<div class="'+cls+'">'+v+'</div>';
  if(o.verbatim) s+='<div class="vnote">'+VERBNOTE+'</div>';
  if(o.note) s+='<div class="vnote">'+o.note+'</div>';
  s+='<div class="src">'+source;
  if(o.edit) s+='<button class="correct" data-edit="'+o.edit+'">correct</button>';
  s+='</div>';
  if(EDITING===o.edit&&o.edit) s+=editorHTML(o.edit);
  return s+'</div></div>';
}
/* ── correctable fields ─────────────────────────────────────────────────── */
const FIELDS={
  goal:{label:'Goal, in your words',type:'verbatim',get:()=>S.j.goal.text,set:v=>S.j.goal.text=v},
  raceName:{label:'Race',type:'text',get:()=>S.j.race.name,set:v=>S.j.race.name=v},
  raceDate:{label:'Race date',type:'date',replan:1,get:()=>S.j.race.date,set:v=>S.j.race.date=v,
    fmt:v=>fmtDY(v),check:v=>diffD(v,S.j.start.date)<7?'The race has to be at least a week after training starts.':null},
  startDate:{label:'Training starts',type:'date',replan:1,past:1,get:()=>S.j.start.date,set:v=>S.j.start.date=v,
    fmt:v=>fmtDY(v),check:v=>diffD(S.j.race.date,v)<7?'Training has to start at least a week before the race.':null},
  raceKind:{label:'Distance',type:'select',replan:1,opts:[['marathon','Marathon'],['half','Half marathon'],['ten','10K']],
    get:()=>S.j.raceKind,set:v=>S.j.raceKind=v,fmt:v=>RACES[v].label},
  good:{label:'A good day',type:'verbatim',get:()=>S.j.good.text,set:v=>{S.j.good.text=v;S.j.good.target=parseTarget(v);}},
  history:{label:'Running so far',type:'verbatim',get:()=>S.j.history.text,set:v=>S.j.history.text=v},
  weekly:{label:'Weekly volume now',type:'dist',replan:1,get:()=>S.j.weekly.km,set:v=>S.j.weekly.km=v,fmt:v=>fd(v),
    check:v=>v>MAXWK?('I do not believe '+fd(v)+' in a week.'):null},
  longRecent:{label:'Longest run, last 12 weeks',type:'dist',replan:1,get:()=>S.j.longRecent.km,set:v=>S.j.longRecent.km=v,fmt:v=>fd(v),
    check:v=>v>MAXRUN?('I do not believe a single run of '+fd(v)+'.'):
      (S.j.weekly&&v>S.j.weekly.km+0.05)?('That is longer than the whole week above it, '+fd(S.j.weekly.km)+'.'):null},
  longEver:{label:'Longest ever',type:'dist',get:()=>S.j.longEver.km,set:v=>S.j.longEver.km=v,fmt:v=>fd(v),
    check:v=>v>MAXEVER?('I do not believe '+fd(v)+'.'):
      (S.j.longRecent&&v<S.j.longRecent.km-0.05)?('Shorter than the last twelve weeks, '+fd(S.j.longRecent.km)+'.'):null},
  days:{label:'Days a week',type:'select',replan:1,opts:[['3','3'],['4','4'],['5','5'],['6','6']],
    get:()=>String(S.j.days.n),set:v=>S.j.days.n=+v,fmt:v=>v+' a week'},
  whichDays:{label:'Which days',type:'days',replan:1,get:()=>(S.j.whichDays&&S.j.whichDays.list)||[],
    set:v=>S.j.whichDays={list:v,at:TODAY_ISO},fmt:v=>v.length?v.map(i=>DOWN[i]).join(' '):'not given'},
  constraints:{label:'Constraints',type:'verbatim',get:()=>S.j.constraints.text,set:v=>S.j.constraints.text=v},
  verbatimNote:{label:'Recorded verbatim',type:'verbatim',get:()=>S.j.verbatim?S.j.verbatim.text:'',
    set:v=>S.j.verbatim={text:v,at:TODAY_ISO}}};
function runField(k){
  const m=k.match(/^run:(\d+):(km|note|date)$/); if(!m) return null;
  const id=+m[1],w=m[2],r=()=>S.j.runs.find(x=>x.id===id);
  if(!r()) return null;
  if(w==='km') return {label:'Run distance',type:'dist',get:()=>r().km,set:v=>r().km=v,fmt:v=>fd(v)};
  if(w==='date') return {label:'Run date',type:'date',past:1,get:()=>r().date,set:v=>r().date=v,fmt:v=>fmtDY(v)};
  return {label:'Run note',type:'verbatim',get:()=>r().note||'',set:v=>r().note=v};
}
function noteField(k){
  const m=k.match(/^note:(\d+)$/); if(!m) return null;
  const i=+m[1]; if(!S.j.notes||!S.j.notes[i]) return null;
  return {label:'Note',type:'verbatim',get:()=>S.j.notes[i].text,set:v=>S.j.notes[i].text=v};
}
function field(k){ return FIELDS[k]||runField(k)||noteField(k); }
function editorHTML(k){
  const f=field(k); if(!f) return '';
  const v=f.get();
  let inner='',hint='';
  if(f.type==='verbatim'){ inner='<textarea data-ed>'+esc(v)+'</textarea>'; hint='Kept exactly as you write it.'; }
  else if(f.type==='dist'){ inner='<input data-ed value="'+esc(nd(v))+'"><span class="ehint">In '+UW()+'. Stored in kilometres either way.</span>'; }
  else if(f.type==='date'){ inner='<input data-ed value="'+esc(fmtDY(v))+'"><span class="ehint">A date, or &ldquo;next Monday&rdquo;, or &ldquo;six weeks ago&rdquo;.</span>'; }
  else if(f.type==='select'){ inner='<select data-ed>'+f.opts.map(o=>'<option value="'+o[0]+'"'+(o[0]===v?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>'; }
  else if(f.type==='days'){ inner='<div class="chips" style="margin:0">'+DOWN.map((d,i)=>
      '<button class="chip" data-day="'+i+'" aria-pressed="'+(v.includes(i)?'true':'false')+'">'+d+'</button>').join('')+'</div>'; }
  else inner='<input data-ed value="'+esc(v)+'">';
  return '<div class="editor" data-editor="'+k+'">'+inner+
    (hint?'<span class="ehint">'+hint+'</span>':'')+
    '<div class="eb"><button class="ebtn pri" data-save>Save correction</button>'+
    '<button class="ebtn" data-cancel>Cancel</button></div>'+
    '<div class="ehint" data-err style="color:#d79b84"></div></div>';
}
function commitEdit(k,el){
  const f=field(k); if(!f) return;
  const err=el.querySelector('[data-err]');
  const before=f.fmt?f.fmt(f.get()):String(f.get());
  let nv;
  if(f.type==='days'){ nv=[...el.querySelectorAll('[data-day][aria-pressed="true"]')].map(b=>+b.dataset.day).sort((a,b)=>a-b); }
  else{
    const raw=el.querySelector('[data-ed]').value;
    if(f.type==='dist'){ const d=parseDistance(raw,UNIT()); if(!d||d.km<=0){ err.textContent='I need a distance.'; return; } nv=d.km; }
    else if(f.type==='date'){ const d=parseDateText(raw,f.past?'past':'future'); if(!d){ err.textContent="I could not read a date in that."; return; } nv=iso(d); }
    else { nv=raw.trim(); if(!nv&&f.type!=='verbatim'){ err.textContent='This one cannot be blank.'; return; } }
  }
  if(f.check){ const c=f.check(nv); if(c){ err.textContent=c; return; } }
  commitValue(k,nv,{});
}
/* The one place a validated value enters the journey model. The correct
   control in this panel comes through here, and so does a proposal the person
   has confirmed in the chat — same validator, same revision, same rebuild
   under the same six rules. Nothing else writes to a row. */
function commitValue(k,nv,o){
  o=o||{};
  const f=field(k); if(!f) return;
  const before=f.fmt?f.fmt(f.get()):String(f.get());
  f.set(nv); markBy(k,o.via?'confirmed':'typed');
  const after=f.fmt?f.fmt(f.get()):String(f.get());
  let effect=null,had=!!S.j.plan,replanned=false;
  if(f.replan&&S.j.intake.step==='done'){
    replanned=true; generatePlan();
    effect=S.j.plan?(had?'Plan rebuilt under the same six rules.':'Plan now builds.'):'No plan builds from this.';
  }
  S.j.revisions.unshift({at:TODAY_ISO,field:k,label:f.label,from:before,to:after,effect,via:o.via||null});
  EDITING=null; FLASH=[k]; save(); renderAll(); setTimeout(()=>{FLASH=[];},1600);
  if(!replanned){
    if(o.via) say('In the model. <b>'+esc(f.label)+'</b> is now '+esc(after)+', the old value is in revisions, and '+
      'the row says it was confirmed by you from the chat rather than typed into the panel.');
    return;
  }
  const lead=o.via?'Put in from the chat':'Corrected';
  if(!S.j.plan){
    setPTab('plan');
    say(had
      ? (lead+' &mdash; <b>'+esc(f.label.toLowerCase())+'</b> went from '+esc(before)+' to '+esc(after)+
         '. That takes the plan out of reach, so there is no longer a plan. Here is where the numbers stand now.')
      : (lead+' &mdash; <b>'+esc(f.label.toLowerCase())+'</b> is now '+esc(after)+
         '. It still does not reach. Here is where the numbers stand now.'));
    sayRefusal();
  } else if(!had){
    say(lead+' &mdash; <b>'+esc(f.label.toLowerCase())+'</b> is now '+esc(after)+', and it reaches now.');
    sayPlanBuilt(true);
  } else {
    say(lead+'. <b>'+esc(f.label)+'</b> is now '+esc(after)+', and every week after it was rebuilt under the '+
        'same six rules. What it was before is in revisions.',
        {chips:[{label:'Open the plan',act:'openplan'}]});
  }
}
/* Several confirmed values at once: every row set, one revision each, and the
   plan rebuilt ONCE at the end — not once per row, which would also leave it
   briefly built from half a decision. One value goes through commitValue, so
   the single path is unchanged. */
function commitValues(items,o){
  items=(items||[]).filter(x=>x&&field(x.k));
  if(!items.length) return;
  if(items.length===1) return commitValue(items[0].k,items[0].nv,o);
  o=o||{};
  const had=!!S.j.plan,changed=[]; let needReplan=false;
  items.forEach(({k,nv})=>{
    const f=field(k),before=f.fmt?f.fmt(f.get()):String(f.get());
    f.set(nv); markBy(k,o.via?'confirmed':'typed');
    const after=f.fmt?f.fmt(f.get()):String(f.get());
    if(f.replan) needReplan=true;
    changed.push({k,label:f.label,before,after});
  });
  let effect=null,replanned=false;
  if(needReplan&&S.j.intake.step==='done'){
    replanned=true; generatePlan();
    effect=S.j.plan?(had?'Plan rebuilt under the same six rules.':'Plan now builds.'):'No plan builds from this.';
  }
  changed.slice().reverse().forEach(c=>S.j.revisions.unshift({at:TODAY_ISO,field:c.k,label:c.label,from:c.before,
    to:c.after,effect,via:o.via||null}));
  EDITING=null; FLASH=changed.map(c=>c.k); save(); renderAll(); setTimeout(()=>{FLASH=[];},1600);
  const list=changed.map(c=>'<b>'+esc(c.label.toLowerCase())+'</b> is now '+esc(c.after)).join(', and ');
  const lead=o.via?'Put in from the chat':'Corrected';
  if(!replanned){
    say('In the model: '+list+'. The old values are in revisions, and each row says it was confirmed by you from '+
        'the chat.');
    return;
  }
  if(!S.j.plan){
    setPTab('plan');
    say(lead+' &mdash; '+list+'. '+(had?'That takes the plan out of reach, so there is no longer a plan.'
      :'It still does not reach.')+' Here is where the numbers stand now.');
    sayRefusal();
  } else if(!had){
    say(lead+' &mdash; '+list+', and it reaches now.');
    sayPlanBuilt(true);
  } else {
    say(lead+' &mdash; '+list+'. The plan was rebuilt once, under the same six rules, with all of them in. What '+
        'they were before is in revisions.',{chips:[{label:'Open the plan',act:'openplan'}]});
  }
}
/* ── sections ───────────────────────────────────────────────────────────── */
function secGoal(){
  const j=S.j; let h='<div class="psec"><h3>Goal</h3>';
  h+=row('In your words',esc(j.goal.text),src_you(j.goal.at),{edit:'goal',verbatim:1});
  if(j.race) h+=row('Race',esc(j.race.name),src_of(j.race),{edit:'raceName'});
  if(j.race) h+=row('Race date',fmtDY(j.race.date),src_of(j.race),{edit:'raceDate',num:1});
  if(j.race) h+=row('Distance',RACES[j.raceKind].label+' &middot; '+fd(RACES[j.raceKind].km),
    j.raceKind==='marathon'?drv('what you said you were doing'):src_you(j.race.at),{edit:'raceKind'});
  if(j.start){
    const back=diffD(TODAY,j.start.date);
    h+=row('Training starts',fmtDY(j.start.date),src_of(j.start),{edit:'startDate',num:1,
      note:back>6?('Already '+Math.floor(back/7)+' weeks in.'):null});
  }
  if(j.race&&j.start){
    const n=weekCountBetween(j.start.date,j.race.date);
    h+=row('Weeks to race',n+' weeks',drv('training start and race date'),{num:1});
  }
  if(j.good) h+=row('Time target',j.good.target?esc(j.good.target.label):'None given. None built.',
    j.good.target?(j.good.by==='read'?'Read out of &ldquo;a good day&rdquo;':drv('&ldquo;a good day&rdquo;'))
                 :drv('&ldquo;a good day&rdquo; &mdash; nothing in it to read'),{num:!!j.good.target,
    note:j.good.target?'A time I read in your own sentence, not one I set. Correct it if I read it wrong.':null});
  return h+'</div>';
}
function secYou(){
  const j=S.j; let h='<div class="psec"><h3>You</h3>';
  if(j.good) h+=row('A good day',esc(j.good.text),src_you(j.good.at),{edit:'good',verbatim:1});
  if(j.history) h+=row('Running so far',esc(j.history.text),src_you(j.history.at),{edit:'history',verbatim:1});
  if(j.weekly) h+=row('Weekly volume now',fd(j.weekly.km),src_of(j.weekly),{edit:'weekly',num:1});
  if(j.longRecent) h+=row('Longest, last 12 wks',fd(j.longRecent.km),src_of(j.longRecent),{edit:'longRecent',num:1});
  if(j.longEver) h+=row('Longest ever',fd(j.longEver.km),src_of(j.longEver),{edit:'longEver',num:1});
  if(j.days) h+=row('Days a week',j.days.n+' a week',src_of(j.days),{edit:'days',num:1});
  if(j.days) h+=row('Which days',(j.whichDays&&j.whichDays.list.length)?j.whichDays.list.map(i=>DOWN[i]).join(' &middot; '):'Not given',
    (j.whichDays&&j.whichDays.list.length)?src_of(j.whichDays):'Not given &mdash; the long run is placed on Sunday',{edit:'whichDays'});
  if(j.constraints) h+=row('Constraints',esc(j.constraints.text),src_you(j.constraints.at),{edit:'constraints',verbatim:1});
  if(anyRead()) h+='<div class="standing">A row that says <b>as I read it</b> is a figure Claude read out of a '+
    'sentence you wrote, not one you typed. It is a reading, so it can be wrong: correct it here and every week '+
    'after it is rebuilt under the same six rules.</div>';
  return h+'</div>';
}
function secPlan(){
  const j=S.j,p=j.plan; let h='<div class="psec"><h3>The plan<span class="ct">'+(p?'built '+fmtD(p.at):'not built')+'</span></h3>';
  if(!p&&j.refusal){
    h+=row('Status','No plan generated.',drv('the ladder &mdash; it does not reach'),{});
    h+=row('Longest the ladder reaches',fd(j.refusal.reached),drv('rules 1, 3 and 5'),{num:1});
    h+=row('What the '+RACES[j.refusal.raceKind].label+' needs',fd(j.refusal.floor),drv('rule 2'),{num:1});
    h+=row('Short by',fd(j.refusal.short),drv('the two rows above'),{num:1});
    h+='<div class="standing">The numbers and the three options are in the <b>Plan</b> tab.</div>';
    return h+'</div>';
  }
  if(!p){ h+='<div class="empty">Nothing yet. The plan is built from your numbers once the questions are answered.</div>'; return h+'</div>'; }
  const wk=planWeekIndex(), pk=p.weeks[p.peakIdx-1];
  h+=row('Status',p.risk?'Built, with a gap you accepted.':'Built under six rules.',drv('your numbers'),{});
  h+=row('Weeks',p.N+' &middot; '+p.buildWeeks+' build, '+p.cutbacks+' cutback, 3 taper',drv('training start and race date'),{num:1});
  h+=row('Where you are',wk<1?'Starts '+fmtD(p.weeks[0].start):(wk>p.N?'The race is behind you':'Week '+wk+' of '+p.N),drv('today against the plan'),{num:1});
  if(pk) h+=row('Peak long run',fd(pk.long)+' &middot; week '+pk.i+' &middot; '+fmtD(pk.longDate),drv('rules 1, 2, 3 and 5'),{num:1});
  h+=row('Peak week',fd(p.peakVol),drv('rule 4'),{num:1});
  if(p.taperStart) h+=row('Taper begins',fmtDY(p.taperStart)+' &middot; week '+(p.N-2),drv('rule 6'),{num:1});
  h+=row('Long run day',longRunDayName(),
    (j.whichDays&&j.whichDays.list.length)?drv('days available'):drv('days available &mdash; none given, so Sunday'),{});
  if(p.risk) h+='<div class="refusal" style="margin-top:11px"><h4>The gap you accepted</h4><p>The ladder reaches '+
    fd(p.risk.reached)+'. A '+RACES[p.risk.raceKind].label+' wants '+fd(p.risk.floor)+' before the taper &mdash; short by '+
    fd(p.risk.short)+'. You chose to go ahead on '+fmtD(p.risk.accepted)+'. This is restated every time the plan is open.</p></div>';
  return h+'</div>';
}
function secWatch(){
  let h='<div class="psec"><h3>What Claude watches</h3>';
  h+=row('The long run','A long run more than 25% under the step it replaces.',drv('rule 1'),{});
  h+=row('Weekly volume','Two weeks running, each more than 20% under the week the plan set.',drv('rule 4'),{});
  h+=row('Missed long runs','Two long runs in a row with nothing in the record.',drv('the plan'),{});
  h+=row('The ladder','The ladder stops reaching the distance before the taper.',drv('rules 1 and 2'),{});
  h+=row('Landmarks','Scheduled, not deviations: a personal best in the record, the peak long run, the taper, race week.',drv('the plan'),{});
  h+='<div class="standing"><b>Nothing bodily is a predicate.</b> How a run felt, soreness, sleep &mdash; recorded, never a trigger. '+
     'It may prompt Claude to ask you a question. It never fires an alert on its own.</div>';
  h+='<div class="standing" style="margin-top:8px"><b>Claude speaks unprompted for two reasons.</b> Something in '+
     'the plan has broken, or a landmark has arrived. Both cite the rows they came from. Roughly once a week is a '+
     'ceiling, not a quota &mdash; a week with nothing to say gets nothing. Answering something you asked is not '+
     'outreach and is not on that ceiling; it also decides nothing, because talk never writes to this model.</div>';
  h+='<div class="standing" style="margin-top:8px">In this build the long-run predicate and the landmarks are live. '+
     'The other three are listed in full and not yet evaluated &mdash; the engine that runs them is a later pass.</div>';
  h+='<div class="standing" style="margin-top:8px">No streaks, badges, scores, levels, or praise for showing up. '+
     'Nothing here rewards turning up; it reflects the record.</div>';
  return h+'</div>';
}
function secWords(){
  const j=S.j,items=[];
  if(j.goal)items.push(['What we are doing',j.goal.text,j.goal.at,'goal']);
  if(j.good)items.push(['A good day',j.good.text,j.good.at,'good']);
  if(j.history)items.push(['Running so far',j.history.text,j.history.at,'history']);
  if(j.constraints)items.push(['Constraints',j.constraints.text,j.constraints.at,'constraints']);
  if(j.verbatim&&j.verbatim.text)items.push(['Asked to be recorded',j.verbatim.text,j.verbatim.at,'verbatimNote']);
  (j.notes||[]).slice(0,4).forEach((n,i)=>items.push(['Told to Claude &middot; '+fmtD(n.at),n.text,n.at,'note:'+i]));
  j.runs.filter(r=>r.note).slice(0,4).forEach(r=>items.push(['With a run &middot; '+fmtD(r.date),r.note,r.date,'run:'+r.id+':note']));
  let h='<div class="psec"><h3>In your words<span class="ct">'+items.length+' kept verbatim</span></h3>';
  if(!items.length) h+='<div class="empty">Nothing yet.</div>';
  items.forEach(it=>{ h+=row(it[0],esc(it[1]),src_you(it[2]),{edit:it[3],verbatim:1}); });
  return h+'</div>';
}
function bodyMentions(){
  const re=/\b(calf|calves|knee|knees|hip|hips|hamstring|achilles|shin|shins|foot|feet|ankle|back|legs|lungs|sore|soreness|tight|tightness|pain|hurt|ache|aching|niggle|stiff|tired|exhausted|fatigue|wiped|sleep|slept|cramp|nausea|blister)\b/gi;
  const words={}; let n=0;
  (S.j.runs||[]).forEach(r=>{ const m=(r.note||'').match(re); if(m){ n++; m.forEach(w=>{const k=w.toLowerCase();words[k]=(words[k]||0)+1;}); } });
  const top=Object.entries(words).sort((a,b)=>b[1]-a[1])[0];
  return {n,top};
}
function secObs(){
  const j=S.j,p=j.plan; let h='<div class="psec"><h3>Observations<span class="ct">from the record</span></h3>';
  if(!j.runs.length){ h+='<div class="empty">Nothing logged yet. Tell me about a run in the chat &mdash; &ldquo;ran 14k easy this morning&rdquo; is enough.</div>'; return h+'</div>'; }
  const top=[...j.runs].sort((a,b)=>b.km-a.km)[0];
  h+=row('Runs in the record',String(j.runs.length),drv('the log'),{num:1});
  h+=row('Longest in the record',fd(top.km)+' &middot; '+fmtD(top.date),drv('the log'),{num:1});
  const cut=iso(addD(TODAY,-84));
  const rec=j.runs.filter(r=>r.date>=cut).sort((a,b)=>b.km-a.km)[0];
  if(rec) h+=row('Longest, last 12 wks',fd(rec.km)+' &middot; '+fmtD(rec.date),drv('the log'),{num:1,
    note:rec.km>j.longRecent.km+0.1?('The model says '+fd(j.longRecent.km)+'. The record is longer. Correct the row in You if the record is right.'):null});
  if(p){
    const wk=planWeekIndex(),w=p.weeks[wk-1];
    if(w){ const got=j.runs.filter(r=>r.date>=w.start&&r.date<=w.end).reduce((a,r)=>a+r.km,0);
      h+=row('This week',fd(got)+' against '+fd(w.vol)+' planned',drv('the log and the plan'),{num:1}); }
  }
  const lm=(j.outreach||[]).filter(o=>o.kind==='landmark'&&!o.held);
  lm.slice(0,3).forEach(o=>h+=row('Landmark',esc(o.title),o.cites.map(esc).join(' &middot; '),{}));
  const bm=bodyMentions();
  if(bm.n) h+=row('Body notes',bm.n+' in the log',drv('the log'),{note:'Recorded, not interpreted. None of this triggers anything.'});
  return h+'</div>';
}
function secOpen(){
  const j=S.j,q=[];
  /* during intake, what the ENGINE still needs. This is the whole of what
     decides whether a plan can be built; Claude is told it and chooses the
     order, and it can never add to it or declare it satisfied. */
  if(j.intake&&j.intake.step!=='done'){
    const SRC='The engine &middot; what it keeps track of',cap=t=>t.replace(/^./,c=>c.toUpperCase());
    slotsAskable().forEach(k=>q.push([cap(SLOTS[k].label),
      (SLOTS[k].req?'Needed before a plan can be built. ':'Optional. ')+'Not given yet.',SRC]));
    slotsBlocked().forEach(k=>q.push([cap(SLOTS[k].label),
      'Waiting on '+slotBlockers(k).map(x=>SLOTS[x].label).join(' and ')+' — it cannot be checked until then.',SRC]));
  }
  if(!(j.whichDays&&j.whichDays.list.length)&&j.intake&&j.intake.step==='done') q.push(['Which days you run','Not given. The long run is placed on Sunday until you say otherwise.']);
  if(j.good&&!j.good.target) q.push(['A time','No time target in what you wrote, so none was built. Say one and I will add it.']);
  if(j.plan&&j.plan.risk) q.push(['The gap you accepted','Still open. '+fd(j.plan.risk.short)+' short of what the distance wants.']);
  const bm=bodyMentions();
  if(bm.top&&bm.top[1]>=2) q.push(['Your '+bm.top[0],'Written about '+bm.top[1]+' times in the log. Recorded, not interpreted &mdash; worth a question when you want one.']);
  if(j.plan&&!j.runs.length&&diffD(TODAY,j.start.date)>=0) q.push(['Nothing logged yet','The plan has started. The record is empty.']);
  if(j.constraints&&/\b(travel|trip|away|holiday|vacation|wedding|conference)\b/i.test(j.constraints.text))
    q.push(['Dated constraints','You mentioned something that moves. Give me the dates and I will put them in the weeks.']);
  let h='<div class="psec"><h3>Open questions<span class="ct">'+q.length+'</span></h3>';
  if(j.intake&&j.intake.step!=='done') h+='<div class="standing">This is what the engine still needs, and the whole '+
    'of it. Claude is told what is outstanding and what is waiting on something else, and chooses what to ask '+
    'next — it cannot add to this list and it cannot declare it satisfied. The plan is built the moment every '+
    'row marked <b>needed</b> is filled, and not before.</div>';
  if(!q.length) h+='<div class="empty">None open.</div>';
  q.forEach(x=>{ h+=row(x[0],x[1],x[2]||drv('the model and the record'),{}); });
  return h+'</div>';
}
/* What Claude has said is the transcript on the left, which is the better
   record because the person's own replies are in it. Landmarks that fired leave
   rows in Observations. A message the weekly ceiling held back is not part of
   anyone's record and is not shown. */
function secRev(){
  const j=S.j; let h='<div class="psec"><h3>Revisions<span class="ct">'+j.revisions.length+'</span></h3>';
  if(!j.revisions.length) h+='<div class="empty">None. Every correction you make lands here, with what it was before.</div>';
  j.revisions.forEach(r=>{
    h+='<div class="revrow">'+esc(r.label)+': <s>'+esc(r.from)+'</s> &rarr; <b style="font-weight:500;color:#e4e1d8">'+esc(r.to)+
      '</b><div class="rm">'+(r.via?('Confirmed by you from '+esc(r.via)):'Corrected by you')+' &middot; '+fmtD(r.at)+
      (r.effect?' &middot; '+esc(r.effect):'')+'</div></div>';
  });
  return h+'</div>';
}
/* ── what the conversation has proposed ───────────────────────────
   The bridge, made visible. A row, its old value, its new value, where it
   came from, and two buttons. Nothing here is in the model. */
function secProposals(){
  const ps=(S.j.proposals||[]); if(!ps.length) return '';
  const pend=ps.filter(p=>p.status==='proposed');
  let h='<div class="psec"><h3>From the conversation<span class="ct">'+
    (pend.length?(pend.length+' waiting on you'):'none waiting')+'</span></h3>';
  const shownGroup={};
  ps.slice(0,8).forEach(p=>{
    if(p.group&&!shownGroup[p.group]&&p.status==='proposed'){
      shownGroup[p.group]=1;
      const n=pend.filter(x=>x.group===p.group).length;
      if(n>1) h+='<div class="revrow" style="border-top:0"><div class="rm">'+(n===2?'Two':n)+' changes from one '+
        'message, '+fmtD(p.at)+'</div><div class="eb" style="margin-top:7px"><button class="ebtn pri" '+
        'data-prop="all:'+esc(p.group)+'">'+(n===2?'Put both in the model':'Put all '+n+' in the model')+
        '</button><button class="ebtn" data-prop="none:'+esc(p.group)+'">'+(n===2?'Leave both out':'Leave them out')+
        '</button></div></div>';
    }
    h+='<div class="revrow">'+esc(p.label)+': <s>'+esc(trunc(p.from,70))+'</s> &rarr; '+
      '<b style="font-weight:500;color:#e4e1d8">'+esc(trunc(p.to,110))+'</b>'+
      '<div class="rm">'+(p.status==='proposed'
        ? ('Read out of your own words &middot; '+fmtD(p.at)+' &middot; not in the model')
        : p.status==='applied' ? ('Put in by you &middot; '+fmtD(p.at))
        : ('Left out by you &middot; '+fmtD(p.at)+(p.why?' &middot; '+esc(p.why):'')))+'</div>'+
      (p.status==='proposed'
        ? ('<div class="eb" style="margin-top:7px"><button class="ebtn pri" data-prop="apply:'+p.id+
           '">Put it in the model</button><button class="ebtn" data-prop="drop:'+p.id+'">Leave it out</button></div>')
        : '')+'</div>';
  });
  h+='<div class="standing">Talking to Claude never writes to this model. When something you say is a commitment, '+
     'Claude names the <b>rows</b> and points at your words for each. The engine checks those words are really in '+
     'your message, reads each <b>value</b> out of them with the parsers the questions use, checks related changes '+
     'together against the validators the rows already have, and puts each here on its own &mdash; one message can '+
     'propose several. Nothing enters the model until you put it in, and then it lands in revisions with what it '+
     'was before.</div>';
  return h+'</div>';
}
function renderJourneyTab(){
  const j=S.j;
  if(!j||!j.goal) return '<div class="psec"><div class="empty">The model fills in as you answer. Nothing in it is '+
    'written by Claude on your behalf &mdash; every row shows where it came from.</div></div>';
  return secProposals()+secGoal()+secYou()+secPlan()+secWatch()+secWords()+secObs()+secOpen()+secRev();
}
