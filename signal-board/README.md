# Signal Board

Playable home for the short SIGNAL puzzles posted by [@XComixArcade](https://x.com/XComixArcade). Static HTML/CSS/JS. No build step.

Live path: `/signal-board/`

Deep link a panel with `?s=07`.

## Add a signal

Open `signals.js` and append one object to `signals`:

```js
{
  id: '09',
  title: 'Panel Name',
  difficulty: 6,
  text: 'Puzzle text shown on the panel.',
  hint: 'One hint, revealed by the HINT button.',
  answerHash: 'paste-the-sha-256-hex-here'
}
```

Keep `id` unique. Use two digits so `?s=09` matches the X post number.

Upcoming empty slots can stay as `{ id: '04', title: 'Upcoming', upcoming: true }`. Those panels show **NO SIGNAL**.

The first `startOpen` playable signals start unlocked. Each later playable signal unlocks when the previous playable signal is solved.

## Compute the answer hash

Normalize the answer first: uppercase, trim, collapse spaces. Then hash with SHA-256.

Node:

```bash
node -e "const c=require('crypto');const a=process.argv[1].toUpperCase().trim().replace(/\s+/g,' ');console.log(c.createHash('sha256').update(a).digest('hex'))" "EXAMPLE ANSWER"
```

Browser console on this page (HTTPS or localhost):

```js
(async (raw) => { const a = raw.toUpperCase().trim().replace(/\s+/g, ' '); const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(a)); console.log([...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('')); })('EXAMPLE ANSWER')
```

Paste the hex into `answerHash`. Do not put the plain answer in the source.
