/**
 * English UI strings. All interface copy lives here so another locale can be
 * added without touching components. See src/i18n/index.ts.
 */
export const en = {
  localeName: 'English',
  courseTitle: 'Agentic AI — Architecture in Practice',
  siteTitle: 'Agentic AI',
  siteTagline: 'Architecture in Practice',
  siteDescription:
    'A 4-hour interactive engineering course on agent configuration, loop design, memory, multi-agent patterns, deployment, and evaluation.',
  skipToContent: 'Skip to content',
  openMenu: 'Open navigation',
  closeMenu: 'Close navigation',
  themeToDark: 'Switch to dark theme',
  themeToLight: 'Switch to light theme',
  navStart: 'Start',
  navChapters: 'Chapters',
  navReference: 'Reference',
  navGlossary: 'Glossary',
  navProgress: 'Progress',
  objectives: 'Learning objectives',
  chapter: 'Chapter',
  welcome: 'Welcome',
  minutes: 'min',
  totalTime: '4 hours total',
  checkTitle: 'Check your understanding',
  checkIntro:
    'Answer every question correctly to mark this chapter complete. Wrong answers can be retried.',
  scenarioLabel: 'Applied scenario',
  correct: 'Correct.',
  tryAgain: 'Not quite. Read the explanation carefully and try another option.',
  chapterComplete: 'Chapter complete',
  previous: 'Previous',
  next: 'Next',
  backToCourse: 'Back to course',
  glossaryTitle: 'Glossary',
  glossaryIntro:
    'Working definitions used throughout the course. Terms are also available as inline popovers wherever they are underlined in the chapters.',
  glossarySearchPlaceholder: 'Search terms or definitions…',
  glossaryAll: 'All',
  glossaryNoResults: 'No matching terms.',
  glossaryCount: 'terms',
  progressTitle: 'Your progress',
  progressIntro:
    'Progress is stored in this browser only. No account, no server, no tracking. Clearing site data resets it.',
  progressContinue: 'Continue course',
  progressReview: 'Review from the beginning',
  progressReset: 'Reset progress',
  progressResetConfirm: 'Reset all saved progress on this device?',
  progressComplete: 'Course complete',
  progressChapterDone: 'Complete',
  progressChapterTodo: 'Not yet complete',
  progressLocalNote:
    'Progress marks are saved after a chapter check is fully solved. You can reset them at any time.',
  progressNextLabel: 'Up next',
  footerNote: 'Static textbook · no login · progress stays in your browser',
  courseMapTitle: 'Course map',
  courseMapIntro: 'Eight stops, one running example. Click any stop to jump in.',
  heroBadge: '4-hour intermediate course',
  heroPrereq: 'Builds on the 2-hour Agentic AI — Interactive Intro',
  viewChapter: 'Open chapter',
  notFoundTitle: 'Page not found',
  notFoundBody: 'That route does not exist. The course starts at Chapter 0.',
} as const;

export type UiStrings = typeof en;
