import { getCollection, type CollectionEntry } from 'astro:content';

/** The seven parts of the still, in vapor (and tab) order. Card folders and drawing ids use these. */
export const PART_IDS = ['furnace', 'pot', 'cap', 'cap-arm', 'thump-keg', 'worm', 'flake-stand'] as const;
export type PartId = (typeof PART_IDS)[number];

export type Part = CollectionEntry<'still'>;

/** The card's folder name, e.g. "thump-keg". */
export function partId(part: Part): PartId {
  return part.id.replace(/\/index$/, '') as PartId;
}

/** Fails the build when a card folder doesn't match a part, or a part has no card folder. Checks drafts too. */
async function allCards(): Promise<Part[]> {
  const all = await getCollection('still');
  const ids = all.map(partId) as string[];
  const unknown = ids.filter((id) => !(PART_IDS as readonly string[]).includes(id));
  if (unknown.length) throw new Error(`src/content/still: no part in the drawing named ${unknown.join(', ')} (expected one of ${PART_IDS.join(', ')})`);
  const missing = PART_IDS.filter((id) => !ids.includes(id));
  if (missing.length) throw new Error(`src/content/still: no card folder for ${missing.join(', ')}`);
  return all;
}

/** Cards in vapor order. Drafts are included only in `astro dev`. */
export async function getParts(): Promise<Part[]> {
  const all = await allCards();
  return all
    .filter(({ data }) => import.meta.env.DEV || !data.draft)
    .sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/** True only when every part has a published card. */
export async function stillIsLive(): Promise<boolean> {
  const all = await allCards();
  return all.every(({ data }) => !data.draft);
}
