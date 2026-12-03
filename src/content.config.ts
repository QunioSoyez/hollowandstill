import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Every story lives in its own folder: src/content/stories/<story-name>/index.md
// Its scene images go in the same folder. The folder name becomes the URL: /stories/<story-name>/
const stories = defineCollection({
  loader: glob({ base: './src/content/stories', pattern: '**/index.md' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      subtitle: z.string(),
      // position on the Stories page (1 = first); stories have no dates
      order: z.number(),
      // card image on the Stories page, path relative to the story folder, e.g. ./scene.png
      cover: image(),
      coverAlt: z.string(),
      // draft: true keeps a story off the live site
      draft: z.boolean().default(false),
    }),
});

// Every history era lives in its own folder: src/content/history/<era-name>/index.md
// Its images go in the same folder. The folder name becomes the URL: /history/<era-name>/
// Drafts show in `npm run dev` only; they never reach the live site.
const history = defineCollection({
  loader: glob({ base: './src/content/history', pattern: '**/index.md' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        // display text for the era's span, e.g. "1860s–1900s"
        years: z.string(),
        // position on the History page (1 = earliest)
        order: z.number(),
        // one sentence for the era's card
        summary: z.string(),
        // card + top image, path relative to the era folder; may be missing while the era is a draft
        cover: image().optional(),
        coverAlt: z.string().optional(),
        // "Title. Author. Source. License."
        coverCredit: z.string().optional(),
        sources: z
          .array(
            z.object({
              title: z.string(),
              publisher: z.string().optional(),
              // must be a real web link (catches typos like htps:// and blocks javascript: links)
              url: z.string().regex(/^https?:\/\/[^\s]+$/, 'must start with http:// or https://'),
              accessed: z.coerce.date(),
            }),
          )
          .min(1),
        draft: z.boolean().default(false),
      })
      .superRefine((era, ctx) => {
        // a published era must have its cover, alt text and credit
        if (era.draft) return;
        for (const key of ['cover', 'coverAlt', 'coverCredit'] as const) {
          if (!era[key]) ctx.addIssue({ code: 'custom', path: [key], message: `${key} is required before an era goes live` });
        }
      }),
});

export const collections = { stories, history };
