"""制作独立身份的候选包。只在临时目录组装允许进入发行版的文件。"""
import argparse, json, os, shutil, subprocess, tempfile
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
app = repo / 'app'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('edition', choices=['public', 'personal'])
parser.add_argument('--installer', action='store_true')
parser.add_argument('--revision', type=int, default=8)
parser.add_argument('--output', type=Path)
args = parser.parse_args()
if not 1 <= args.revision <= 65535:
    parser.error('测试修订号范围为 1 至 65535')
edition = args.edition
out = (args.output or app/'out'/f'{edition}-qa{args.revision}').resolve()
if out.exists():
    parser.error('为保留已有构建，请提供新的 --output 目录')
out.mkdir(parents=True)
def load(path):
    return json.loads(path.read_bytes())

with tempfile.TemporaryDirectory(prefix='liuyao-qa-') as temp:
    stage = Path(temp)
    pkg = load(app/'package.json')
    title = '六爻书房' + ('公开验收版' if edition == 'public' else '个人验收版')
    pkg.update(candidateEdition=edition, name='liuyao-shufang-qa-'+edition, version=f"1.0.{args.revision}-qa")
    cfg = pkg['build']
    cfg.pop('publish', None)
    cfg.update(appId='com.liuyao.shufang.ink108.'+edition, productName=title,
               electronDist=str(app/'node_modules/electron/dist'))
    cfg['directories']['output'] = str(out)
    cfg['win'].update(signExecutable=False, artifactName='liuyao-'+edition+'-'+pkg['version']+'-setup.exe')
    cfg['nsis'].update(shortcutName=title, createDesktopShortcut=False, createStartMenuShortcut=False,
                       runAfterFinish=False, perMachine=False, allowElevation=False)
    (stage/'package.json').write_text(json.dumps(pkg,ensure_ascii=False,indent=2),encoding='utf8')
    for name in ('books-store','lan','library-paths','main','media-library','mobile-inbox','pdf-view','preload'):
        shutil.copy2(app/(name+'.js'),stage)
    shutil.copytree(app/'build',stage/'build')
    for name, meta in load(app/'package-lock.json')['packages'].items():
        if name and not meta.get('dev'):
            shutil.copytree(app/name,stage/name,ignore=shutil.ignore_patterns('node_modules'))
    def exclude(folder, names):
        blocked = {'books.js','data.json','config.json','mobile-inbox.json','peers.json','.git'}
        if edition=='public':
            blocked.update({'book-imgs','books-struct','books-struct-index.js','notes-text.js','lessons-manifest.js','library.js'})
        return set(names) & blocked
    shutil.copytree(app/'renderer',stage/'renderer',ignore=exclude)
    if edition=='public':
        subprocess.run(['node',repo/'tools/build/catalog.cjs',stage],cwd=repo,check=True)
    subprocess.run(['node',app/'node_modules/electron-builder/cli.js','--win',
                    'nsis' if args.installer else '--dir','--publish','never'],cwd=stage,check=True,
                    env={**os.environ, 'CSC_IDENTITY_AUTO_DISCOVERY':'false'})
    subprocess.run(['node',repo/'tools/check/edition.cjs',out/'win-unpacked/resources/app.asar',edition],check=True,cwd=repo)
print(out)
