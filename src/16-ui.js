/* ══ wiring ═════════════════════════════════════════════════════════════ */
function setScreen(n){ S.ui.screen=n; applyUI(); save(); }
function openJourney(){
  S.ui.tabOpen=true;
  S.ui.screen=(S.j&&S.j.goal)?'chat':'landing';
  applyUI(); save();
  if(S.ui.screen==='chat'){ REPLAY=true; renderStream(); REPLAY=false; renderAll(); }
}
function closeJourneyTab(){ S.ui.tabOpen=false; S.ui.screen='home'; applyUI(); save(); }
function setPTab(n){ S.ui.ptab=n; S.ui.panelOpen=true; applyUI(); renderAll(); save(); }
function setUnits(u){ S.ui.units=u; applyUI(); renderAll(); save(); }
function applyUI(){
  $$('.screen').forEach(s=>s.classList.toggle('on',s.id==='screen-'+S.ui.screen));
  $('#side').hidden=(S.ui.screen==='landing');
  $('#side').classList.toggle('hidechat',S.ui.screen==='chat');
  const jt=$('[data-tab="journey"]'); jt.hidden=!S.ui.tabOpen;
  $$('#tabstrip .tab').forEach(t=>t.setAttribute('aria-selected',String(t.dataset.tab===(S.ui.screen==='home'?'home':'journey'))));
  $('#journeyTabName').textContent=(S.j&&S.j.race&&S.j.race.name)?('Claude Journey — '+S.j.race.name):'Claude Journey';
  $('#panel').hidden=!S.ui.panelOpen;
  $('#panelToggle').setAttribute('aria-pressed',String(S.ui.panelOpen));
  $$('.ptab').forEach(t=>t.setAttribute('aria-selected',String(t.dataset.ptab===S.ui.ptab)));
  $$('#unitsToggle button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.unit===S.ui.units)));
  paintMarks();
}
let SENDING=false;
function renderAll(){
  paintAIState(); renderAIStrip();
  const pb=$('#panelBody');
  if(pb){
    pb.innerHTML=S.ui.ptab==='plan'?renderPlanTab():S.ui.ptab==='log'?renderLogTab():renderJourneyTab();
  }
  const j=S.j;
  const st=$('#chatState'),cue=$('#chatCue'),ti=$('#chatTitle');
  if(j){
    ti.textContent=(j.race&&j.race.name)?j.race.name:'Claude Journey';
    if(j.plan){ const w=planWeekIndex(); st.hidden=false; st.textContent=w<1?('Starts '+fmtD(j.plan.weeks[0].start)):(w>j.plan.N?'After the race':'Week '+w+' of '+j.plan.N); }
    else if(j.refusal){ st.hidden=false; st.textContent='No plan'; }
    else { st.hidden=false; st.textContent='Intake'; }
    if(j.intake.step!=='done') cue.textContent=(j.intake.mode==='ordered'||!aiLive())
      ?('Question '+(QNUM[j.intake.step]||1)+' of 7')
      :(function(){ const n=requiredOutstanding().length;
          return n?(n+' thing'+(n>1?'s':'')+' still needed before a plan can be built'):'Building.'; })();
    else cue.textContent='Log a run in a sentence, correct a row in the panel, or ask for the plan.';
  }
  $('#panelToggle').setAttribute('aria-pressed',String(S.ui.panelOpen));
}
/* one message, at most two calls to the model, and the engine does the rest */
async function sendChat(text){
  const t=String(text||'').trim(); if(!t||!S.j||SENDING) return;
  SENDING=true; aiBoot(); AI.budget=2;
  userSaid(t); setPending(true); renderAll();
  try{
    if(S.j.intake.step!=='done') await handleIntake(t); else await route(t);
  }catch(e){
    console.error(e);
    say('Something went wrong on my side of that, and I would rather say so than guess at what you meant. '+
        'Say it again?');
  }
  setPending(false); SENDING=false; aiTellOnce(); renderAll();
}
/* colour menu — the row's ··· , as the real app does it */
let MENU=null;
function closeMenu(){ if(MENU){ MENU.remove(); MENU=null; } $('#pinJourney').classList.remove('menuopen'); }
function openMenu(x,y){
  closeMenu();
  const m=document.createElement('div'); m.className='menu';
  m.innerHTML='<button class="mi" data-mi="open"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16L16 8M9.5 8H16v6.5"/></svg> Open Claude Journey</button>'+
    '<button class="mi" data-mi="new"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg> Start a new journey</button>'+
    '<div class="msep"></div><div class="mcap">Icon and color</div>'+
    '<div class="swatches">'+PALETTE.map(p=>'<button class="sw" data-color="'+p.k+'" title="'+p.name+'" aria-pressed="'+
      (p.k===S.ui.color?'true':'false')+'"><i style="background:'+p.hex+'"></i></button>').join('')+'</div>';
  document.body.appendChild(m);
  const r=m.getBoundingClientRect();
  m.style.left=Math.min(x,innerWidth-r.width-10)+'px';
  m.style.top=Math.min(y,innerHeight-r.height-10)+'px';
  MENU=m; $('#pinJourney').classList.add('menuopen');
}
function wire(){
  $('#openJourneyRow').addEventListener('click',openJourney);
  $('#journeyDots').addEventListener('click',e=>{ e.stopPropagation();
    const r=e.currentTarget.getBoundingClientRect(); openMenu(r.right+6,r.top-4); });
  $('#pinJourney').addEventListener('contextmenu',e=>{ e.preventDefault(); openMenu(e.clientX,e.clientY); });
  document.addEventListener('click',e=>{
    if(MENU&&!MENU.contains(e.target)) return closeMenu();
    if(!MENU) return;
    const sw=e.target.closest('[data-color]');
    if(sw){ S.ui.color=sw.dataset.color; save(); paintMarks();
      MENU.querySelectorAll('.sw').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===S.ui.color))); return; }
    const mi=e.target.closest('[data-mi]');
    if(mi){ const k=mi.dataset.mi; closeMenu();
      if(k==='open') openJourney();
      if(k==='new'){ S.ui.tabOpen=true; S.ui.screen='landing'; S.j=null; save(); applyUI(); renderAll(); }
    }
  });
  $$('#tabstrip .tab').forEach(t=>t.addEventListener('click',e=>{
    if(e.target.closest('[data-closetab]')){ closeJourneyTab(); return; }
    if(t.dataset.tab==='home') setScreen('home'); else openJourney();
  }));
  $('#startJourneyBtn').addEventListener('click',()=>{
    aiBoot();                      /* a person's click, never page load */
    S.ui.screen='chat'; applyUI();
    if(!S.j||!S.j.goal){ startIntake(); } else { REPLAY=true; renderStream(); REPLAY=false; renderAll(); }
    save();
  });
  $('#learnMoreBtn').addEventListener('click',e=>{
    const p=$('#learnPanel'); p.classList.toggle('on');
    e.currentTarget.textContent=p.classList.contains('on')?'Less':'Learn more';
  });
  $('#panelToggle').addEventListener('click',()=>{ S.ui.panelOpen=!S.ui.panelOpen; applyUI(); save(); });
  $$('.ptab').forEach(t=>t.addEventListener('click',()=>setPTab(t.dataset.ptab)));
  $$('#unitsToggle button').forEach(b=>b.addEventListener('click',()=>setUnits(b.dataset.unit)));
  const ta=$('#chatInput');
  const grow=()=>{ ta.style.height='auto'; ta.style.height=Math.min(170,ta.scrollHeight)+'px'; };
  ta.addEventListener('input',grow);
  ta.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); const v=ta.value; ta.value=''; grow(); sendChat(v); } });
  $('#chatSend').addEventListener('click',()=>{ const v=ta.value; ta.value=''; grow(); sendChat(v); });
  /* chips */
  $('#streamin').addEventListener('click',e=>{
    const b=e.target.closest('[data-chip]'); if(!b) return;
    const grp=b.closest('[data-chipgroup]'); const idx=+grp.dataset.chipgroup;
    const c=S.j.msgs[idx].chips[+b.dataset.chip];
    if(c.act==='day'){ b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')==='true'?'false':'true'); return; }
    if(c.act==='daysdone'){
      const got=[...grp.querySelectorAll('[data-multi][aria-pressed="true"]')].map(x=>+x.dataset.multi);
      if(!got.length){ sendChat('they move around'); return; }
      sendChat(got.map(i=>DOWFULL[i]).join(', ')); return; }
    if(c.act==='answer'){ sendChat(c.val); return; }
    if(c.act==='opt'){ takeRefusalOption(c.val); return; }
    if(c.act==='openplan'){ setPTab('plan'); return; }
    if(c.act==='units'){ setUnits(S.ui.units==='km'?'mi':'km'); return; }
    if(c.act==='propapply'){ applyProposal(c.val); return; }
    if(c.act==='propall'){ applyGroup(c.val); return; }
    if(c.act==='propnone'){ dropGroup(c.val); return; }
    if(c.act==='propdrop'){ dropProposal(c.val); return; }
    if(c.act==='rebuild'){ rebuildFromRecord(); return; }
    if(c.act==='leaveit'){ userSaid('Leave it — it was one run.');
      S.j.outreach.unshift({at:TODAY_ISO,kind:'break',title:'You left the ladder where it is',
        cites:['You · '+fmtD(TODAY_ISO)],held:false}); save();
      say('Left alone. The week stands in the record as it happened, the ladder is unchanged, and the decision is in '+
          'revisions. If the next long run comes in under too, that is two, and I will say so.'); renderAll(); return; }
    if(c.act==='pbupdate'){
      const from=fd(S.j.longEver.km); S.j.longEver.km=parseFloat(c.val); S.j.longEver.at=TODAY_ISO;
      S.j.revisions.unshift({at:TODAY_ISO,field:'longEver',label:'Longest ever',from,to:fd(S.j.longEver.km),
        effect:'Taken from the record.'});
      userSaid('Update longest ever.'); save(); renderAll();
      say('Updated. The model and the record agree again, and the old value is in revisions.'); return; }
  });
  /* panel: correct controls, editors, refusal options */
  $('#aiStrip').addEventListener('click',e=>{
    if(e.target.closest('[data-aitoggle]')){ S.ui.aiOpen=!S.ui.aiOpen; save(); renderAIStrip(); }
  });
  $('#panelBody').addEventListener('mousemove',plotHover);
  $('#panelBody').addEventListener('mouseleave',()=>{
    const tip=$('#panelBody [data-plottip]'); if(tip) tip.hidden=true; });
  $('#panelBody').addEventListener('click',e=>{
    const pv=e.target.closest('[data-pview]');
    if(pv){ S.ui.pview=pv.dataset.pview; save(); renderAll(); return; }
    const pr=e.target.closest('[data-prop]');
    if(pr){ const bits=String(pr.dataset.prop).split(':');
      if(bits[0]==='apply') applyProposal(bits[1]);
      else if(bits[0]==='all') applyGroup(bits[1]);
      else if(bits[0]==='none') dropGroup(bits[1]);
      else dropProposal(bits[1]);
      return; }
    const c=e.target.closest('[data-edit]');
    if(c){ EDITING=(EDITING===c.dataset.edit)?null:c.dataset.edit; renderAll();
      const ed=$('#panelBody [data-editor] [data-ed]'); if(ed) ed.focus(); return; }
    const day=e.target.closest('[data-day]');
    if(day){ day.setAttribute('aria-pressed',day.getAttribute('aria-pressed')==='true'?'false':'true'); return; }
    if(e.target.closest('[data-cancel]')){ EDITING=null; renderAll(); return; }
    const sv=e.target.closest('[data-save]');
    if(sv){ commitEdit(EDITING,sv.closest('[data-editor]')); return; }
    const opt=e.target.closest('[data-opt]');
    if(opt){ takeRefusalOption(opt.dataset.opt); return; }
  });
  $('#panelBody').addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.matches('input[data-ed]')){ e.preventDefault();
      commitEdit(EDITING,e.target.closest('[data-editor]')); }
    if(e.key==='Escape'){ EDITING=null; renderAll(); }
  });
  /* greeting and the recents row are fixed copy in the markup: the greeting
     must read correctly at any hour, so nothing here rewrites either. */
  const hi=$('#homeInput');
  hi.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey) e.preventDefault(); });
}
/* ══ boot ══════════════════════════════════════════════════════════════ */
function start(data){
  load(data);
  $$('[data-asterisk]').forEach(n=>{ n.innerHTML=asteriskSVG();
    const s=n.querySelector('svg'),w=n.closest('.greet')?40:(n.closest('.tab')?13:17);
    s.setAttribute('width',w); s.setAttribute('height',w); });
  wire(); applyUI();
  if(S.j&&S.j.msgs&&S.j.msgs.length){ REPLAY=true; renderStream(); REPLAY=false; }
  renderAll();
}
if(window.claude&&window.claude.hot&&window.claude.hot.ready){
  window.claude.hot.snapshot(()=>S);
  window.claude.hot.ready(d=>start(d&&d.ui?d:{}));
} else start({});
