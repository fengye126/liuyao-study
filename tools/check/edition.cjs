const fs=require('node:fs'), path=require('node:path'),assert=require('node:assert/strict');
const asar=require('../../app/node_modules/@electron/asar');
const [archive,edition]=process.argv.slice(2);
const read=f=>asar.extractFile(archive,path.normalize(f)).toString('utf8');
const files=asar.listPackage(archive).map(x=>x.slice(1)).filter(x=>!asar.statFile(archive,x).files).map(f=>f.replaceAll('\\','/'));
const pkg=JSON.parse(read('package.json'));
assert.deepEqual(files.filter(f=>f==='renderer/ui/film.css'||f.startsWith('renderer/ui/assets/v200/')),[]);
const themeIds=[...read('renderer/index.html').matchAll(/data-theme-opt="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(themeIds,['mist','rain','ink','night','maple']);
for(const f of ['index.html','core/bootstrap.js','core/app-core.js','ui/v083.js']){
  assert.doesNotMatch(read('renderer/'+f),/filmCards|data-film|filmBase|film-(pine|river|bamboo|plum|night)/);
}
assert.equal(pkg.candidateEdition,edition);
assert.equal(pkg.name,'liuyao-shufang-qa-'+edition);
const getData=f=>JSON.parse(read('renderer/data/'+f+'.js').split(/^\s*window\.\w+\s*=\s*/m).at(-1).replace(/;\s*$/,''));
const lib=getData('library'), lessons=getData('lessons-manifest');
const index=getData('books-struct-index');
const targets=[...new Set(Object.values(index).map(x=>x.f))].sort();
assert.deepEqual(targets,files.filter(f=>f.startsWith('renderer/data/books-struct/')).map(f=>path.basename(f)).sort());
assert.equal(Object.keys(index).length,edition==='public'?0:32);
const listed={themeIds,aliases:Object.keys(index).length,edition,version:pkg.version,files:files.length,books:lib.books.length,notes:lib.notes.length,
 bookData:files.filter(f=>f.includes('/books-struct/')).length,
 bookImages:files.filter(f=>f.includes('/book-imgs/')).length,lessons:lessons.length,transcripts:lessons.filter(x=>x.text).length,
 externalOrUser:files.filter(f=>/(^|\/)(books\.js|mobile-inbox\.json|data\.json|config\.json|peers\.json)$|\.(pdf|docx?|mp3|mp4|wav|m4a|ldb)$/i.test(f))};
assert.deepEqual(listed.externalOrUser,[]);
assert.equal(listed.books,152);
assert.equal(listed.lessons,172);
if(edition==='public'){
  assert.equal(lib.catalogOnly,true);
  assert.equal(read('renderer/core/notes-text.js').trim(),'window.__NOTE_TEXT = {};');
  assert.deepEqual(getData('books-struct-index'),{});
  assert.equal(listed.bookImages+listed.notes+listed.transcripts+listed.bookData,0);
  for(const file of files.filter(f=>f.startsWith('renderer/data/')))assert(['library','almanac','books-struct-index','media','media-index','lessons-manifest'].includes(path.basename(file,'.js')),file);
}else{
  assert.deepEqual([listed.bookImages,listed.notes,listed.transcripts,listed.bookData],[29,4,16,20]);
  for(const f of files.filter(f=>f.startsWith('renderer/data/')||f.endsWith('notes-text.js')))
    assert(fs.readFileSync(path.resolve(__dirname,'../../app',f)).equals(asar.extractFile(archive,path.normalize(f))),f);
}
console.log('PASS',JSON.stringify(listed));
