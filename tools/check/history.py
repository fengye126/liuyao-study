"""只读复制正式资料。仅在临时目录中运行离线恢复；不输出用户内容。"""
from pathlib import Path
import argparse, tempfile, shutil, os, json, subprocess, hashlib

repo = Path(__file__).resolve().parents[2]
roaming = Path(os.environ['APPDATA'])
profile = roaming/'liuyao-shufang'
data = roaming/'六爻书房'
exe = Path(os.environ['LOCALAPPDATA'])/'LiuyaoStudyDev/electron-38.8.6/electron.exe'
if not exe.is_file():
    exe = repo/'app/node_modules/electron/dist/electron.exe'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--archive-only', type=Path, help='只验证当前账户的受保护副本，不读取正在使用的正式库')
archive = parser.parse_args().archive_only
if archive:
    archive = archive.resolve(strict=True)
    targets = []
else:
    targets = [profile/'Local Storage/leveldb',profile/'IndexedDB/file__0.indexeddb.leveldb',data/'data.json']
    targets += sorted((data/'backups').glob('*/data.json'))
def fingerprint():
    return {p:hashlib.sha256(p.read_bytes()).digest() for folder in targets
            for p in ([folder] if folder.is_file() else folder.rglob('*')) if p.is_file()}

try:
    before = fingerprint()
except PermissionError:
    raise SystemExit('正式库正在使用或无法读取。可使用 --archive-only 指定受保护副本，在空白资料中验证恢复。') from None
try:
    with tempfile.TemporaryDirectory(prefix='ly-history-') as tmp:
        root=Path(tmp)
        for src in targets[:2]:
            dest=root/'profile'/src.relative_to(profile)
            shutil.copytree(src,dest)
            for p in src.rglob('*'):
                if p.is_file() and (dest/p.relative_to(src)).read_bytes()!=p.read_bytes():
                    raise RuntimeError('正式库复制期间发生变化')
        for num,src in enumerate(targets[2:]):
            shutil.copyfile(src,root/f'snapshot-{num}.json')
        if fingerprint()!=before:
            raise RuntimeError('源库发生变化，请待软件退出再测')
        (root/'probe.html').write_text('<!doctype html><title>Offline</title>')
        env={**os.environ,'LY_HISTORY_COPY':str(root)}
        env.pop('ELECTRON_RUN_AS_NODE',None)
        env.pop('LY_ARCHIVE_ONLY',None)
        if archive:
            (root/'profile').mkdir()
            env.pop('LY_SEAL_TO',None)
            env.update(LY_ARCHIVE_ONLY='1', LY_VERIFY_ARCHIVE=str(archive))
        result=subprocess.run([exe,Path(__file__).with_suffix('.cjs'),'--disable-gpu'],env=env,
                              cwd=repo,timeout=110,capture_output=True)
        report=json.loads((root/'result.json').read_bytes())
        print(json.dumps(report,ensure_ascii=False,indent=2))
        if result.returncode or not report.get('pass'):
            raise RuntimeError('历史副本复测未通过')
finally:
    if fingerprint()!=before:
        raise RuntimeError('正式数据指纹发生变化，须重新核查')
    if not archive:
        print('正式库文件前后 SHA-256 一致，临时副本已结束使用')
