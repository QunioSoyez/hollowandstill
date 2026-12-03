import { getCollection, type CollectionEntry } from 'astro:content';

export type Era = CollectionEntry<'history'>;

/** Eras in History-page order (earliest first). Drafts are included only in `astro dev`. */
export async function getEras(): Promise<Era[]> {
  const all = await getCollection('history', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/** URL slug: the era's folder name. */
export function eraSlug(era: Era): string {
  return era.id.replace(/\/index$/, '');
}
