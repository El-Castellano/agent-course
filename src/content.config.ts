import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

/** Quiz question shown at the end of every chapter. */
export const quizQuestionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).optional(),
  prompt: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(6),
  answer: z.number().int().min(0),
  explain: z.string().min(1),
});

const chapters = defineCollection({
  loader: glob({
    base: './src/content/chapters',
    pattern: '**/*.mdx',
    // Keep the locale folder in the id (en/0-welcome) instead of letting the
    // frontmatter `slug` replace it. This keeps future locales collision-free.
    generateId: ({ entry }) => entry.replace(/\.mdx$/, ''),
  }),
  schema: z
    .object({
      num: z.number().int().min(0).max(7),
      slug: z.string().regex(/^[a-z0-9-]+$/),
      minutes: z.number().int().positive(),
      title: z.string().min(1),
      shortTitle: z.string().min(1),
      summary: z.string().min(1),
      objectives: z.array(z.string().min(1)).min(2),
      quiz: z.array(quizQuestionSchema).min(1),
    })
    .refine((data) => data.quiz.every((q) => q.answer < q.options.length), {
      message: 'quiz answer index must point to an existing option',
    }),
});

export const collections = { chapters };
