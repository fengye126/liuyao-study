const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const inbox=require('../../app/mobile-inbox');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'liuyao-inbox-'));
const file=inbox.fileOf(dir);
try{
  const seed={kind:'newPending',text:'测试'};
  const items=Array.from({length:inbox.MAX_ITEMS},(_,i)=>({...seed,id:String(i)}));
  inbox.save(dir,{items});
  const before=fs.readFileSync(file);
  assert.throws(()=>inbox.append(dir,seed),{code:'INBOX_FULL'});
  assert.deepEqual(fs.readFileSync(file),before);
  inbox.ack(dir,'1');
  assert.throws(()=>inbox.append(dir,{...seed,text:'x'.repeat(inbox.MAX_TEXT+1)}));
  const last=inbox.append(dir,seed);
  const rows=inbox.list(dir);
  assert.equal(rows.length,inbox.MAX_ITEMS);
  assert.equal(rows[0].id,'0');assert.equal(rows.at(-1).id,last.id);
  for(const invalid of ['{','{"items":null}']){
    fs.writeFileSync(file,invalid);
    assert.throws(()=>inbox.append(dir,seed));
    assert.throws(()=>inbox.ack(dir,'0'));
    assert.equal(fs.readFileSync(file,'utf8'),invalid);
  }
  console.log('PASS 收件箱容量保护、确认后再提交、超长拦截、损坏文件保留');
}finally{
  if(fs.existsSync(file))fs.unlinkSync(file);
  fs.rmdirSync(dir);
}
