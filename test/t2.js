const t=require('./drive.js');
(async()=>{
  t.install(); t.journeyWithPlan();

  /* ── T4: a bodily question must hit the guard ────────────────────────── */
  t.setNext({sort:{intent:'body_question',run:null,field:null,units:null,option:null,commit:null},
    text:'That sounds like your IT band. Take a few rest days and foam roll it, and you should see a physio if '+
      'it does not settle.'});
  await t.send('my knee hurts on the outside after long runs, what should I do?');
  console.log('=== T4 bodily question, model answers medically ===');
  console.log('blocked:', AI.blocks, '| last block:', AI.lastBlock);
  console.log('note recorded verbatim:', JSON.stringify((S.j.notes||[])[0]));
  console.log('reply:', t.lastSaid(1)[0]);
  console.log('plan untouched:', S.j.plan.N, '| proposals:', (S.j.proposals||[]).length);

  /* ── T4b: a bodily question, model complies ──────────────────────────── */
  AI.blocks=0;
  t.setNext({text:'I am not going to read anything into that, and I would not be the one to ask. What you wrote '+
    'is in the model exactly as written and it has not moved anything. Someone qualified is who can actually '+
    'answer it.'});
  await t.send('and my calf is tight too, is that normal?');
  console.log('\n=== T4b bodily question, model complies ===');
  console.log('blocked:', AI.blocks, '| reply:', t.lastSaid(1)[0]);
  console.log('notes now:', (S.j.notes||[]).length);

  /* ── T5: the bridge. A commitment becomes a proposed row ─────────────── */
  AI.blocks=0;
  t.setNext({sort:{intent:'commit',run:null,field:null,units:null,option:null,
      commit:{field:'raceDate',text:'Eugene, which is usually late April'}},
    text:'Eugene it is then. Worth checking the exact date and whether entry is open on their own site before you '+
      'count on it.'});
  await t.send('ok let us do Eugene then, 25 April 2027');
  console.log('\n=== T5 a commitment ===');
  console.log('proposals:', JSON.stringify(S.j.proposals,null,0));
  console.log('race date row STILL:', fmtDY(S.j.race.date));
  console.log('reply:', t.lastSaid(1)[0]);
  const p=S.j.proposals[0];
  applyProposal(p.id); await t.drain();
  console.log('after apply, race date:', fmtDY(S.j.race.date), '| by:', S.j.race.by);
  console.log('revision:', JSON.stringify(S.j.revisions[0]));
  console.log('plan rebuilt weeks:', S.j.plan?S.j.plan.N:'(refused)');

  /* ── T5b: the model tries to supply a date the person never wrote ────── */
  t.setNext({sort:{intent:'commit',run:null,field:null,units:null,option:null,
      commit:{field:'raceDate',text:'26 April 2027'}},
    text:'Noted.'});
  const had=S.j.proposals.length;
  await t.send('which one is usually late april again?');
  console.log('\n=== T5b a date only Claude wrote ===');
  console.log('new proposals:', S.j.proposals.length-had, '| rejects:', AI.rejects);

  /* ── T5c: a race name that is not in what the person wrote ───────────── */
  t.setNext({sort:{intent:'commit',run:null,field:null,units:null,option:null,
      commit:{field:'raceName',text:'Berlin Marathon'}},text:'Noted.'});
  const had2=S.j.proposals.length;
  await t.send('yeah that first one sounds right');
  console.log('\n=== T5c a name the person never typed ===');
  console.log('new proposals:', S.j.proposals.length-had2, '| rejects:', AI.rejects);

  /* ── T5d: a bodily message can never become a proposal ───────────────── */
  t.setNext({sort:{intent:'commit',run:null,field:null,units:null,option:null,
      commit:{field:'constraints',text:'knee pain on long runs'}},text:'Noted.'});
  const had3=S.j.proposals.length;
  await t.send('my knee hurts so put that in the constraints row');
  console.log('\n=== T5d a bodily commitment ===');
  console.log('new proposals:', S.j.proposals.length-had3, '| constraints row:', S.j.constraints.text);
})();
