/* ══ the model ══════════════════════════════════════════════════════════════════════
   Four jobs now, and the line between them and the engine has not moved.

     1. understanding — read what the person typed into fields. The model
        proposes; the engine disposes. Every field comes back through a
        validator below and is thrown away if the engine does not believe it.
     2. sorting      — put one message into one intent the engine handles,
        or into the conversation.
     3. phrasing     — take figures the ENGINE computed and write the line.
        Facts in, one sentence out.
     4. conversation — answer what was asked. Domain knowledge, advice,
        races, what a first marathon involves, why a cutback week exists.
        It is handed the journey model and a window of recent turns (in
        15c-talk), because sampling is memoryless. It cannot write to state:
        a commitment it hears becomes a PROPOSED row the engine reads out of
        the person’s own words and the person confirms.

   Nothing in this file or in 15c computes a training figure. The ladder, the
   ramps, the cutbacks, the taper, the thresholds, the unit conversion, the
   break and landmark tests and the order of the questions are all in 10-core,
   11-plan and 15-flow, and they stay there. If the model is absent, refused,
   rate limited or simply wrong, every path here returns null and the parsers
   and templates in 14-chat / 15-flow carry the product exactly as they did
   before the model was wired in.

   Every string a sample returns is untrusted. It is escaped with escT()
   before it joins any HTML, and it must pass guardGenerated() first — every
   generated string on every path, not only the narrow ones.
*/

/* ── where the model stands, and what it has been asked ──────────────────── */
const AI={mode:'idle',fn:null,hold:0,told:false,calls:0,reads:0,writes:0,
  rejects:0,blocks:0,falls:0,lastCode:null,lastBlock:null,log:[],budget:0};
const AI_MODES={
  idle:['Not started','Nothing has been asked of the model yet. It is reached for the first time when you send a message.'],
  waiting:['Starting','Asking this page whether it may use Claude.'],
  on:['Model and engine','Claude reads your answers, answers what you ask, and words the replies. Every figure is computed in code, and talk never writes to the model.'],
  off:['Engine only','This page cannot reach Claude here. The parsers and the written replies are doing the work, exactly as they did before the model was wired in — so it will not hold a conversation, and it says so rather than bluffing.'],
  denied:['Engine only','This page has not been allowed to use Claude, so nothing you type is sent to it. The parsers and the written replies are doing the work.'],
  limited:['Engine only, for now','Claude is rate limited. The page is backing off and will not retry by itself; the parsers are doing the work meanwhile.'],
  error:['Engine only, for now','The last call to Claude failed. The parsers are doing the work; the next message you send tries once more.']};
function aiMode(){ return AI_MODES[AI.mode]||AI_MODES.idle; }
/* a message gets two calls. A break or a landmark — rare, and at most about
   once a week — is allowed one closing sentence of its own. */
function aiGrant(n){ AI.budget+=n; }
function aiLive(){ return AI.mode==='on'; }
function aiDead(){ return AI.mode==='denied'; }
function aiNote(kind,detail){
  AI.log.unshift({at:TODAY_ISO,t:Date.now(),kind,detail});
  if(AI.log.length>14) AI.log.length=14;
  paintAIState();
}
function paintAIState(){
  const el=$('#aiState'); if(!el) return;
  el.hidden=(AI.mode==='idle'); el.textContent=aiMode()[0];
  el.setAttribute('title',aiMode()[1]);
  el.className='cstate'+(aiLive()?' live':'');
}

/* ── reaching the capability. Never at page load: aiBoot() is called from a
     click, and the first sample call from a message the person sends. ────── */
let AI_USE=null;
function aiBoot(){
  if(AI_USE) return AI_USE;
  /* once a call has come back denied or rate limited, that stands for the
     visit: reaching for the capability again must not paint it live. */
  if(AI.mode==='denied'||AI.mode==='limited'){ AI_USE=Promise.resolve(AI.fn||null); return AI_USE; }
  if(!(window.claude&&typeof window.claude.use==='function')){
    AI.mode='off'; aiNote('absent','window.claude.use is not here — nothing to ask');
    AI_USE=Promise.resolve(null); return AI_USE;
  }
  AI.mode='waiting'; paintAIState();
  AI_USE=Promise.resolve(window.claude.use('sample')).then(fn=>{
    if(typeof fn!=='function'){
      AI.mode='off'; aiNote('absent','claude.use("sample") resolved null'); renderAll(); return null; }
    AI.fn=fn;
    if(AI.mode==='waiting'){ AI.mode='on'; aiNote('ready','sample resolved — nothing asked of it yet'); }
    renderAll(); return fn;
  }).catch(()=>{ AI.mode='off'; aiNote('absent','claude.use("sample") threw'); renderAll(); return null; });
  return AI_USE;
}
/* use() can take a minute to resolve null. A message must not wait on it:
   past the grace period this message runs on the parsers, and the next one
   gets the model if it has arrived by then. */
async function aiFn(graceMs){
  if(aiDead()||AI.mode==='off') return null;
  if(AI.fn) return AI.fn;
  aiBoot();
  const r=await Promise.race([AI_USE,new Promise(go=>setTimeout(()=>go('wait'),graceMs||3000))]);
  if(r==='wait'){ aiNote('slow','the capability has not resolved yet — this message ran on the parsers'); return null; }
  return (typeof r==='function')?r:null;
}
function aiFail(e){
  const code=(e&&e.code)||'upstream_error';
  AI.lastCode=code; AI.falls++;
  if(code==='not_granted'||code==='sampling_disabled'||code==='not_declared'||
     code==='capability_disabled'||code==='capability_removed'){
    AI.mode='denied'; aiNote('denied',code+' — the model is off for this visit');
  } else if(code==='rate_limited'){
    AI.mode='limited'; AI.hold=Date.now()+90000;
    aiNote('limited',code+(e&&e.reason==='usage_limit'?' (your own Claude usage limit)':''));
  } else if(code==='cancelled'){ aiNote('cancelled','the call was stopped'); }
  else if(code==='timed_out'){ AI.mode='error';
    aiNote('timed out','no answer came back in time \u2014 fell back to the written reply'); }
  else { AI.mode='error'; aiNote('error',code+' — fell back to the written reply'); }
  renderAll();
}
/* the one place a sample is actually made */
const CALL_CAP=75000;
async function aiAsk(job,prompt,wantJSON,tier){
  if(AI.budget<=0){ AI.falls++; aiNote('skipped','this message has spent its two calls'); return null; }
  if(Date.now()<AI.hold){ AI.falls++; aiNote('held','still backing off after a rate limit'); return null; }
  const fn=await aiFn(job==='read'?3200:1500);
  if(!fn){ AI.falls++; return null; }
  AI.budget--; AI.calls++; if(job==='read') AI.reads++; else AI.writes++;
  const t0=Date.now();
  try{
    const opts=wantJSON?{modelTier:tier||'quick'}:{modelTier:tier||'default',cache:false};
    /* The first call of a visit waits on the person answering the consent
       prompt, and nothing promises they ever will. A message must not hang on
       that: past the cap this one runs on the written reply, the next one
       tries again, and a late answer is caught so it cannot throw unheard. */
    const call=Promise.resolve(wantJSON?fn.json(prompt,opts):fn(prompt,opts));
    call.catch(()=>{});
    let timer=null;
    const cap=new Promise((_,no)=>{ timer=setTimeout(()=>no({code:'timed_out'}),CALL_CAP); });
    let out;
    try{ out=await Promise.race([call,cap]); } finally { clearTimeout(timer); }
    if(AI.mode!=='on'&&AI.mode!=='denied') AI.mode='on';
    aiNote(job==='read'?'read':job==='talk'?'talked':'wrote',
      (job==='read'?'read a message into fields':job==='talk'?'answered in the conversation'
        :'worded a reply from the figures')+
      ' · '+((Date.now()-t0)/1000).toFixed(1)+'s');
    renderAll();
    return wantJSON?out:(out&&typeof out.text==='string'?out.text:null);
  }catch(e){ aiFail(e); return null; }
}
/* said plainly, once, when the model is not available */
function aiTellOnce(){
  if(AI.told||!S.j) return;
  if(AI.mode==='limited'){
    AI.told=true;
    say('One thing in the open: Claude is rate limited right now, so I am reading your answers with the plain '+
        'parser and replying in the written lines rather than wording them myself. None of the numbers change '+
        '&mdash; they were never the model&rsquo;s to make. The panel says which mode is running.');
  } else if(AI.mode==='denied'){
    AI.told=true;
    say('In the open: this page has not been allowed to use Claude, so nothing you type is sent to a model. '+
        'Everything still works &mdash; the reading is done by the parsers and the replies are the written ones. '+
        'The panel says so too.');
  }
}

/* ══ job 1 — understanding ═══════════════════════════════════════════════ */
const QTEXT={
  goal:'What are we doing together?',
  race:'Which race, and when is it?',
  racename:'What is it called?',
  start:'When does training start?',
  startwhen:'When did you start?',
  good:'What does a good day look like?',
  history:'What has your running been like so far?',
  constraints:'Anything in the way? Work, travel, something you are managing.',
  weekly:'How much are you running in a typical week right now?',
  longrecent:'What is the longest single run you have done in the last twelve weeks?',
  longever:'And the longest you have ever run?',
  days:'How many days a week can you run?',
  whichdays:'Which days?',
  verbatim:'Anything you want recorded exactly as you say it?'};
const SHAPES={
  goal:'{"goal_kind":"marathon"|"half"|"ten"|"other","is_bare_yes":boolean}',
  race:'{"race_name":string|null,"when_phrase":string|null,"iso_date":"YYYY-MM-DD"|null}',
  start:'{"when_phrase":string|null,"iso_date":"YYYY-MM-DD"|null,"already_started":boolean}',
  startwhen:'{"when_phrase":string|null,"iso_date":"YYYY-MM-DD"|null}',
  good:'{"has_time_target":boolean,"hours":number|null,"minutes":number|null,"qualifier":"sub"|"exact"|null}',
  weekly:'{"value":number|null,"unit":"km"|"mi"|null,"range":{"low":number,"high":number}|null,"per":"week"|"month"|"day"|null}',
  longrecent:'{"value":number|null,"unit":"km"|"mi"|null,"range":{"low":number,"high":number}|null}',
  longever:'{"same_as_recent":boolean,"value":number|null,"unit":"km"|"mi"|null}',
  days:'{"days_per_week":number|null}',
  whichdays:'{"days":["monday"|"tuesday"|"wednesday"|"thursday"|"friday"|"saturday"|"sunday"],"varies":boolean}',
  verbatim:'{"declines":boolean}'};
const READ_RULES=
  'You are the reading step of a running-training app. You do not talk to the person and you do not compute '+
  'anything. You turn one answer into fields.\n'+
  'Rules: copy what they said; never convert units, never add up, never average, never work out one date from '+
  'another; put null in anything they did not say; where a phrase says when something happens, copy their own '+
  'words into the phrase field and leave iso_date null unless they gave a calendar date outright.\n'+
  'One more field, "aside": true only when the message does not answer the question at all — they are asking you '+
  'something, or talking about something else. If any part of it answers the question, aside is false.\n';
function readPrompt(step,text){
  return READ_RULES+'Today is '+TODAY_ISO+' ('+DOWFULL[TODAY.getDay()]+').\n'+
    'They were asked: '+QTEXT[step]+'\n'+
    'They answered, between the markers:\n<<<\n'+String(text).slice(0,1200)+'\n>>>\n'+
    'Reply with only this JSON object, no other text:\n'+SHAPES[step].replace(/\}$/,',"aside":boolean}');
}
/* the engine's validators. Both paths go through these — the parsers are held
   to the same constraints as the model, and neither gets past them. */
const MAXWK=300, MAXRUN=80, MAXEVER=160;
function vWeekly(km){
  if(!(km>0)) return 'I need a number for this one.';
  if(km>MAXWK) return 'I read that as '+fd(km)+' in a week, which I do not believe. Give me the weekly number again.';
  return null;
}
function vLongRecent(km){
  if(!(km>0)) return 'A number for this one too.';
  if(km>MAXRUN) return 'I read that as a single run of '+fd(km)+', which I do not believe. What was the longest one?';
  if(S.j&&S.j.weekly&&km>S.j.weekly.km+0.05)
    return 'I read a single run of '+fd(km)+' inside a week of '+fd(S.j.weekly.km)+'. One of those two is wrong. '+
           'What is the longest single run?';
  return null;
}
function vLongEver(km){
  if(!(km>0)) return 'A number, or tell me it is the same as the last one.';
  if(km>MAXEVER) return 'I read that as '+fd(km)+', which I do not believe for a longest-ever run.';
  if(S.j&&S.j.longRecent&&km<S.j.longRecent.km-0.05)
    return 'That is shorter than the '+fd(S.j.longRecent.km)+' you just gave me for the last twelve weeks, so it '+
           'cannot be the longest you have ever run. Which is it?';
  return null;
}
function okNum(v){ return typeof v==='number'&&isFinite(v); }
/* value + unit -> kilometres. The multiplication is here, in code. */
function kmFrom(f){
  if(!f) return null;
  let v=null,ranged=false;
  if(f.range&&okNum(f.range.low)&&okNum(f.range.high)){ v=(f.range.low+f.range.high)/2; ranged=true; }
  else if(okNum(f.value)) v=f.value;
  if(v==null||!(v>0)) return null;
  const u=(f.unit==='mi'||f.unit==='km')?f.unit:UNIT();
  return {km:u==='mi'?v*MI:v,range:ranged};
}
/* a date the person gave. Their own words go through parseDateText, the same
   function the no-model path uses; a bare calendar date is accepted only once
   the engine has checked it is a real day inside a sane window. */
function dateFrom(f,prefer){
  if(!f) return null;
  const ph=typeof f.when_phrase==='string'?f.when_phrase.trim():'';
  if(ph){ const d=parseDateText(ph,prefer); if(d) return {iso:iso(d),via:'phrase'}; }
  const s=typeof f.iso_date==='string'?f.iso_date.trim():'';
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)){
    const p=s.split('-').map(Number),d=mkDate(p[0],p[1]-1,p[2]);
    if(d&&Math.abs(diffD(iso(d),TODAY_ISO))<=366*4) return {iso:iso(d),via:'date'};
  }
  return null;
}
function aiReject(why){ AI.rejects++; aiNote('rejected','the engine rejected a reading — '+why); renderAll(); }
/* the one entry point the intake uses. null = no reading; the parsers run. */
async function aiRead(step,text){
  if(!SHAPES[step]) return null;
  const got=await aiAsk('read',readPrompt(step,text),true,'quick');
  if(!got||typeof got!=='object'||Array.isArray(got)) return null;
  return got;
}
/* ── sorting. Six intents the engine acts on, one that becomes a proposed
     row, and the rest go to the conversation in 15c-talk. ─────────────── */
const CHAT_SHAPE='{"intent":"log_run"|"correct_row"|"show_plan"|"what_claude_watches"|"switch_units"|'+
  '"refusal_option"|"body_note"|"body_question"|"commit"|"ask_journey"|"ask_running"|"other",'+
  '"run":{"value":number|null,"unit":"km"|"mi"|null,"when_phrase":string|null}|null,'+
  '"field":"weekly"|"longRecent"|"longEver"|"raceDate"|"startDate"|"days"|"whichDays"|"goal"|"good"|'+
  '"constraints"|"raceKind"|null,"units":"km"|"mi"|null,"option":"later"|"shorter"|"risk"|null,'+
  '"commits":[{"field":"raceName"|"raceDate"|"raceKind"|"startDate"|"days"|"whichDays"|"constraints"|"good"|'+
  '"goal"|"weekly"|"longRecent"|"longEver","text":string}]}';
const CHAT_SET=['log_run','correct_row','show_plan','what_claude_watches','switch_units','refusal_option',
  'body_note','body_question','commit','ask_journey','ask_running','other'];
async function aiRoute(text){
  const p='You are the sorting step of a running-training app. Sort one message into exactly one intent, and copy '+
    'out the few fields that intent needs. You do not reply to the person and you compute nothing: copy numbers '+
    'and date words as written, never convert, never add up.\n'+
    'log_run: they are telling you about a run they did. correct_row: they say something already recorded is '+
    'wrong. show_plan: they want the plan or the weeks. what_claude_watches: they ask what you watch for, when '+
    'you speak, or what sets something off. switch_units: they want kilometres or miles. refusal_option: there '+
    'is no plan and they are choosing to move the race later, run a shorter distance, or go ahead with the gap.\n'+
    'body_question: they are asking what to do about something in their body. body_note: they are telling you '+
    'about their body — pain, soreness, a niggle, sleep, fatigue, how a run felt — with no question in it.\n'+
    'commit: they are DECIDING one or more things that belong in the journey model — choosing a race, giving a '+
    'date, stating a constraint, naming the days they run. Add one entry to commits for each row they decide, at '+
    'most four, each row once. In each entry\'s text copy the exact words from their message that give that '+
    'row\'s value and nothing else: for "Eugene on 25 April", raceName "Eugene" and raceDate "25 April". Only from '+
    'what THEY said: never from anything you said, and never a date or a name you supplied. If they are only '+
    'asking or weighing it up, it is not a commit, and commits is [].\n'+
    'ask_journey: they are asking about their own journey, plan, rows or numbers. ask_running: they are asking '+
    'about running, races, training, or want a recommendation. other: anything else.\n'+
    'Today is '+TODAY_ISO+'.\nThe message, between the markers:\n<<<\n'+String(text).slice(0,1200)+'\n>>>\n'+
    'Reply with only this JSON object, no other text:\n'+CHAT_SHAPE;
  const got=await aiAsk('read',p,true,'quick');
  if(!got||typeof got!=='object'||Array.isArray(got)) return null;
  if(CHAT_SET.indexOf(got.intent)<0){ aiReject('an intent outside the set it was given'); return null; }
  return got;
}

/* ══ job 2 — phrasing ════════════════════════════════════════════════════ */
const WRITE_RULES=
  'You write one short reply for Claude inside a running-training app, to a person training for a race.\n'+
  'You are given FACTS the app computed. Use only those. Never state a number, distance, date, pace or time that '+
  'is not written in the FACTS, and never work one out.\n'+
  'Never give advice, a recommendation, a suggestion, a diagnosis or an opinion about their body, their training '+
  'or their health. Never praise, encourage, congratulate or cheer; no streaks, scores, badges or levels; nothing '+
  'about showing up or keeping it up.\n'+
  'Where the FACTS mention something they said about their body, you may say it is recorded as written and not '+
  'interpreted. Never read anything into it.\n'+
  'Warm, plain, direct, second person. No markdown, no lists, no headings, no emoji, no quotation marks around '+
  'the whole reply. Reply with the sentences only.\n';
function writePrompt(ask,facts,maxS){
  const n=maxS||2;
  return WRITE_RULES+'At most '+n+' sentence'+(n>1?'s':'')+'.\n\nFACTS:\n'+
    JSON.stringify(facts).slice(0,3000)+'\n\nWhat to say: '+ask+'\n';
}
/* ── the guards, run over generated text before it is displayed ─────────── */
/* The guard is load-bearing now: open conversation is a far wider surface
   than templated copy was. Every pattern that was here is still here. Running
   advice is allowed in conversation and in intake, so directive phrasing, the
   recommendation verbs and training-load words hold only on the narrow path —
   the engine's own phrasing and anything bodily, where advice has no business.
   The medical line holds on every path: clinical words, treatment words, and
   any training-load instruction attached to a word about how the body feels.
   ALWAYS: every generated string, every path.  NARROW: the phrasing path,
   the bodily path, and anything that trips BODY_RE. */
const GUARDS=[
  ['clinical',/\b(injur(y|ed|ies)|strains?|strained|sprain|tears?|torn|tendi?nitis|fasciitis|shin splints?|stress fracture|overtrain\w*|overuse|dehydrat\w*|syndrome|diagnos\w*|symptoms?|inflamed|inflammation|physio\w*|doctor|clinician|medical)\b/i],
  ['telling them what to do',/\b(you should|you ought|you must|you need to|make sure|be sure to)\b/i,'narrow'],
  ['advice',/\b(i (recommend|suggest|advise)|try to|aim for|consider \w+ing|my advice|if i were you)\b/i,'narrow'],
  /* the body line, on every path: treatment words, and any training-load
     instruction within reach of a word about how the body feels. "A cutback
     week is easier on purpose" is running advice; "if it aches, take a few
     days off" is a medical instruction, whatever the path. */
  ['the body as a predicate',/\b(ice it|stretch it|foam roll\w*|push through|listen to your body)\b|\b(pain\w*|hurts?|hurting|sore\w*|aches?|aching|niggl\w*|twinge\w*|stiff\w*|swollen|swelling)\b[^.?!]{0,80}\b(rest|days? off|take (a|the) day|back off|ease off|take it easy|stop running|cut back|skip)\b|\b(rest|days? off|take (a|the) day|back off|ease off|take it easy|stop running|cut back|skip)\b[^.?!]{0,80}\b(pain\w*|hurts?|hurting|sore\w*|aches?|aching|niggl\w*|twinge\w*|stiff\w*|swollen|swelling)\b/i],
  /* training-load words with no body word nearby are ordinary running advice
     on the open paths, and stay out of engine phrasing and bodily replies */
  ['training load as an instruction',/\b(rest days?|take (a|the) day|days? off|back off|ease off|take it easy)\b/i,'narrow'],
  ['shaming',/\b(you failed|failure|lazy|excuses?|disappoint\w*|slack\w*|slipping|fell behind|behind schedule|you only (ran|did|managed)|not good enough|should have|shouldn.t have)\b/i],
  ['a tally as a cause',/\b(missed|skipped|cut short)\b[^.]{0,60}\b(so|because|means?|that is why|that.s why|explains?|which is why)\b|\b(so|because|means?|that is why|that.s why|which is why)\b[^.]{0,60}\b(you missed|you skipped|missed runs?|missed weeks?)\b/i],
  ['engagement mechanics',/\b(streaks?|badges?|scores?|level(l?ed)? up|points?|leaderboard|milestones?|keep it up|keep going|well done|great (job|work)|nice (job|work|going)|good (job|work)|proud of you|amazing|awesome|crushing it|smash(ed|ing)|you.re doing (great|well)|congrat\w*|celebrate)\b/i],
  ['praise for showing up',/\b(showing up|turning up|consistency|consistent effort|dedication|commitment|discipline|hard work)\b/i],
  ['a promise it cannot keep',/\b(i.ll (remind|check in|message you|text|email)|i will (remind|check in|message you)|every (day|morning)|notification)\b/i],
  /* INTAKE: deciding there is enough to build is arithmetic, and it is the
     engine's. A generation that announces a plan never reaches the person. */
  ['a plan the engine has not built',/\b(your plan is (ready|built|done|here)|here(?:.s| is) (your|the) plan|i(?:.ve| have)? ?(?:just )?(?:built|made|drawn up|put together|generated|created) (?:you )?(?:a|your|the) (?:plan|schedule)|i(?:.ll| will| am going to)? ?(?:now )?(?:build|generate|put together|draw up) (?:you )?(?:a|your|the) (?:plan|schedule)|i(?:.m| am) (?:building|generating|putting together) )/i,'intake']];
function numTokens(s){ return String(s).match(/\d+(?:[.,]\d+)?/g)||[]; }
function allowedNums(facts){
  const out=new Set();
  (function walk(v){
    if(v==null) return;
    if(typeof v==='number'||typeof v==='string'){ numTokens(v).forEach(n=>out.add(n)); return; }
    if(Array.isArray(v)) return v.forEach(walk);
    if(typeof v==='object') return Object.keys(v).forEach(k=>{ numTokens(k).forEach(n=>out.add(n)); walk(v[k]); });
  })(facts);
  return out;
}
const SPELLED={three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,
  fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50};
/* a figure the engine did not compute never reaches the person */
function inventedFigure(text,facts){
  const ok=allowedNums(facts);
  const bare=n=>String(n).replace(/[.,]0+$/,'');
  const okBare=new Set(); ok.forEach(a=>okBare.add(bare(a)));
  for(const n of numTokens(text)) if(!ok.has(n)&&!okBare.has(bare(n))) return n;
  const low=text.toLowerCase();
  for(const w in SPELLED)
    if(new RegExp('\\b'+w+'\\b').test(low)&&!okBare.has(String(SPELLED[w]))) return w;
  return null;
}
function guardGenerated(text,facts,o){
  o=o||{};
  const prof=o.profile||'narrow';
  const narrow=prof==='narrow';
  const t=String(text||'').trim();
  if(!t) return {block:'nothing came back'};
  if(t.length>(o.maxLen||620)) return {block:'too long for one reply'};
  if((t.match(/\n/g)||[]).length>(o.maxLines!=null?o.maxLines:2)) return {block:'not one reply'};
  if(/<[a-z!\/]/i.test(t)) return {block:'markup in a generated reply'};
  for(const g of GUARDS){
    if(g[2]==='narrow'&&!narrow) continue;
    if(g[2]==='intake'&&prof!=='intake') continue;
    if(g[1].test(t)) return {block:g[0]};
  }
  /* never re-ask. Not a request to the model: a check on what came back,
     against the rows that are actually in the journey model. A generation
     that asks again for something already recorded is thrown away, and the
     engine asks its own written question instead. */
  if(prof==='intake'){
    const k=reAskedKnown(t);
    if(k) return {block:'a question for something already in the model ('+k+')'};
  }
  const n=inventedFigure(t,facts);
  if(n) return {block:'a figure the engine did not compute ('+n+')'};
  const clean=o.keepLines?t.replace(/[ \t]+/g,' ').replace(/\n{2,}/g,'\n')
                         :t.replace(/\s*\n+\s*/g,' ').replace(/\s+/g,' ');
  return {text:clean};
}
function escT(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
/* facts -> one sentence, or null. Guarded, escaped, never markup. */
async function aiWrite(ask,facts,maxS){
  const raw=await aiAsk('write',writePrompt(ask,facts,maxS),false,'default');
  if(raw==null) return null;
  const g=guardGenerated(raw,facts);
  if(g.block){
    AI.blocks++; AI.lastBlock=g.block;
    aiNote('blocked','a generation was blocked — '+g.block+'; used the written reply');
    renderAll(); return null;
  }
  return '<p>'+escT(g.text)+'</p>';
}
/* say the model's sentence, or the written one. The engine's HTML is appended
   either way, so every figure sits in the template whichever mode is running. */
async function sayW(ask,facts,fallbackHTML,opts,tailHTML,maxS){
  const got=await aiWrite(ask,facts,maxS);
  say((got||fallbackHTML)+(tailHTML||''),opts);
}
function fRow(label,value,source){ return {row:label,value:value,source:source||'computed by the engine'}; }

/* ══ what the panel says about all this ═════════════════════════════════
   Not a section of the journey model — the journey model is what you told
   Claude. This is a strip under the panel saying how it is being read. */
function renderAIStrip(){
  const el=$('#aiStrip'); if(!el) return;
  const m=aiMode(),open=!!(S.ui&&S.ui.aiOpen);
  let h='<button class="ahead" data-aitoggle aria-expanded="'+open+'">'+
    '<span class="adot'+(aiLive()?' on':'')+'"></span><span>'+esc(m[0])+'</span><span class="asp"></span>'+
    '<span>'+(open?'hide':'how this is read')+'</span></button>';
  if(open){
    const r=(k,v)=>'<div class="ar"><div class="ak">'+k+'</div><div class="av">'+v+'</div></div>';
    h+='<div class="abody">';
    h+=r('Mode',esc(m[1]));
    h+=r('What the engine keeps','The slots. Which facts must be known before a plan can be built, which of them '+
      'are filled, which are still outstanding, and which cannot even be checked until another one is known. '+
      'Claude is told what is still needed and decides what to ask next and how to ask it; it never decides '+
      'whether there is enough. A reply that asks again for something already in this panel is thrown away and '+
      'the written question is asked instead.');
    h+=r('Claude is asked for','Four things. Reading what you typed into the fields a question needs; sorting '+
      'a message into the actions the engine already handles; wording a reply out of figures the engine has '+
      'already computed; and the conversation itself — answering what you asked, about running, about races, '+
      'about this journey. It is given the rows in this panel and the last few turns on every conversational '+
      'call, because a sample has no memory of its own. During intake the reading runs against everything still '+
      'outstanding at once, so one sentence can fill four rows.');
    h+=r('Never asked for','A number. The ladder, the ramps, the cutbacks, the taper, the thresholds, the '+
      'kilometre&ndash;mile conversion, whether there is enough to build and when a plan refuses are all computed in '+
      'code. A sentence that comes back carrying a figure the engine did not compute is thrown away and the '+
      'written line is used instead.');
    h+=r('Never allowed to do','Write to this model. Talk is talk. When something you say is a commitment — a '+
      'race, a date, a constraint — Claude names the <i>row</i> and nothing else; the engine reads the '+
      '<i>value</i> out of your own words with the parsers the questions use, checks it with the validator that '+
      'row already has, and files it as a proposal you confirm. Until you do, nothing has changed.');
    h+=r('Calls','<b>'+AI.calls+'</b> this visit &middot; '+AI.reads+' reading or sorting, '+AI.writes+' wording '+
      'or talking. Two at most for each message you send &mdash; one to sort it, one to answer it &mdash; and one '+
      'more for the closing sentence after a landmark. A redraw never asks again.');
    h+=r('Readings rejected','<b>'+AI.rejects+'</b> &middot; '+(AI.rejects?'each re-asked in prose; none reached a row.'
      :'the engine has thrown nothing out yet.'));
    h+=r('Generations blocked','<b>'+AI.blocks+'</b> &middot; '+(AI.lastBlock?('last was '+esc(AI.lastBlock)+'.')
      :'nothing has tripped a guard yet.'));
    h+=r('Fell back','<b>'+AI.falls+'</b> times to the written reply.');
    {const ps=(S.j&&S.j.proposals)||[],pend=ps.filter(x=>x.status==='proposed').length;
     h+=r('Proposed rows','<b>'+ps.length+'</b> from the conversation &middot; '+
       (ps.length?(pend+' waiting on you, '+ps.filter(x=>x.status==='applied').length+' put in, '+
         ps.filter(x=>x.status==='declined').length+' left out.'):'none yet.'));}
    if(AI.log.length) h+=r('Last calls',AI.log.slice(0,4).map(l=>esc(l.kind)+' &middot; '+esc(l.detail)).join('<br>'));
    h+=r('Not the model&rsquo;s','A break in the plan and a landmark are decided and written in code, with their '+
      'citations. Claude never decides that one has happened, and nothing you say about your body is ever a '+
      'predicate — it is recorded as written, responded to, and never interpreted.');
    h+='</div>';
  }
  el.innerHTML=h;
}

/* ══ job 1b — understanding, against the whole outstanding set ════════════
   The engine keeps the slots (14b-slots). This call is told what is already
   known, what is still needed, and the shape of each; it reads ONE message
   against ALL of it at once, so a sentence carrying four facts lands four
   rows. Every value still comes back through the engine's validators and the
   row's own FIELDS check before it reaches the model. */
const READ_SLOTS_RULES=
  'You are the reading step of a running-training app. You do not talk to the person and you compute nothing. '+
  'You turn one message into fields.\n'+
  'ALREADY KNOWN is what the app has been told. Never put any of it in "fills" and never contradict it.\n'+
  'STILL NEEDED is what the app does not have. Read the message against ALL of it at once: one message often '+
  'fills several, and every one it fills should come back in the same reply.\n'+
  'Put a key in "fills" only for something this message actually says. Leave out anything they did not say. Do '+
  'not guess, do not infer one number from another, do not work out one date from another, and never convert '+
  'units \u2014 copy the number and the unit as written.\n'+
  'Where a field says when something happens, copy their own words into the phrase field and leave iso_date null '+
  'unless they gave a calendar date outright.\n'+
  'Where a field is called "quote", copy the exact words from their message that belong in that row \u2014 a literal '+
  'substring of what they wrote, nothing added and nothing paraphrased. If no part of the message belongs there, '+
  'null. A message may have one span for one row and a different span for another.\n'+
  '"aside": true when the message asks you something or is about something else. It can be true at the same time '+
  'as fills: set it true and still fill what the message filled.\n'+
  '"wants_the_questions": true only when they are asking to be asked the questions plainly, one at a time, '+
  'instead of talking it through.\n'+
  '"next": which key from STILL NEEDED the conversation most naturally goes to next, or null.\n';
function readSlotsPrompt(text,outstanding){
  const known=slotsFilled().map(k=>'  '+k+' \u2014 '+labelOf(k)+': '+String(valueOf(k)).slice(0,160));
  const need=outstanding.map(k=>'  "'+k+'" \u2014 '+SLOTS[k].need+
    (slotBlockers(k).length?(' (the app cannot check this until it knows: '+slotBlockers(k).join(', ')+
      ' \u2014 read it anyway if they said it)'):'')+'\n     shape: '+SLOTS[k].shape);
  const shapes=outstanding.map(k=>'"'+k+'":'+SLOTS[k].shape).join(',');
  return READ_SLOTS_RULES+
    'Today is '+TODAY_ISO+' ('+DOWFULL[TODAY.getDay()]+').\n'+
    (known.length?('\nALREADY KNOWN:\n'+known.join('\n')+'\n'):'\nALREADY KNOWN: nothing yet.\n')+
    '\nSTILL NEEDED:\n'+need.join('\n')+'\n'+
    '\nThe message, between the markers:\n<<<\n'+String(text).slice(0,1200)+'\n>>>\n'+
    '\nReply with only this JSON object, no other text. Every key of "fills" is optional \u2014 leave out every one '+
    'the message does not answer:\n'+
    '{"fills":{'+shapes+'},"aside":boolean,"wants_the_questions":boolean,"next":'+
    outstanding.map(k=>'"'+k+'"').join('|')+'|null}';
}
async function aiReadSlots(text,outstanding){
  if(!outstanding||!outstanding.length) return null;
  const got=await aiAsk('read',readSlotsPrompt(text,outstanding),true,'quick');
  if(!got||typeof got!=='object'||Array.isArray(got)) return null;
  if(got.fills&&typeof got.fills==='object'&&!Array.isArray(got.fills)){
    Object.keys(got.fills).forEach(k=>{
      if(!SLOTS[k]){ aiReject('a slot outside the set the engine keeps'); delete got.fills[k]; }
      else if(outstanding.indexOf(k)<0){ aiReject('a reading for a row that is already in the model'); delete got.fills[k]; }
    });
  } else got.fills={};
  if(got.next&&!SLOTS[got.next]){ aiReject('a next question outside the slot set'); got.next=null; }
  return got;
}

/* ══ job 4b — the intake turn ════════════════════════════════════════════
   Claude writes the turn: it answers whatever was actually asked, says back
   anything it read, and asks for the ONE slot the engine chose. It is never
   told that a plan might be built, because deciding that is arithmetic. */
const INTAKE_RULES=
 '\nYOU ARE IN INTAKE. The app is still gathering what it needs, and nothing has been built.\n'+
 'THE APP DECIDES when it has enough, not you. Never say a plan is built, ready, coming or being made, and never '+
 'describe weeks, a ladder, a peak or a taper as though one existed. When the app has enough it builds the plan '+
 'itself and says so under your reply, in its own words.\n'+
 'ALREADY RECORDED, in the JOURNEY block, is everything you have been told. NEVER ask for any of it again. If '+
 'they told you something ten turns ago it is in there and it is answered. Asking twice for the same fact is the '+
 'one thing that makes this feel broken.\n'+
 'ASK FOR is the one thing to ask for in this reply. Ask for that and nothing else. Never ask for two things at '+
 'once, and never ask for anything under WAITING ON SOMETHING ELSE.\n'+
 'JUST RECORDED is what this message put into the model. Anything marked as read out of their sentence is a '+
 'reading and can be wrong, so say back what you understood inside your own sentence, naturally, where they can '+
 'catch it. Do not set it out as a list and do not ask them to confirm it formally.\n'+
 'COULD NOT USE, if it is there, is something the engine would not believe. Say plainly what you could not use '+
 'and ask for it again. Do not guess at what they meant.\n'+
 'Answer anything they actually asked, briefly \u2014 running advice included \u2014 then ask for the one thing. At '+
 'most four sentences.\n';
function intakeFacts(ctx){
  const f=journeyBrief();
  f.just_recorded=ctx.res.filled.map(k=>({row:labelOf(k),value:valueOf(k),
    how:ctx.res.readBack.indexOf(k)>=0
      ?'read out of their sentence \u2014 say it back inside your reply so they can catch it'
      :'as they wrote it'}));
  if(!f.just_recorded.length) f.just_recorded='nothing \u2014 this message added no row';
  if(ctx.res.problems.length) f.could_not_use=ctx.res.problems.map(p=>({row:labelOf(p.slot),why:p.why}));
  f.ask_for={what:SLOTS[ctx.target].need,the_apps_own_wording:QTEXT[ctx.target]||null};
  if(ctx.press) f.ask_plainly='several turns have passed without this being answered \u2014 ask for it plainly, in '+
    'one short question, and keep everything else to a sentence';
  if(ctx.bodily) f.they_wrote_about_their_body='recorded as written, never interpreted, never a trigger \u2014 you '+
    'may say that and nothing more about it';
  return f;
}
function intakePrompt(ctx,facts){
  const turns=recentTurns(8);
  const blocked=slotsBlocked();
  return TALK_RULES+INTAKE_RULES+
    '\nJOURNEY \u2014 what the app has recorded, what it still needs, and the only numbers you may use:\n'+
    JSON.stringify(facts).slice(0,3800)+
    (blocked.length?('\n\nWAITING ON SOMETHING ELSE, so do not ask for it: '+
      blocked.map(k=>SLOTS[k].label+' (waiting on '+slotBlockers(k).map(b=>SLOTS[b].label).join(' and ')+')')
        .join('; ')):'')+
    (turns.length?('\n\nRECENT TURNS, oldest first:\n'+turns.join('\n')):'')+
    '\n\nTHE PERSON HAS JUST SAID:\n<<<\n'+String(ctx.text).slice(0,1200)+'\n>>>\n\n'+
    'Reply to them, and ask for the one thing under ASK FOR.\n';
}
async function aiIntakeTurn(ctx){
  const facts=intakeFacts(ctx);
  const raw=await aiAsk('talk',intakePrompt(ctx,facts),false,'default');
  if(raw==null) return null;
  const g=guardGenerated(raw,facts,{profile:ctx.bodily?'narrow':'intake',maxLen:980,maxLines:5,keepLines:true});
  if(g.block){
    AI.blocks++; AI.lastBlock=g.block;
    aiNote('blocked','an intake turn was blocked \u2014 '+g.block+'; the engine asked its own question');
    renderAll(); return null;
  }
  return paras(g.text);
}
