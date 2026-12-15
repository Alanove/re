import { randomUUID } from 'node:crypto';
import type { ApplicationIndexEntry, ApplicationPayload } from '../domain/models.js';
import { BadRequestError, NotFoundError } from '../errors/httpError.js';
import { applicationsRepository } from '../repositories/applicationsRepository.js';
import type { JobApplicationInput } from '../schemas/publicSchemas.js';
import type { IncomingFile } from './mediaService.js';
import { mailService } from './mailService.js';
import { settingsService } from './settingsService.js';

export const APPLICATION_RETENTION_DAYS = 30;
export const MAX_APPLICATION_CV_BYTES = 8 * 1024 * 1024;
export const APPLICATIONS_PAGE_SIZE = 20;

const CV_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream'
]);

const isPdf = (buffer: Buffer): boolean => buffer.subarray(0, 5).toString('ascii') === '%PDF-';
const isZip = (buffer: Buffer): boolean => buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
const isOle = (buffer: Buffer): boolean => buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));

const CV_SIGNATURES: Record<string, (buffer: Buffer) => boolean> = {
  '.pdf': isPdf,
  '.docx': isZip,
  '.doc': isOle
};

export interface ApplicationMeta {
  ip: string;
  userAgent: string;
}

export interface DecryptedApplication {
  entry: ApplicationIndexEntry;
  payload: ApplicationPayload;
}

export interface ApplicationListResult {
  applications: DecryptedApplication[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
}

function expiresAtFrom(createdAt: Date): string {
  const expires = new Date(createdAt.getTime());
  expires.setUTCDate(expires.getUTCDate() + APPLICATION_RETENTION_DAYS);
  return expires.toISOString();
}

function validateCv(file: IncomingFile): void {
  if (file.size <= 0) {
    throw new BadRequestError('Please correct the highlighted fields.', { cv: 'Upload your CV as a PDF, DOC or DOCX file' });
  }
  if (file.size > MAX_APPLICATION_CV_BYTES) {
    throw new BadRequestError('Please correct the highlighted fields.', { cv: 'CV must be 8 MB or smaller' });
  }
  if (!CV_MIME.has(file.mimetype)) {
    throw new BadRequestError('Please correct the highlighted fields.', { cv: 'CV must be a PDF, DOC or DOCX file' });
  }
  const ext = file.originalname.includes('.') ? `.${file.originalname.split('.').pop()?.toLowerCase()}` : '';
  const expected = CV_SIGNATURES[ext ?? ''];
  if (!expected || !expected(file.buffer)) {
    throw new BadRequestError('Please correct the highlighted fields.', { cv: 'CV must be a valid PDF, DOC or DOCX file' });
  }
}

export class ApplicationsService {
  public async submit(
    input: JobApplicationInput,
    cv: IncomingFile | null,
    allowedJobTitles: string[],
    meta: ApplicationMeta
  ): Promise<{ stored: boolean }> {
    if (input.website) {
      return { stored: false };
    }
    if (!allowedJobTitles.includes(input.jobTitle)) {
      throw new BadRequestError('Please correct the highlighted fields.', { jobTitle: 'Choose one of the listed roles' });
    }
    if (!input.consent) {
      throw new BadRequestError('Please correct the highlighted fields.', {
        consent: 'Confirm that we may store your application encrypted for 30 days'
      });
    }
    if (!cv) {
      throw new BadRequestError('Please correct the highlighted fields.', { cv: 'Upload your CV as a PDF, DOC or DOCX file' });
    }
    validateCv(cv);

    const createdAt = new Date();
    const entry: ApplicationIndexEntry = {
      id: randomUUID(),
      jobTitle: input.jobTitle,
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAtFrom(createdAt),
      read: false,
      emailed: false
    };
    const payload: ApplicationPayload = {
      name: input.name,
      email: input.email,
      phone: input.phone,
      yearsExperience: input.yearsExperience,
      expertise: input.expertise,
      certifications: input.certifications,
      coverLetter: input.coverLetter,
      consent: true,
      ip: meta.ip.slice(0, 64),
      userAgent: meta.userAgent.slice(0, 400),
      cv: {
        originalName: cv.originalname.slice(0, 200),
        mimeType: cv.mimetype,
        dataBase64: cv.buffer.toString('base64')
      }
    };
    await applicationsRepository.insert(entry, payload);

    const settings = await settingsService.get();
    if (mailService.isConfigured()) {
      try {
        await mailService.send({
          to: settings.contactEmail,
          replyTo: input.email,
          subject: `[${settings.siteName}] Job application: ${entry.jobTitle}`,
          text: [
            `A new job application was received for: ${entry.jobTitle}`,
            `Applicant: ${input.name} <${input.email}>`,
            `Received: ${new Date(entry.createdAt).toUTCString()}`,
            `Stored encrypted until: ${new Date(entry.expiresAt).toUTCString()}`,
            '',
            'Open Admin → Applications to review the answers and CV. Personal details are not included in this email.'
          ].join('\n')
        });
        await applicationsRepository.patch(entry.id, { emailed: true });
      } catch (error) {
        console.error('Job application stored but email delivery failed', { id: entry.id, error });
      }
    }
    return { stored: true };
  }

  public async purgeExpired(): Promise<number> {
    return applicationsRepository.removeExpired();
  }

  public async list(requestedPage: number): Promise<ApplicationListResult> {
    await this.purgeExpired();
    const all = await applicationsRepository.findAll();
    const pages = Math.max(1, Math.ceil(all.length / APPLICATIONS_PAGE_SIZE));
    const page = Math.min(Math.max(1, requestedPage), pages);
    const start = (page - 1) * APPLICATIONS_PAGE_SIZE;
    const slice = all.slice(start, start + APPLICATIONS_PAGE_SIZE);
    const applications: DecryptedApplication[] = [];
    for (const entry of slice) {
      try {
        applications.push({ entry, payload: await applicationsRepository.readPayload(entry.id) });
      } catch (error) {
        console.error('Failed to decrypt job application', { id: entry.id, error });
      }
    }
    return { applications, total: all.length, page, pages, pageSize: APPLICATIONS_PAGE_SIZE };
  }

  public async get(id: string): Promise<DecryptedApplication> {
    await this.purgeExpired();
    const entry = await applicationsRepository.findById(id);
    if (!entry) {
      throw new NotFoundError('Application not found.');
    }
    if (entry.expiresAt <= new Date().toISOString()) {
      await applicationsRepository.remove(id);
      throw new NotFoundError('Application not found.');
    }
    const payload = await applicationsRepository.readPayload(id);
    if (!entry.read) {
      await applicationsRepository.patch(id, { read: true });
    }
    return { entry: { ...entry, read: true }, payload };
  }

  public async getCv(id: string): Promise<{ buffer: Buffer; originalName: string; mimeType: string }> {
    const { payload } = await this.get(id);
    return {
      buffer: Buffer.from(payload.cv.dataBase64, 'base64'),
      originalName: payload.cv.originalName,
      mimeType: payload.cv.mimeType
    };
  }

  public async countUnread(): Promise<number> {
    await this.purgeExpired();
    const all = await applicationsRepository.findAll();
    return all.filter((entry) => !entry.read).length;
  }

  public async delete(id: string): Promise<void> {
    if (!(await applicationsRepository.remove(id))) {
      throw new NotFoundError('Application not found.');
    }
  }
}

export const applicationsService = new ApplicationsService();
