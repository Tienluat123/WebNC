import { pathToFileURL } from 'node:url';
import { createDatabase } from '../backend/src/database.js';
import { createPostgresObservabilityReader } from '../backend/src/observability/read-store.js';
import { createPostgresSloStore } from '../backend/src/observability/slo-store.js';
import { createSloWatcher } from '../backend/src/observability/slo.js';
import { createEmailSender } from '../backend/src/observability/email.js';

/** All credentials stay in this process; never print an upstream error. */
export async function checkSlo(
  env = process.env,
  args = process.argv.slice(2),
) {
  let database;
  try {
    if (args.some((value) => value !== '--intentional-test') || args.length > 1)
      throw new Error('Unsupported argument.');
    const intentional =
      args.includes('--intentional-test') ||
      env.SLO_INTENTIONAL_TEST === 'true';
    if (env.SLO_EMAIL_ENABLED !== 'true') {
      if (
        intentional ||
        (env.SLO_EMAIL_ENABLED && env.SLO_EMAIL_ENABLED !== 'false')
      )
        throw new Error('SLO email is disabled.');
      console.log(JSON.stringify({ service: 'slo', status: 'disabled' }));
      return;
    }
    if (!env.DATABASE_URL) throw new Error('Missing database configuration.');
    const sendEmail = createEmailSender({
      host: env.SLO_SMTP_HOST ?? '',
      port: Number(env.SLO_SMTP_PORT || 587),
      user: env.SLO_SMTP_USER ?? '',
      pass: env.SLO_SMTP_PASS ?? '',
      from: env.SLO_EMAIL_FROM ?? '',
      to: env.SLO_EMAIL_TO ?? '',
    });
    database = createDatabase(env.DATABASE_URL);
    const result = await createSloWatcher({
      reader: createPostgresObservabilityReader(database),
      store: createPostgresSloStore(database),
      sendEmail,
    }).check({ intentional });
    console.log(JSON.stringify({ service: 'slo', ...result }));
    if (result.delivery === 'failed') process.exitCode = 1;
  } catch {
    console.error(
      'SLO check unavailable. Verify private configuration and database migrations.',
    );
    process.exitCode = 1;
  } finally {
    await database?.end().catch(() => {
      process.exitCode = 1;
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await checkSlo();
