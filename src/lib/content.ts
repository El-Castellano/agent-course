import { getCollection, type CollectionEntry } from 'astro:content';
import { defaultLocale, type Locale } from '../i18n';
import { href } from './url';

export type ChapterEntry = CollectionEntry<'chapters'>;
export type ChapterData = ChapterEntry['data'];

export async function getChapters(locale: Locale = defaultLocale): Promise<ChapterEntry[]> {
  const entries = await getCollection('chapters', (entry) =>
    entry.id.startsWith(`${locale}/`),
  );
  return entries.sort((a, b) => a.data.num - b.data.num);
}

export async function getChapterBySlug(slug: string): Promise<ChapterEntry | undefined> {
  const chapters = await getChapters();
  return chapters.find((c) => c.data.slug === slug);
}

export function chapterHref(chapter: Pick<ChapterEntry, 'data'>): string {
  return chapter.data.num === 0 ? href('/') : href(`/chapters/${chapter.data.slug}/`);
}

export function formatMinutes(minutes: number): string {
  return `${minutes} min`;
}
