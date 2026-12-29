import { spawnSync } from 'node:child_process';

const result = spawnSync('git', ['rev-parse', '--git-dir'], { stdio: 'ignore' });
if (result.status === 0) {
  const setup = spawnSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
  if (setup.status !== 0) process.exit(setup.status ?? 1);
} else {
  console.log('Git metadata not found; run npm run setup:hooks after cloning.');
}
