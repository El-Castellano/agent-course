import { getCollection, type CollectionEntry } from 'astro:content';
import type { Locale } from '../i18n';
import { defaultLocale } from '../i18n';
import { href } from './url';

export type ChapterEntry = CollectionEntry<'chapters'>;
export type ChapterData = ChapterEntry['data'];

export async function getChapters(locale: Locale = defaultLocale): Promise<ChapterEntry[]> {
  const entries = await getCollection('chapters', (entry) =>
    entry.id.startsWith(`${locale}/`),
  );
  return entries.sort((a, b) => a.data.num - b.data.num);
}

export async function getChapterBySlug(
  slug: string,
  locale: Locale = defaultLocale,
): Promise<ChapterEntry | undefined> {
  const chapters = await getChapters(locale);
  return chapters.find((c) => c.data.slug === slug);
}

export function chapterHref(chapter: Pick<ChapterEntry, 'data'>, locale: Locale): string {
  return chapter.data.num === 0
    ? href('/', locale)
    : href(`/chapters/${chapter.data.slug}/`, locale);
}
