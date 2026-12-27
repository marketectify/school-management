// Email needs one secret only: SMTP_PASS, the mailbox password, in the hosting settings.
// The rest starts from Marketectify's own Hostinger mailbox. A setting that is present is never changed.
export function mailDefaults(env = process.env) {
  if (!env.SMTP_PASS || env.SMTP_HOST) return env;
  env.SMTP_HOST = 'smtp.hostinger.com'; env.SMTP_PORT ||= '465'; env.SMTP_USER ||= 'info@marketectify.com'; env.MAIL_FROM ||= 'School Management <' + env.SMTP_USER + '>';
  return env;
}
mailDefaults();
