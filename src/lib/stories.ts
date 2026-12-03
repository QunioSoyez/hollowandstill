import { getCollection, type CollectionEntry } from 'astro:content';

export type Story = CollectionEntry<'stories'>;

/** Published stories in Stories-page order. */
export async function getStories(): Promise<Story[]> {
  const all = await getCollection('stories', ({ data }) => !data.draft);
  return all.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/** URL slug: the story's folder name. */
export function storySlug(story: Story): string {
  return story.id.replace(/\/index$/, '');
}
