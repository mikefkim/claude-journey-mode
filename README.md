# Claude Journey Mode — prototype

A working prototype of **Journey Mode**: Claude keeping you company on one long goal, here a first marathon. It runs inside a recreated claude.ai shell. Claude talks you through what it needs to know, keeps a **journey model** in the side panel that you can inspect and correct, builds a training plan from your own numbers under six stated rules, and speaks up at breaks and landmarks.

## Running it

```sh
./build.sh          # concatenates src/ into dist/index.html
npm test            # builds, then runs every test suite (Node only, no dependencies)
```

`dist/index.html` is one self-contained page. Opened as a file in a browser, it runs on the engine alone, with fixed questions in a fixed order, because the model is reached through the claude.ai artifact runtime (`window.claude.use('sample')`). To get the model-driven conversation, publish the page as a claude.ai artifact with the `sample` capability declared.

Fonts (Source Serif 4, Inter) load from `cdn.jsdelivr.net`.

## The three surfaces

1. **Welcome screen.** A recreated claude.ai home screen. *Claude Journey* is pinned under Claude Duet, and its colour can be changed from the row's `···` → *Icon and color*.
2. **Landing page.** Modelled on the Claude Duet page, with a **Start Journey** button.
3. **Chat and side panel.** Every interaction happens here. The opening question is *"What are we doing together?"*, and only a first-marathon answer is supported.

## How the work is split

**The engine owns every number.** Plan weeks, the long-run ladder, volume ramps, the six rules, refusals, unit conversion, breaks and landmarks are all computed in code. A figure that reaches the plan always comes from code.

**Claude owns the conversation.** Intake follows whatever order the conversation suggests, running advice is allowed, and Claude can answer questions and recommend races. A check runs over every generated reply before it is shown. It blocks any number the engine didn't compute, medical advice or diagnosis, shaming, engagement mechanics (streaks, badges, praise), promises the product can't keep, and announcing a plan before the engine has built one.

**The bridge between them.** Talking never writes to the model. When you decide something (a race, a date, a constraint), Claude names the row and points at your words. The engine checks those words are really in your message, reads the value out of them, checks related changes together, and *proposes* the change. Nothing enters the model until you confirm it, and every change is recorded in revisions.

**Intake.** The engine keeps the list of what it needs and works out what is still missing and what is waiting on something else. Claude decides what to ask next. One message can fill several answers, nothing already answered is asked again, and the engine alone decides when there is enough to build. Saying *"just ask me the questions"* switches to the fixed order, which is also the fallback whenever the model is unavailable.

**Nothing bodily is ever a predicate.** Anything you say about your body is recorded word for word and never interpreted, never triggers anything, and never changes the plan.

## Source map

| File | What it holds |
|---|---|
| `src/01-head.html` … `07-close.html` | Markup and styles: shell, tab strip, welcome screen, landing page, chat, side panel |
| `src/10-core.js` | State, storage, date parsing, units (stored in kilometres, converted only for display) |
| `src/11-plan.js` | Plan generator and the six rules; refusal arithmetic |
| `src/12-model.js` | The journey model: correctable fields, validators, panel sections, applying changes |
| `src/13-tabs.js`, `13b-plot.js` | Side-panel tabs; the plan-vs-actual chart |
| `src/14-chat.js` | Transcript, the fixed-order intake, parsers |
| `src/14b-slots.js` | Natural intake: the list of needed answers, what's outstanding or blocked, reading several answers from one message |
| `src/15-flow.js` | Routing after intake; run logging; breaks and landmarks |
| `src/15b-ai.js` | Model wiring: reading answers, sorting messages, phrasing; the guards; handling a missing or failing model |
| `src/15c-talk.js` | The conversation: what Claude is told about the product and the journey, proposals from conversation, the bodily path |
| `src/16-ui.js` | Event wiring and startup |

## Tests

`test/` drives the real page script headless in Node against a minimal fake DOM (`harness.js`), with a stub standing in for the model (`drive.js`). That way the plumbing and guards can be tested without a model.

| Suite | Covers |
|---|---|
| `t1`–`t4` | Smoke scripts from the first model-wiring pass: run logging, proposals, the bodily path, a missing or failing model |
| `t5` | Reading several answers from one message, and what it rejects |
| `t6` | Never asking twice; the engine, not the model, deciding when the plan is built; the "just ask me the questions" option |
| `t7` | The fixed-order fallback when the model is off, denied, rate-limited or erroring; digressions; dates read from your words |
| `t8` | Race name and which days as required answers, each with an honest way to settle it; where running advice is allowed; the medical line on every path |
| `t9` | Weekday dates, "the third Sunday in October" style race dates, run dates, race names never taken from date words |
| `t10` | Several proposed changes from one message: each from its own words, related changes checked together, one plan rebuild |

## Known limitations

- **Only engine numbers in Claude's replies.** Claude can't mention a number the engine didn't compute, so a general line like "most people need about 16 weeks" is blocked unless 16 appears in your journey.
- **Spotting repeated questions uses hand-written text patterns,** tuned against the app's own wording. If a repeat slips through, you see a question you've already answered, but nothing you said is lost.
- **The transcript keeps the units and numbers from when each message was written,** so after switching units or rebuilding the plan, earlier messages disagree with the panel.
- **Not built:** the full restraint engine, a wearable connector, and the instrumentation panel. The side panel has placeholders where they would go.
- **The model-driven path has been tested only against the stub.** How the real model behaves is not yet measured.
