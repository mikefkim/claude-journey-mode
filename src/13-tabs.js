/* ══ panel: the plan tab and the log tab ════════════════════════════════ */
function renderRules(){
  return '<ol class="rulelist">'+sixRules().map(r=>'<li><span>'+r+'</span></li>').join('')+'</ol>';
}
function renderRefusalBlock(inChat){
  const r=S.j.refusal,R=RACES[r.raceKind];
  let h='<div class="refusal"><h4>No plan generated</h4>';
  h+='<p>'+(r.reason==='structure'
      ? 'There is no room between the start and the race for a build and a three-week taper.'
      : 'The long-run ladder does not reach the distance in the weeks available. I am not going to generate something that reaches it by breaking its own rules.')+'</p>';
  h+='<div class="numbers" style="margin:0 0 11px">'+
    nrow('Weeks to race',r.N+'')+
    nrow('Build weeks before the taper',r.buildWeeks+'')+
    nrow('Cutback weeks in that stretch',r.cutbacks+'')+
    nrow('Long run now',fd(r.startLong))+
    nrow('Most it may rise a step',ruleFigs(R).step)+
    nrow('Longest the ladder reaches',fd(r.reached))+
    nrow('What a '+R.label+' wants first',fd(r.floor))+
    nrow('Short by',fd(r.short),true)+'</div>';
  if(r.raceKind==='marathon') h+='<p style="font-size:11.6px;color:var(--faint)">The floor is a '+
    (UNIT()==='mi'?'16-mile':'26 km')+' long run. The race is '+ruleFigs(R).dist+'. They are different numbers.</p>';
  h+='<div class="chips" style="margin-top:4px">'+refusalOptionChips()+'</div></div>';
  return h;
}
function nrow(k,v,bad){ return '<div class="nr"><span class="nk">'+k+'</span><span class="nv'+(bad?' bad':'')+'">'+v+'</span></div>'; }
function refusalOptionChips(){
  const r=S.j.refusal,out=[];
  if(r.extraWeeks) out.push('<button class="chip go" data-opt="later">Move the race to '+fmtD(r.laterDate)+
    ' &mdash; '+r.extraWeeks+' more week'+(r.extraWeeks>1?'s':'')+'</button>');
  if(r.shorter) out.push('<button class="chip go" data-opt="shorter">Run the '+r.shorter.label+' instead</button>');
  out.push('<button class="chip" data-opt="risk">Go ahead anyway, with the gap recorded</button>');
  return out.join('');
}
function renderPlanTab(){
  const j=S.j;
  if(!j||!j.intake) return '<div class="psec"><div class="empty">No plan yet.</div></div>';
  if(j.refusal) return '<div class="psec">'+renderRefusalBlock()+'</div><div class="psec"><h3>The six rules it was measured against</h3>'+renderRules()+'</div>';
  const p=j.plan;
  if(!p) return '<div class="psec"><div class="empty">The plan is built from your numbers once the questions are answered. '+
    'Nothing is generated before that.</div></div>';
  let h='';
  if(p.risk) h+='<div class="psec" style="padding-bottom:0"><div class="refusal"><h4>Recorded risk</h4><p>This plan does not reach '+
    'what a '+RACES[p.risk.raceKind].label+' wants. The ladder peaks at '+fd(p.risk.reached)+'; the floor is '+fd(p.risk.floor)+
    ' &mdash; short by '+fd(p.risk.short)+'. You accepted that on '+fmtD(p.risk.accepted)+'.</p></div></div>';
  h+='<div class="psec"><h3>The six rules this was built under</h3>'+renderRules();
  const wk=planWeekIndex(),pk=p.weeks[p.peakIdx-1];
  h+='<div class="numbers" style="margin:0">'+
    nrow('Weeks',p.N+'')+nrow('Where you are',wk<1?'before week 1':(wk>p.N?'after the race':'week '+wk))+
    nrow('Peak long run',pk?fd(pk.long)+' · wk '+pk.i:'—')+
    nrow('Peak week',fd(p.peakVol))+
    nrow('Taper begins',p.taperStart?fmtD(p.taperStart):'—')+
    nrow('Race',fmtD(j.race.date)+' · '+fd(RACES[p.raceKind].km))+'</div></div>';
  h+=renderPlot();
  h+='<div class="psec"><h3>Week by week<span class="ct">'+UW()+'</span></h3><table class="ptable"><thead><tr>'+
     '<th>Wk</th><th>From</th><th>Long</th><th>Week</th><th>%</th></tr></thead><tbody>';
  p.weeks.forEach(w=>{
    const cls=[]; if(w.i<wk)cls.push('past'); if(w.i===wk)cls.push('now');
    if(w.kind==='cutback')cls.push('cut'); if(w.kind==='taper')cls.push('tap');
    if(w.isPeak)cls.push('peak'); if(w.isRace)cls.push('race');
    h+='<tr class="'+cls.join(' ')+'"><td>'+w.i+'</td><td>'+fmtD(w.start)+'</td><td>'+nd(w.long)+'</td><td>'+
      nd(w.vol,0)+'</td><td>'+Math.round(w.long/w.vol*100)+'</td></tr>';
  });
  h+='</tbody></table><div class="empty" style="margin-top:9px">Long run on '+longRunDayName()+
    '. The last column is the long run as a share of its week &mdash; rule 5 holds it at 55.</div></div>';
  return h;
}
function renderLogTab(){
  const j=S.j;
  if(!j) return '';
  let h='<div class="psec"><h3>The record<span class="ct">'+j.runs.length+' run'+(j.runs.length===1?'':'s')+'</span></h3>';
  if(!j.runs.length){
    h+='<div class="empty">Nothing yet. Runs are logged in the chat, in a sentence &mdash; &ldquo;ran 14k easy this morning, '+
      'legs heavy&rdquo;. Whatever you write alongside the number is kept exactly as you wrote it.</div>';
  } else {
    const sorted=[...j.runs].sort((a,b)=>b.date<a.date?-1:1);
    sorted.forEach(r=>{
      h+='<div class="logrow"><div class="lt"><span class="ld">'+fd(r.km)+'</span><span class="lk">'+fmtDow(r.date)+'</span>'+
        '<span class="lsp"></span></div>';
      if(r.note) h+='<div class="lnote">&ldquo;'+esc(r.note)+'&rdquo;</div>';
      h+='<div class="lmeta">'+src_you(r.date)+(r.note?' &middot; note recorded as written':'')+
        ' <button class="correct" data-edit="run:'+r.id+':km">correct distance</button>'+
        ' <button class="correct" data-edit="run:'+r.id+':date">date</button>'+
        (r.note?' <button class="correct" data-edit="run:'+r.id+':note">note</button>':'')+'</div>';
      if(EDITING&&EDITING.indexOf('run:'+r.id+':')===0) h+=editorHTML(EDITING);
      h+='</div>';
    });
  }
  h+='</div><div class="psec"><h3>Where this comes from</h3>'+
    row('Source','Entered by you, in the chat.',drv('the log'),{})+
    row('Interpretation','None. A note about your body is stored and shown. It is not scored, not trended, not a trigger.',drv('the standing rule'),{})+
    '<div class="later">Not in this build: device sync, and the per-run detail a watch would bring. The record above is the shape they land in.</div></div>';
  return h;
}
