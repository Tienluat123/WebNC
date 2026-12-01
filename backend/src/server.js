import { createBackend } from './bootstrap.js';

const { app, config, dataReader } = createBackend();
const urlHost = config.host.includes(':') ? `[${config.host}]` : config.host;
const server = app.listen(config.port, config.host, () => {
  console.log(
    `API (${dataReader.info.version}): http://${urlHost}:${config.port}/places`,
  );
});
server.on('error', () => {
  console.error(
    'API server could not start. Check HOST, PORT and port availability.',
  );
  process.exitCode = 1;
});
