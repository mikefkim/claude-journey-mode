/* ── dates: weekday phrases land on the weekday named, and race dates given as
     "the third Sunday in October" are read with their month and year.
     A capitalised lookup once sent every weekday phrase to a Saturday; no
     earlier suite caught it because every fixture used a calendar date. ──── */
require('./run.js');
const F=[];
function ck(name,got,want){ const ok=String(got)===String(want); F.push(ok);
  console.log((ok?'  PASS  ':'  FAIL  ')+name+'  got='+JSON.stringify(got)+(ok?'':'  want='+JSON.stringify(want))); }
/* pin today to a known Saturday so the suite does not drift with the clock */
const PIN=new Date(2026,11,19); TODAY.setTime(PIN.getTime());
const dt=(s,p)=>{ const d=parseDateText(s,p); return d?iso(d)+' '+DOWFULL[d.getDay()]:null; };

console.log('=== relative weekdays (today: Sat 19 Dec 2026) ===');
ck('next monday',            dt('next monday','any'),           '2026-12-21 Monday');
ck('starting next Monday',   dt('starting next Monday','any'),  '2026-12-21 Monday');
ck('this tuesday',           dt('this tuesday','any'),          '2026-12-22 Tuesday');
ck('last sunday',            dt('last sunday','past'),          '2026-12-13 Sunday');
ck('bare sunday, future',    dt('sunday','future'),             '2026-12-20 Sunday');
ck('bare tuesday, past',     dt('on tuesday','past'),           '2026-12-15 Tuesday');
for(const w of ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'])
  ck('next '+w+' is a '+w,   (dt('next '+w,'any')||'').split(' ')[1].toLowerCase(), w);

console.log('\n=== ordinal weekday of a month ===');
ck('last Sunday in April next year', dt('the last Sunday in April next year','future'), '2027-04-25 Sunday');
ck('third Sunday in October',        dt('the third Sunday in October','future'),        '2027-10-17 Sunday');
ck('first Sunday of May 2027',       dt('first Sunday of May 2027','future'),           '2027-05-02 Sunday');
ck('last Sunday in November, past',  dt('last Sunday in November','past'),              '2026-11-29 Sunday');
ck('fifth Sunday that does not exist', dt('fifth Sunday in February 2027','future'),    null);

console.log('\n=== run dates ===');
const rd=s=>{ const r=parseRunMessage(s); return r?r.date+' '+DOWFULL[D(r.date).getDay()]:null; };
ck('ran 20k on Saturday, said on a Saturday', rd('ran 20k on Saturday'),  '2026-12-19 Saturday');
ck('ran 20k on sunday',                       rd('ran 20k on sunday'),    '2026-12-13 Sunday');
ck('did 12km tuesday',                        rd('did 12km tuesday'),     '2026-12-15 Tuesday');
ck('long run yesterday',                      rd('long run yesterday 18 km'), '2026-12-18 Friday');

console.log('\n=== names never taken from date words ===');
ck('ordinal date is not a name',  nameFromRaceText('the third Sunday in October'), '');
ck('name survives an ordinal date', nameFromRaceText('the third Sunday in October, the Chicago one'), 'Chicago');
ck('filler is not a name',        nameFromRaceText('sometime around 25 April 2027'), '');
ck('Big Sur',                     nameFromRaceText('I want to run Big Sur next April'), 'Big Sur');

console.log('\n'+F.filter(Boolean).length+'/'+F.length+' passed');
