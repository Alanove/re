import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { DATA_FILES } from '../src/config/paths.js';
import { ApplicationsRepository } from '../src/repositories/applicationsRepository.js';
import { decryptJson, encryptJson } from '../src/services/applicationCrypto.js';
import { parseJobListings } from '../src/services/jobListingsService.js';
import { jobApplicationSchema } from '../src/schemas/publicSchemas.js';

const SAMPLE_JOBS_HTML = `<h2>Job 1 - Procurement Manager</h2>

<p>R&amp;E Egypt branch require a Procurement Manager ,with minimum 12 years of experience in the same position, Certifications and Master is a must.</p>

<h2>Job 2 - Procurememt Engineer</h2>

<p>R&amp;E Egypt branch require a Mechanical procurement engineer,with minimum 5 years of experience in the same field.</p>

<h2>Job 3 - Marketing </h2>

<p>R&amp;E Egypt branch require a Marketeur,with minimum 4 years of experience in the same field.</p>`;

describe('parseJobListings', () => {
  it('splits each h2 block into a job card', () => {
    const jobs = parseJobListings(SAMPLE_JOBS_HTML);
    assert.equal(jobs.length, 3);
    assert.equal(jobs[0]?.title, 'Job 1 - Procurement Manager');
    assert.match(jobs[0]?.descriptionHtml ?? '', /Procurement Manager/);
    assert.equal(jobs[1]?.title, 'Job 2 - Procurememt Engineer');
    assert.equal(jobs[2]?.title, 'Job 3 - Marketing');
    assert.ok(jobs.every((job) => job.id.length > 0));
  });

  it('returns an empty list when there are no headings', () => {
    assert.deepEqual(parseJobListings('<p>No openings</p>'), []);
  });
});

describe('jobApplicationSchema', () => {
  const valid = {
    jobTitle: 'Job 1 - Procurement Manager',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '',
    yearsExperience: '12',
    expertise: 'Procurement',
    certifications: 'CIPS',
    coverLetter: 'I have led procurement teams across industrial projects for over a decade.',
    consent: '1',
    website: '',
    captcha: 'token'
  };

  it('accepts a complete application with consent', () => {
    const parsed = jobApplicationSchema.parse(valid);
    assert.equal(parsed.consent, true);
    assert.equal(parsed.email, 'ada@example.com');
  });

  it('rejects a missing consent checkbox', () => {
    const result = jobApplicationSchema.safeParse({ ...valid, consent: undefined });
    assert.equal(result.success, false);
    if (!result.success) {
      assert.ok(result.error.issues.some((issue) => issue.path.includes('consent')));
    }
  });
});

describe('applicationCrypto', () => {
  it('round-trips encrypted JSON', () => {
    const payload = { name: 'Ada', email: 'ada@example.com', note: 'secret' };
    const encrypted = encryptJson(payload);
    assert.notEqual(encrypted.toString('utf8'), JSON.stringify(payload));
    assert.deepEqual(decryptJson(encrypted), payload);
  });
});

describe('expired application cleanup', () => {
  const originalIndex = DATA_FILES.applicationsIndex;
  const originalDir = DATA_FILES.applicationsDir;
  let dir = '';

  after(async () => {
    Object.assign(DATA_FILES, {
      applicationsIndex: originalIndex,
      applicationsDir: originalDir
    });
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('removes index rows whose expiresAt is in the past', async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 're-apps-'));
    Object.assign(DATA_FILES, {
      applicationsIndex: path.join(dir, 'index.json'),
      applicationsDir: dir
    });

    const repo = new ApplicationsRepository();
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const payload = {
      name: 'Old',
      email: 'old@example.com',
      phone: '',
      yearsExperience: '1',
      expertise: 'Ops',
      certifications: '',
      coverLetter: 'Cover letter long enough for storage tests.',
      consent: true as const,
      ip: '127.0.0.1',
      userAgent: 'test',
      cv: {
        originalName: 'cv.pdf',
        mimeType: 'application/pdf',
        dataBase64: Buffer.from('%PDF-1.4').toString('base64')
      }
    };

    await repo.insert(
      {
        id: '11111111-1111-4111-8111-111111111111',
        jobTitle: 'Expired role',
        createdAt: past,
        expiresAt: past,
        read: false,
        emailed: false
      },
      payload
    );
    await repo.insert(
      {
        id: '22222222-2222-4222-8222-222222222222',
        jobTitle: 'Active role',
        createdAt: new Date().toISOString(),
        expiresAt: future,
        read: false,
        emailed: false
      },
      payload
    );

    const removed = await repo.removeExpired(new Date());
    assert.equal(removed, 1);
    const remaining = await repo.findAll();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0]?.jobTitle, 'Active role');
  });
});
