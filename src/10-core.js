/* ══ core: state, storage, dates, units, marks ═══════════════════════════ */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ── dates: everything stored as 'YYYY-MM-DD' ───────────────────────────── */
const MS=864e5;
function D(s){ if(s instanceof Date) return s; const[y,m,d]=String(s).split('-').map(Number); return new Date(y,m-1,d); }
function iso(d){ const p=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); }
function addD(d,n){ const x=new Date(D(d)); x.setDate(x.getDate()+n); return x; }
function diffD(a,b){ return Math.round((D(a)-D(b))/MS); }
const TODAY=(()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate());})();
const TODAY_ISO=iso(TODAY);
const MONN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DOWN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const DOWFULL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
/* the parser works in lowercase; DOWFULL is for display. A capitalised lookup
   returned -1 and sent every weekday phrase to a Saturday. */
const dowIdx=n=>DOWFULL.findIndex(d=>d.toLowerCase()===String(n).toLowerCase());
function fmtD(s){ const d=D(s); return d.getDate()+' '+MONN[d.getMonth()]; }
function fmtDY(s){ const d=D(s); return d.getDate()+' '+MONN[d.getMonth()]+' '+d.getFullYear(); }
function fmtDow(s){ const d=D(s); return DOWN[d.getDay()]+' '+d.getDate()+' '+MONN[d.getMonth()]; }
function nextMonday(from){ const d=D(from||TODAY); const k=(8-d.getDay())%7||7; return addD(d,k); }

const MONKEY={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function mkDate(y,m,d){ const x=new Date(y,m,d); return (x.getMonth()===m&&x.getDate()===d)?x:null; }
function pickYear(m,d,prefer){
  const y=TODAY.getFullYear();
  const cands=[mkDate(y-1,m,d),mkDate(y,m,d),mkDate(y+1,m,d)].filter(Boolean);
  if(prefer==='past'){ const p=cands.filter(c=>c<=TODAY); return p.length?p[p.length-1]:cands[0]; }
  const f=cands.filter(c=>c>=TODAY); return f.length?f[0]:cands[cands.length-1];
}
const WORDNUM={a:1,an:1,one:1,two:2,couple:2,three:3,few:3,several:3,four:4,five:5,six:6,seven:7,eight:8,
  nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,
  nineteen:19,twenty:20};
/* tolerant date reader. prefer: 'future' | 'past' | 'any' */
function parseDateText(raw,prefer){
  if(!raw) return null;
  let s=' '+String(raw).toLowerCase().replace(/[,]/g,' ').replace(/\s+/g,' ')+' ';
  s=s.replace(/\b(a|an|one|two|couple|three|few|several|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\s+(?:of\s+)?(?=(?:week|wk|month|day)s?\b)/g,
    (_,w)=>WORDNUM[w]+' ');
  let m;
  if(/\btoday\b/.test(s))return TODAY;
  if(/\byesterday\b/.test(s))return addD(TODAY,-1);
  if(/\btomorrow\b/.test(s))return addD(TODAY,1);
  if((m=s.match(/\b(?:about |roughly |around |some )?(\d{1,3})\s*(week|wk|month|day)s?\s*(?:ago|back)\b/))){
    const n=+m[1],u=m[2][0]; return u==='w'?addD(TODAY,-7*n):u==='m'?addD(TODAY,-30*n):addD(TODAY,-n);
  }
  if((m=s.match(/\bin\s+(?:about |roughly |around |a |an )?(\d{1,3})\s*(week|wk|month|day)s?\b/))||
     (m=s.match(/\b(\d{1,3})\s*(week|wk|month|day)s?\s*(?:from now|away|out|'?s time|time)\b/))){
    const n=+m[1],u=m[2][0]; return u==='w'?addD(TODAY,7*n):u==='m'?addD(TODAY,30*n):addD(TODAY,n);
  }
  /* "the third Sunday in October", "the last Sunday of April next year" — how
     race dates are often given. Read before the relative-weekday rule, which
     would otherwise take "last Sunday" and throw the month away. */
  if((m=s.match(/\b(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last|final)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s+(?:in|of)\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+(\d{4}|next year|this year))?/))){
    const ORD={first:1,'1st':1,second:2,'2nd':2,third:3,'3rd':3,fourth:4,'4th':4,fifth:5,'5th':5,last:-1,final:-1};
    const n=ORD[m[1]],want=dowIdx(m[2]),mo=MONKEY[m[3]];
    const nth=y=>{
      if(n>0){ const f=new Date(y,mo,1); const dd=1+(want-f.getDay()+7)%7+7*(n-1);
        return mkDate(y,mo,dd); }
      const l=new Date(y,mo+1,0); return mkDate(y,mo,l.getDate()-((l.getDay()-want+7)%7));
    };
    const cy=TODAY.getFullYear();
    if(m[4]==='next year') return nth(cy+1);
    if(m[4]==='this year') return nth(cy);
    if(m[4]) return nth(+m[4]);
    let d=nth(cy);
    if(d&&prefer==='past'&&d>TODAY) d=nth(cy-1);
    else if(d&&prefer!=='past'&&d<TODAY) d=nth(cy+1);
    return d;
  }
  if((m=s.match(/\b(next|this|last|coming|past)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/))){
    const want=dowIdx(m[2]),back=/last|past/.test(m[1]);
    let k=(want-TODAY.getDay()+7)%7; if(back){ k=(TODAY.getDay()-want+7)%7||7; return addD(TODAY,-k); }
    if(k===0)k=7; if(m[1]==='next'&&k<1)k+=7; return addD(TODAY,k);
  }
  if((m=s.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/))){ const d=mkDate(+m[1],+m[2]-1,+m[3]); if(d)return d; }
  if((m=s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{4})?\b/))){
    const mo=MONKEY[m[2]],dd=+m[1]; return m[3]?mkDate(+m[3],mo,dd):pickYear(mo,dd,prefer);
  }
  if((m=s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s*(\d{4})?\b/))){
    const mo=MONKEY[m[1]],dd=+m[2]; return m[3]?mkDate(+m[3],mo,dd):pickYear(mo,dd,prefer);
  }
  if((m=s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))){
    let a=+m[1],b=+m[2],y=m[3]?(+m[3]<100?2000+ +m[3]:+m[3]):null;
    let mo,dd; if(a>12){dd=a;mo=b-1;} else {mo=a-1;dd=b;}
    return y?mkDate(y,mo,dd):pickYear(mo,dd,prefer);
  }
  if((m=s.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/))){
    const want=dowIdx(m[1]);
    if(prefer==='past'){ const k=(TODAY.getDay()-want+7)%7; return addD(TODAY,-k); }
    const k=(want-TODAY.getDay()+7)%7||7; return addD(TODAY,k);
  }
  return null;
}
function dateSpanIn(raw){ /* the literal text a date reader would have consumed, for name-stripping */
  const pats=[/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/i,
    /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+\d{4})?/i,
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?/i,
    /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/,
    /\bin\s+\d{1,3}\s*(?:week|wk|month|day)s?\b/i,
    /\b(?:first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last|final)\s+(?:sun|mon|tues|wednes|thurs|fri|satur)day\s+(?:in|of)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+(?:\d{4}|next year|this year))?/i,
    /\b(?:next|this|last|coming)\s+(?:sun|mon|tues|wednes|thurs|fri|satur)day\b/i,
    /\b\d{1,3}\s*(?:week|wk|month|day)s?\s*(?:ago|back|from now|away|out)\b/i,
    /\b(?:today|tomorrow|yesterday)\b/i];
  for(const p of pats){ const m=raw.match(p); if(m) return m[0]; }
  return null;
}

/* ── units: canonical kilometres, converted only at the edge ─────────────── */
const MI=1.609344;
const UNIT=()=>S.ui.units;
function toU(km){ return UNIT()==='mi'? km/MI : km; }
function fromU(v){ return UNIT()==='mi'? v*MI : v; }
function nd(km,p){ const v=toU(km); const dp=p==null?(v<20?1:(v%1<0.05||v>=100?0:1)):p; return v.toFixed(dp); }
function fd(km,p){ return nd(km,p)+' '+(UNIT()==='mi'?'mi':'km'); }
function fdw(km,p){ return nd(km,p)+' '+(UNIT()==='mi'?'miles':'km'); }
const UW=()=>UNIT()==='mi'?'miles':'km';

/* ── mark + asterisk ────────────────────────────────────────────────────── */
const PALETTE=[
  {k:'terracotta',hex:'#d97757',name:'Terracotta'},
  {k:'blue',hex:'#6a9bcc',name:'Blue'},
  {k:'green',hex:'#788c5d',name:'Green'},
  {k:'stone',hex:'#d1cfc5',name:'Stone'},
  {k:'ink',hex:'#141413',name:'Ink'}];
const MARK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"><path d="M2.9 17.6 L8 12.4 L11.6 15.7 L21 5.7"/><path d="M15.3 5.7 L21 5.7 L21 11.5"/></svg>';
function asteriskSVG(){
  let p='';
  for(let i=0;i<12;i++){
    const lg=i%2===0, tip=lg?1.9:5.5, w=lg?1.2:1.0;
    p+=`<path d="M${(12-w).toFixed(2)} 12.4 L11.62 ${tip+0.7} Q12 ${tip} 12.38 ${tip+0.7} L${(12+w).toFixed(2)} 12.4 Z" transform="rotate(${i*30} 12 12)"/>`;
  }
  return `<svg viewBox="0 0 24 24" fill="currentColor">${p}</svg>`;
}
function paintMarks(){
  const c=PALETTE.find(p=>p.k===S.ui.color)||PALETTE[0];
  const dark=c.k==='ink';
  document.documentElement.style.setProperty('--mark',c.hex);
  document.documentElement.style.setProperty('--mark-ink',dark?'#e8e6dc':'#221f1c');
  $$('[data-journeymark]').forEach(el=>{
    const sz=+el.getAttribute('data-journeymark')||22;
    el.style.background='var(--mark)'; el.style.color='var(--mark-ink)';
    el.style.width=sz+'px'; el.style.height=sz+'px'; el.style.borderRadius='50%';
    el.style.display='grid'; el.style.placeItems='center'; el.style.flex='0 0 auto';
    if(!el.firstChild){ el.innerHTML=MARK; }
    const s=el.querySelector('svg'); if(s){ s.setAttribute('width',Math.round(sz*0.60)); s.setAttribute('height',Math.round(sz*0.60)); }
  });
  const vb=$('#vbarFill'); if(vb) vb.style.background='var(--mark)';
}

/* ── state ──────────────────────────────────────────────────────────────── */
const KEY='cjm.v1';
const FRESH={ui:{screen:'home',tabOpen:false,panelOpen:true,ptab:'journey',units:'km',color:'terracotta',
  pview:'long',aiOpen:false},j:null};
let S=JSON.parse(JSON.stringify(FRESH));
function save(){
  try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){}
  try{ window.claude?.hot?.snapshot(()=>S); }catch(e){}
}
function load(d){
  let x=null;
  if(d&&d.ui) x=d;
  else { try{ const r=localStorage.getItem(KEY); if(r) x=JSON.parse(r); }catch(e){} }
  if(x&&x.ui){ S=Object.assign(JSON.parse(JSON.stringify(FRESH)),x); S.ui=Object.assign({},FRESH.ui,x.ui); }
}
function newJourney(){
  S.j={created:TODAY_ISO,intake:{step:'goal',pending:null,mode:null,settled:[],idle:0,turns:0},
    goal:null,race:null,start:null,good:null,
    history:null,weekly:null,longRecent:null,longEver:null,days:null,whichDays:null,constraints:null,
    verbatim:null,raceKind:'marathon',plan:null,refusal:null,runs:[],revisions:[],outreach:[],notes:[],
    proposals:[],lastSpoke:null,msgs:[]};
}
