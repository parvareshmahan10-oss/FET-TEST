#!/usr/bin/env node
/* FET site self-check — run before every upload:   node tools/check.js
   Reads the pages in the folder above this one and reports
     ✗  errors   (fix before uploading — the script exits with code 1)
     !  warnings (known or harmless, but worth a look)
   It needs only Node.js, no packages.                                        */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const LANGS = ['en', 'fa', 'ar', 'ru'];
const PAGES = ['index.html', 'consent.html', 'participant-info.html', 'stq77-form.html', 'sep-stq-form.html', 'results.html', 'background.html'];
const errors = [], warnings = [], passed = [];
const err = m => errors.push(m), warn = m => warnings.push(m), ok = m => passed.push(m);
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = f => fs.existsSync(path.join(ROOT, f));

/* ── helpers ── */
// Text of the object literal assigned by `const NAME = {...}` in src, evaluated.
function grab(src, name){
  const i = src.indexOf('const ' + name + ' =');
  if (i < 0) return undefined;
  let j = src.indexOf('{', i), d = 0, k = j, inS = null, esc = false;
  for (; k < src.length; k++){
    const c = src[k];
    if (inS){ if (esc){ esc = false; continue; } if (c === '\\'){ esc = true; continue; } if (c === inS) inS = null; continue; }
    if (c === "'" || c === '"' || c === '`'){ inS = c; continue; }
    if (c === '/' && src[k + 1] === '/'){ k = src.indexOf('\n', k); continue; }
    if (c === '{') d++; else if (c === '}'){ d--; if (d === 0) break; }
  }
  return vm.runInNewContext('(' + src.slice(j, k + 1) + ')');
}
function inlineScripts(html){
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim());
}
// flat list of key paths, arrays noted with their length
function keyPaths(o, p = ''){
  let r = [];
  for (const [k, v] of Object.entries(o || {})){
    if (v && typeof v === 'object' && !Array.isArray(v)) r = r.concat(keyPaths(v, p + k + '.'));
    else r.push(p + k + (Array.isArray(v) ? '[' + v.length + ']' : ''));
  }
  return r;
}
function sameKeys(file, name, obj){
  if (!obj){ err(`${file}: could not find ${name}`); return; }
  const missingLang = LANGS.filter(l => !(l in obj));
  if (missingLang.length) err(`${file}: ${name} has no text for: ${missingLang.join(', ')}`);
  const sets = {}; Object.keys(obj).forEach(l => sets[l] = new Set(keyPaths(obj[l])));
  const all = new Set(); Object.values(sets).forEach(s => s.forEach(x => all.add(x)));
  let bad = false;
  for (const l of Object.keys(obj)){
    const miss = [...all].filter(x => !sets[l].has(x));
    if (miss.length){ bad = true; err(`${file}: ${name}.${l} is missing ${miss.length} key(s): ${miss.slice(0, 8).join(', ')}${miss.length > 8 ? ' …' : ''}`); }
  }
  if (!bad && !missingLang.length) ok(`${file}: ${name} has the same ${all.size} keys in ${LANGS.length} languages`);
}

/* ── 1. files ── */
[...PAGES, 'fet-common.js'].forEach(f => { if (!exists(f)) err(`missing file: ${f}`); });
if (errors.length){ report(); }
ok(`all ${PAGES.length} pages and fet-common.js are present`);
['test.html', 'definition.html', 'history.html'].forEach(f => { if (exists(f)) warn(`${f} is from the old design and should be deleted (it links straight into the tests)`); });

/* ── 2. shared settings ── */
const common = read('fet-common.js');
try { new vm.Script(common, { filename: 'fet-common.js' }); ok('fet-common.js: no syntax errors'); } catch (e){ err('fet-common.js: ' + e.message); }
const url = (common.match(/const GOOGLE_SCRIPT_URL\s*=\s*"([^"]+)"/) || [])[1];
if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || '')) err('fet-common.js: GOOGLE_SCRIPT_URL is missing or does not look like an Apps Script /exec address');
else ok('fet-common.js: Apps Script address is set');
const dev = (common.match(/const DEV_MODE\s*=\s*(true|false)/) || [])[1];
if (dev === undefined) err('fet-common.js: DEV_MODE not found');
else if (dev === 'true') warn('DEV_MODE is true — fine for testing, must be false before real participants take part');
else ok('DEV_MODE is false (live)');

/* ── 2b. consent and withdrawal ── */
const draft = (common.match(/const CONSENT_IS_DRAFT\s*=\s*(true|false)/) || [])[1];
const cver  = (common.match(/const CONSENT_VERSION\s*=\s*'([^']+)'/) || [])[1];
if (!cver || !/^[A-Za-z0-9._-]{1,40}$/.test(cver)) err('fet-common.js: CONSENT_VERSION is missing or has characters the sheet will refuse (letters, digits, . _ - only)');
else ok(`consent text version: ${cver}`);
if (draft === 'true') warn('the consent text is marked as a DRAFT (CONSENT_IS_DRAFT) — replace it with the approved text before real participants take part');
if (exists('participant-info.html')){
  const p1 = read('participant-info.html');
  if (!/function startForm\(l\)\{\s*if\(needGate\(/.test(p1) || !/function useSaved\(\)\{[\s\S]{0,120}needGate\(/.test(p1))
    err('participant-info.html: the form can open without the consent statements (needGate is missing in startForm or useSaved)');
  if (!/consent:\s*fetConsent\(\)/.test(p1)) err('participant-info.html: does not send the consent record to the sheet');
}
['participant-info.html', 'stq77-form.html', 'sep-stq-form.html'].forEach(f => {
  if (exists(f) && !/fetExit\.mount\(/.test(read(f))) err(`${f}: the "Exit and clear survey" button is missing`);
});
ok('Part 1 opens only after the consent statements are ticked; every survey page has "Exit and clear survey"');

/* ── 3. every page ── */
const html = {};
for (const f of PAGES){
  const s = html[f] = read(f);
  const pos = s.indexOf('<script src="fet-common.js'), first = s.search(/<script(?![^>]*\bsrc=)[^>]*>/);
  if (pos < 0 || pos > first) err(`${f}: must load fet-common.js before its own script`);
  if (s.includes('script.google.com')) err(`${f}: contains an Apps Script address — it belongs only in fet-common.js`);
  if (/\b(const|let|var)\s+(DEV_MODE|GOOGLE_SCRIPT_URL|PARTICIPANT_KEY)\b/.test(s)) err(`${f}: redefines a setting that lives in fet-common.js`);
  let bad = false;
  inlineScripts(s).forEach((code, i) => { try { new vm.Script(code, { filename: f }); } catch (e){ bad = true; err(`${f}: syntax error in script ${i + 1}: ${e.message}`); } });
  if (!bad) ok(`${f}: no syntax errors`);
  // links to other local pages / files
  const targets = new Set([...s.matchAll(/["'(]([\w-]+\.(?:html|js))(?=[?#"')])/g)].map(m => m[1]));
  const dead = [...targets].filter(t => !exists(t));
  if (dead.length) err(`${f}: links to file(s) that do not exist: ${dead.join(', ')}`);
  // fields of the old in-page form must not come back
  const pii = ['inp-fname', 'inp-lname', 'first_name', 'last_name', 'inp-telDay', 'inp-address', 'postal_code'].filter(x => s.includes(x));
  if (pii.length) err(`${f}: old name / address / phone fields found: ${pii.join(', ')}`);
}
ok('no page keeps its own copy of the settings; no old name/address/phone fields');

/* ── 4. texts in four languages ── */
const P1 = html['participant-info.html'], STQ = html['stq77-form.html'], SEP = html['sep-stq-form.html'], RES = html['results.html'];
['T', 'NICK_T', 'CONCERNS'].forEach(n => sameKeys('participant-info.html', n, grab(P1, n)));
sameKeys('consent.html', 'C_T', grab(html['consent.html'], 'C_T'));
const GATE = grab(P1, 'GATE_T');
sameKeys('participant-info.html', 'GATE_T', GATE);
{
  // the information letter (consent.html) and the consent statements that are ticked (participant-info.html)
  const CT = grab(html['consent.html'], 'CONSENT_TEXT'), EX = grab(common, 'FET_EXIT_T');
  if (!CT) err('consent.html: could not find CONSENT_TEXT');
  else if (GATE) {
    let bad = false;
    const shape = c => c ? c.sections.map(x => x.p.length).join(',') : 'missing';
    const empty = x => typeof x !== 'string' || !x.trim();
    for (const l of LANGS){
      const c = CT[l], g = GATE[l];
      if (!c){ bad = true; err(`consent.html: the information letter has no ${l} version`); continue; }
      if (!g || !Array.isArray(g.items)){ bad = true; err(`participant-info.html: the consent statements have no ${l} version`); continue; }
      if (shape(c) !== shape(CT.en)){ bad = true; err(`consent.html: the ${l} letter has different sections or paragraphs than the English one (${shape(c)} vs ${shape(CT.en)})`); }
      const all = [c.study, c.who, ...c.sections.flatMap(x => [x.h, ...x.p])];
      if (all.some(empty)){ bad = true; err(`consent.html: the ${l} letter has an empty text`); }
      if (g.items.length !== GATE.en.items.length || g.items.some(empty)){ bad = true; err(`participant-info.html: the ${l} consent statements differ in number from the English ones, or one is empty`); continue; }
      if (g.study !== c.study){ bad = true; err(`the ${l} study title on the consent screen (participant-info.html) differs from the one in the letter (consent.html)`); }
      if ((g.items[0].match(/\{[^{}]+\}/g) || []).length !== 1 || g.items.slice(1).some(x => /[{}]/.test(x))){ bad = true; err(`participant-info.html: the first ${l} consent statement must mark the link to the letter with {…} exactly once (and only that one)`); }
      if (EX && EX[l]){
        if (all.join(' ').split(EX[l].btn).length - 1 < 2){ bad = true; err(`consent.html: the ${l} letter must name the exit button exactly as it is labelled (“${EX[l].btn}”)`); }
        if (!g.items[2].includes(EX[l].btn)){ bad = true; err(`participant-info.html: the third ${l} consent statement must name the exit button exactly as it is labelled (“${EX[l].btn}”)`); }
      }
      if (!g.items[g.items.length - 1].includes(g.agree)){ bad = true; err(`participant-info.html: the last ${l} consent statement must name the agree button exactly as it is labelled (“${g.agree}”)`); }
    }
    if (!bad) ok(`consent: the letter has the same ${CT.en.sections.length} sections and the consent screen the same ${GATE.en.items.length} statements in 4 languages; both name the buttons as they are labelled`);
  }
}
sameKeys('fet-common.js', 'FET_EXIT_T', grab(common, 'FET_EXIT_T'));
const LABELS = grab(P1, 'LABELS');
if (!LABELS) err('participant-info.html: could not find LABELS');
else {
  const ids = new Set([...P1.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const allKeys = new Set(); Object.values(LABELS).forEach(o => Object.keys(o).forEach(k => allKeys.add(k)));
  const deadKeys = [...allKeys].filter(k => !ids.has(k));
  if (deadKeys.length) warn(`participant-info.html: LABELS has ${deadKeys.length} text(s) for fields that are not in the form: ${deadKeys.join(', ')}`);
  let bad = false;
  for (const l of LANGS){
    const miss = [...allKeys].filter(k => ids.has(k) && !(LABELS[l] && k in LABELS[l]));
    if (miss.length){ bad = true; err(`participant-info.html: LABELS.${l} is missing: ${miss.join(', ')}`); }
  }
  if (!bad) ok('participant-info.html: every field label exists in 4 languages');
}
sameKeys('stq77-form.html', 'UI', grab(STQ, 'UI'));
sameKeys('sep-stq-form.html', 'T', grab(SEP, 'T'));
sameKeys('results.html', 'TX', grab(RES, 'TX'));

/* ── 5. questionnaires ── */
const QS = grab(STQ, 'QUESTIONS');
if (!QS) err('stq77-form.html: could not find QUESTIONS');
else {
  let bad = false;
  for (const l of LANGS){
    const n = (QS[l] || []).length;
    if (n !== 77){ bad = true; err(`STQ-77 ${l}: ${n} items instead of 77`); }
    else if (QS[l].some(q => typeof q !== 'string' || !q.trim())){ bad = true; err(`STQ-77 ${l}: an item is empty`); }
  }
  if (!bad) ok('STQ-77: 77 items in each of 4 languages');
}
const QE = grab(SEP, 'QUESTIONS');
const total = Number((SEP.match(/const TOTAL\s*=\s*(\d+)/) || [])[1]);
if (!QE) err('sep-stq-form.html: could not find QUESTIONS');
else {
  let bad = false;
  const ref = QE.en || [];
  if (ref.length !== total){ bad = true; err(`SEP-STQ en: ${ref.length} items but TOTAL is ${total}`); }
  for (const l of LANGS.filter(x => x !== 'en')){
    const q = QE[l] || [];
    if (q.length !== ref.length){ bad = true; err(`SEP-STQ ${l}: ${q.length} items instead of ${ref.length} — every answer after the gap lands in the wrong column`); }
    const n = Math.min(q.length, ref.length);
    const firstShift = [...Array(n).keys()].find(i => q[i].s !== ref[i].s);
    if (firstShift !== undefined){ bad = true; err(`SEP-STQ ${l}: section order differs from English from item ${firstShift + 1} on`); }
    const flags = [...Array(n).keys()].filter(i => !!q[i].special !== !!ref[i].special).map(i => i + 1);
    if (flags.length){ bad = true; err(`SEP-STQ ${l}: item(s) ${flags.join(', ')} should have the same "special" (1–10 scale labels) mark as English`); }
  }
  if (!bad) ok(`SEP-STQ: ${total} items, same sections, in each of 4 languages`);
}

/* ── 6. scoring key: page vs Apps Script (only if the script is in this folder) ── */
const gsPath = fs.readdirSync(ROOT).filter(f => /^Code_v\d+\.gs$/.test(f))
  .sort((a, b) => Number(b.match(/\d+/)[0]) - Number(a.match(/\d+/)[0]))[0];      // newest Code_vN.gs in the project folder
if (!gsPath) warn('Apps Script source not found next to the site — scoring key not compared');
else {
  const norm = o => JSON.stringify(Object.keys(o).sort().map(k => [k, [...o[k].items].sort((a, b) => a - b), [...(o[k].rev || o[k].reversed || [])].sort((a, b) => a - b)]));
  try {
    const a = grab(RES, 'STQ_SCALES'), b = grab(read(gsPath), 'STQ_SCALES');
    if (norm(a) === norm(b)) ok(`STQ-77 scoring key is identical in results.html and ${gsPath}`);
    else err(`STQ-77 scoring key differs between results.html and ${gsPath}`);
  } catch (e){ warn(`could not compare the scoring key with ${gsPath}: ${e.message}`); }
}

report();

function report(){
  const line = (mark, list) => list.forEach(m => console.log(`  ${mark} ${m}`));
  console.log(`\nFET site check — ${ROOT}\n`);
  line('✓', passed);
  if (warnings.length){ console.log(''); line('!', warnings); }
  if (errors.length){ console.log(''); line('✗', errors); }
  console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)\n`);
  process.exit(errors.length ? 1 : 0);
}
