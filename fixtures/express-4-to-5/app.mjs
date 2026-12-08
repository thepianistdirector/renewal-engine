import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANUAL_PATH = path.join(__dirname, 'manual.txt');

const ITEMS = new Map([
  ['42', { id: '42', name: 'Widget Alpha', active: true }],
  ['99', { id: '99', name: 'Widget Beta', active: false }],
]);

/**
 * Reference Express 4.21.2 fixture application intentionally using
 * Express 4 APIs removed in Express 5 (app.del, res.sendfile,
 * res.redirect(url, status), res.json(status, body), res.send(status, body)).
 */
export function createApp(expressFactory) {
  const app = expressFactory();
  app.disable('x-powered-by');

  app.get('/health', (_req, res) => {
    res.json(200, {
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/legacy-redirect', (_req, res) => {
    res.redirect('/v2/items', 301);
  });

  app.get('/items/:id', (req, res) => {
    const item = ITEMS.get(req.params.id);
    if (!item) {
      res.send(404, 'item not found');
      return;
    }
    res.json(200, item);
  });

  app.del('/items/:id', (req, res) => {
    if (!ITEMS.has(req.params.id)) {
      res.send(404, 'item not found');
      return;
    }
    res.json(200, { deleted: req.params.id });
  });

  app.get('/manual', (_req, res) => {
    res.sendfile(MANUAL_PATH);
  });

  app.use((_req, res) => {
    res.send(404, 'not found');
  });

  return app;
}
