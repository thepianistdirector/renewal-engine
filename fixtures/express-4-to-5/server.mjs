import process from 'node:process';
import { createApp } from './app.mjs';

const pkgName = process.env.RENEWAL_EXPRESS_PKG ?? 'express4';
const expressModule = await import(pkgName);
const expressFactory = expressModule.default ?? expressModule;

const app = createApp(expressFactory);
const server = app.listen(0, '127.0.0.1', () => {
  const address = server.address();
  if (!address || typeof address === 'string') {
    process.stderr.write('Failed to bind ephemeral port\n');
    process.exit(1);
  }
  process.stdout.write(`READY ${address.port}\n`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
