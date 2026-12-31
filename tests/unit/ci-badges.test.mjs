import {test} from 'node:test';
import assert from 'node:assert/strict';
import {render} from '../../scripts/ci-badges.mjs';

const run = {GITHUB_SHA:'abcdef0'.padEnd(40,'1'), SEMGREP_TIMEOUTS:'0', SEMGREP_SECONDS:'138', COURSE:'122', PRACTICE:'152'};

test('badges use the exact release revision and both browser partitions', () => {
  const images = render(run);
  assert.match(images['semgrep.svg'], /2m 18s · 0 timeouts · abcdef0/);
  assert.match(images['playwright.svg'], /274 passed · abcdef0/);
  assert.match(render({...run, SEMGREP_SECONDS:'9'})['semgrep.svg'], />9s ·/);
});

test('incomplete or malformed results cannot produce green badges', () => {
  assert.throws(() => render({...run, SEMGREP_TIMEOUTS:'1'}));
  for (const key of Object.keys(run)) {
    for (const invalid of [undefined, '', '0', '-1', '1.5', '<text>']) {
      if (key==='SEMGREP_TIMEOUTS' && invalid==='0') continue;
      assert.throws(() => render({...run, [key]:invalid}));
    }
  }
});
