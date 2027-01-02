import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { PATHS } from '../config/paths.js';
import type { Submission } from '../domain/models.js';
import { BadRequestError, NotFoundError } from '../errors/httpError.js';
import { submissionsRepository } from '../repositories/submissionsRepository.js';
import type { ContactFormInput, ProjectFormInput } from '../schemas/publicSchemas.js';
import { mailService } from './mailService.js';

export interface SubmissionMeta {
  ip: string;
  userAgent: string;
}

export const INQUIRIES_PAGE_SIZE = 20;

export interface InquiryListFilters {
  q: string;
  topic: string;
  from: string;
  to: string;
}

export interface InquiryListResult {
  inquiries: Submission[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
  filters: InquiryListFilters;
  dateRangeInvalid: boolean;
  topics: string[];
  hasFilters: boolean;
}

function localDateKey(iso: string): string {
  const date = new Date(iso);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function inquiryTopic(item: Submission): string {
  return item.subject || item.projectType || (item.form === 'project' ? 'Start a Project' : 'Contact');
}

function matchesKeyword(item: Submission, keyword: string): boolean {
  const haystack = [item.name, item.email, item.company, item.phone, item.subject, item.projectType, item.timeline, item.message, item.form]
    .join(' ')
    .toLowerCase();
  return haystack.includes(keyword);
}

async function verifyRecaptcha(token: string, expectedAction: string): Promise<boolean> {
  if (!env.RECAPTCHA_SECRET_KEY) return true;
  if (!token.trim()) return false;
  const params = new URLSearchParams();
  params.set('secret', env.RECAPTCHA_SECRET_KEY);
  params.set('response', token.trim());
  const res = await fetch('https://www.google.com/recaptcha/api/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });
  const data = (await res.json()) as { success?: boolean; score?: number; action?: string };
  if (!data?.success) return false;
  if (typeof data.score === 'number' && data.score < env.RECAPTCHA_MIN_SCORE) return false;
  if (expectedAction && data.action && data.action !== expectedAction) return false;
  return true;
}

function logMailFile(fields: Record<string, string>): void {
  const dir = process.env.MAIL_LOG_DIR ? path.resolve(process.env.MAIL_LOG_DIR) : PATHS.mails;
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(dir, `${stamp}-${fields.Form || 'mail'}.txt`);
  writeFileSync(file, `${new Date().toISOString()}\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n')}\n`, 'utf8');
}

export class ContactService {
  public async submitContact(input: ContactFormInput, meta: SubmissionMeta): Promise<void> {
    if (input.website || input._gotcha) return;
    const token = input.recaptchaToken || input['g-recaptcha-response'] || '';
    if (!(await verifyRecaptcha(token, 'contact'))) {
      throw new BadRequestError('Captcha verification failed.');
    }
    await this.persist(
      {
        form: 'contact',
        name: input.name,
        email: input.email,
        company: input.company,
        phone: input.phone,
        subject: input.subject,
        projectType: '',
        timeline: '',
        message: input.message,
        locale: input.locale
      },
      meta
    );
  }

  public async submitProject(input: ProjectFormInput, meta: SubmissionMeta): Promise<void> {
    if (input.website || input._gotcha) return;
    const token = input.recaptchaToken || input['g-recaptcha-response'] || '';
    if (!(await verifyRecaptcha(token, 'project'))) {
      throw new BadRequestError('Captcha verification failed.');
    }
    await this.persist(
      {
        form: 'project',
        name: input.name,
        email: input.email,
        company: input.company,
        phone: input.phone,
        subject: '',
        projectType: input.project_type,
        timeline: input.timeline,
        message: input.message,
        locale: input.locale
      },
      meta
    );
  }

  private async persist(
    input: Omit<Submission, 'id' | 'ip' | 'userAgent' | 'emailed' | 'read' | 'createdAt'>,
    meta: SubmissionMeta
  ): Promise<void> {
    const submission: Submission = {
      id: randomUUID(),
      ...input,
      ip: meta.ip.slice(0, 64),
      userAgent: meta.userAgent.slice(0, 400),
      emailed: false,
      read: false,
      createdAt: new Date().toISOString()
    };
    await submissionsRepository.insert(submission);

    const fields: Record<string, string> = {
      Form: input.form === 'project' ? 'Start a Project' : 'Contact',
      Name: input.name,
      Email: input.email,
      Company: input.company,
      Phone: input.phone,
      Message: input.message
    };
    if (input.subject) fields.Subject = input.subject;
    if (input.projectType) fields['Project type'] = input.projectType;
    if (input.timeline) fields.Timeline = input.timeline;

    if (!env.MAIL_DRY_RUN && mailService.isConfigured() && env.MAIL_TO) {
      try {
        await mailService.send({
          to: env.MAIL_TO,
          replyTo: input.email,
          subject: `LiteWeb ${input.form}: ${input.name}`,
          text: Object.entries(fields)
            .map(([label, value]) => `${label}: ${value}`)
            .join('\n')
        });
        await submissionsRepository.patch(submission.id, { emailed: true });
      } catch (error) {
        console.error('Inquiry stored but email failed', error);
      }
    }
    if (env.MAIL_DRY_RUN || !mailService.isConfigured()) {
      logMailFile(fields);
    }
  }

  public async list(): Promise<Submission[]> {
    return submissionsRepository.findAll();
  }

  public async listFiltered(filters: InquiryListFilters, requestedPage: number): Promise<InquiryListResult> {
    const all = await submissionsRepository.findAll();
    const topics = [...new Set(all.map(inquiryTopic).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    const dateRangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);
    const applyDates = !dateRangeInvalid && Boolean(filters.from || filters.to);
    const keyword = filters.q.trim().toLowerCase();
    const hasFilters = Boolean(filters.q || filters.topic || filters.from || filters.to);

    const filtered = all.filter((item) => {
      if (filters.topic && inquiryTopic(item) !== filters.topic) {
        return false;
      }
      if (applyDates) {
        const day = localDateKey(item.createdAt);
        if (filters.from && day < filters.from) {
          return false;
        }
        if (filters.to && day > filters.to) {
          return false;
        }
      }
      if (keyword && !matchesKeyword(item, keyword)) {
        return false;
      }
      return true;
    });

    const pages = Math.max(1, Math.ceil(filtered.length / INQUIRIES_PAGE_SIZE));
    const page = Math.min(Math.max(1, requestedPage), pages);
    const start = (page - 1) * INQUIRIES_PAGE_SIZE;

    return {
      inquiries: filtered.slice(start, start + INQUIRIES_PAGE_SIZE),
      total: filtered.length,
      page,
      pages,
      pageSize: INQUIRIES_PAGE_SIZE,
      filters,
      dateRangeInvalid,
      topics,
      hasFilters
    };
  }

  public async get(id: string): Promise<Submission> {
    const item = await submissionsRepository.findById(id);
    if (!item) throw new NotFoundError('Inquiry not found.');
    if (!item.read) await submissionsRepository.patch(id, { read: true });
    return item;
  }

  public async delete(id: string): Promise<void> {
    const removed = await submissionsRepository.remove(id);
    if (!removed) throw new NotFoundError('Inquiry not found.');
  }

  public async countUnread(): Promise<number> {
    const items = await submissionsRepository.findAll();
    return items.filter((item) => !item.read).length;
  }
}

export const contactService = new ContactService();