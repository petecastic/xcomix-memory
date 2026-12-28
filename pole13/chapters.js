/* Pole 13: Night Splice — chapter config.
   Adding a later chapter is a data change:
   1. Set unlocked: true on that CHAPTERS entry.
   2. Fill title, blurb, articleUrl, headlines, clue, and level numbers.
   3. Swap CHAPTER_1_ARTICLE_URL (or that chapter's articleUrl) when the X Article is live.
*/
(function (root) {
  'use strict';

  /* Swap this one constant when Chapter 1 publishes on X. */
  var CHAPTER_1_ARTICLE_URL = 'https://x.com/Xcomixworld/article/2137396349150564515';

  var CHAPTERS = [
    {
      id: 1,
      slug: 'unmapped-line',
      title: 'Unmapped Line',
      unlocked: true,
      articleUrl: CHAPTER_1_ARTICLE_URL,
      blurb: 'Night-shift lineman Cole Mercer climbs Pole 13 in a storm and splices the live fiber before Millbrook goes dark.',
      clue: 'SIGNAL 13-A: MILLBROOK SUBSTATION',
      headlines: [
        'MILLBROOK LIGHTS FAIL BEFORE DAWN',
        'UNMAPPED LINE FOUND ON POLE 13',
        'NIGHT CREW REPORTS A GHOST CURRENT',
        'THIRTEENTH CIRCUIT NEVER LOGGED'
      ],
      level: {
        climbSeconds: 22,
        hits: 3,
        pairs: 4,
        spliceSeconds: 26,
        lightningEvery: 1.15,
        windEvery: 3.4
      }
    },
    { id: 2, slug: 'coming-soon-2', title: 'Coming Soon', unlocked: false, articleUrl: CHAPTER_1_ARTICLE_URL, blurb: 'Unlocks when the next chapter drops.' },
    { id: 3, slug: 'coming-soon-3', title: 'Coming Soon', unlocked: false, articleUrl: CHAPTER_1_ARTICLE_URL, blurb: 'Unlocks when the next chapter drops.' },
    { id: 4, slug: 'coming-soon-4', title: 'Coming Soon', unlocked: false, articleUrl: CHAPTER_1_ARTICLE_URL, blurb: 'Unlocks when the next chapter drops.' },
    { id: 5, slug: 'coming-soon-5', title: 'Coming Soon', unlocked: false, articleUrl: CHAPTER_1_ARTICLE_URL, blurb: 'Unlocks when the next chapter drops.' },
    { id: 6, slug: 'coming-soon-6', title: 'Coming Soon', unlocked: false, articleUrl: CHAPTER_1_ARTICLE_URL, blurb: 'Unlocks when the next chapter drops.' },
    { id: 7, slug: 'coming-soon-7', title: 'Coming Soon', unlocked: false, articleUrl: CHAPTER_1_ARTICLE_URL, blurb: 'Unlocks when the next chapter drops.' },
    { id: 8, slug: 'coming-soon-8', title: 'Coming Soon', unlocked: false, articleUrl: CHAPTER_1_ARTICLE_URL, blurb: 'Unlocks when the next chapter drops.' }
  ];

  root.POLE13_CHAPTERS = CHAPTERS;
  root.CHAPTER_1_ARTICLE_URL = CHAPTER_1_ARTICLE_URL;
})(window);
