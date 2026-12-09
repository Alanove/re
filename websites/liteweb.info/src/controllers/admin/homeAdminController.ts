import type { Request, Response } from 'express';
import { homeSectionKeys, type Home, type HomeSectionKey } from '../../domain/models.js';
import { firstFile } from '../../middleware/upload.js';
import { safeParseFields } from '../../middleware/validate.js';
import { homeSectionParamSchema, homeSectionSchemas } from '../../schemas/adminSchemas.js';
import { HOME_SECTION_LABELS, homeService } from '../../services/homeService.js';
import { mediaService } from '../../services/mediaService.js';
import { formErrorState, params, render, setFlash } from './helpers.js';

function emptyLoc() {
  return { en: '', ar: '' };
}

export class HomeAdminController {
  public static async list(_req: Request, res: Response): Promise<void> {
    const home = await homeService.get();
    render(res, 'home/list', {
      pageTitle: 'Home Page',
      sections: homeSectionKeys.map((key) => ({
        key,
        label: HOME_SECTION_LABELS[key],
        enabled: home[key].enabled,
        title: homeService.sectionTitle(home, key)
      }))
    });
  }

  public static async editForm(req: Request, res: Response): Promise<void> {
    const { key } = params(homeSectionParamSchema, req);
    const home = await homeService.get();
    render(res, 'home/edit', {
      pageTitle: `Home: ${HOME_SECTION_LABELS[key]}`,
      sectionKey: key,
      sectionLabel: HOME_SECTION_LABELS[key],
      section: home[key],
      includeCustomEditor: key === 'about'
    });
  }

  public static async update(req: Request, res: Response): Promise<void> {
    const { key } = params(homeSectionParamSchema, req) as { key: HomeSectionKey };
    const schema = homeSectionSchemas[key];
    const parsed = safeParseFields(schema, req.body);
    if (!parsed.ok) {
      res.status(422);
      render(res, 'home/edit', {
        pageTitle: `Home: ${HOME_SECTION_LABELS[key]}`,
        sectionKey: key,
        sectionLabel: HOME_SECTION_LABELS[key],
        section: req.body,
        error: 'Please correct the highlighted fields.',
        errors: parsed.fields,
        includeCustomEditor: key === 'about'
      });
      return;
    }

    const home = await homeService.get();
    const uploads: { url: string }[] = [];
    try {
      const next = { ...home } as Home;
      if (key === 'hero') {
        const data = parsed.data as zHero;
        next.hero = {
          enabled: data.enabled,
          eyebrow: data.eyebrow,
          slides: data.slides.map((slide) => ({
            title: slide.title,
            text: slide.text,
            image: slide.image,
            primaryCta: { label: slide.primaryLabel, url: slide.primaryUrl },
            secondaryCta: { label: slide.secondaryLabel, url: slide.secondaryUrl }
          }))
        };
        const file = firstFile(req, 'slides[0][imageFile]') || firstFile(req, 'imageFile');
        if (file && next.hero.slides[0]) {
          const saved = await mediaService.saveImage(file, 'home', 'hero');
          uploads.push(saved);
          next.hero.slides[0].image = saved.url;
        }
      } else if (key === 'stats') {
        const data = parsed.data as zStats;
        next.stats = { enabled: data.enabled, items: data.items };
      } else if (key === 'products') {
        const data = parsed.data as zProducts;
        next.products = {
          enabled: data.enabled,
          eyebrow: data.eyebrow,
          title: data.title,
          lead: data.lead,
          cards: data.cards.map((card) => ({
            title: card.title,
            text: card.text,
            href: card.href,
            icon: card.icon
          }))
        };
      } else if (key === 'about') {
        const data = parsed.data as zAbout;
        let image = data.image;
        const file = firstFile(req, 'imageFile');
        if (file) {
          const saved = await mediaService.saveImage(file, 'home', 'card');
          uploads.push(saved);
          image = saved.url;
        }
        next.about = {
          enabled: data.enabled,
          title: data.title,
          lead: data.lead,
          text: data.text,
          image,
          cta: { label: data.ctaLabel, url: data.ctaUrl }
        };
      } else if (key === 'cta') {
        const data = parsed.data as zCta;
        next.cta = {
          enabled: data.enabled,
          title: data.title,
          text: data.text,
          primary: { label: data.primaryLabel, url: data.primaryUrl },
          secondary: { label: data.secondaryLabel, url: data.secondaryUrl }
        };
      }
      await homeService.save(next);
      setFlash(req, 'success', `${HOME_SECTION_LABELS[key]} saved.`);
      res.redirect('/admin/home');
    } catch (error) {
      for (const item of uploads) await mediaService.discard([item]);
      const state = formErrorState(error);
      res.status(422);
      render(res, 'home/edit', {
        pageTitle: `Home: ${HOME_SECTION_LABELS[key]}`,
        sectionKey: key,
        sectionLabel: HOME_SECTION_LABELS[key],
        section: req.body,
        error: state?.message ?? 'Save failed.',
        errors: state?.fields ?? {},
        includeCustomEditor: key === 'about'
      });
    }
  }
}

type Loc = { en: string; ar: string };
type zHero = {
  enabled: boolean;
  eyebrow: Loc;
  slides: { title: Loc; text: Loc; image: string; primaryLabel: Loc; primaryUrl: string; secondaryLabel: Loc; secondaryUrl: string }[];
};
type zStats = { enabled: boolean; items: { value: Loc; label: Loc }[] };
type zProducts = {
  enabled: boolean;
  eyebrow: Loc;
  title: Loc;
  lead: Loc;
  cards: { title: Loc; text: Loc; href: string; icon: string }[];
};
type zAbout = {
  enabled: boolean;
  title: Loc;
  lead: Loc;
  text: Loc;
  image: string;
  ctaLabel: Loc;
  ctaUrl: string;
};
type zCta = {
  enabled: boolean;
  title: Loc;
  text: Loc;
  primaryLabel: Loc;
  primaryUrl: string;
  secondaryLabel: Loc;
  secondaryUrl: string;
};

void emptyLoc;
