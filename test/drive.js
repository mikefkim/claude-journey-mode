require('./run.js');

/* ── a stubbed sample capability. The real emulator returns one canned
     completion; this one branches on the prompt so each path can be
     exercised separately. ─────────────────────────────────────────────── */
let NEXT={sort:null,read:null,text:null,slots:null,intake:null,throwCode:null};
let SEEN=[];
function install(){
  const fn=async function(prompt,opts){
    if(NEXT.throwCode) throw {code:NEXT.throwCode};
    const intake=/YOU ARE IN INTAKE/.test(prompt);
    SEEN.push({kind:intake?'intake':'text',opts,prompt});
    const pick=intake&&NEXT.intake!=null?NEXT.intake:NEXT.text;
    return {text:(typeof pick==='function'?pick(prompt):pick)||'...'};
  };
  fn.json=async function(prompt,opts){
    if(NEXT.throwCode) throw {code:NEXT.throwCode};
    if(/sorting step/.test(prompt)){ SEEN.push({kind:'sort',opts,prompt}); return NEXT.sort; }
    if(/STILL NEEDED/.test(prompt)){ SEEN.push({kind:'slots',opts,prompt});
      return (typeof NEXT.slots==='function'?NEXT.slots(prompt):NEXT.slots); }
    SEEN.push({kind:'read',opts,prompt}); return NEXT.read;
  };
  fn.limits=async()=>({images:false,webSearch:false});
  global.window.claude={use:async n=>n==='sample'?fn:null};
  AI_USE=null; AI.fn=null; AI.mode='idle'; AI.hold=0; AI.told=false;
  AI.blocks=0; AI.rejects=0; AI.falls=0; AI.lastBlock=null;
}
function drain(){ return new Promise(r=>setTimeout(r,30)); }
async function send(t){
  SEEN=[]; REPLAY=true; AI.budget=2; aiBoot(); await drain();
  userSaid(t);
  if(S.j.intake.step!=='done') await handleIntake(t); else await route(t);
  await drain(); REPLAY=false;
}
function lastSaid(n){
  const ms=S.j.msgs.filter(m=>m.who==='claude');
  return ms.slice(-(n||1)).map(m=>m.html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim());
}
function journeyWithPlan(){
  newJourney();
  S.j.goal={text:'run my first marathon next spring',at:TODAY_ISO,by:'typed'};
  S.j.race={name:'Some Marathon',date:iso(addD(TODAY,7*22)),at:TODAY_ISO,by:'typed'};
  S.j.start={date:iso(nextMonday()),at:TODAY_ISO,by:'typed'};
  S.j.good={text:'finishing without walking',at:TODAY_ISO,target:null,by:'typed'};
  S.j.history={text:'on and off for two years',at:TODAY_ISO,by:'typed'};
  S.j.weekly={km:30,at:TODAY_ISO,by:'typed'};
  S.j.longRecent={km:14,at:TODAY_ISO,by:'typed'};
  S.j.longEver={km:18,at:TODAY_ISO,by:'typed'};
  S.j.days={n:4,at:TODAY_ISO,by:'typed'};
  S.j.whichDays={list:[2,4,6,0],at:TODAY_ISO,by:'typed'};
  S.j.constraints={text:'work travel, cannot travel in March',at:TODAY_ISO,by:'typed'};
  S.j.intake.step='done';
  generatePlan();
}
function freshIntake(){ newJourney(); S.j.msgs=[]; }
module.exports={install,send,lastSaid,journeyWithPlan,freshIntake,drain,
  NEXT:()=>NEXT,setNext:o=>Object.assign(NEXT,o),seen:()=>SEEN};
