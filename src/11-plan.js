/* ══ the plan: six rules, and the refusal ════════════════════════════════ */
const STEP_KM=3.2;           /* rule 1 — the ladder's step */
/* the deviation tolerances. One source: the predicates in 15-flow test against
   these, and the chart in 13b-plot draws the same numbers as its band. */
const TOL={long:0.75,longFloor:0.40,vol:0.80};
const RACES={
  marathon:{km:42.195, label:'marathon', peak:32, floor:26, short:'half'},
  half:{km:21.0975, label:'half marathon', peak:19, floor:16, short:'ten'},
  ten:{km:10, label:'10K', peak:12, floor:8, short:null}};
function raceOf(){ return RACES[(S.j&&S.j.raceKind)||'marathon']; }

/* figures a runner would recognise, in whichever unit is showing.
   NOT a mechanical conversion of the decimals. */
function ruleFigs(R){
  const mi=UNIT()==='mi';
  const F={marathon:{step:'2 miles',peak:'20 miles',floor:'16 miles',dist:'26.2 miles'},
           half:{step:'2 miles',peak:'12 miles',floor:'10 miles',dist:'13.1 miles'},
           ten:{step:'2 miles',peak:'7.5 miles',floor:'5 miles',dist:'6.2 miles'}};
  const K={marathon:{step:'3.2 km',peak:'32 km',floor:'26 km',dist:'42.2 km'},
           half:{step:'3.2 km',peak:'19 km',floor:'16 km',dist:'21.1 km'},
           ten:{step:'3.2 km',peak:'12 km',floor:'8 km',dist:'10 km'}};
  const key=Object.keys(RACES).find(k=>RACES[k]===R)||'marathon';
  return mi?F[key]:K[key];
}
function sixRules(R){
  const f=ruleFigs(R||raceOf());
  return [
    `The long run starts from your longest run in the last twelve weeks and rises no more than ${f.step} a step.`,
    `It peaks at ${f.peak} at most, three weeks out from the race.`,
    `Every fourth week is a cutback — volume to 70%, long run to 60%. The ladder resumes from the last build week, not from the cutback.`,
    `Weekly volume starts where you actually are and rises no more than 10% week over week.`,
    `The long run is never more than 55% of the week it sits in.`,
    `A real three-week taper, with the ${f.dist} counted in race-week volume.`];
}
function weekCountBetween(startIso,raceIso){ return Math.max(0,Math.ceil((diffD(raceIso,startIso)+1)/7)); }
function longRunOffset(){
  const wd=S.j&&S.j.whichDays&&S.j.whichDays.list&&S.j.whichDays.list.length?S.j.whichDays.list:null;
  const ws=D(S.j.start.date).getDay();
  if(!wd) return (0-ws+7)%7;              /* Sunday */
  return Math.max(...wd.map(i=>(i-ws+7)%7));
}

function longRunDayName(){
  const j=S.j;
  if(!j||!j.start||!(j.whichDays&&j.whichDays.list.length)) return 'Sunday';
  return DOWFULL[(D(j.start.date).getDay()+longRunOffset())%7];
}
/* the ladder. returns every week, whether it is feasible, and why not. */
function simulate(o){
  const R=RACES[o.raceKind], N=o.N, weeks=[];
  if(N<4) return {weeks:[],N,R,peakLong:0,peakVol:0,peakIdx:0,ok:false,reason:'structure',buildWeeks:Math.max(0,N-3),cutbacks:0};
  const peakIdx=N-3;
  let lastLong=o.startLong,lastVol=o.startVol,peakLong=0,peakVol=0,cutbacks=0,buildWeeks=0;
  for(let i=1;i<=N;i++){
    const w={i,kind:'build',vol:0,long:0};
    if(i===N){ w.kind='race'; w.long=R.km; w.vol=Math.round(peakVol*0.25)+R.km; w.isRace=true; }
    else if(i>peakIdx){ const k=i-peakIdx;
      w.kind='taper'; w.vol=peakVol*(k===1?0.80:0.60); w.long=peakLong*(k===1?0.65:0.45); }
    else {
      const cut=(i%4===0)&&i<peakIdx;
      if(cut){ w.kind='cutback'; cutbacks++; w.vol=lastVol*0.70; w.long=lastLong*0.60; }
      else{
        buildWeeks++;
        if(i===1){ w.vol=o.startVol; w.long=o.startLong; }
        else{
          /* the ladder asks; rule 4 is a ceiling on the week, not a quota.
             volume rises only as far as the long run needs it to. */
          const want=Math.min(lastLong+STEP_KM,R.peak);
          w.vol=Math.min(lastVol*1.10,Math.max(lastVol,want/0.50));
          w.long=want;
        }
        if(w.long>w.vol*0.55){ w.long=w.vol*0.55; w.clipped=true; }
        lastVol=w.vol; lastLong=w.long;
      }
      if(i===peakIdx){ peakLong=w.long; peakVol=w.vol; w.isPeak=true; }
    }
    weeks.push(w);
  }
  const ok=peakLong>=R.floor-0.05;
  return {weeks,N,R,peakIdx,peakLong,peakVol,buildWeeks,cutbacks,ok,reason:ok?null:'ladder'};
}
function planInputs(over){
  const j=S.j;
  return Object.assign({raceKind:j.raceKind,startLong:j.longRecent.km,startVol:j.weekly.km,
    N:weekCountBetween(j.start.date,j.race.date)},over||{});
}
/* build, or refuse. never both. */
function generatePlan(opts){
  const j=S.j,o=planInputs(),sim=simulate(o);
  if(!sim.ok && !(opts&&opts.accepted)){
    let need=o.N,probe=null;
    for(let n=o.N+1;n<=o.N+80;n++){ probe=simulate(Object.assign({},o,{N:n})); if(probe.ok){need=n;break;} }
    const extra=need>o.N?need-o.N:null;
    let shorter=null;
    for(const k of['half','ten']){ if(k===j.raceKind) continue;
      if(RACES[k].km>=RACES[j.raceKind].km) continue;
      const s=simulate(Object.assign({},o,{raceKind:k}));
      if(s.ok){ shorter={kind:k,label:RACES[k].label,peak:s.peakLong,floor:RACES[k].floor}; break; } }
    j.plan=null;
    j.refusal={at:TODAY_ISO,reason:sim.reason,N:o.N,buildWeeks:sim.buildWeeks,cutbacks:sim.cutbacks,
      startLong:o.startLong,reached:sim.peakLong,floor:sim.R.floor,short:Math.max(0,sim.R.floor-sim.peakLong),
      raceKind:j.raceKind,extraWeeks:extra,laterDate:extra?iso(addD(j.race.date,extra*7)):null,shorter};
    return null;
  }
  const off=longRunOffset(),risked=!sim.ok;
  const weeks=sim.weeks.map(w=>{
    const start=iso(addD(j.start.date,(w.i-1)*7));
    return {i:w.i,kind:w.kind,vol:w.vol,long:w.long,clipped:!!w.clipped,isPeak:!!w.isPeak,isRace:!!w.isRace,
      start,end:iso(addD(start,6)),longDate:w.isRace?j.race.date:iso(addD(start,off))};
  });
  j.refusal=null;
  j.plan={at:TODAY_ISO,raceKind:j.raceKind,N:sim.N,peakIdx:sim.peakIdx,peakLong:sim.peakLong,
    peakVol:sim.peakVol,buildWeeks:sim.buildWeeks,cutbacks:sim.cutbacks,weeks,
    taperStart:sim.N>3?weeks[sim.N-3].start:null,
    risk:risked?{floor:sim.R.floor,reached:sim.peakLong,short:sim.R.floor-sim.peakLong,
      accepted:TODAY_ISO,raceKind:j.raceKind}:null};
  return j.plan;
}
function planWeekIndex(){
  const p=S.j&&S.j.plan; if(!p) return 0;
  const n=Math.floor(diffD(TODAY,S.j.start.date)/7)+1;
  return clamp(n,0,p.N+1);
}
/* landmarks still fire from checkOutreach in 15-flow and still cite their rows.
   Nothing lists them in advance: announcing when Claude intends to speak is the
   system-managing-you framing this product does not do. */
