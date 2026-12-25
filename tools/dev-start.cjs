'use strict';
// 只指定运行环境，始终加载本工作树 app/ 的源码。
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const appDir = path.resolve(__dirname, '../app');
const { version } = require(path.join(appDir, 'node_modules/electron/package.json'));
const runtime = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA,
  'LiuyaoStudyDev', 'electron-' + version, 'electron.exe');
const exe = runtime && fs.existsSync(runtime) ? runtime : require(path.join(appDir, 'node_modules/electron'));
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(exe, ['.', ...process.argv.slice(2)], { cwd: appDir, env, stdio: 'inherit', windowsHide: true });
child.on('error', err => { console.error(err.message); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = code ?? 1; });
