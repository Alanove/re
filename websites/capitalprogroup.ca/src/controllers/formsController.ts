import { Request, Response } from 'express';
import * as fs from 'fs';
import { InquiriesService, NewInquiry } from '../../admin/services/inquiriesService';
import { SiteSettingsService } from '../../admin/services/siteSettingsService';
import { CAPTCHA_FAILED_MESSAGE, CaptchaService } from '../services/captchaService';
import { EmailService, SendEmailOptions } from '../services/emailService';

const siteSettingsService = SiteSettingsService.getInstance();
const emailService = EmailService.getInstance();
const captchaService = CaptchaService.getInstance();
const inquiriesService = InquiriesService.getInstance();

function trimField(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function uniqueEmails(emails: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const email of emails) {
    const value = email.trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(value);
  }
  return result;
}

function resolveContactRecipients(concern?: string): string[] {
  const settings = siteSettingsService.getAllSettings();
  const mapped = concern && settings.concernEmails ? String(settings.concernEmails[concern] || '').trim() : '';
  const recipients = uniqueEmails([siteSettingsService.getContactEmail(), mapped]);
  if (recipients.length > 0) {
    return recipients;
  }
  return ['info@capitalpro.ca'];
}

function resolveCareersRecipients(): string[] {
  const careers = siteSettingsService.getCareersEmail().trim();
  const contact = siteSettingsService.getContactEmail().trim();
  const primary = careers || contact;
  if (primary) {
    return [primary];
  }
  return ['info@capitalpro.ca'];
}

function jsonError(res: Response, status: number, message: string): void {
  res.status(status).json({ success: false, message });
}

async function storeAndSend(inquiry: NewInquiry, mail: SendEmailOptions): Promise<void> {
  const saved = inquiriesService.create(inquiry);
  try {
    const result = await emailService.sendMail(mail);
    if (result.delivered) {
      inquiriesService.markEmailed(saved.id, Array.isArray(mail.to) ? mail.to : [mail.to]);
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown error';
    console.error('[Forms] Inquiry stored but email failed:', saved.id, reason);
  }
}

export class FormsController {
  public static async submitContact(req: Request, res: Response): Promise<void> {
    try {
      const fname = trimField(req.body.fname);
      const lname = trimField(req.body.lname);
      const name = trimField(req.body.name) || [fname, lname].filter(Boolean).join(' ').trim();
      const email = trimField(req.body.email);
      const phone = trimField(req.body.phone);
      const message = trimField(req.body.message);
      const source = trimField(req.body.source) || 'website';

      if (!name) {
        return jsonError(res, 400, 'Name is required.');
      }
      if (!email || !isValidEmail(email)) {
        return jsonError(res, 400, 'A valid email address is required.');
      }
      if (!message) {
        return jsonError(res, 400, 'Message is required.');
      }
      if (fname && !phone) {
        return jsonError(res, 400, 'Phone number is required.');
      }
      if (!captchaService.isValid(req.body.captcha, 'contact', req.ip ?? '')) {
        return jsonError(res, 400, CAPTCHA_FAILED_MESSAGE);
      }

      const siteTitle = siteSettingsService.getSiteTitle() || 'Capital Pro Group';
      const subjectField = trimField(req.body.subject);
      const concern = trimField(req.body.concern);
      const bestway = trimField(req.body.bestway);
      const besttime = trimField(req.body.besttime);
      const subject = `[${siteTitle}] ${concern || subjectField || 'Contact inquiry'} from ${name}`;
      const text = [
        `Source: ${source}`,
        `Name: ${name}`,
        `Email: ${email}`,
        phone ? `Phone: ${phone}` : null,
        concern ? `Concern: ${concern}` : null,
        subjectField ? `Subject: ${subjectField}` : null,
        bestway ? `Best way to contact: ${bestway}` : null,
        besttime ? `Best time to contact: ${besttime}` : null,
        '',
        'Message:',
        message
      ]
        .filter(Boolean)
        .join('\n');

      const recipients = resolveContactRecipients(concern);
      await storeAndSend(
        {
          type: 'contact',
          name,
          email,
          phone,
          concern,
          bestway,
          besttime,
          message,
          source,
          recipients
        },
        {
          to: recipients,
          subject,
          text,
          replyTo: email
        }
      );

      res.json({
        success: true,
        message: 'Thank you. Your message has been sent successfully.'
      });
    } catch (error) {
      console.error('Contact form submission error:', error);
      jsonError(res, 500, 'Unable to send your message. Please try again later or email us directly.');
    }
  }

  public static async submitCareers(req: Request, res: Response): Promise<void> {
    let cvPath: string | undefined;

    try {
      cvPath = (req.file as Express.Multer.File | undefined)?.path;
      if (!captchaService.isValid(req.body?.captcha, 'careers', req.ip ?? '')) {
        return jsonError(res, 400, CAPTCHA_FAILED_MESSAGE);
      }

      const fname = trimField(req.body.fname);
      const lname = trimField(req.body.lname);
      const email = trimField(req.body.email);
      const name = [fname, lname].filter(Boolean).join(' ').trim();

      if (!fname || !lname) {
        return jsonError(res, 400, 'First and last name are required.');
      }
      if (!email || !isValidEmail(email)) {
        return jsonError(res, 400, 'A valid email address is required.');
      }

      const file = req.file as Express.Multer.File | undefined;
      if (!file) {
        return jsonError(res, 400, 'Please upload your CV (PDF or TXT).');
      }

      const allowed = ['.pdf', '.txt'];
      const ext = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
      if (!allowed.includes(ext)) {
        return jsonError(res, 400, 'CV must be a PDF or TXT file.');
      }

      const siteTitle = siteSettingsService.getSiteTitle() || 'Capital Pro Group';
      const subject = `[${siteTitle}] Careers application from ${name}`;
      const text = [
        'Source: careers form',
        `Name: ${name}`,
        `Email: ${email}`,
        '',
        `CV attached: ${file.originalname}`
      ].join('\n');

      const recipients = resolveCareersRecipients();
      await storeAndSend(
        {
          type: 'careers',
          name,
          email,
          phone: '',
          concern: '',
          bestway: '',
          besttime: '',
          message: `CV attached: ${file.originalname}`,
          source: 'careers form',
          recipients
        },
        {
          to: recipients,
          subject,
          text,
          replyTo: email,
          attachments: [
            {
              filename: file.originalname,
              path: file.path
            }
          ]
        }
      );

      res.json({
        success: true,
        message: 'Thank you. Your application has been submitted successfully.'
      });
    } catch (error) {
      console.error('Careers form submission error:', error);
      jsonError(res, 500, 'Unable to submit your application. Please try again later or email us directly.');
    } finally {
      if (cvPath && fs.existsSync(cvPath)) {
        try {
          fs.unlinkSync(cvPath);
        } catch {
          /* ignore cleanup errors */
        }
      }
    }
  }
}
