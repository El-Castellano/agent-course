import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// BASE_PATH is set in CI for GitHub project pages, e.g. /Agentic-AI-Architecture/.
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site: process.env.SITE_URL || 'https://el-castellano.github.io',
  base,
  output: 'static',
  integrations: [mdx()],
  markdown: {
    syntaxHighlight: false,
  },
  compressHTML: true,
});
