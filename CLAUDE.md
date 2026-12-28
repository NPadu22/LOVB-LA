# Orbit Performance (LOVB LA) — handoff notes for Claude

Owner: Nick, sports dietitian. Wants honest, evidence-based answers, detail, and creativity. Staff: Emma Stratmoen (athletic trainer, code ESTR) and Caíque Bothelo (strength coach).

## What this is
- `LA Orbit Nutrition.html`: the whole athlete app, as a single-file HTML/JS PWA. Data is stored in localStorage with the prefix `orb_`.
- `index.html`: generated from it by `python3 scripts/build-pages.py`. Never edit it by hand.
- Live at https://npadu22.github.io/LOVB-LA/ (GitHub Pages) and at the Claude artifact https://claude.ai/artifact/V4P7urrpu8qdDna3TErQ66.
- `scripts/roster-apps-script.gs`: the repo copy of the Apps Script web app bound to the public sheet. The `/exec` URL is in `CONFIG.rosterURL` in the app.

## Release workflow (every change, goes live immediately)
1. Edit `LA Orbit Nutrition.html`. Test with Playwright, which is pre-installed: `require('playwright')`.
2. Republish the artifact above. Use the same URL and don't pass capabilities.
3. Run `python3 scripts/build-pages.py`.
4. Run `git fetch origin claude/new-session-d2qu49`. If the remote has new commits, merge them; never force-push. Then commit and push to `claude/new-session-d2qu49` only.

## Google Sheets
- **Public sheet "I LOVB LA"** is read by the app through gviz CSV. Tab gids are Emma 0, Team 1, How to use 2, Programs 3, Lifts 4, Roster 5, Nutrition 6 and Lists 7 (hidden). Anyone with the link can read it, so never put athlete names, injuries or medical details there.
- **Private sheet "Orbit Staff Data"** must stay Restricted. It has the tabs Team summary (formulas only, don't overwrite), Questions, Recovery, Lifts, Conditioning, Nutrition and Hydration, and the Apps Script writes athlete logs to it. As of Dec 15 the deployed script appears OLDER than `scripts/roster-apps-script.gs` (no Rehab tab, no notes arriving): Nick must deploy a new version after pasting the repo copy.
- gviz drops text values in columns it infers are numeric. Keep the Sets, Reps and Lifts F–I columns formatted as plain TEXT.

## Key behaviours
- **Athlete codes:** first initial + first 3 letters of the last name (`myCode()`). The For column accepts Everyone, positions, codes, or "CODE · Name". On the public sheet use codes only: since Dec 28 the For dropdown (Lists!A9 formula, codes from Roster) offers no names, and all "CODE · Name" cells in Lifts and Programs were replaced by codes.
- **Programs:** filtered per row. Rows with a blank For are hidden. Staff accounts see only rows coded to their own initials. **Nutrition posts:** staff see all of them with a "For:" label; athletes see Everyone, their position and their code. The When/Phase order is Anytime, then pre-practice, then post-practice.
- **Lifts tab:** the session column may be headed Day, Session or Lift. **Personal override:** if any row of a session is coded to an athlete (For `JLEE`, or `MVER, JLEE`), that athlete sees only their coded rows for that session; their other sessions still come from position/Everyone (`scRows`). Rows with a blank Exercise but a filled Order + sets/reps/intensity/cue are kept and named from Order (WU → Warm-up, WORK → Work intervals, RECOVERY → Recovery; `liftRows`); before Dec 28 they were dropped, which broke KBOD's conditioning override. Each exercise card shows every set from the athlete's last session (matched by exercise name) and one row per prescribed set (`setRowsHTML`; count from Sets or the rep scheme, plus one extra row once all are logged). Weight boxes are blank with last time's weight for that set as a placeholder; logging a blank box uses that placeholder. Reps prefill from the scheme per set. Each logged set stores its set index `si`; typed values survive re-renders via `LIFTDRAFT`. Staff sheet tab **Lift volume** is formulas only (QUERY over Lifts: per day and per exercise, kg converted to lb); don't put formulas in the Lifts tab itself or the script's appendRow lands at the bottom.
- **Rehab week:** each program card shows Mon–Sun ticks (a day counts when every exercise of one program day is marked done) plus a tally; resets Monday. Completions go to the staff sheet's Rehab tab (`t:"rehab"`).
- **Roster:** the script keeps one row per person (matches device ID, then code + first + last name) and merges duplicates when that person next syncs.
- **Reps:** a scheme such as `30/15/15/15` (split on `/` or `,`) shows as one chip per set. Exercises with Track=No get a "Mark done" check.
- **Sharing is automatic** (`SHARE` constant, no opt-out), but only after the athlete ticks the sign-up consent box or taps "I understand" on the one-time screen (`profile.consentAt`; `staffSend` refuses without it). Check-ins (including the optional "Note for staff", Recovery tab column N), meals, water, lifts and conditioning go to the staff sheet. The cycle tracker, notes and photos never leave the phone.
- **Meal recommendations:** Nutrition tab columns Meal 1-3 name app meals (exact names). Recommended meals get a ★ badge and sort first in the meal plan and Meal prep (`isRec`, `mealFind`, `recMealsHTML`). The dropdown source is Lists!C (a static list): **whenever you add or rename a meal in MEALBANK or MEALPREP, rewrite Lists!C** so the dropdown matches.
- **Learn tab:** Ask the RD (ranked search over FAQ + LESSONS, `askSearch`; unanswered questions go to the staff sheet's Questions tab via `staffSend({t:"ask"})`), Library (lesson tracks + All Q&A), Tools. The old "My path" is gone. To grow the library, add entries to FAQ with a source in `s`.
- **Oral allergy syndrome:** `profile.oas` (raw-safe fruit/veg, never, milks; phone only). `oasCheck` filters MEALBANK by ingredient keys, `oasPrep` adds swaps to MEALPREP. Defaults (`OAS_DEF`) are one athlete's list.
- **Offline:** `sw.js` (repo root) caches the app shell on GitHub Pages; bump `V` in sw.js if you change which files it caches. Not registered inside the Claude artifact.
- **Meal plan day types:** Rest / off, Travel day (untimed, auto on the day before a road match), Practice, Practice + lift, Match day; Practice and Practice + lift take a Morning / Afternoon / Evening time (`dayTemplate`, `PLANPREF.pt` am/pm/eve; default day is Practice + lift, morning = practice 9–11:30, or lift 9–10:30 + practice 10:45–1). Lift Order may be A1 or 1A style; both group by block. Athletes can add their own meal/snack per date (`PLANPREF.custom`, phone only until logged; logging adds a journal entry that syncs like any meal).
- **10:30 team snack** uses the `bridge` bank (carbs + 5–15 g protein); pre-sleep defaults to `hp:1` options (30 g+ protein).
- **Staff accounts never send logs** (`staffSend` returns early for position Staff). Match-day reminders (`matchRemItems`) and jet-lag cards (`jetlagHTML`, east-of-LA road trips) live in the road/home game plans.
- **Translations:** `addT([[en, ja, pt]])` takes exact, trimmed keys. Write any JS generated from Python with `json.dumps(ensure_ascii=False)`.
- **Fuel tab:** opens on the Performance Journal (`journalBody()`, segment `journal`; the old `journal` tab redirects here). Segments: Journal, Meal plan & prep (sub-tabs `planSub` plan/prep), Home game, Road & travel (sub-tabs `roadSub` game/travel), Eating out, At home. Old seg names `mealprep` and `travel` still work and map to the sub-tabs.
- **Tab rows:** every `.seg` that overflows gets edge fades only (`segEdge` toggles `ov`/`mid`/`end`). Nick removed the position track under the row on Dec 18; don't add it back.
- **Check-in to staff:** the `ready` payload carries `note` and `helped` (yesterday's recovery chips, English labels); Recovery tab columns N and O. Toggling yesterday's chips after a check-in re-sends it. Every staff log carries `lang`; the script translates notes, questions and meal text to English with `LanguageApp` ("English [original: …]").
- **Lift typo guard:** a set over 1000 lb / 450 kg or 100 reps is refused with a "Check that set" toast.

## Open items
- Athlete handouts live in `handouts/` (see its README to rebuild after app changes). Emma's briefing deck (artifact https://claude.ai/artifact/2oeVbQfHtzvksPiqdtfp5n) is staff-facing and kept out of the repo; its source was only in the session scratchpad.
- Ideas not taken up yet: a Team summary tab, higher-protein vegetarian options, and removing "Dose" from Emma deck slide 8.
