import json,sys,hashlib,logging
from pathlib import Path
from PIL import Image
import olefile
from zipfile import ZipFile
from xml.etree import ElementTree
from pypdf import PdfReader
from collections import Counter,defaultdict
logging.disable(logging.WARNING)
root=Path(sys.argv[1])
d=json.loads((root/'资料定位.json').read_bytes())
s=json.loads((root/'发布内容.json').read_bytes())
stats=Counter();bad=[];dups=defaultdict(list)
for b in d['books']:
 try:
  assert b['path']
  p=Path(b['path']);assert p.stat().st_size>0
  with p.open('rb') as file:
   h=file.read(12)
   if b['ext']=='pdf':
    pdf=PdfReader(file,strict=False);assert len(pdf.pages)>0
    _=pdf.pages[0].mediabox,pdf.pages[-1].mediabox
   elif b['ext']=='docx' or h.startswith(b'PK'):
    with ZipFile(p) as archive:
     assert archive.testzip() is None
     assert ElementTree.fromstring(archive.read('word/document.xml')).tag.endswith('document')
   elif b['ext']=='doc':
    if h.startswith(b'{\\rtf'):assert p.read_bytes().rstrip().endswith(b'}')
    else:
     with olefile.OleFileIO(str(p)) as doc:
      stream=doc.openstream('WordDocument').read()
      assert len(stream)>32 and stream[:2]==b'\xec\xa5'
   elif b['ext']=='txt':
    raw=p.read_bytes()
    for encoding in ('utf-8-sig','gb18030','utf-16'):
     try:
      if raw.decode(encoding).strip():break
     except UnicodeError:pass
    else:raise ValueError('无法解码文本')
  stats[b['ext']]+=1
 except Exception as e:bad.append([b['id'],type(e).__name__,str(e)[:120]])
for f in d['media']:
 try:
  p=Path(f['path'])
  if p.stat().st_size!=f['bytes']:stats['sizeMismatch']+=1
  if p.suffix.lower() in ['.jpg','.jpeg','.png']:
   with Image.open(p) as im:im.load()
   stats['image']+=1
  else:
   with p.open('rb') as audio:dups[hashlib.file_digest(audio,'sha256').hexdigest()].append(p.name)
   stats['audio']+=1
 except Exception as e:bad.append([f['rel'],type(e).__name__,str(e)[:120]])
stats['structuredBlocks']=sum(x['blocks'] for x in s['structured'])
stats['structuredBytes']=sum(x['bytes'] for x in s['structured'])
stats['structuredChars']=sum(x['chars'] for x in s['structured'])
report={'stats':stats,'issues':bad,'dup_audio':[g for g in dups.values() if len(g)>1]}
print(stats,len(bad),len(report['dup_audio']),bad[:3])
(root/'资料检查.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')

if bad or stats['sizeMismatch']:sys.exit(1)
