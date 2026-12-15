import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { writeJsonFileSync } from '../../src/vendor/json-backup/writeJsonFileSync';
import { DATA_PATHS } from '../../src/constants';

export interface Inquiry {
  id: string;
  type: 'contact' | 'careers';
  name: string;
  email: string;
  phone: string;
  concern: string;
  bestway: string;
  besttime: string;
  message: string;
  source: string;
  recipients: string[];
  emailed: boolean;
  read: boolean;
  createdAt: string;
}

export type NewInquiry = Omit<Inquiry, 'id' | 'emailed' | 'read' | 'createdAt'>;

interface InquiriesFile {
  inquiries: Inquiry[];
}

export class InquiriesService {
  private static instance: InquiriesService;
  private dataPath: string;

  private constructor() {
    this.dataPath = DATA_PATHS.INQUIRIES_FILE;
  }

  public static getInstance(): InquiriesService {
    if (!InquiriesService.instance) {
      InquiriesService.instance = new InquiriesService();
    }
    return InquiriesService.instance;
  }

  public create(input: NewInquiry): Inquiry {
    const file = this.load();
    const inquiry: Inquiry = {
      id: randomUUID(),
      type: input.type,
      name: input.name,
      email: input.email,
      phone: input.phone,
      concern: input.concern,
      bestway: input.bestway,
      besttime: input.besttime,
      message: input.message,
      source: input.source,
      recipients: input.recipients,
      emailed: false,
      read: false,
      createdAt: new Date().toISOString()
    };
    file.inquiries.unshift(inquiry);
    this.save(file);
    return inquiry;
  }

  public list(): Inquiry[] {
    return this.load().inquiries;
  }

  public get(id: string): Inquiry | null {
    const file = this.load();
    const inquiry = file.inquiries.find((item) => item.id === id);
    if (!inquiry) {
      return null;
    }
    if (!inquiry.read) {
      inquiry.read = true;
      this.save(file);
    }
    return inquiry;
  }

  public markEmailed(id: string, recipients: string[]): void {
    const file = this.load();
    const inquiry = file.inquiries.find((item) => item.id === id);
    if (!inquiry) {
      return;
    }
    inquiry.emailed = true;
    inquiry.recipients = recipients;
    this.save(file);
  }

  public remove(id: string): boolean {
    const file = this.load();
    const next = file.inquiries.filter((item) => item.id !== id);
    if (next.length === file.inquiries.length) {
      return false;
    }
    file.inquiries = next;
    this.save(file);
    return true;
  }

  public countUnread(): number {
    return this.load().inquiries.filter((item) => !item.read).length;
  }

  private load(): InquiriesFile {
    try {
      if (!fs.existsSync(this.dataPath)) {
        return { inquiries: [] };
      }
      const parsed = JSON.parse(fs.readFileSync(this.dataPath, 'utf8')) as InquiriesFile;
      if (!parsed || !Array.isArray(parsed.inquiries)) {
        return { inquiries: [] };
      }
      return parsed;
    } catch (error) {
      console.error('Error loading inquiries:', error);
      return { inquiries: [] };
    }
  }

  private save(file: InquiriesFile): void {
    const dir = path.dirname(this.dataPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    writeJsonFileSync(this.dataPath, `${JSON.stringify(file, null, 2)}\n`);
  }
}
