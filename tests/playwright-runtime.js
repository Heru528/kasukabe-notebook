const path = require('node:path');
const os = require('node:os');
const candidates = [
  process.env.PLAYWRIGHT_MODULE,
  'playwright',
  path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', 'playwright')
].filter(Boolean);
let runtime;
for (const candidate of candidates) {
  try { runtime = require(candidate); break; } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
  }
}
if (!runtime) throw Error('UI 测试需要 Playwright。请安装 playwright，或通过 PLAYWRIGHT_MODULE 指定其模块位置。');
module.exports = runtime;
