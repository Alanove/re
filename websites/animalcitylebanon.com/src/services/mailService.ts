import { env } from '../config/env.js';
import { createMailer, mailerConfigFromEnv } from '../vendor/email-sender/createMailer.js';

export const mailService = createMailer(
  mailerConfigFromEnv({
    SMTP_HOST: env.SMTP_HOST,
    SMTP_PORT: env.SMTP_PORT,
    SMTP_SECURE: env.SMTP_SECURE,
    SMTP_USER: env.SMTP_USER,
    SMTP_PASS: env.SMTP_PASS,
    MAIL_FROM: env.MAIL_FROM,
    MAIL_TO: env.MAIL_TO
  })
);
