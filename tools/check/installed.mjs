import assert from 'node:assert/strict';
import {runDesktop} from './desktop-harness.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
const [edition,version,action]=process.argv.slice(2);
assert(process.env.LY_QA_BIN && /^[0-9a-f]{16}$/.test(process.env.LY_QA_TEST_ID));
await runDesktop(async({ev,info,check,report})=>{
  report.version=info.version;report.edition=info.edition;
  assert.equal(info.version,version);assert.equal(info.edition,edition);
  report.themes=await ev("Array.from(document.querySelectorAll('#themeCards [data-theme-opt]'),c=>c.dataset.themeOpt)");
  assert.deepEqual(report.themes,['mist','rain','ink','night','maple']);
  await ev('window.__ensureStudyData()');
  report.scope=await ev('[Object.keys(BOOKS_STRUCT_INDEX).length,LIUYAO_LIBRARY.notes.length,Object.keys(__NOTE_TEXT).length,LESSONS.filter(r=>r.text).length]');
  const targets=await ev('Array.from(new Set(Object.values(BOOKS_STRUCT_INDEX).map(x=>x.f))).sort()');
  report.uniqueBooks=targets.length;
  assert.deepEqual(report.scope,edition==='public'?[0,0,0,0]:[32,4,4,16]);
  assert.deepEqual(targets,edition==='public'?[]:Array.from({length:20},(_,i)=>'s'+String(i+1).padStart(2,'0')+'.json'));
  for(const name of ['study','cast','case','settings','home']){
    await ev('CApp.route('+JSON.stringify(name)+')');await sleep(220);
    if(name==='settings'){
      report.bookNotice=await ev("document.getElementById('deskDataState')?.textContent");
      assert.match(report.bookNotice,edition==='public'?/仅含目录/:/可阅读内置书文/);
    }
    assert(await ev("!document.querySelector('#view-"+name+"').hidden"));
  }
  const query='候选升级回归记录';
  if(action==='seed'){
    assert(await check("return CApp.updateCase({...CApp.cases()[0],q:'"+query+"',background:'保留背景'})"));
    await ev("document.querySelector('[data-theme-opt=rain]').click()");await sleep(600);
  }
  if(action!=='smoke'){
    report.dataRetained=await check("return (await CCaseStore.loadAll()).filter(x=>x.q==='候选升级回归记录'&&x.background==='保留背景').length===1");
    assert(report.dataRetained);
    assert.equal(await ev("document.documentElement.dataset.theme"),'rain');
  }
  report.jsError=await ev("document.documentElement.dataset.jsError||null");
  assert.equal(report.jsError,null);
});
