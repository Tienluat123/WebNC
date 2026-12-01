import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'vite';
import { createApp } from '../backend/src/app.js';
import { createMockDataReader } from '../backend/src/data/mock.js';

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('PORT must be 1-65535');

const dataReader = createMockDataReader();
const app = createApp({
  loadCatalogue: () => dataReader.listPlaces(),
  cursorSecret: process.env.CURSOR_SECRET || randomBytes(32).toString('hex'),
});
const api = app.listen(port, '127.0.0.1');
/** @type {import('vite').ViteDevServer | undefined} */
let frontend;

async function stop() {
  await frontend?.close();
  if (api.listening) {
    api.closeAllConnections();
    await new Promise((resolve) => api.close(() => resolve(undefined)));
  }
}

process.once('SIGINT', () => {
  void stop();
});
process.once('SIGTERM', () => {
  void stop();
});

try {
  await once(api, 'listening');
  frontend = await createServer();
  await frontend.listen();
  console.log(`Dev API: http://127.0.0.1:${port}/places (synthetic data)`);
  if (!process.env.CURSOR_SECRET) {
    console.log(
      'Dev cursor key is temporary; cursors reset when dev restarts.',
    );
  }
  frontend.printUrls();
} catch (error) {
  console.error(error);
  await stop();
  process.exitCode = 1;
}
