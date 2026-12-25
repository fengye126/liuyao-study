const path=require('path'),fs=require('fs'),a=require('../../app/node_modules/@electron/asar');
global.window=global;require('../../app/renderer/data/library.js'); require('../../app/renderer/data/media-index.js');
const dir=process.env.LIUYAO_MEDIA_ROOT;
if(!dir || !process.argv[2] || !process.argv[3])throw Error('设置 LIUYAO_MEDIA_ROOT，指定检查输出目录和 app.asar');
fs.mkdirSync(process.argv[2],{recursive:true});
const books=LIUYAO_LIBRARY.books.map(b=>{
 const link=require('../../app/library-paths').resolveLocalBookHref('../05_书房/'+b.file,path.resolve('app'),dir);
 return {id:b.id,ext:b.ext,path:link.startsWith('file:')?require('url').fileURLToPath(link):null}
})
const media=MEDIA_INDEX.items.map(i=>({...i,path:path.join(dir,i.rel)}))
const data=path.resolve(process.argv[3])
const names=a.listPackage(data).map(x=>x.slice(1)).filter(x=>!a.statFile(data,x).files);
const structured=names.filter(x=>/books-struct[\\/]s\d+.json$/.test(x)).map(f=>{const b=a.extractFile(data,f);const book=JSON.parse(b);return {id:book.id,file:path.basename(f),bytes:b.length,blocks:book.blocks.length,chars:book.blocks.reduce((n,b)=>n+(b.s||'').length,0)}})
const notes=a.extractFile(data,path.normalize('renderer/core/notes-text.js'))
const images=names.filter(x=>/book-imgs[\\/]/.test(x));
const report={
 asarSha256:require('crypto').createHash('sha256').update(fs.readFileSync(data)).digest('hex'),
 structured,notesBytes:notes.length,bookImages:images.length,bookImageBytes:images.reduce((n,f)=>n+a.extractFile(data,f).length,0),
 mediaFiles:names.filter(f=>/\.(mp3|mp4|pdf|docx?|wav|m4a)$/i.test(f)),personalFiles:names.filter(f=>/(^|[\\/])(data\.json|config\.json|mobile-inbox\.json|peers\.json)$/.test(f))};
const save=(n,x)=>fs.writeFileSync(path.join(process.argv[2],n+'.json'),JSON.stringify(x,null,2))
save('发布内容',report);save('资料定位',{books,media})
console.log(books.filter(b=>b.path).length,structured.length,notes.length)
