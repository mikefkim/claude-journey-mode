const t=require('./drive.js');
(async()=>{
  for(const mode of ['off','denied','limited','error']){
    t.install(); t.journeyWithPlan(); S.j.msgs=[];
    /* warm the capability the way a real visit does, then put it in the state
       a real failure would leave it in */
    t.setNext({sort:null,read:null,text:'warm'});
    await t.send('hello'); S.j.msgs=[];
    if(mode==='off'){ global.window.claude=undefined; AI_USE=null; AI.fn=null; AI.mode='off'; }
    else if(mode==='denied'){ aiFail({code:'not_granted'}); }
    else if(mode==='limited'){ aiFail({code:'rate_limited'}); }
    else { aiFail({code:'upstream_error'}); }
    AI.told=false;
    t.setNext({sort:{intent:'ask_running',run:null,field:null,units:null,option:null,commit:null},
      text:'THE MODEL MUST NOT BE REACHED IN THIS MODE'});
    const n0=S.j.runs.length;
    await t.send('can you recommend a good first marathon?');
    console.log('\n=== '+mode.toUpperCase()+' === mode:', AI.mode, '| state chip:', aiMode()[0]);
    console.log('[ask ]', t.lastSaid(1)[0].slice(0,250));
    await t.send('log 16k today');
    console.log('[log ] runs', n0, '->', S.j.runs.length, '|', t.lastSaid(1)[0].slice(0,100));
    await t.send('my knee hurts on the outside after long runs, what should I do?');
    console.log('[body]', t.lastSaid(1)[0].slice(0,150));
    console.log('[body note kept]', (S.j.notes||[]).length);
    aiTellOnce();
    await new Promise(r=>setTimeout(r,1400));
    const told=t.lastSaid(1)[0];
    if(/rate limited|has not been allowed/.test(told)) console.log('[told]', told.slice(0,160));
  }
})();
