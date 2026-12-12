import { isDeepStrictEqual } from 'node:util';
import { advise } from './adviser.js';
import { rehearse } from './checkpoint.js';
import { compare, limits } from './settlement.js';
import { compatibilityWindow } from './window.js';

const styles = `
*{box-sizing:border-box}
body{margin:0;background:#f6f5ef;color:#183931;font:16px/1.52 system-ui,sans-serif}
main{max-width:1000px;margin:auto;padding:28px 32px 60px}
header,summary{display:flex;align-items:center;justify-content:space-between;gap:12px}
header{border-bottom:1px solid #becbc4;padding-bottom:16px}
small,.tag,th{font:600 12px/1.4 ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase}
h1,h2,p{margin:0 0 12px}
h1{font:normal clamp(34px,5vw,56px)/1.08 Georgia,serif;letter-spacing:-.03em;margin-top:28px}
h2{font-size:21px;line-height:1.3}
p{max-width:76ch}
.intro{color:#436159}
.metrics,.choice{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:24px 0}
.metrics div{padding:14px 20px;background:#143f37;color:white;border-radius:8px}
.metrics b{display:block;font-size:30px;font-weight:500;font-variant-numeric:tabular-nums}
.metrics small{color:#b7e1d0}
.choice{gap:4px;margin-bottom:8px}
label{cursor:pointer;padding:12px;text-align:center;background:#e3e8df;border-radius:6px;font-weight:600}
input{position:absolute;opacity:0;width:1px;height:1px}
#wrong:checked~.choice label[for=wrong],#pause:checked~.choice label[for=pause],#fixed:checked~.choice label[for=fixed]{background:#143f37;color:white}
input:focus-visible~.choice{outline:3px solid #ad5618;outline-offset:3px}
article,details{background:#fffefa;border:1px solid #ccd4ca;border-radius:8px;padding:22px;margin-bottom:16px}
article{display:none}
#wrong:checked~.wrong,#pause:checked~.pause,#fixed:checked~.fixed{display:block}
.tag{display:inline-block;background:#ffeadb;color:#8e350f;padding:5px 9px;border-radius:5px;margin-bottom:12px}
.fixed .tag,.pass{background:#dbf0e5;color:#10553e}
table{width:100%;border-collapse:collapse;margin:16px 0;text-align:left;font-variant-numeric:tabular-nums}
th,td{padding:10px;border-bottom:1px solid #dae1d8}
th{color:#516158}
.matrix td{text-align:center}
.matrix th{text-align:center}
code{overflow-wrap:anywhere;font-size:.91em}
summary{cursor:pointer;display:list-item;font-weight:650}
summary+*{margin-top:14px}
footer{color:#495f58;font-size:14px}
@media(max-width:620px){
 main{padding:16px}header{font-size:13px}small,th{font-size:10px}
 .metrics{gap:4px}.metrics div{padding:10px}.metrics b{font-size:23px}
 label,td{font-size:13px}label,th,td{padding:6px 4px}article,details{padding:13px}td{overflow-wrap:anywhere}}
@media print{.choice,input{display:none}article{display:block;break-inside:avoid}main{padding:0}body{background:white}}
`;

function escapeText(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function proof(report: ReturnType<typeof rehearse>) {
  const { after, checkpoint, active, postings } = report;
  const recovered = isDeepStrictEqual(after, checkpoint);
  if (after.input !== checkpoint.input || (report.decision !== 'matched' && !recovered)) {
    throw new Error('Cannot verify the checkpoint');
  }
  return `<p><b>${report.replayed} receipts replayed</b> · ${postings.missing} missing postings · ${postings.duplicate} duplicates</p>
    <p>Active input <code>${escapeText(active.input)}</code> · Settlement <code>${escapeText(active.settlement)}</code></p>
    <details><summary>Inspect checkpoint and batch hashes</summary>
    <p>The script hash identifies the verified input sent to Python.</p>
    <p>${recovered ? 'All files match the first checkpoint.' : 'The upgraded sales input remains. The journal changed and the book is absent.'}</p>
    ${(['input', 'journal', 'config', 'book', 'script'] as const).map(key =>
      `<p><b>${key}</b> · checkpoint<br><code>${escapeText(checkpoint[key] ?? 'absent')}</code><br>after<br><code>${escapeText(after[key] ?? 'absent')}</code></p>`).join('')}
    </details>`;
}

/** Build entirely from fixed synthetic operations. No user files, scripts or external assets. */
export function reviewHtml() {
  const plan = advise('winter');
  const shadow = compare('fallback');
  const failures = new Set(shadow.cutoff.mismatches.map(d => d.id));
  const calendar = compare('calendar');
  const wrong = rehearse('calendar');
  const paused = rehearse('interrupt');
  const fixed = rehearse('weekday');
  const window = compatibilityWindow();
  const amounts = wrong.differences.filter(d => d.field === 'paid');
  if (wrong.decision !== 'blocked' || paused.decision !== 'interrupted' || fixed.decision !== 'matched'
      || plan.proposal !== 'calendar' || shadow.connected.mismatches.length
      || !shadow.connected.reads.length || !failures.size
      || !isDeepStrictEqual(calendar.connected.mismatches, calendar.cutoff.mismatches)
      || !isDeepStrictEqual(calendar.cutoff.mismatches, wrong.differences)
      || !amounts.length || !window.order.length) throw new Error('Unexpected fixture outcome');
  const net = amounts.reduce((sum, d) => sum + Number(d.actual) - Number(d.expected), 0);
  const money = (value: unknown) => (Number(value) / 100).toFixed(2);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Closing the old book | Renewal Engine</title><style>${styles}</style></head>
<body><main><header><strong>Renewal Engine</strong><small>Shop / Q1 2024 / synthetic</small></header>
<h1>${net === 0 ? 'The totals match. The dates don’t.' : 'The payments changed.'}</h1>
<p class="intro">Fallback matches with the book connected. Deny access and ${failures.size} transactions fail.
Calendar end misplaces ${amounts.length} payouts with or without the book. The table below shows that separate rule error.</p>
<div class="metrics">
<div><small>Old book calls</small><b>${shadow.connected.reads.length}</b></div>
<div><small>Wrong payouts</small><b>${amounts.length}</b></div>
<div><small>Net difference</small><b>${money(net)}</b></div></div>
<p>The local model fit ${plan.examples} examples from January and February. Compare the three rehearsals before choosing a closing rule.</p>
<input id="wrong" name="view" type="radio" checked><input id="pause" name="view" type="radio"><input id="fixed" name="view" type="radio">
<div class="choice"><label for="wrong">Wrong rule</label><label for="pause">Interruption</label><label for="fixed">Correction</label></div>
<article class="wrong"><span class="tag">Step 2 blocked</span><h2>Calendar end moved the reserve</h2>
<p>Trade payouts in currency units. Check each day before reconciling the monthly total.</p>
<table><thead><tr><th>Transaction</th><th>Expected</th><th>Proposed</th><th>Change</th></tr></thead>
<tbody>${amounts.map(d => `<tr><td>${escapeText(d.id)}</td><td>${money(d.expected)}</td><td>${money(d.actual)}</td>
<td>${money(Number(d.actual) - Number(d.expected))}</td></tr>`).join('')}</tbody></table>
<p>The old journal and closing book were restored. The new sales format survived.</p>${proof(wrong)}</article>
<article class="pause"><span class="tag">Step 2 interrupted</span><h2>Recovered after ${paused.partialRows} rows</h2>
<p>The controller replaced the partial journal with the saved one and checked every posting. A hard crash was not simulated.</p>${proof(paused)}</article>
<article class="fixed"><span class="tag">Matched declared cases</span><h2>Close on the last weekday</h2>
<p>The trade reserve now falls on Friday, March 29. With the old file removed, the deliberate missing-hold control caught ${fixed.probes.length} cases. Review holidays separately.</p>${proof(fixed)}</article>
<details open><summary>Which release can go first?</summary>
<p>Matching receipts out of ${shadow.cases}. Mixed traffic shows the lower count across both encoding orders. The dual reader is needed before the feed can change.</p>
<table class="matrix"><thead><tr><th>Feed</th><th>Old</th><th>Dual</th><th>New</th></tr></thead>
<tbody>${['tab', 'mixed', 'json'].map(feed => `<tr><th>${feed}</th>${window.matrix.filter(c => c.feed === feed)
    .map(c => c.failure ? '<td>Blocked</td>' : `<td class="pass">${c.matched}</td>`).join('')}</tr>`).join('')}</tbody></table>
<p>${escapeText(window.guard)}</p></details>
<footer><b>Unmeasured</b> · ${escapeText([...limits, 'live queues', 'hard crashes'].join(', '))}.
<br>Fixture shop/1 · Node ${escapeText(fixed.runtime.node)} · Python ${escapeText(fixed.runtime.python)} · Local rehearsal only</footer>
</main></body></html>\n`;
}
