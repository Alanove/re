import fs from 'fs';
import path from 'path';
import {
  createMailer,
  mailerConfigFromEnv,
  MailerError,
  type Mailer
} from '../vendor/email-sender/createMailer.js';

export interface SendEmailAttachment {
  filename: string;
  path: string;
}

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  text: string;
  replyTo?: string;
  attachments?: SendEmailAttachment[];
}

function attachmentContentType(filename: string): string | undefined {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') {
    return 'application/pdf';
  }
  if (ext === '.txt') {
    return 'text/plain';
  }
  return undefined;
}

function readAttachments(items: SendEmailAttachment[] | undefined):
  | Array<{ filename: string; content: Buffer; contentType?: string }>
  | undefined {
  if (!items || items.length === 0) {
    return undefined;
  }
  return items.map((item) => {
    const filename = path.basename(item.filename);
    const contentType = attachmentContentType(filename);
    return {
      filename,
      content: fs.readFileSync(item.path),
      ...(contentType ? { contentType } : {})
    };
  });
}

/**
 * Site adapter for packages/email-sender. SMTP stays off until SMTP_HOST and MAIL_FROM are set.
 */
export class EmailService {
  private static instance: EmailService;
  private mailer: Mailer;

  private constructor() {
    const host = process.env.SMTP_HOST?.trim() ?? '';
    const config = mailerConfigFromEnv({
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_SECURE: process.env.SMTP_SECURE,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
      MAIL_FROM: process.env.MAIL_FROM,
      SMTP_FROM: process.env.SMTP_FROM
    });
    if (host && !config) {
      console.error(
        '[EmailService] SMTP_HOST is set but MAIL_FROM is missing or not an email address. Form emails will not be sent.'
      );
    }
    this.mailer = createMailer(config);
  }

  public static getInstance(): EmailService {
    if (!EmailService.instance) {
      EmailService.instance = new EmailService();
    }
    return EmailService.instance;
  }

  public isSmtpConfigured(): boolean {
    return this.mailer.isConfigured();
  }

  public async sendMail(
    options: SendEmailOptions
  ): Promise<{ messageId: string; delivered: boolean }> {
    if (!this.mailer.isConfigured()) {
      const toList = Array.isArray(options.to) ? options.to : [options.to];
      console.log('[EmailService] Form email (SMTP not configured):', {
        to: toList,
        subject: options.subject
      });
      return { messageId: 'logged', delivered: false };
    }

    const attachments = readAttachments(options.attachments);
    try {
      await this.mailer.send({
        to: options.to,
        replyTo: options.replyTo ?? '',
        subject: options.subject,
        text: options.text,
        ...(attachments ? { attachments } : {})
      });
    } catch (error) {
      if (error instanceof MailerError) {
        console.error('[EmailService] Form email failed:', error.message);
      }
      throw error;
    }

    return { messageId: 'sent', delivered: true };
  }
}
