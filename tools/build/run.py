"""从 app/ 隔离构建未签名的 Windows 目录包，不回写源码。"""
import argparse
import os
import subprocess
import tempfile
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
app = repo / 'app'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output', type=Path, help='新的输出目录，必须在 app/ 之外')
args = parser.parse_args()
if args.output:
    output = args.output.resolve()
    if output == app or app in output.parents:
        parser.error('请将输出目录放在 app/ 以外')
    output.mkdir(parents=True, exist_ok=False)
else:
    output = Path(tempfile.mkdtemp(prefix='liuyao-build-'))
subprocess.run([
    'node', 'node_modules/electron-builder/cli.js', '--win', '--dir', '--publish', 'never',
    '--config.electronDist=node_modules/electron/dist', '--config.win.signExecutable=false',
    '--config.directories.output=' + str(output),
], cwd=app, env={**os.environ, 'CSC_IDENTITY_AUTO_DISCOVERY': 'false'}, check=True)
archive = output / 'win-unpacked/resources/app.asar'
subprocess.run(['node', 'tools/check/package_smoke.cjs', archive], cwd=repo, check=True)
print('仅用于检查，勿用此包直接启动正式用户配置。', archive)
