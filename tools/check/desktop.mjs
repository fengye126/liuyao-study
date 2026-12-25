import {runDesktop} from './desktop-harness.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
await runDesktop(async ({ev,check,report,info,port})=>{
const labels = await ev("Array.from(document.querySelectorAll('[data-app-version]'), el => el.textContent)");
assert.equal(labels.length, 2);
assert(labels.every(label => label === 'v' + info.version));
report.versionLabels = labels;
await ev("location.search='?selftest=1'");
await sleep(3500);
for(let i=0;i<30;i++){
 const result=await ev("document.querySelector('#selftest')?.textContent");
 if(result?.includes('SELFTEST')){report.self=result.split('\n');break}
 await sleep(500)
}
if(!report.self)report.error=await ev('document.documentElement.dataset');
assert.match(report.self?.[0]||'',/^SELFTEST PASS/);
assert(Number(report.self[0].match(/(\d+) pass/)[1])>=59);
});
