import type { Request, Response } from 'express';
import type { BlogPost } from '../../domain/models.js';
import { pickLocalized } from '../../domain/models.js';
import { firstFile } from '../../middleware/upload.js';
import { safeParseFields } from '../../middleware/validate.js';
import { blogIndexFormSchema, blogPostFormSchema, stringIdParamSchema } from '../../schemas/adminSchemas.js';
import { blogService } from '../../services/blogService.js';
import { mediaService } from '../../services/mediaService.js';
import { fieldPresent, fieldText, formErrorState, formFields, params, render, setFlash } from './helpers.js';

export class BlogAdminController {
  public static async list(_req: Request, res: Response): Promise<void> {
    const file = await blogService.read();
    const posts = [...file.posts].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
    render(res, 'blog/list', {
      pageTitle: 'Blog',
      blogRoot: {
        id: 'index',
        title: pickLocalized(file.index.title, 'en') || 'Blog',
        url: '/blog',
        status: 'published',
        heroImage: posts[0]?.heroImage || ''
      },
      posts: posts.map((post) => ({
        ...post,
        titleLabel: pickLocalized(post.title, 'en'),
        url: `/blog/${post.slug.replace(/^blog-/, '')}`
      }))
    });
  }

  public static async indexForm(_req: Request, res: Response): Promise<void> {
    const file = await blogService.read();
    render(res, 'blog/index-edit', { pageTitle: 'Blog page copy', index: file.index, includeCustomEditor: false });
  }

  public static async indexSave(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(blogIndexFormSchema, req.body);
    if (!parsed.ok) {
      render(res, 'blog/index-edit', {
        pageTitle: 'Blog page copy',
        index: formFields(req),
        error: 'Fix the highlighted fields.',
        errors: parsed.fields
      });
      return;
    }
    await blogService.saveIndex(parsed.data);
    setFlash(req, 'success', 'Blog page copy saved.');
    res.redirect('/admin/blog');
  }

  public static createForm(_req: Request, res: Response): void {
    render(res, 'blog/liteweb-edit', {
      pageTitle: 'New blog post',
      post: emptyPost(),
      errors: {},
      includeCustomEditor: true
    });
  }

  public static async editForm(req: Request, res: Response): Promise<void> {
    const { id } = params(stringIdParamSchema, req);
    const post = await blogService.getPost(id);
    if (!post) {
      res.status(404);
      render(res, 'admin-error', { pageTitle: 'Not found', message: 'Post not found.' });
      return;
    }
    render(res, 'blog/liteweb-edit', {
      pageTitle: `Edit ${post.id}`,
      post,
      errors: {},
      includeCustomEditor: true
    });
  }

  public static async save(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(blogPostFormSchema, req.body);
    if (!parsed.ok) {
      render(res, 'blog/liteweb-edit', {
        pageTitle: 'Blog post',
        post: { ...emptyPost(), ...formFields(req) },
        errors: parsed.fields,
        error: 'Fix the highlighted fields.',
        includeCustomEditor: true
      });
      return;
    }

    let heroUpload: { url: string } | null = null;
    try {
      const existing = await blogService.getPost(parsed.data.id);
      const fields = formFields(req);
      let heroImage = fieldText(fields, 'heroImage') || existing?.heroImage || '';
      if (fieldPresent(fields, 'removeHeroImage')) {
        if (heroImage) await mediaService.discard([{ url: heroImage }]);
        heroImage = '';
      }
      const heroFile = firstFile(req, 'heroImageFile');
      if (heroFile) {
        heroUpload = await mediaService.saveImage(heroFile, `blog/${parsed.data.id}`, 'content');
        if (heroImage && heroImage !== heroUpload.url) {
          await mediaService.discard([{ url: heroImage }]);
        }
        heroImage = heroUpload.url;
      }

      const post: BlogPost = {
        ...parsed.data,
        portfolioId: parsed.data.portfolioId || undefined,
        visitUrl: parsed.data.visitUrl || undefined,
        heroImage: heroImage || undefined,
        readMinutes: parsed.data.readMinutes || undefined
      };
      await blogService.savePost(post);
      setFlash(req, 'success', 'Blog post saved.');
      res.redirect('/admin/blog');
    } catch (error) {
      if (heroUpload) await mediaService.discard([heroUpload]);
      const state = formErrorState(error);
      render(res, 'blog/liteweb-edit', {
        pageTitle: 'Blog post',
        post: { ...parsed.data, heroImage: fieldText(formFields(req), 'heroImage') },
        errors: state?.fields ?? {},
        error: state?.message ?? 'Save failed.',
        includeCustomEditor: true
      });
    }
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    const { id } = params(stringIdParamSchema, req);
    await blogService.removePost(id);
    res.json({ success: true });
  }
}

function emptyPost(): BlogPost {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: '',
    slug: 'blog-',
    status: 'draft',
    dateIso: today,
    date: { en: today, ar: today },
    title: { en: '', ar: '' },
    pageTitle: { en: '', ar: '' },
    description: { en: '', ar: '' },
    excerpt: { en: '', ar: '' },
    category: { en: '', ar: '' },
    imageAlt: { en: '', ar: '' },
    intro: { en: '', ar: '' },
    content: { en: '', ar: '' }
  };
}
