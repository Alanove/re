import { randomUUID } from 'node:crypto';
import type { Submission, SubmissionType } from '../domain/models.js';
import { BadRequestError, NotFoundError } from '../errors/httpError.js';
import { submissionsRepository } from '../repositories/submissionsRepository.js';
import type { ContactFormInput } from '../schemas/publicSchemas.js';
import { mailService } from './mailService.js';
import { purchasesService } from './purchasesService.js';
import { settingsService } from './settingsService.js';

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
  type: SubmissionType | null;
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

function matchesKeyword(item: Submission, keyword: string): boolean {
  const haystack = [item.name, item.email, item.phone, item.topic, item.purchaseTitle, item.message].join(' ').toLowerCase();
  return haystack.includes(keyword);
}

export class ContactService {
  /** A form with `purchaseId` is an order request for an item from the purchases page. */
  public async submit(input: ContactFormInput, meta: SubmissionMeta): Promise<{ stored: boolean }> {
    if (input.website) {
      return { stored: false };
    }
    const settings = await settingsService.get();
    let type: SubmissionType = 'contact';
    let purchaseTitle = '';
    if (input.purchaseId !== null) {
      const item = await purchasesService.findPublishedById(input.purchaseId);
      if (!item) {
        throw new BadRequestError('يرجى تصحيح الحقول المشار إليها.', { message: 'هذا العنصر لم يعد متوفراً. يرجى وصف ما تريده.' });
      }
      type = 'purchase';
      purchaseTitle = item.title;
    } else if (!settings.inquiryTopics.includes(input.topic)) {
      throw new BadRequestError('يرجى تصحيح الحقول المشار إليها.', { topic: 'اختر أحد المواضيع المتاحة' });
    }

    const submission: Submission = {
      id: randomUUID(),
      type,
      name: input.name,
      email: input.email,
      phone: input.phone,
      topic: type === 'purchase' ? 'طلب شراء' : input.topic,
      purchaseId: input.purchaseId,
      purchaseTitle,
      message: input.message,
      ip: meta.ip.slice(0, 64),
      userAgent: meta.userAgent.slice(0, 400),
      emailed: false,
      read: false,
      createdAt: new Date().toISOString()
    };
    await submissionsRepository.insert(submission);

    if (mailService.isConfigured()) {
      try {
        await mailService.send({
          to: settings.contactEmail,
          replyTo: submission.email,
          subject: `[${settings.siteName}] ${submission.topic}: ${submission.name}`,
          text: [
            `Name: ${submission.name}`,
            `Email: ${submission.email}`,
            `Phone: ${submission.phone || '-'}`,
            `Topic: ${submission.topic}`,
            ...(purchaseTitle ? [`Item: ${purchaseTitle}`] : []),
            '',
            submission.message
          ].join('\n')
        });
        await submissionsRepository.patch(submission.id, { emailed: true });
      } catch (error) {
        console.error('Inquiry stored but email delivery failed', { id: submission.id, error });
      }
    }
    return { stored: true };
  }

  public async list(type: SubmissionType | null = null): Promise<Submission[]> {
    const submissions = await submissionsRepository.findAll();
    return type ? submissions.filter((submission) => submission.type === type) : submissions;
  }

  public async listFiltered(filters: InquiryListFilters, requestedPage: number): Promise<InquiryListResult> {
    const [all, settings] = await Promise.all([submissionsRepository.findAll(), settingsService.get()]);
    const topics = [...new Set([...settings.inquiryTopics, ...all.map((item) => item.topic).filter(Boolean)])].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );
    const dateRangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);
    const applyDates = !dateRangeInvalid && Boolean(filters.from || filters.to);
    const keyword = filters.q.trim().toLowerCase();
    const hasFilters = Boolean(filters.q || filters.topic || filters.from || filters.to || filters.type);

    const filtered = all.filter((item) => {
      if (filters.type && item.type !== filters.type) {
        return false;
      }
      if (filters.topic && item.topic !== filters.topic) {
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
    const submission = await submissionsRepository.findById(id);
    if (!submission) {
      throw new NotFoundError('Inquiry not found.');
    }
    if (!submission.read) {
      await submissionsRepository.patch(id, { read: true });
    }
    return { ...submission, read: true };
  }

  public async countUnread(): Promise<number> {
    const submissions = await submissionsRepository.findAll();
    return submissions.filter((submission) => !submission.read).length;
  }

  public async delete(id: string): Promise<void> {
    if (!(await submissionsRepository.remove(id))) {
      throw new NotFoundError('Inquiry not found.');
    }
  }
}

export const contactService = new ContactService();
