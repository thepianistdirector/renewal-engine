import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

export default function build() {
  const require = createRequire(import.meta.url);
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', 'tsconfig.json'], { stdio: 'inherit' });
}
