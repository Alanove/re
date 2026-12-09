import { DATA_FILES } from '../config/paths.js';
import { defaultBlogFile } from '../domain/defaults.js';
import { blogFileSchema, type BlogFile, type BlogPost } from '../domain/models.js';
import { JsonFileStore } from './jsonFileStore.js';

export class BlogRepository {
  private readonly store = new JsonFileStore<BlogFile>(DATA_FILES.blog, blogFileSchema, defaultBlogFile);

  public async read(): Promise<BlogFile> {
    return this.store.read();
  }

  public async save(file: BlogFile): Promise<void> {
    await this.store.write(file);
  }

  public async listPosts(): Promise<BlogPost[]> {
    const file = await this.read();
    return file.posts;
  }

  public async findPost(id: string): Promise<BlogPost | null> {
    const file = await this.read();
    return file.posts.find((post) => post.id === id) ?? null;
  }

  public async upsertPost(post: BlogPost): Promise<BlogPost> {
    return this.store.update((current) => {
      const idx = current.posts.findIndex((item) => item.id === post.id);
      const posts = [...current.posts];
      if (idx === -1) posts.push(post);
      else posts[idx] = post;
      return { next: { ...current, posts }, result: post };
    });
  }

  public async removePost(id: string): Promise<boolean> {
    return this.store.update((current) => {
      const posts = current.posts.filter((item) => item.id !== id);
      return { next: { ...current, posts }, result: posts.length !== current.posts.length };
    });
  }
}

export const blogRepository = new BlogRepository();