'use strict';
/**
 * electron-builder afterPack hook.
 * ffprobe-static ships binaries for every platform; keep only the one this build needs.
 */
const fs = require('fs');
const path = require('path');

const ARCH = { 0: 'ia32', 1: 'x64', 2: 'armv7l', 3: 'arm64', 4: 'universal' };

exports.default = async function afterPack(context) {
  const platform = context.electronPlatformName; // win32 | darwin | linux
  const arch = ARCH[context.arch] || 'x64';
  const resources = platform === 'darwin'
    ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, 'Contents', 'Resources')
    : path.join(context.appOutDir, 'resources');
  const bin = path.join(resources, 'app.asar.unpacked', 'node_modules', 'ffprobe-static', 'bin');
  if (!fs.existsSync(bin)) return;

  for (const plat of fs.readdirSync(bin)) {
    const platDir = path.join(bin, plat);
    if (plat !== platform) { fs.rmSync(platDir, { recursive: true, force: true }); continue; }
    for (const a of fs.readdirSync(platDir)) {
      if (arch !== 'universal' && a !== arch) fs.rmSync(path.join(platDir, a), { recursive: true, force: true });
    }
  }
  console.log(`  • afterPack: kept ffprobe for ${platform}/${arch}`);
};
