import type { BlogFile, BlogPost, LocalizedString } from '../domain/models.js';
import { blogRepository } from '../repositories/blogRepository.js';

export class BlogService {
  public async read(): Promise<BlogFile> {
    return blogRepository.read();
  }

  public async listPosts(): Promise<BlogPost[]> {
    return blogRepository.listPosts();
  }

  public async listPublished(): Promise<BlogPost[]> {
    return (await this.listPosts())
      .filter((post) => post.status === 'published')
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  }

  public async getPost(id: string): Promise<BlogPost | null> {
    return blogRepository.findPost(id);
  }

  public async getBySlug(slug: string): Promise<BlogPost | null> {
    const posts = await this.listPublished();
    return posts.find((post) => post.slug === slug || post.slug === `blog-${slug}` || post.id === slug) ?? null;
  }

  public async savePost(post: BlogPost): Promise<BlogPost> {
    return blogRepository.upsertPost(post);
  }

  public async saveIndex(index: Record<string, LocalizedString>): Promise<void> {
    const file = await blogRepository.read();
    await blogRepository.save({ ...file, index: { ...file.index, ...index } });
  }

  public async removePost(id: string): Promise<boolean> {
    return blogRepository.removePost(id);
  }
}

export const blogService = new BlogService();