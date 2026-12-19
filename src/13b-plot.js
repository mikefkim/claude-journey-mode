/* ══ the plan against the record ═════════════════════════════════════════
   One chart, in the panel, under the rules that frame it.

   What it refuses to be. A plan-versus-actual line pair is one step from a
   scoreboard, so: the plan is drawn as a ceiling and not a target, because
   every rule that made it is an upper bound; the tolerance the predicates
   actually use is drawn as a band, so ordinary variation looks ordinary;
   direction carries no valence — nothing is green above or red below, and
   nothing is filled in between; there is no cumulative anything; and a week
   with nothing logged is a gap in the line and a mark below the axis, never
   a point at zero, because a week nobody reported is not a week with no
   running.

   Every number here is computed in 11-plan or read out of the log. The model
   is not involved in this file at all.
*/
const PV={VW:360,VH:200,PL:28,PR:8,PT:14,PB:44};
let PLOT=null;
function plotView(){ return (S.ui&&S.ui.pview==='vol')?'vol':'long'; }
function niceStep(x){
  if(!(x>0)) return 1;
  const u=Math.pow(10,Math.floor(Math.log10(x))),m=x/u;
  return (m<=1.5?1:m<=3?2:m<=7?5:10)*u;
}
/* what the chart is drawn from: the plan's weeks, and the log against them */
function plotData(){
  const j=S.j,p=j&&j.plan; if(!p) return null;
  const view=plotView(),now=planWeekIndex();
  const rows=p.weeks.map(w=>{
    const runs=j.runs.filter(r=>r.date>=w.start&&r.date<=w.end);
    const begun=w.start<=TODAY_ISO, done=w.end<TODAY_ISO;
    let act=null;
    if(runs.length) act=view==='vol'?runs.reduce((a,r)=>a+r.km,0):Math.max.apply(null,runs.map(r=>r.km));
    return {i:w.i,kind:w.kind,isRace:!!w.isRace,isPeak:!!w.isPeak,start:w.start,end:w.end,
      plan:view==='vol'?w.vol:w.long,act,n:runs.length,
      begun,done,partial:begun&&!done,unreported:done&&!runs.length};
  });
  const tol=view==='vol'?TOL.vol:TOL.long;
  let max=0; rows.forEach(r=>{ max=Math.max(max,r.plan,r.act||0); });
  const raw=toU(max)*1.06,step=niceStep(raw/4),ymax=Math.max(step,Math.ceil(raw/step)*step);
  return {view,rows,tol,ymax,step,N:p.N,now,gaps:rows.filter(r=>r.unreported).length,
    past:rows.filter(r=>r.done).length};
}
function renderPlot(){
  const d=plotData(); PLOT=null;
  if(!d) return '';
  const {VW,VH,PL,PR,PT,PB}=PV,pw=VW-PL-PR,ph=VH-PT-PB,y0=PT+ph,bw=pw/d.N;
  const X=i=>PL+bw*(i-0.5), Y=v=>y0-(toU(v)/d.ymax)*ph;
  PLOT={VW,PL,bw,N:d.N,rows:d.rows,view:d.view,tol:d.tol};
  let g='';
  /* planned shape: the weeks the plan itself takes down, shaded so a cutback
     taken correctly never looks like someone falling off */
  d.rows.forEach(r=>{ if(r.kind==='cutback'||r.kind==='taper'||r.isRace)
    g+='<rect x="'+(PL+bw*(r.i-1)).toFixed(1)+'" y="'+PT+'" width="'+bw.toFixed(1)+'" height="'+ph+
       '" fill="rgba(255,255,255,.035)"/>'; });
  /* gridlines: solid hairlines, one step off the surface */
  const ticks=[]; for(let v=0;v<=d.ymax+1e-9;v+=d.step) ticks.push(v);
  const everyOther=ticks.length>5;
  ticks.forEach((v,k)=>{
    const yy=(y0-(v/d.ymax)*ph).toFixed(1);
    g+='<line x1="'+PL+'" y1="'+yy+'" x2="'+(VW-PR)+'" y2="'+yy+'" stroke="#2b2a28" stroke-width="1"/>';
    if(!everyOther||k%2===0)
      g+='<text x="'+(PL-6)+'" y="'+(+yy+3.2).toFixed(1)+'" text-anchor="end" font-size="9" fill="#86837b" '+
         'style="font-variant-numeric:tabular-nums">'+v+'</text>';
  });
  /* the tolerance band. Its top edge IS the plan: the plan is a ceiling, and
     this is how far under it the engine calls ordinary. */
  const band=d.rows.filter(r=>!r.isRace);
  if(band.length>1){
    const top=band.map(r=>X(r.i).toFixed(1)+','+Y(r.plan).toFixed(1));
    const bot=band.slice().reverse().map(r=>X(r.i).toFixed(1)+','+Y(r.plan*d.tol).toFixed(1));
    g+='<polygon points="'+top.concat(bot).join(' ')+'" fill="rgba(183,180,170,.11)"/>';
  }
  /* the plan: a reference line, not a series — 1.5px dashed, secondary ink */
  g+='<polyline fill="none" stroke="#b7b4aa" stroke-width="1.5" stroke-dasharray="5 4" stroke-linejoin="round" '+
     'points="'+d.rows.map(r=>X(r.i).toFixed(1)+','+Y(r.plan).toFixed(1)).join(' ')+'"/>';
  /* the record: drawn only where there is a record, and only up to today */
  let seg=[],segs=[];
  d.rows.forEach(r=>{ if(r.act!=null&&r.begun) seg.push(r); else { if(seg.length) segs.push(seg); seg=[]; } });
  if(seg.length) segs.push(seg);
  segs.forEach(s=>{ if(s.length>1)
    g+='<polyline fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" '+
       'stroke-linejoin="round" points="'+s.map(r=>X(r.i).toFixed(1)+','+Y(r.act).toFixed(1)).join(' ')+'"/>'; });
  d.rows.forEach(r=>{ if(r.act==null||!r.begun) return;
    const cx=X(r.i).toFixed(1),cy=Y(r.act).toFixed(1);
    g+=r.partial
      ? '<circle cx="'+cx+'" cy="'+cy+'" r="4" fill="var(--side)" stroke="var(--accent)" stroke-width="2"/>'
      : '<circle cx="'+cx+'" cy="'+cy+'" r="4" fill="var(--accent)" stroke="var(--side)" stroke-width="2"/>'; });
  /* a week that finished with nothing in the log: a mark below the baseline,
     where it cannot be read as a value of zero */
  d.rows.forEach(r=>{ if(!r.unreported) return;
    g+='<circle cx="'+X(r.i).toFixed(1)+'" cy="'+(y0+9)+'" r="2.3" fill="none" stroke="#6a675f" stroke-width="1"/>'; });
  /* baseline */
  g+='<line x1="'+PL+'" y1="'+y0+'" x2="'+(VW-PR)+'" y2="'+y0+'" stroke="#3b3a37" stroke-width="1"/>';
  /* selective labels: the week numbers, the planned peak, the last thing logged */
  d.rows.forEach(r=>{
    if(!(r.i===1||r.i%4===0||r.i===d.N)) return;
    g+='<text x="'+X(r.i).toFixed(1)+'" y="'+(y0+22)+'" text-anchor="middle" font-size="9" fill="#86837b" '+
       'style="font-variant-numeric:tabular-nums">'+r.i+'</text>'; });
  if(bw>=15){
    d.rows.forEach(r=>{ if(r.kind!=='cutback') return;
      g+='<text x="'+X(r.i).toFixed(1)+'" y="'+(y0+34)+'" text-anchor="middle" font-size="8.5" fill="#86837b">cut</text>'; });
    const tp=d.rows.filter(r=>r.kind==='taper');
    if(tp.length) g+='<text x="'+((X(tp[0].i)+X(tp[tp.length-1].i))/2).toFixed(1)+'" y="'+(y0+34)+
      '" text-anchor="middle" font-size="8.5" fill="#86837b">taper</text>';
    const rc=d.rows.find(r=>r.isRace);
    if(rc) g+='<text x="'+X(rc.i).toFixed(1)+'" y="'+(y0+34)+'" text-anchor="middle" font-size="8.5" fill="#86837b">race</text>';
  }
  const pk=d.rows.find(r=>r.isPeak);
  if(pk) g+='<text x="'+X(pk.i).toFixed(1)+'" y="'+(Y(pk.plan)-8).toFixed(1)+'" text-anchor="middle" font-size="8.5" fill="#86837b">peak</text>';
  const last=[...d.rows].reverse().find(r=>r.act!=null&&r.begun);
  if(last) g+='<text x="'+X(last.i).toFixed(1)+'" y="'+(Y(last.act)+(last.act<last.plan?16:-11)).toFixed(1)+
    '" text-anchor="middle" font-size="9" fill="#b7b4aa" style="font-variant-numeric:tabular-nums">'+nd(last.act)+'</text>';

  const vlabel=d.view==='vol'?'weekly volume':'the long run';
  const aria='The '+vlabel+' the plan sets for each of '+d.N+' weeks, with what the log holds against it. '+
    'The same weeks are in the table below this chart.';
  let h='<div class="psec"><h3>The plan against the record<span class="ct">'+UW()+'</span></h3>';
  h+='<div class="chips" style="margin:0 0 9px">'+
     '<button class="chip'+(d.view==='long'?' go':'')+'" data-pview="long" aria-pressed="'+(d.view==='long')+'">Long run</button>'+
     '<button class="chip'+(d.view==='vol'?' go':'')+'" data-pview="vol" aria-pressed="'+(d.view==='vol')+'">Weekly volume</button></div>';
  h+='<div class="plotwrap"><svg data-plot viewBox="0 0 '+VW+' '+VH+'" role="img" aria-label="'+esc(aria)+'" '+
     'preserveAspectRatio="xMidYMid meet"><title>'+esc(aria)+'</title>'+g+'</svg><div class="plottip" data-plottip hidden></div></div>';
  h+='<div class="plotkey">'+
     '<span><i class="kp"></i>the plan &mdash; a ceiling</span>'+
     '<span><i class="kb"></i>inside tolerance</span>'+
     '<span><i class="ka"></i>'+(d.view==='vol'?'logged that week':'longest logged that week')+'</span>'+
     '<span><i class="kg"></i>nothing logged</span></div>';
  h+='<div class="empty" style="margin-top:9px">The plan is an upper bound: rule 4 says volume rises <em>no more '+
     'than</em> 10%, rule 5 that the long run is <em>no more than</em> 55% of its week. Under the line is not '+
     'behind. The band is the tolerance the engine actually uses &mdash; '+
     (d.view==='vol'
       ? 'a week inside it is ordinary, and the volume predicate needs two weeks under, in a row, before anything is said.'
       : 'a long run inside it is ordinary and says nothing.')+'</div>';
  h+='<div class="empty" style="margin-top:7px">'+
     (d.gaps?('<b style="color:#b7b4aa;font-weight:500">'+d.gaps+' of '+d.past+' finished week'+(d.past===1?'':'s')+
       ' has nothing logged.</b> Those are drawn as a gap in the line and a hollow mark below the axis, never as '+
       'zero. Nothing here knows whether you ran and did not say, or did not run.')
      :'A week with nothing logged would be drawn as a gap in the line, never as zero: not reported and not run are '+
       'different things, and this chart only knows the first.')+'</div>';
  h+='<div class="row" style="border-top:1px solid #2b2a28;margin-top:10px;padding-top:8px;grid-template-columns:1fr">'+
     '<div class="src">Drawn from the plan and the log &middot; the same weeks as numbers are in the table below '+
     '&middot; nothing on it is scored, ranked or trended</div></div>';
  return h+'</div>';
}
/* hover: one nearest-week handler, so every column is a hit target */
function plotHover(e){
  const svg=e.target.closest('[data-plot]');
  const wrap=e.currentTarget.querySelector('.plotwrap'),tip=wrap&&wrap.querySelector('[data-plottip]');
  if(!tip) return;
  if(!svg||!PLOT){ tip.hidden=true; return; }
  const r=svg.getBoundingClientRect(),vx=(e.clientX-r.left)/r.width*PLOT.VW;
  const i=clamp(Math.floor((vx-PLOT.PL)/PLOT.bw)+1,1,PLOT.N),row=PLOT.rows[i-1];
  if(!row){ tip.hidden=true; return; }
  const kind=row.isRace?'race week':row.kind==='cutback'?'cutback week, planned down':
    row.kind==='taper'?'taper week, planned down':'build week';
  let s='Week '+row.i+' · '+kind+'\n'+fmtD(row.start)+' – '+fmtD(row.end)+'\n'+
    'Plan: '+fd(row.plan)+(row.isRace?' · the race itself':' at most');
  if(row.act!=null) s+='\nLogged: '+fd(row.act)+(row.partial?' · this week so far':'')+
    ' · '+row.n+' run'+(row.n===1?'':'s');
  else if(row.unreported) s+='\nNothing logged. Not a zero — nothing is known about this week.';
  else if(!row.begun) s+='\nAhead of today. The record does not run forward.';
  else s+='\nNothing logged yet this week.';
  tip.textContent=s; tip.hidden=false;
  const wr=wrap.getBoundingClientRect(),px=(PLOT.PL+PLOT.bw*(i-0.5))/PLOT.VW*wr.width;
  tip.style.left=clamp(px,56,wr.width-56)+'px';
}
