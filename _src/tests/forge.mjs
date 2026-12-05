// The SHADW Forge test (shadw.game.json `test.command`). Runs every check and writes summary.json
// to $SHADW_ARTIFACT_DIR (or .forge/ when run by hand). Exits non-zero if any check fails.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checks } from './checks.mjs';

const out = process.env.SHADW_ARTIFACT_DIR || join(process.cwd(), '.forge');
mkdirSync(out, { recursive: true });
const results = [];
for (const [name, fn] of checks) {
  const t0 = performance.now();
  try { results.push({ name, pass: true, ms: Math.round(performance.now() - t0), ...{ data: fn() } }); }
  catch (e) { results.push({ name, pass: false, ms: Math.round(performance.now() - t0), error: e.message }); }
  results.at(-1).ms = Math.round(performance.now() - t0);
  const r = results.at(-1);
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${name} (${r.ms} ms)${r.error ? ' :: ' + r.error : ''}`);
}
const passed = results.filter(r => r.pass).length;
writeFileSync(join(out, 'summary.json'), JSON.stringify({ game: 'brine-and-brie', passed, failed: results.length - passed, results }, null, 2));
console.log(`${passed}/${results.length} checks passed; summary in ${join(out, 'summary.json')}`);
process.exit(passed === results.length ? 0 : 1);
