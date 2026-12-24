import nodemailer from 'nodemailer';

/** A bounded plain address, not a display name or recipient list. */
function validAddress(value) {
  if (typeof value !== 'string' || value.length > 254) return false;
  const parts = value.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  return (
    /^[a-z\d._%+-]+$/i.test(local) &&
    /^[a-z\d.-]+$/i.test(domain) &&
    domain.includes('.') &&
    !domain.startsWith('.') &&
    !domain.endsWith('.')
  );
}

/** @param {{host:string;port?:number;user:string;pass:string;from:string;to:string}} options
 * @param {(options:any)=>{sendMail:(message:any)=>Promise<any>}} transportFactory */
export function createEmailSender(
  { host, port = 587, user, pass, from, to },
  transportFactory = nodemailer.createTransport,
) {
  if (
    !/^[a-z\d.-]+$/i.test(host) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !user ||
    !pass ||
    !validAddress(from) ||
    !validAddress(to)
  )
    throw new Error('Invalid private SMTP configuration.');
  let transport;
  try {
    transport = transportFactory({
      host,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user, pass },
      tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      name: 'ai-travel-planner.invalid',
      logger: false,
      debug: false,
      transactionLog: false,
      disableFileAccess: true,
      disableUrlAccess: true,
      maxRecipients: 1,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 20_000,
      dnsTimeout: 15_000,
    });
  } catch {
    throw new Error('Email transport unavailable.');
  }
  /** @param {import('./slo-types.ts').SloAlert} record */
  return async (record) => {
    const label = record.intentional ? 'INTENTIONAL TEST' : 'SLO MISSED';
    const text = [
      `AI Travel Planner — ${label}`,
      `Alert ID: ${record.id}`,
      `Check time UTC: ${record.check.checkedAt}`,
      `Window UTC: ${record.check.windowStart} — ${record.check.windowEnd}`,
      `SLO: at least ${Math.round(record.check.targetShare * 100)}% successful model requests within 60 seconds.`,
      `Observed: ${record.check.good}/${record.check.samples} (${record.check.goodShare === null ? 'unknown' : Math.round(record.check.goodShare * 100)}%).`,
      record.intentional
        ? 'Intentional synthetic threshold verification, not a measured outage.'
        : 'Measured from backend model_call events.',
    ].join('\n');
    try {
      const result = await transport.sendMail({
        from,
        to,
        subject: `[PA5 ${label}] Model-request SLO`,
        text,
        headers: { 'X-PA5-Alert-ID': record.id },
        disableFileAccess: true,
        disableUrlAccess: true,
      });
      if (
        !Array.isArray(result.accepted) ||
        result.accepted.length !== 1 ||
        (result.rejected?.length ?? 0) > 0
      )
        throw new Error('Notification rejected.');
    } catch {
      throw new Error('Email notification failed.');
    }
  };
}
