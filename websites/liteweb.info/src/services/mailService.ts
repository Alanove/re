import nodemailer, { type Transporter } from 'nodemailer';
import { env, resolvedSmtp } from '../config/env.js';

export interface OutgoingMail {
  to: string;
  replyTo: string;
  subject: string;
  text: string;
}

export class MailService {
  private transporter: Transporter | null = null;

  public isConfigured(): boolean {
    const smtp = resolvedSmtp();
    return Boolean(smtp.user && smtp.pass) || Boolean(env.SMTP_HOST.trim());
  }

  public async send(mail: OutgoingMail): Promise<void> {
    if (!this.isConfigured()) {
      return;
    }
    const smtp = resolvedSmtp();
    this.transporter ??= nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.pass } } : {})
    });
    const fromName = env.MAIL_FROM_NAME || 'LiteWeb';
    const fromAddr = env.MAIL_FROM || smtp.user || mail.to;
    await this.transporter.sendMail({
      from: `"${fromName}" <${fromAddr}>`,
      to: env.MAIL_TO || mail.to,
      replyTo: mail.replyTo,
      subject: mail.subject,
      text: mail.text
    });
  }
}

export const mailService = new MailService();
