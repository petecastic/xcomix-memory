# Pole 13: Night Splice

Companion arcade game for *The Thirteenth Pole*. Static HTML/CSS/JS. No build step.

Live path: `/pole13/`

## Swap the Chapter 1 article link

Open `chapters.js` and change one constant:

```js
var CHAPTER_1_ARTICLE_URL = 'https://x.com/Xcomixworld';
```

Chapter 1's `articleUrl` reads that constant. The title-screen and win-screen **Read Chapter 1 on X** buttons both use it.

## Add Chapters 2–8

Each slot already exists in the `CHAPTERS` array in `chapters.js`. To unlock a chapter:

1. Set `unlocked: true`.
2. Set `title`, `blurb`, `articleUrl`, `clue`, and `headlines`.
3. Copy the Chapter 1 `level` object and tune `climbSeconds`, `pairs`, `spliceSeconds`, `hits`, `lightningEvery`, and `windEvery`.

Locked chapters stay visible as Coming Soon so players can see the game grows with the book.
