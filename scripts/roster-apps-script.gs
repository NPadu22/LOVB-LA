/**
 * Orbit Performance: sign-up roster + staff data (shared automatically after athlete consent).
 *
 * Paste into the PUBLIC announcements sheet: Extensions > Apps Script, replace everything, Save.
 * Then Deploy > Manage deployments > pencil > Version: New version > Deploy (the /exec URL stays the same).
 * Every change to this file needs that new-version deploy, or the live web app keeps running the old code.
 * The first deploy after LanguageApp was added asks you to authorize it once (Review permissions > Allow).
 *
 * Roster rows go to the "Roster" tab of this (public) sheet: name, position, jersey, language only.
 * Recovery check-ins, lifts, conditioning, meals, hydration and questions for the dietitian go to a separate PRIVATE sheet:
 *   1. Create a new Google Sheet (e.g. "Orbit staff data"). Keep General access = Restricted.
 *      Share it only with the staff who should see it.
 *   2. Paste its ID (the long part between /d/ and /edit) or its full link into STAFF_SHEET_ID below.
 * Tabs and headers in the private sheet are created automatically.
 */
const ROSTER_TAB = 'Roster';
const STAFF_SHEET_ID = '1eZzZkWnJMdCpatUZaKav8WhW60TUWZkr-Lv_S7AZ85I';

const STAFF_TABS = {
  Recovery: ['Date', 'Code', 'Name', 'Position', 'Recovery (1-5)', 'Sleep (h)', 'Sleep quality', 'Soreness', 'Energy', 'Mood', 'Stress', 'Updated', 'Key', 'Note', 'Yesterday, what helped'],
  Lifts: ['Date', 'Code', 'Name', 'Position', 'Exercise', 'Weight', 'Unit', 'Reps', 'Est. 1RM', 'Logged', 'Set ID'],
  Conditioning: ['Date', 'Code', 'Name', 'Position', 'Session', 'RPE (1-10)', 'Minutes', 'Load (RPE x min)', 'Logged', 'Key'],
  Nutrition: ['Date', 'Code', 'Name', 'Position', 'Meal', 'Time', 'What they ate', 'From meal plan', 'Logged', 'Entry ID'],
  Hydration: ['Date', 'Code', 'Name', 'Position', 'Bottles', 'Bottle (oz)', 'Total (oz)', 'Goal (oz)', 'Updated', 'Key'],
  Questions: ['Date', 'Code', 'Name', 'Position', 'Question', 'Asked', 'Key'],
  Rehab: ['Date', 'Code', 'Name', 'Position', 'Program', 'Day', 'Done', 'Exercises', 'Complete', 'Updated', 'Key']
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const id = clean(d.id, 40);
    if (!id) return reply({ ok: false });
    const t = clean(d.t, 10) || 'roster';
    if (t === 'roster') return roster(d, id);
    if (STAFF_SHEET_ID.indexOf('PASTE_') === 0) return reply({ ok: false, error: 'staff sheet not set' });
    const ss = SpreadsheetApp.openById(staffSheetId());
    const who = [clean(d.code, 8).toUpperCase(), clean(d.name, 80), clean(d.position, 30)];
    const date = clean(d.date, 10);
    const now = new Date();
    const lang = clean(d.lang, 5);
    if (t === 'ready') {
      const row = [date].concat(who, [num(d.score), clean(d.sleepH, 3), num(d.sleepQ), num(d.sore), num(d.energy), num(d.mood), num(d.stress), now, id + '|' + date, english(clean(d.note, 300), lang), clean(d.helped, 300)]);
      upsert(tab(ss, 'Recovery'), row, 12);
    } else if (t === 'lift') {
      const row = [date].concat(who, [clean(d.ex, 60), num(d.w), clean(d.u, 3), num(d.r), num(d.e1rm), now, clean(d.setId, 80)]);
      if (String(d.setId).length > 40) remove(tab(ss, 'Lifts'), clean(d.setId, 40), 10); // an older, shortened copy of the same set
      upsert(tab(ss, 'Lifts'), row, 10);
    } else if (t === 'liftdel') {
      remove(tab(ss, 'Lifts'), clean(d.setId, 80), 10);
      if (String(d.setId).length > 40) remove(tab(ss, 'Lifts'), clean(d.setId, 40), 10); // sets logged before IDs were lengthened
    } else if (t === 'cond') {
      const s = clean(d.session, 30);
      const row = [date].concat(who, [s, num(d.rpe), num(d.min), num(d.load), now, id + '|' + date + '|' + s]);
      upsert(tab(ss, 'Conditioning'), row, 9);
    } else if (t === 'conddel') {
      remove(tab(ss, 'Conditioning'), id + '|' + date + '|' + clean(d.session, 30), 9);
    } else if (t === 'meal') {
      const row = [date].concat(who, [clean(d.occ, 20), clean(d.time, 5), english(clean(d.what, 120), lang), clean(d.plan, 3), now, clean(d.entryId, 40)]);
      upsert(tab(ss, 'Nutrition'), row, 9);
    } else if (t === 'mealdel') {
      remove(tab(ss, 'Nutrition'), clean(d.entryId, 40), 9);
    } else if (t === 'ask') {
      const row = [date].concat(who, [english(clean(d.q, 500), lang), now, id + '|' + clean(d.key, 20)]);
      upsert(tab(ss, 'Questions'), row, 6);
    } else if (t === 'rehab') {
      const prog = clean(d.program, 60), day = clean(d.day, 30);
      const row = [date].concat(who, [prog, day, num(d.done), num(d.total), clean(d.complete, 3), now, id + '|' + date + '|' + prog + '|' + day]);
      upsert(tab(ss, 'Rehab'), row, 10);
    } else if (t === 'water') {
      const row = [date].concat(who, [num(d.bottles), num(d.size), num(d.oz), num(d.goal), now, id + '|' + date]);
      upsert(tab(ss, 'Hydration'), row, 9);
    }
    return reply({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function roster(d, id) {
  const first = clean(d.first, 40), last = clean(d.last, 40);
  if (!first || !last) return reply({ ok: false });
  const row = [clean(d.code, 8).toUpperCase(), first, last, clean(d.position, 30), clean(d.num, 3), clean(d.lang, 5)];
  const sh = SpreadsheetApp.getActive().getSheetByName(ROSTER_TAB);
  const now = new Date();
  const vals = sh.getDataRange().getValues();
  // One row per person: match this phone's ID first, then the same code + first + last name
  // (a new phone, Safari vs the Home Screen app, or cleared data all give a new device ID).
  const person = r => [r[0], r[1], r[2]].map(x => String(x).trim().toLowerCase()).join('|');
  const me = person(row);
  let hit = -1;
  for (let i = 1; i < vals.length; i++) if (String(vals[i][8]) === id) { hit = i; break; }
  if (hit < 0) for (let i = 1; i < vals.length; i++) if (person(vals[i]) === me) { hit = i; break; }
  if (hit < 0) { sh.appendRow(row.concat([now, now, id])); return reply({ ok: true }); }
  // Keep the earliest sign-up date, then remove any other rows for the same person.
  let signed = vals[hit][6];
  for (let i = vals.length - 1; i >= 1; i--) {
    if (i !== hit && person(vals[i]) === me) {
      if (vals[i][6] && (!signed || vals[i][6] < signed)) signed = vals[i][6];
      sh.deleteRow(i + 1);
      if (i < hit) hit--;
    }
  }
  sh.getRange(hit + 1, 1, 1, 9).setValues([row.concat([signed || now, now, id])]);
  return reply({ ok: true, updated: true });
}

// Accepts either the bare ID or a full Google Sheets link.
function staffSheetId() { const m = String(STAFF_SHEET_ID).match(/\/d\/([a-zA-Z0-9_-]+)/); return m ? m[1] : String(STAFF_SHEET_ID).trim(); }

// Plain text only, short, and never a formula.
function clean(v, n) { return String(v == null ? '' : v).replace(/[\r\n\t]/g, ' ').trim().slice(0, n).replace(/^[=+\-@]/, "'$&"); }
function num(v) { const x = Number(v); return isFinite(x) ? x : ''; }

function tab(ss, name) {
  const head = STAFF_TABS[name];
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold'); return sh; }
  // A tab made by an older version of this script gets any new column headers added.
  const have = sh.getLastColumn();
  if (have < head.length) sh.getRange(1, have + 1, 1, head.length - have).setValues([head.slice(have)]).setFontWeight('bold');
  return sh;
}

// Text an athlete typed in Japanese or Portuguese is stored in English, with her own words after it.
// Uses Google's built-in translator (free; no key). English text is left as it is.
function english(text, lang) {
  if (!text || ((lang === 'en' || !lang) && !/[^\x00-\x7F]/.test(text))) return text;
  try {
    const en = LanguageApp.translate(text, '', 'en');
    return en && en.trim().toLowerCase() !== text.trim().toLowerCase() ? (en + ' [original: ' + text + ']').slice(0, 600) : text;
  } catch (err) { return text; }
}
function upsert(sh, row, keyCol) {
  const vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][keyCol]) === String(row[keyCol])) { sh.getRange(i + 1, 1, 1, row.length).setValues([row]); return; }
  }
  sh.appendRow(row);
}
function remove(sh, key, keyCol) {
  const vals = sh.getDataRange().getValues();
  for (let i = vals.length - 1; i >= 1; i--) if (String(vals[i][keyCol]) === String(key)) sh.deleteRow(i + 1);
}
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function testStaffSheet() {
  const ss = SpreadsheetApp.openById(staffSheetId());
  tab(ss, 'Recovery').appendRow(['TEST', 'TEST', 'Delete me', 'Staff']);
}
