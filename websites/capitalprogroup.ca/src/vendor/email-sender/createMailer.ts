/* @local/email-sender 1.1.0 - generated from packages/email-sender, do not edit */
import nodemailer, { type Transporter } from 'nodemailer';
import { z } from 'zod';

const HEADER_INJECTION = /[\r\n]/;

const mailboxSchema = z
  .string()
  .trim()
  .min(3)
  .max(320)
  .refine((value) => !HEADER_INJECTION.test(value), { message: 'Address must not contain line breaks' })
  .pipe(z.email());

const subjectSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((value) => !HEADER_INJECTION.test(value), { message: 'Subject must not contain line breaks' });

const textSchema = z.string().trim().min(1).max(50_000);

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_RECIPIENTS = 10;
const MAX_ATTACHMENTS = 3;

const filenameSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((value) => !HEADER_INJECTION.test(value), { message: 'Filename must not contain line breaks' })
  .refine((value) => !value.includes('/') && !value.includes('\\') && value !== '.' && value !== '..', {
    message: 'Filename must not include a path'
  });

const contentTypeSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[\w.+-]+\/[\w.+-]+$/, 'Content type must be a media type');

const attachmentSchema = z.object({
  filename: filenameSchema,
  content: z
    .instanceof(Buffer)
    .refine((value) => value.length > 0 && value.length <= MAX_ATTACHMENT_BYTES, {
      message: 'Attachment must be 5 MB or smaller'
    }),
  contentType: contentTypeSchema.optional()
});

const recipientSchema = z.union([mailboxSchema, z.array(mailboxSchema).min(1).max(MAX_RECIPIENTS)]);

export const mailerConfigSchema = z.object({
  host: z.string().trim().min(1),
  port: z.number().int().min(1).max(65535).default(587),
  secure: z.boolean().default(false),
  user: z.string().optional().default(''),
  password: z.string().optional().default(''),
  from: mailboxSchema,
  defaultTo: mailboxSchema.optional()
});

export type MailerConfig = z.infer<typeof mailerConfigSchema>;

export const outgoingMailSchema = z.object({
  to: recipientSchema.optional(),
  replyTo: mailboxSchema,
  subject: subjectSchema,
  text: textSchema,
  attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).optional()
});

export type OutgoingMail = z.infer<typeof outgoingMailSchema>;

export type MailerEnv = {
  SMTP_HOST?: string | number | undefined;
  SMTP_PORT?: string | number | undefined;
  SMTP_SECURE?: string | boolean | number | undefined;
  SMTP_USER?: string | undefined;
  SMTP_PASS?: string | undefined;
  MAIL_FROM?: string | undefined;
  SMTP_FROM?: string | undefined;
  MAIL_TO?: string | undefined;
};

function readString(value: string | number | boolean | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readPort(value: string | number | undefined): number {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  const parsed = Number.parseInt(readString(value), 10);
  return Number.isInteger(parsed) ? parsed : 587;
}

function readSecure(value: string | boolean | number | undefined, port: number): boolean {
  if (port === 465) {
    return true;
  }
  if (value === true || value === 1) {
    return true;
  }
  const flag = readString(value).toLowerCase();
  return flag === 'true' || flag === '1';
}

/**
 * Maps the shared SMTP env names into a mailer config.
 * Returns null when the host or From address is missing, so the site stays up and forms report that email is off.
 * The package does not read process.env; the site passes its own env object.
 */
export function mailerConfigFromEnv(env: MailerEnv): MailerConfig | null {
  const host = readString(env.SMTP_HOST);
  if (!host) {
    return null;
  }

  const from = readString(env.MAIL_FROM) || readString(env.SMTP_FROM);
  const user = readString(env.SMTP_USER);
  const port = readPort(env.SMTP_PORT);
  const defaultTo = readString(env.MAIL_TO);
  const candidate = {
    host,
    port,
    secure: readSecure(env.SMTP_SECURE, port),
    user,
    password: typeof env.SMTP_PASS === 'string' ? env.SMTP_PASS : '',
    from: from || (user.includes('@') ? user : ''),
    ...(defaultTo ? { defaultTo } : {})
  };
  const parsed = mailerConfigSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

export class MailerError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = 'MailerError';
    if (options && 'cause' in options) {
      Object.assign(this, { cause: options.cause });
    }
  }
}

export interface Mailer {
  isConfigured(): boolean;
  send(mail: OutgoingMail): Promise<void>;
}

/**
 * Builds an SMTP mailer from an explicit config object.
 * The package never reads process.env; the site maps its env into this shape.
 */
export function createMailer(rawConfig: MailerConfig | null | undefined): Mailer {
  if (!rawConfig || !String(rawConfig.host ?? '').trim()) {
    return {
      isConfigured(): boolean {
        return false;
      },
      send(): Promise<void> {
        return Promise.reject(new MailerError('Email is not configured.'));
      }
    };
  }

  let config: MailerConfig;
  try {
    config = mailerConfigSchema.parse(rawConfig);
  } catch (error) {
    throw new MailerError('Invalid mailer configuration.', { cause: error });
  }

  let transporter: Transporter | null = null;

  return {
    isConfigured(): boolean {
      return true;
    },
    async send(rawMail: OutgoingMail): Promise<void> {
      let mail: OutgoingMail;
      try {
        mail = outgoingMailSchema.parse(rawMail);
      } catch (error) {
        throw new MailerError('Invalid outgoing mail.', { cause: error });
      }

      const recipients = Array.isArray(mail.to) ? mail.to : mail.to ? [mail.to] : [];
      const to = recipients.length > 0 ? recipients : config.defaultTo ? [config.defaultTo] : [];
      if (to.length === 0) {
        throw new MailerError('No recipient address.');
      }

      transporter ??= nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        ...(config.user
          ? {
              auth: {
                user: config.user,
                pass: config.password
              }
            }
          : {}),
        tls: {
          rejectUnauthorized: true
        }
      });

      try {
        await transporter.sendMail({
          from: config.from,
          to,
          replyTo: mail.replyTo,
          subject: mail.subject,
          text: mail.text,
          ...(mail.attachments && mail.attachments.length > 0
            ? {
                attachments: mail.attachments.map((item) => ({
                  filename: item.filename,
                  content: item.content,
                  ...(item.contentType ? { contentType: item.contentType } : {})
                }))
              }
            : {})
        });
      } catch (error) {
        throw new MailerError('Failed to send email.', { cause: error });
      }
    }
  };
}
