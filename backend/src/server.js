import { createBackend } from './bootstrap.js';

const { app, config, dataReader, supabaseConfigured } = createBackend();
const urlHost = config.host.includes(':') ? `[${config.host}]` : config.host;
const server = app.listen(config.port, config.host, () => {
  const authStatus = supabaseConfigured
    ? 'Supabase auth ✓'
    : 'auth disabled (no SUPABASE_URL/ANON_KEY)';
  console.log(
    `API (${dataReader.info.version}): http://${urlHost}:${config.port}/places — ${authStatus}`,
  );
});
server.on('error', () => {
  console.error(
    'API server could not start. Check HOST, PORT and port availability.',
  );
  process.exitCode = 1;
});
