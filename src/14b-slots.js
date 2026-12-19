/* ══ the slot set ════════════════════════════════════════════════════════
   The reframe that makes model-driven elicitation safe:

     THE ENGINE owns WHAT must be known. The slots below are the whole of it
     — the facts generatePlan cannot run without, plus the rows this product
     records rather than computes. The engine knows which are filled, which
     are outstanding, which are blocked behind another, and whether the
     required set is complete. Nothing in a prompt decides any of that.

     THE MODEL owns the ORDER and the ASKING. It is told what is still
     needed, what is already known, and what is waiting on something else,
     and it decides what to ask next and how to ask it.

   Every value a reading produces still goes through the engine's validator —
   the same one the panel's correct control uses — and still lands as a row
   with its source. A figure read out of a sentence says so.

   Slot keys ARE the step names of the ordered path, so the two paths
   interoperate: a journey can fall back to the fixed sequence at any point
   and the step it lands on is a real question.
*/
function stepOfSlot(k){ return k; }

const SLOTS={
  goal:{order:1,req:1,field:'goal',kind:'goal',
    label:'your goal, in your words',
    need:'what they are setting out to do, in their own words',
    shape:'{"goal_kind":"marathon"|"half"|"ten"|"other"|null,"quote":string|null,"is_bare_yes":boolean}',
    have:()=>!!(S.j.goal&&S.j.goal.text)},

  race:{order:2,req:1,field:'raceDate',kind:'racedate',prefer:'future',
    label:'the race date',
    need:'when the race is — a date. The weeks are counted from it, so a wrong one silently makes a shorter plan',
    shape:'{"race_name":string|null,"when_phrase":string|null,"iso_date":"YYYY-MM-DD"|null}',
    have:()=>!!(S.j.race&&S.j.race.date)},

  racename:{order:3,req:1,needs:['race'],field:'raceName',kind:'name',
    label:'the name of the race',
    need:'what the race is called. If they have not picked a race yet, that settles it \u2014 set not_chosen',
    shape:'{"race_name":string|null,"not_chosen":boolean}',
    have:()=>!!(S.j.race&&S.j.race.name)},

  start:{order:4,req:1,needs:['race'],field:'startDate',kind:'startdate',
    label:'when training starts',
    need:'when training starts, or when it already started — it is checked against the race date, so it cannot '+
         'be read until the race date is known',
    shape:'{"when_phrase":string|null,"iso_date":"YYYY-MM-DD"|null,"already_started":boolean}',
    have:()=>!!(S.j.start&&S.j.start.date)},

  good:{order:5,req:1,field:'good',kind:'good',
    label:'what a good day looks like',
    need:'what a good day looks like, in their own words — recorded exactly as written and never interpreted',
    shape:'{"quote":string|null,"has_time_target":boolean,"hours":number|null,"minutes":number|null,'+
          '"qualifier":"sub"|"exact"|null}',
    have:()=>!!(S.j.good&&S.j.good.text)},

  history:{order:6,req:1,field:'history',kind:'verbatim',
    label:'what your running has been like',
    need:'what their running has been like so far, in their own words',
    shape:'{"quote":string|null}',
    have:()=>!!(S.j.history&&S.j.history.text)},

  weekly:{order:7,req:1,field:'weekly',kind:'dist',
    label:'your weekly volume now',
    need:'how far they run in a typical week right now',
    shape:'{"value":number|null,"unit":"km"|"mi"|null,"range":{"low":number,"high":number}|null,'+
          '"per":"week"|"month"|"day"|null}',
    have:()=>!!S.j.weekly},

  longrecent:{order:8,req:1,needs:['weekly'],field:'longRecent',kind:'dist',
    label:'your longest run in the last twelve weeks',
    need:'the longest single run they have done in the last twelve weeks — the first rung of the ladder. It is '+
         'checked against the weekly figure',
    shape:'{"value":number|null,"unit":"km"|"mi"|null,"range":{"low":number,"high":number}|null}',
    have:()=>!!S.j.longRecent},

  longever:{order:9,req:1,needs:['longrecent'],field:'longEver',kind:'ever',
    label:'the longest you have ever run',
    need:'the longest they have ever run. It is checked against the last-twelve-weeks figure',
    shape:'{"same_as_recent":boolean,"value":number|null,"unit":"km"|"mi"|null}',
    have:()=>!!S.j.longEver},

  days:{order:10,req:1,field:'days',kind:'count',
    label:'how many days a week you can run',
    need:'how many days a week they can run — three to six',
    shape:'{"days_per_week":number|null}',
    have:()=>!!S.j.days},

  whichdays:{order:11,req:1,needs:['days'],field:'whichDays',kind:'days',
    label:'which days you run',
    need:'which days of the week they run. The long run goes on the last of them. If their days move around '+
         'week to week, that settles it \u2014 set varies',
    shape:'{"days":["monday"|"tuesday"|"wednesday"|"thursday"|"friday"|"saturday"|"sunday"],"varies":boolean}',
    have:()=>!!S.j.whichDays},

  constraints:{order:12,req:1,field:'constraints',kind:'verbatim',
    label:'anything in the way',
    need:'anything in the way — work, travel, something they are managing — in their own words',
    shape:'{"quote":string|null}',
    have:()=>!!S.j.constraints},

  verbatim:{order:13,req:1,field:'verbatimNote',kind:'note',
    label:'anything to record word for word',
    need:'anything they want recorded exactly as they say it. They may have nothing, and that settles it',
    shape:'{"quote":string|null,"declines":boolean}',
    have:()=>!!(S.j.verbatim&&S.j.verbatim.text)}
};
const SLOT_KEYS=Object.keys(SLOTS);

/* ── intake state, defensively, so an old snapshot still loads ─────────── */
function iState(){
  const j=S.j; if(!j) return null;
  const s=j.intake||(j.intake={step:'goal',pending:null});
  if(!Array.isArray(s.settled)) s.settled=[];
  if(typeof s.idle!=='number') s.idle=0;
  if(typeof s.turns!=='number') s.turns=0;
  if(s.mode===undefined) s.mode=null;
  return s;
}
/* a slot a person has answered with "nothing" is filled, not outstanding */
function slotSettled(k){ const s=iState(); return !!s&&s.settled.indexOf(k)>=0; }
function settleSlot(k){ const s=iState(); if(s&&s.settled.indexOf(k)<0) s.settled.push(k); }
function slotHave(k){ const sp=SLOTS[k]; if(!sp||!S.j) return false; return slotSettled(k)||!!sp.have(); }
function slotsFilled(){ return SLOT_KEYS.filter(slotHave); }
function slotsOutstanding(){ return SLOT_KEYS.filter(k=>!slotHave(k)); }
/* blocked: a slot whose value cannot be CHECKED until another is known.
   Nothing can be asked before the goal, because the goal is what everything
   else is measured against. Blocked governs asking, never filling: one
   message may fill a slot and the slot behind it in the same turn. */
function slotBlockers(k){
  const sp=SLOTS[k]; if(!sp) return [];
  const needs=(k==='goal')?[]:['goal'].concat(sp.needs||[]);
  return needs.filter(n=>n!==k&&!slotHave(n));
}
function slotAskable(k){ return !slotHave(k)&&slotBlockers(k).length===0; }
function askOrder(a,b){
  const A=SLOTS[a],B=SLOTS[b];
  return ((B.req?1:0)-(A.req?1:0))||(A.order-B.order);
}
function slotsAskable(){ return slotsOutstanding().filter(slotAskable).sort(askOrder); }
function slotsBlocked(){ return slotsOutstanding().filter(k=>slotBlockers(k).length); }
function requiredOutstanding(){ return slotsOutstanding().filter(k=>SLOTS[k].req); }
/* THE engine's decision, and the only one: whether there is enough to build. */
function readyToBuild(){ return !!(S.j&&S.j.goal)&&requiredOutstanding().length===0; }

/* ── the ask the engine would make. It is the ordered path's own copy, so
     the written question and the fixed sequence never drift apart. ────── */
function askSlotPlain(k){ askStep(stepOfSlot(k)); }

/* ── never re-ask: the shapes of a question for a slot. Run over every
     generated intake reply; if it asks for something already in the model
     the generation is thrown away and the engine asks its own question.
     Narrow on purpose: these match ASKING for a fact, not SAYING one back,
     because saying one back is the confirmation this intake wants. ────── */
const SLOT_ASKRE={
  goal:/\bwhat are we doing\b[^?]*\?|\bwhat(?:'s| is| are) (?:your |the )?goal\b[^?]*\?/i,
  race:/\bwhen\b[^?]{0,50}\b(?:race|marathon|half|10k)\b[^?]*\?|\bwhat(?:'s| is) the date\b[^?]*\?|\bwhich date\b[^?]*\?|\bwhen is it\b[^?]*\?/i,
  racename:/\bwhat(?:[\u2019']s| is) it called\b[^?]*\?|\bwhat(?:[\u2019']s| is) the (?:race|name of the race)\b[^?]*\?|\bwhich race (?:is it|are you)\b[^?]*\?/i,
  start:/\bwhen\b[^?]{0,40}\b(?:training start|start training|do you start|does training|did you start)\b[^?]*\?|\bwhen does (?:it|training) (?:start|begin)\b[^?]*\?/i,
  good:/\bwhat (?:does|would) a good day\b[^?]*\?/i,
  history:/\bwhat(?:'s| has| is) (?:it|the running|your running) been like\b[^?]*\?|\bhow long have you been running\b[^?]*\?/i,
  weekly:/\bhow (?:much|many|far)\b[^?]{0,50}\b(?:a|per|each|in a typical|typical) week\b[^?]*\?|\bweekly (?:volume|mileage)\b[^?]{0,30}\?/i,
  longrecent:/\b(?:longest|furthest)\b[^?]{0,70}\b(?:twelve weeks|12 weeks|recently|lately|these days)\b[^?]*\?|\bhow (?:long|far) (?:was|is) your longest\b[^?]*\?/i,
  longever:/\b(?:longest|furthest)\b[^?]{0,40}\bever\b[^?]*\?/i,
  days:/\bhow many days\b[^?]*\?/i,
  whichdays:/\bwhich days\b[^?]*\?|\bwhat days\b[^?]*\?/i,
  constraints:/\b(?:anything|what)\b[^?]{0,40}\bin the way\b[^?]*\?|\bany (?:constraints|commitments)\b[^?]*\?/i,
  verbatim:/\banything (?:else )?you want recorded\b[^?]*\?|\banything to record\b[^?]*\?/i};
/* returns the slot whose question was asked again, or null */
function reAskedKnown(text){
  const t=String(text||''); if(t.indexOf('?')<0) return null;
  for(const k of slotsFilled()){ const re=SLOT_ASKRE[k]; if(re&&re.test(t)) return k; }
  return null;
}
/* the same patterns, read the other way: which outstanding slot the question
   actually on the screen was for. The engine chooses the target, but Claude
   writes the sentence, so what was asked is what the last reply asked — not
   what the engine intended. A row that takes a whole message word for word
   takes it only when that is the question it answers. */
function lastAsked(){
  const ms=(S.j&&S.j.msgs)||[];
  for(let i=ms.length-1;i>=0;i--){
    if(ms[i].who!=='claude') continue;
    const t=stripTags(ms[i].html);
    for(const k of SLOT_KEYS) if(!slotHave(k)&&SLOT_ASKRE[k]&&SLOT_ASKRE[k].test(t)) return k;
    return null;
  }
  return null;
}

/* ── turning one reading into values the engine believes ────────────────── */
/* their own words, verified to be their own words. The model names the span;
   the engine checks it is literally in the message before it becomes a row. */
function quoteIn(text,q){
  if(typeof q!=='string') return null;
  const norm=s=>String(s).replace(/\s+/g,' ').trim();
  const hay=norm(text),nd=norm(q);
  if(nd.length<2) return null;
  if(hay.toLowerCase().indexOf(nd.toLowerCase())<0) return null;
  return nd.slice(0,600);
}
/* a row kept in the person's own words. Three cases, and the middle one is
   the point: a span the model claims but that is not in the message is a
   mis-attribution, so it is rejected rather than quietly replaced. A row with
   no span named takes the whole message only when it is the row the engine
   just asked for — which is what the ordered path has always done. For a row
   nobody asked about, a verified span is the only way in. */
let TURN_ASIDE=false;
function takeQuote(k,f,text){
  const raw=(f&&typeof f.quote==='string')?f.quote.trim():'';
  if(raw){
    const q=quoteIn(text,raw);
    if(q) return q;
    aiReject('words put in the person\u2019s mouth \u2014 the quote is not in what they wrote');
    return null;
  }
  /* and never when the message was not an answer: a question asked instead of
     an answer must not become the answer. */
  if(TURN_ASIDE) return null;
  const s=iState();
  const asked=lastAsked()||(s&&s.step)||null;
  if(asked===k){ const w=String(text).trim().slice(0,600); return w.length>1?w:null; }
  return null;
}
/* the goal, accepted exactly as the ordered path accepts it. Shared, so the
   fixed opener and the natural path cannot diverge. 'ok' | 'bare' | 'other' */
function takeGoal(t,kindFromModel,bareFromModel){
  let kind=null;
  if(['marathon','half','ten'].indexOf(kindFromModel)>=0) kind=kindFromModel;
  else if(kindFromModel&&kindFromModel!=='other') aiReject('a goal outside the three distances this build knows');
  if(!kind) kind=marathonIntent(t);
  if(!kind){
    if(bareFromModel===true||/^(ok|okay|yes|yeah|yep|sure|fine|alright|all right|go on|let'?s do it|do it|that one)\b/i.test(t))
      return 'bare';
    return 'other';
  }
  S.j.raceKind=kind;
  S.j.goal={text:t,at:stamp(),by:'typed'};   /* the words are kept, never rewritten */
  return 'ok';
}
/* one slot, one reading -> {v,read} or {err} or null (nothing in it) */
function slotTake(k,f,text){
  const sp=SLOTS[k]; if(!sp||!f||typeof f!=='object') return null;
  const j=S.j;
  switch(sp.kind){
    case 'goal':{
      const r=takeGoal(text,f.goal_kind,f.is_bare_yes===true);
      return r==='ok'?{v:true,read:false}:{err:r};
    }
    case 'racedate':{
      const g=dateFrom(f,'future');
      if(!g) return null;
      if(g.iso<=TODAY_ISO) return {err:'that date has already gone past',read:true};
      if(diffD(g.iso,TODAY_ISO)>366*3) return {err:'that is further out than this build plans for',read:true};
      let nm=readName(f.race_name);
      if(nm&&String(text).toLowerCase().indexOf(nm.toLowerCase())<0){
        aiReject('a race name that is not in what the person wrote'); nm=null; }
      return {v:{iso:g.iso,name:nm},read:true};
    }
    case 'name':{
      if(f.not_chosen===true&&!readName(f.race_name)) return {v:null,settle:1,read:false};
      const nm=readName(f.race_name); if(!nm) return null;
      if(String(text).toLowerCase().indexOf(nm.toLowerCase())<0){
        aiReject('a race name that is not in what the person wrote'); return null; }
      return {v:nm,read:true};
    }
    case 'startdate':{
      const already=f.already_started===true;
      const g=dateFrom(f,already?'past':'any');
      if(!g) return already?{err:'they have started but did not say when',read:false,soft:1}:null;
      if(already&&g.iso>TODAY_ISO) return {err:'a start in the future for a start already behind them',read:true};
      return {v:g.iso,read:true};
    }
    case 'good':{
      const q=takeQuote('good',f,text);
      if(!q) return null;
      let tg=null,read=false;
      if(f.has_time_target===true&&okNum(f.hours)){
        const hh=Math.round(f.hours),mm=okNum(f.minutes)?Math.round(f.minutes):0;
        if(hh>=1&&hh<=12&&mm>=0&&mm<=59){
          tg={h:hh,m:mm,label:(f.qualifier==='sub'?'sub-'+hh+(mm?':'+String(mm).padStart(2,'0'):'')
                                                  :hh+':'+String(mm).padStart(2,'0'))};
          read=true;
        } else aiReject('a time target outside anything a race takes');
      }
      if(!tg) tg=parseTarget(q);
      return {v:{text:q,target:tg},read:!!tg&&read};
    }
    case 'verbatim':{
      const q=takeQuote(k,f,text); if(!q) return null;
      return {v:q,read:false};
    }
    case 'note':{
      if(f.declines===true) return {v:null,settle:1,read:false};
      const q=takeQuote(k,f,text); if(!q) return null;
      return {v:q,read:false};
    }
    case 'dist':{
      if(f.per&&f.per!=='week'&&k==='weekly')
        return {err:'that is a figure for a '+String(f.per).slice(0,12)+', not a week',read:true};
      const kk=kmFrom(f); if(!kk) return null;
      const bad=(k==='weekly')?vWeekly(kk.km):vLongRecent(kk.km);
      if(bad) return {err:bad,read:true};
      return {v:{km:kk.km,range:kk.range},read:true};
    }
    case 'ever':{
      let km=null,read=true;
      if(f.same_as_recent===true&&j.longRecent){ km=j.longRecent.km; read=false; }
      else { const kk=kmFrom(f); if(kk) km=kk.km; }
      if(km==null) return null;
      const bad=vLongEver(km); if(bad) return {err:bad,read:true};
      return {v:{km},read};
    }
    case 'count':{
      if(!okNum(f.days_per_week)) return null;
      const v=Math.round(f.days_per_week);
      if(!(v>=3&&v<=6)) return {err:'a days-a-week outside three to six',read:true};
      return {v,read:true};
    }
    case 'days':{
      if(f.varies===true&&!(Array.isArray(f.days)&&f.days.length)) return {v:[],read:false};
      if(!Array.isArray(f.days)) return null;
      const l=[]; f.days.forEach(x=>{ const i=DAYIDX[String(x).toLowerCase().trim()];
        if(i!=null&&l.indexOf(i)<0) l.push(i); });
      if(!l.length) return null;
      return {v:l.sort((a,b)=>a-b),read:true};
    }
  }
  return null;
}
/* the one place a slot's value enters the journey model during intake.
   Every value has already been through the engine's validator; the FIELDS
   check — the one the panel's correct control uses — runs here too, where
   its operands exist. */
function slotFieldCheck(k,v){
  const sp=SLOTS[k],f=sp&&sp.field&&FIELDS[sp.field];
  if(!f||!f.check) return null;
  if(k==='race'&&!(S.j.start&&S.j.start.date)) return null;
  if(k==='start'&&!(S.j.race&&S.j.race.date)) return null;
  if(k==='longrecent'&&!S.j.weekly) return null;
  if(k==='longever'&&!S.j.longRecent) return null;
  try{ return f.check(v); }catch(e){ return null; }
}
function slotPut(k,r,text){
  const j=S.j,sp=SLOTS[k],at=stamp(),by=r.read?'read':'typed';
  switch(sp.kind){
    case 'goal': return ['goal'];                       /* takeGoal already wrote it */
    case 'racedate':{
      /* no guess from leftover words here: the reading saw the whole message,
         and if it found no name the person has not given one yet. Guessing
         would fill a required row with filler and stop it being asked. */
      const name=(j.race&&j.race.name)||r.v.name||'';
      j.race={name,date:r.v.iso,at,by};
      return name?['raceDate','raceName']:['raceDate'];
    }
    case 'name':
      if(r.settle){ settleSlot('racename'); return []; }
      j.race.name=r.v; return ['raceName'];
    case 'startdate': j.start={date:r.v,at,by}; return ['startDate'];
    case 'good': j.good={text:r.v.text,at,target:r.v.target,by}; return ['good'];
    case 'verbatim':
      if(k==='history'){ j.history={text:r.v,at,by:'typed'}; return ['history']; }
      j.constraints={text:r.v,at,by:'typed'}; return ['constraints'];
    case 'note':
      if(r.settle){ settleSlot('verbatim'); return []; }
      j.verbatim={text:r.v,at,by:'typed'}; return ['verbatimNote'];
    case 'dist':
      if(k==='weekly'){ j.weekly={km:r.v.km,at,by}; return ['weekly']; }
      j.longRecent={km:r.v.km,at,by}; return ['longRecent'];
    case 'ever': j.longEver={km:r.v.km,at,by}; return ['longEver'];
    case 'count': j.days={n:r.v,at,by}; return ['days'];
    case 'days': j.whichDays={list:r.v,at,by}; return ['whichDays'];
  }
  return [];
}
/* ── multi-slot application, in dependency order ─────────────────────────
   One message can fill several slots. They are applied lowest-order first,
   so a message that gives the race date and the training start lands both:
   the dependency resolves inside the turn. Anything the engine will not
   believe is dropped and comes back as something to ask about again. */
function applyFills(fills,text){
  const out={filled:[],problems:[],flash:[],readBack:[],settled:[]};
  if(!fills||typeof fills!=='object') return out;
  const keys=Object.keys(fills).filter(k=>SLOTS[k]&&!slotHave(k)).sort((a,b)=>SLOTS[a].order-SLOTS[b].order);
  for(const k of keys){
    const r=slotTake(k,fills[k],text);
    if(!r) continue;
    if(r.err){
      if(r.read) aiReject('a reading for '+SLOTS[k].label+' the engine does not believe');
      out.problems.push({slot:k,why:r.err});
      continue;
    }
    const chk=slotFieldCheck(k,(k==='race')?r.v.iso:(k==='start')?r.v
      :(k==='weekly'||k==='longrecent')?r.v.km:(k==='longever')?r.v.km:r.v);
    if(chk){ if(r.read) aiReject('a reading for '+SLOTS[k].label+' that the row\u2019s own validator rejected');
      out.problems.push({slot:k,why:chk}); continue; }
    const flashed=slotPut(k,r,text);
    if(r.settle) out.settled.push(k);
    out.filled.push(k); out.flash=out.flash.concat(flashed);
    if(r.read) out.readBack.push(k);
  }
  /* the two orderings the ordered path got for free. A figure read before the
     one it is checked against is re-checked once that one arrives, and the
     reading that broke it is taken back out. */
  const j=S.j;
  const undo=(k,why)=>{
    const sp=SLOTS[k];
    if(k==='longrecent') j.longRecent=null; else if(k==='longever') j.longEver=null;
    else if(k==='weekly') j.weekly=null;
    out.filled=out.filled.filter(x=>x!==k);
    out.readBack=out.readBack.filter(x=>x!==k);
    out.problems.push({slot:k,why});
    aiReject('a reading for '+sp.label+' that contradicted the row it is checked against');
  };
  if(j.weekly&&j.longRecent&&j.longRecent.km>j.weekly.km+0.05){
    const why='a single run of '+fd(j.longRecent.km)+' inside a week of '+fd(j.weekly.km)+
      ' \u2014 one of those two is wrong';
    if(out.filled.indexOf('longrecent')>=0) undo('longrecent',why);
    else if(out.filled.indexOf('weekly')>=0) undo('weekly',why);
  }
  if(j.longRecent&&j.longEver&&j.longEver.km<j.longRecent.km-0.05){
    const why='a longest-ever of '+fd(j.longEver.km)+' under the '+fd(j.longRecent.km)+
      ' from the last twelve weeks';
    if(out.filled.indexOf('longever')>=0) undo('longever',why);
    else if(out.filled.indexOf('longrecent')>=0) undo('longrecent',why);
  }
  return out;
}

/* ── choosing what to ask. The model proposes; the engine disposes. ─────── */
function pickTarget(suggested){
  const askable=slotsAskable();
  if(!askable.length) return null;
  if(suggested&&askable.indexOf(suggested)>=0) return suggested;
  const req=askable.filter(k=>SLOTS[k].req);
  return (req[0]||askable[0]);
}
/* the escape hatch. Some people want the form. */
const ORDERED_RE=/\b(?:just |please |can you )?ask me (?:the )?questions?\b|\bask (?:me )?the questions\b|\bone (?:question )?at a time\b|\bgive me the (?:form|questions|list)\b|\bjust ask me\b|\bstop (?:chatting|the chat)\b|\bask them in order\b/i;
function wantsOrdered(text,flag){ return flag===true||ORDERED_RE.test(String(text)); }
function goOrdered(){
  const s=iState(); s.mode='ordered'; save();
  const k=slotsAskable()[0]||slotsOutstanding()[0];
  say('Plainly, then, one at a time.',{after:()=>{ if(k) askSlotPlain(k); else finishIntake(); }});
}
function intakeNaturalOn(){
  const s=iState();
  return !!s&&s.mode!=='ordered'&&aiLive();
}

/* ══ the natural intake turn ═════════════════════════════════════════════
   One message, at most two calls to the model, and the engine does the rest:

     1. READ — one call, against the WHOLE outstanding set at once. One
        message can fill several slots and often does.
     2. the ENGINE applies what it believes, in dependency order, decides
        what is still needed, whether anything is blocked, and whether there
        is now enough to build.
     3. WRITE — one call, told what is known, what is still needed, what is
        waiting, and the ONE slot to ask for. Its reply is guarded; a reply
        that asks for something already known is thrown away and the engine
        asks its own written question instead.

   When the engine has enough, there is no step 3: the plan is generated and
   the engine says so in its own words. The model never announces a plan.
*/
function labelOf(k){ const sp=SLOTS[k],f=sp&&sp.field&&FIELDS[sp.field]; return (f&&f.label)||sp.label; }
function valueOf(k){
  const j=S.j;
  switch(k){
    case 'goal': return j.goal?j.goal.text:null;
    case 'race': return j.race?fmtDY(j.race.date):null;
    case 'racename': return j.race?j.race.name:null;
    case 'start': return j.start?fmtDY(j.start.date):null;
    case 'good': return j.good?j.good.text:null;
    case 'history': return j.history?j.history.text:null;
    case 'weekly': return j.weekly?fd(j.weekly.km):null;
    case 'longrecent': return j.longRecent?fd(j.longRecent.km):null;
    case 'longever': return j.longEver?fd(j.longEver.km):null;
    case 'days': return j.days?(j.days.n+' a week'):null;
    case 'whichdays': return (j.whichDays&&j.whichDays.list.length)
      ?j.whichDays.list.map(i=>DOWFULL[i]).join(', '):'not fixed, so the long run goes on Sunday';
    case 'constraints': return j.constraints?j.constraints.text:null;
    case 'verbatim': return j.verbatim?j.verbatim.text:'nothing \u2014 they were asked and had none';
  }
  return null;
}
/* the engine's own acknowledgement, used when a generation is absent or
   blocked. It names every row this message put in and says which were read. */
function recordedLine(res){
  const bits=res.filled.filter(k=>k!=='goal').map(k=>{
    const v=valueOf(k),lab=labelOf(k);
    const short=String(v==null?'':v);
    return '<b>'+esc(lab)+'</b> '+esc(short.length>90?short.slice(0,89)+'\u2026':short);
  });
  let h='';
  if(res.filled.indexOf('goal')>=0)
    h+='<p>Recorded, in your words &mdash; first row in the panel. That row is what everything else gets measured '+
       'against.</p>';
  if(bits.length) h+='<p>In the model: '+bits.join(', ')+'.'+
    (res.readBack.length?' Anything I read out of your sentence says <i>as I read it</i> in the panel &mdash; '+
      'correct it there if I have it wrong.':'')+'</p>';
  res.problems.forEach(p=>{ h+='<p>'+esc(String(p.why).replace(/^[a-z]/,c=>c.toUpperCase()))+'.</p>'; });
  return h;
}
/* a reading that matters silently gets said back. The model is asked to do it
   in the flow of its reply; where it did not, the engine says it itself. */
function readBackTail(html,res){
  const j=S.j,bits=[],has=s=>String(html).indexOf(s)>=0;
  if(res.readBack.indexOf('race')>=0&&j.race&&!has(fmtD(j.race.date)))
    bits.push('the race date as '+fmtDY(j.race.date));
  if(res.readBack.indexOf('start')>=0&&j.start&&!has(fmtD(j.start.date)))
    bits.push('training starting '+fmtDY(j.start.date));
  if(!bits.length) return '';
  return '<p>I read '+bits.join(' and ')+'. Correct that row in the panel if I have it wrong.</p>';
}
async function handleIntakeNatural(text){
  const j=S.j,s=iState(),t=String(text).trim();
  const ex=await aiReadSlots(t,slotsOutstanding());
  if(!ex) return handleIntakeOrdered(text);     /* no reading: the floor takes this message */
  s.turns++;
  if(wantsOrdered(t,ex.wants_the_questions===true)) return goOrdered();
  const fills=(ex.fills&&typeof ex.fills==='object')?Object.assign({},ex.fills):{};

  /* the opener stands alone. Until the goal is in, nothing else carries
     through \u2014 the owner's wording, and the only answer it takes. */
  let goalNow=false;
  if(!slotHave('goal')){
    const r=slotTake('goal',fills.goal||{goal_kind:null,is_bare_yes:false},t);
    if(!r||r.err){
      if(r&&r.err==='bare'){
        say('Then put it in your own words &mdash; what you write is what goes in the model.'); return; }
      say('That\u2019s a real journey, and it\u2019s not one this version can walk. What\u2019s actually built here is a '+
          'first marathon &mdash; the ladder, the rules, the landmarks are all running-shaped.');
      say('Do you want to take that one instead? Say it in your own words and we\u2019ll start there. Otherwise this '+
          'is as far as I go today, and that\u2019s the prototype being small, not you answering wrongly.');
      return;
    }
    goalNow=true;
  }
  delete fills.goal;
  TURN_ASIDE=(ex.aside===true);
  const res=applyFills(fills,t);
  TURN_ASIDE=false;
  if(goalNow){ res.filled.unshift('goal'); res.flash.unshift('goal'); }

  /* said about a body: kept as written, never a predicate, never a figure */
  if(BODY_RE.test(t)&&!parseRunMessage(t)) recordNote(t);

  const gotReq=res.filled.some(k=>SLOTS[k]&&SLOTS[k].req);
  s.idle=gotReq?0:(s.idle+1);
  if(res.flash.length){ FLASH=res.flash; setTimeout(()=>{FLASH=[];},1700); }
  save(); renderAll();

  /* THE ENGINE decides there is enough. Not the model, and never before. */
  if(readyToBuild()){
    const head=recordedLine(res);
    if(head) say(head);
    return finishIntake();
  }

  const target=pickTarget(typeof ex.next==='string'?ex.next:null);
  if(!target){                                  /* nothing askable and not ready: blocked by a problem */
    const k=requiredOutstanding()[0];
    const head=recordedLine(res); if(head) say(head);
    if(k) askSlotPlain(k); else finishIntake();
    return;
  }
  s.step=target; save();

  const got=await aiIntakeTurn({text:t,target,res,aside:ex.aside===true,press:s.idle>=2,
    bodily:BODY_RE.test(t)});
  if(!got){
    const head=recordedLine(res);
    if(head) say(head,{after:()=>askSlotPlain(target)}); else askSlotPlain(target);
    return;
  }
  const tail=readBackTail(got,res);
  /* a reply that asked nothing is followed by the question, in the engine's own
     words. Intake always moves: a conversation that wanders never produces a
     plan, and a turn that ends without a question is how the wandering starts. */
  if(got.indexOf('?')<0) say(got+tail,{after:()=>askSlotPlain(target)});
  else { say(got+tail); renderAll(); }
}
