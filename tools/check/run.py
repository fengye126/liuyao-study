"""主线自检。Windows 上从仓库根目录运行 python tools/check/run.py [--desktop] [--media]。"""
import argparse
import re
import subprocess
import sys
import tempfile
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
app = repo / 'app'
here = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--desktop', action='store_true', help='另跑隔离桌面、备份及手机页回环')
parser.add_argument('--performance',action='store_true',help='另测启动、切页、筛选和键盘操作，按重复工作次数验收')
parser.add_argument('--media', action='store_true', help='另测本机资料，需要指定 LIUYAO_MEDIA_ROOT')
args = parser.parse_args()

def run(*cmd):
    subprocess.run(cmd, check=True, cwd=repo)

# 主线只保留水墨五主题，同样的约束还会在两种候选 ASAR 上检查。
renderer = app/'renderer'
theme_ids = re.findall(r'data-theme-opt="([^"]+)"', (renderer/'index.html').read_text(encoding='utf8'))
if theme_ids != ['mist','rain','ink','night','maple'] or (renderer/'ui/film.css').exists() or any((renderer/'ui/assets/v200').rglob('*')):
    raise SystemExit('水墨五主题基线不符，请检查独立对照版素材是否误入主线')
print('PASS 主线只包含水墨五主题', flush=True)

files = [*app.glob('*.js'), *(app/'renderer').rglob('*.js'), *here.glob('*.cjs'),
         *here.glob('*.mjs'), repo/'tools/dev-start.cjs']
for file in files:
    run('node', '--check', file)
    if file.is_relative_to(app) and any(b in file.read_bytes() for b in
            (b'BaiduNetdiskDownload', '09_原型'.encode(), 'D:/六爻工具'.encode())):
        raise SystemExit(f'发现开发目录引用 {file}')
print(f'语法通过 {len(files)} 个文件，应用脚本未匹配已知开发路径', flush=True)
for script in ('astro_golden.cjs','plate.cjs','inbox.cjs'):
    run('node', here/script)
with tempfile.TemporaryDirectory(prefix='liuyao-check-') as temp:
    archives = []
    for name in ('a','b'):
        out = Path(temp) / name
        run(sys.executable, '-X', 'utf8', repo/'tools/build/run.py', '--output', out)
        archives.append(out/'win-unpacked/resources/app.asar')
    run('node', here/'package_smoke.cjs', *archives)
if args.desktop:
    for script in ('desktop.mjs','storage.mjs','case-flow.mjs','study-flow.mjs','interactions.mjs','boundaries.mjs','lan.cjs'):
        run('node', here/script)
if args.performance:
    run('node', here/'performance.mjs')
if args.media:
    run('node', here/'media.mjs')
print('PASS 本次选定的检查全部通过')
