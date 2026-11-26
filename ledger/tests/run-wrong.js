// Runs only the deliberately wrong cases (tests/**/*.wrong.test.js). Each one runs a
// guard on a subject that breaks its rule and asserts the guard lets it through, so
// each must FAIL, and fail because the guard threw (a GuardError), not for any other
// reason. Exits 0 only if every wrong case failed that way.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'ledger-wrong-'));
const out = join(dir, 'result.json');

const run = spawnSync(
  join(root, 'node_modules', '.bin', 'vitest'),
  ['run', '--reporter=json', `--outputFile=${out}`],
  { cwd: root, env: { ...process.env, LEDGER_WRONG_CASES: '1' }, encoding: 'utf8' },
);

let result;
try {
  result = JSON.parse(readFileSync(out, 'utf8'));
} catch {
  process.stderr.write(run.stdout + run.stderr);
  console.error('could not read the test results');
  process.exit(1);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

let ok = true;
let cases = 0;
for (const file of result.testResults.sort((a, b) => a.name.localeCompare(b.name))) {
  const name = relative(root, file.name);
  if (file.assertionResults.length === 0) {
    ok = false;
    console.log(`NOT RUN   ${name}: ${(file.message || 'no test inside').split('\n')[0]}`);
    continue;
  }
  for (const t of file.assertionResults) {
    cases += 1;
    const why = (t.failureMessages || []).join('\n');
    // vitest shortens long messages, so only the guard's [rule] tag is shown.
    const reason = (why.match(/GuardError: (\[[^\]]+\])/) || [])[1];
    if (t.status === 'failed' && reason) {
      console.log(`failed, as it must   ${name} > ${t.title}   ${reason}`);
    } else if (t.status === 'failed') {
      ok = false;
      console.log(`WRONG REASON         ${name} > ${t.title}   (${why.split('\n')[0]})`);
    } else {
      ok = false;
      console.log(`PASSED: guard missed ${name} > ${t.title}`);
    }
  }
}

if (cases === 0) ok = false;
console.log(ok
  ? `\nEvery wrong case failed because its guard caught it (${cases} cases).`
  : '\nAt least one wrong case did not fail the way it must.');
process.exit(ok ? 0 : 1);
