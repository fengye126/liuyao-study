import {runDesktop} from './desktop-harness.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// UTC 04:00, Astronomy Engine 2.1.19 视太阳赤经与格林尼治视恒星时之差。
// EquatorFromVector(RotateVector(Rotation_EQJ_EQD(t),GeoVector(Body.Sun,t,true))).ra
// 归一化到 ±12 小时后乘 60。每月 1/11/21 日各取一个参考点。
const dates=JSON.parse(readFileSync(new URL('solar-reference.json',import.meta.url)));
await runDesktop(async({ev,check,report})=>{
  const measured=await ev('('+JSON.stringify(dates.map(x=>x[0]))+').map(s=>CBoundaryProbe.solarEotMinutes(new Date(s+"T04:00Z")))');
  report.eotCount=dates.length;
  report.maxErrorSeconds=Math.max(...dates.map((x,i)=>Math.abs(x[1]-measured[i])*60));
  assert(report.maxErrorSeconds<10);
  report.leap=await check(`
    return ['2023-03-21','2023-03-22','2023-04-19','2023-04-20','2025-07-24','2025-07-25','2025-08-22','2025-08-23'].map(s=>CComputeAstro(new Date(s+'T12:00:00+08:00')).lunarDate.slice(5))`);
  assert.deepEqual(report.leap,['二月三十','闰二月初一','闰二月廿九','三月初一','六月三十','闰六月初一','闰六月廿九','七月初一']);
  report.terms=await check(`
    return [[0,140],[5,70]].map(([minute,longitude])=>{
      const a=CComputeAstro(new Date('2026-02-04T04:0'+minute+':00+08:00'),{trueSolar:true,longitude});
      return [a.year,a.month,a.hour.slice(1,2)];
    })`);
  assert.deepEqual(report.terms,[['乙巳年','己丑月','卯'],['丙午年','庚寅月','子']]);
  report.midnight=await check(`
    return [70,140].map(longitude=>{
      const t=longitude===70?'2026-11-24T00:15:00+08:00':'2026-11-23T23:35:00+08:00';
      return CComputeAstro(new Date(t),{trueSolar:true,longitude,ziMode:'00'}).day;
    })`);
  assert.deepEqual(report.midnight,['辛丑日','壬寅日']);
  const charts=await check(`
    return Array.from({length:64},(_,n)=>CBoundaryProbe.chart(Array.from({length:6},(_,i)=>n>>i&1?'young_yang':'young_yin')).caseRows)`);
  let hidden=0;const diff=[];
  for(const [n,rows] of charts.entries()){
    const kin=new Set(rows.map(r=>r.kin));
    for(const row of rows){
      const expected=kin.has(row.fuKin)?'':row.fullFu;
      if(expected)hidden++;
      if(expected!==row.fu)diff.push([n,row.pos,expected,row.fu]);
    }
  }
  report.fu={checked:384,hidden,mismatches:diff.length,example:diff.slice(0,3)};
  assert.equal(charts[62][1].fu,'妻财 甲寅木');
  assert.equal(diff.length,0);
  const result=await check(`
    const branches='子丑寅卯辰巳午未申酉戌亥',stems='甲乙丙丁戊己庚辛壬癸';
    const byStem=['丑未 子申 亥酉 亥酉 丑未 子申 午寅 午寅 卯巳 卯巳'.split(' '),'寅卯巳午巳午申酉亥子','卯寅午巳午巳酉申子亥','巳午申酉申酉亥子寅卯'];
    const rows=Array.from(branches.slice(0,6),(branch,i)=>({branch,pos:i+1}));
    const other=Array.from(branches.slice(6),(branch,i)=>({branch,pos:i+1}));
    let checked=0;
    for(let day=0;day<60;day++)for(let m=0;m<12;m++){
      const stars=CBoundaryProbe.starCalc({day:stems[day%10]+branches[day%12],monthZhi:branches[m]},rows,other);
      const head=(day%4)*-3;
      const expected=byStem.map(t=>t[day%10]).concat([2,9,0,4,10,5,6].map(n=>branches[(head+n+12)%12]),branches[(m+11)%12],branches[(Math.floor((m+1)/3)*3+7)%12]);
      if(stars.length!==13)throw Error('star count');
      for(const [i,s] of stars.entries()){
        const hits=list=>list.filter(r=>expected[i].includes(r.branch)).map(r=>r.pos).join();
        if(s.branches.join('')!==expected[i]||s.hits.join()!==hits(rows)||s.bianHits.join()!==hits(other))throw Error(s.name+' '+day+' '+m);
        checked++;
      }
    }
    return checked`);
  report.starChecks=result;
  assert.equal(result,9360);
});
