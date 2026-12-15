import { once } from 'node:events';
import { createServer } from 'vite';
import { createBackend } from '../backend/src/bootstrap.js';

const { app, config, dataReader, close } = createBackend({ development: true });
const api = app.listen(config.port, config.host);
/** @type {import('vite').ViteDevServer | undefined} */
let frontend;

async function stop() {
  await frontend?.close();
  if (api.listening) {
    api.closeAllConnections();
    await new Promise((resolve) => api.close(() => resolve(undefined)));
  }
  await close();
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
  const urlHost = config.host.includes(':') ? `[${config.host}]` : config.host;
  console.log(
    `Dev API (${dataReader.info.version}): http://${urlHost}:${config.port}/places`,
  );
  if (config.temporaryCursorSecret) {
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
