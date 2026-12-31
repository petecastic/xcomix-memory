/* Signal Board data. Append a new object to add a signal.
   Answers are stored only as SHA-256 hashes of the normalized reply
   (uppercase, trim, collapse spaces). See README.md. */
window.SIGNAL_BOARD = {
  ranks: [
    { min: 0, title: 'APPRENTICE' },
    { min: 1, title: 'LINEMAN' },
    { min: 3, title: 'FOREMAN' },
    { min: 5, title: 'GRID MASTER' }
  ],
  /* First N playable signals start open. Later ones unlock as earlier ones are solved. */
  startOpen: 2,
  signals: [
    {
      id: '01',
      title: 'Arcade Scoreboard',
      difficulty: 1,
      text: 'The night scoreboard is still lit.\n\nCAB = 6\nCOIN = 41\nWIRE = 55\n\nLINEMAN = ?',
      hint: 'Each letter is worth its place in the alphabet.',
      answerHash: 'a21855da08cb102d1d217c53dc5824a3a795c1c1a44e971bf01ab9da3a2acbbf'
    },
    {
      id: '02',
      title: 'Power Pole',
      difficulty: 2,
      text: 'Every block equals the two blocks right below it, added up.\n\n        40\n      [ ] [ ]\n    [ ] [ ] [ ]\n    3   ?   5   4\n\nWhat is the missing number at the base?',
      hint: 'Work up from the base using the unknown as x.',
      answerHash: 'e7f6c011776e8db7cd330b54174fd76f7d0216b612387a5ffcfb81e6f0919683'
    },
    {
      id: '03',
      title: 'Relay Test',
      difficulty: 3,
      text: 'The relay reports a reading for each setting.\n\n2  ->  6\n3  ->  11\n4  ->  18\n5  ->  27\n\n7  ->  ?',
      hint: 'Look at the gaps: 5, 7, 9...',
      answerHash: '031b4af5197ec30a926f48cf40e11a7dbc470048a21e4003b7a3c07c5dab1baa'
    },
    {
      id: '04',
      title: 'Upcoming',
      upcoming: true
    },
    {
      id: '05',
      title: 'Upcoming',
      upcoming: true
    },
    {
      id: '06',
      title: 'Upcoming',
      upcoming: true
    },
    {
      id: '07',
      title: 'SIGNAL 07',
      difficulty: 4,
      text: 'The alphabet folds in half.\n\nA <-> Z\nB <-> Y\nC <-> X\n\nKLDVI  LM\n\nWhat came back on?',
      hint: 'K mirrors to P.',
      answerHash: 'e739bafdd0672e44d8b7e268253b9fd26df7c3f8597599ff844640f8f03cbb40'
    },
    {
      id: '08',
      title: 'SIGNAL 08',
      difficulty: 5,
      text: 'One rule runs every line.\n\n2  ◆  3  =  13\n4  ◆  1  =  17\n5  ◆  2  =  29\n\n3  ◆  4  =  ?\n\nWhat does the panel read?',
      hint: 'Square both sides of the diamond.',
      answerHash: 'b7a56873cd771f2c446d369b649430b65a756ba278ff97ec81bb6f55b2e73569'
    }
  ]
};
