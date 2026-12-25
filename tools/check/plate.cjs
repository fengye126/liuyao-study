// 自初爻至上爻，以八宫变序及纳甲表独立生成预期值。
const assert=require('node:assert/strict');
global.window=global;
require('../../app/renderer/vendor/liuyao.js');
const tables=[
 ['kun','土','乙癸','未巳卯丑亥酉'],['zhen','木','庚庚','子寅辰午申戌'],
 ['kan','水','戊戊','寅辰午申戌子'],['dui','金','丁丁','巳卯丑亥酉未'],
 ['gen','土','丙丙','辰午申戌子寅'],['li','火','己己','卯丑亥酉未巳'],
 ['xun','木','辛辛','丑亥酉未巳卯'],['qian','金','甲壬','子寅辰午申戌']
];
const elements='木火土金水',relations=['兄弟','子孙','妻财','官鬼','父母'];
const bits=n=>Array.from({length:6},(_,i)=>(n>>i)&1);
const lines=(n,m)=>bits(n).map((y,i)=>(m>>i&1?'old_':'young_')+(y?'yang':'yin'));
const date=new Date('2026-02-17T12:00:00+08:00'), seen=new Set();
for(let p=0;p<8;p++){
 const [name,elem]=tables[p];
 for(const [step,mask] of [0,1,3,7,15,31,23,16].entries()){
  const n=(p*9)^mask, base=lines(n,0), info=LiuYao.getHexagramInfo(base),shi=[5,0,1,2,3,4,3,2][step];
  seen.add(n);
  assert.deepEqual([info.palaceName,info.palaceElement,info.shiIndex],[name,elem,shi]);
  for(let m=0;m<64;m++){
   const transformed=LiuYao.getTransformedHexagram({lines:lines(n,m)}).lines;
   assert.deepEqual(transformed.map(x=>+x.endsWith('_yang')),bits(n^m));
   const rows=LiuYao.getNaJiaData({lines:transformed},date,'甲',elem);
   assert.equal(rows.length,6);
   rows.forEach((r,i)=>{
    const table=tables[((n^m)>>(i<3?0:3))&7],branch=table[3][i];
    const el='水土木木土火火土金金土水'['子丑寅卯辰巳午未申酉戌亥'.indexOf(branch)];
    assert.deepEqual([r.stem,r.branch,r.fiveElement,r.liuQin],[table[2][+(i>=3)],branch,el,relations[(elements.indexOf(el)-elements.indexOf(elem)+5)%5]]);
    if(!m)assert.equal(r.shiYing,i===shi?'世':i===(shi+3)%6?'应':'');
   });
  }
 }
}
assert.equal(seen.size,64);
console.log('通过 64 卦宫属和世应、4096 组动变、24576 爻纳甲与按本宫定六亲');
