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

export const collections = { stories };
