import { execFileSync } from 'node:child_process';
import { it } from 'vitest';

it('checks the base-controlled review policy with synthetic GitHub events', () => {
  execFileSync(process.execPath, ['--test', 'scripts/test-review-policy.mjs'], { stdio: 'inherit' });
});
