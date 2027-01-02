// The score: one tune per section of the day, for each kind of run. music.js plays them.
//
// bars:   each bar is a chord followed by melody notes. "D5:2" lasts two steps, "-" is a rest.
// beats:  steps in a bar (6 is a jig or waltz, 7 limps, 8 is common time).
// pace:   steps per minute.
// lead:   melody instruments, taking turns each time the tune comes round.
// bass:   one character per step. R is the chord's root, 5 its fifth.
// strum:  one character per step. x plucks the chord, "-" holds it softly from there.
// drum:   one character per step. k drum, s shaker, h hammer.

const TITLE_TUNE = {
  beats: 6, pace: 200, lead: ["whistle", "concertina"],
  bass: "R.....", strum: "..x.xx", drum: "......",
  bars: `Dm D5:3 F5:2 G5 | F A5:4 F5:2 | C G5:2 E5 C5:3 | Am E5:6 |
    Dm D5:3 F5:2 G5 | Bb Bb5:3 A5:2 F5 | A G5:2 E5 C#5:3 | Dm D5:6`,
};

const ENDED_TUNE = {
  beats: 8, pace: 150, lead: ["reed", "whistle"],
  bass: "R.......", strum: "-.......", drum: "k.......",
  bars: `Dm A4:4 F4:4 | Gm Bb4:4 G4:4 | A A4:3 G4 E4:4 | Dm D4:8 |
    Bb D5:4 Bb4:4 | F C5:3 A4 F4:4 | A E4:3 F4 G4:2 E4:2 | Dm D4:8`,
};

const TUNES = {
  // Free Voyage: a shanty in D minor.
  free: {
    sail: {
      beats: 6, pace: 290, lead: ["concertina", "whistle"],
      bass: "R..5..", strum: "..x..x", drum: "k.sk.s",
      bars: `Dm D5:2 D5 F5:2 G5 | Dm A5:2 F5 D5:3 | C C5:2 C5 E5:2 F5 | C G5:2 E5 C5:3 |
        Dm D5:2 D5 F5:2 G5 | F A5:2 A5 C6:2 A5 | C G5:2 E5 C5:2 E5 | Dm D5:6 |
        F A5:2 A5 C6:2 A5 | C G5:2 A5 G5:2 E5 | Dm F5:2 G5 A5:2 F5 | Am E5:3 A4:3 |
        Bb D5:2 F5 Bb5:2 A5 | F A5:2 G5 F5:2 C5 | C E5:2 F5 G5:2 E5 | Dm D5:6`,
    },
    build: {
      beats: 8, pace: 236, lead: ["whistle", "concertina"],
      bass: "R...5...", strum: "..x...x.", drum: "k.h.k.hh",
      bars: `G G4 B4 D5:2 D5 E5 D5:2 | F A4 C5 F5:2 F5 E5 C5:2 | G G4 B4 D5:2 G5 F5 D5:2 | Dm D5 C5 A4 C5 D5:4 |
        C E5:2 E5 G5 E5 D5 C5:2 | G D5:2 D5 G5 D5 B4 G4:2 | F A4 C5 F5 E5 D5:2 C5:2 | G B4 A4 G4:2 G4:4`,
    },
    ritual: {
      beats: 8, pace: 168, lead: ["reed", "reed"],
      bass: "R..R..5.", strum: "-.......", drum: "k..k..s.",
      bars: `Dm D4:3 F4 A4:2 G4 F4 | Dm E4:3 D4 D4:4 | Bb D4:3 F4 Bb4:2 A4 G4 | A A4:4 C#5:4 |
        Gm D5:3 Bb4 G4:2 A4 Bb4 | Dm A4:3 F4 D4:4 | A E4:2 G4:2 Bb4:2 A4:2 | Dm D4:8`,
    },
    aftermath: {
      beats: 6, pace: 196, lead: ["whistle", "musicbox"],
      bass: "R.....", strum: "..x.xx", drum: "......",
      bars: `F A4:3 C5:3 | Bb D5:2 C5 Bb4:3 | F A4:2 G4 A4:2 C5 | C G4:6 |
        Dm F5:2 E5 D5:3 | Bb D5:2 C5 Bb4:2 D5 | C C5:2 Bb4 G4:2 E4 | F F4:6`,
    },
  },

  // Daily Tide: bright and exact, like clockwork, in G.
  daily: {
    sail: {
      beats: 8, pace: 276, lead: ["musicbox", "whistle"],
      bass: "R...5...", strum: "..x...x.", drum: "k.s.k.ss",
      bars: `G D5 G5 B5 G5 A5 G5 E5 D5 | C E5 G5 C6:2 B5 A5 G5:2 | G B5 G5 D5 G5 B5:2 A5 G5 | D A5 F#5 D5 F#5 A5:4 |
        Em G5 E5 B4 E5 G5:2 F#5 G5 | C E5 G5 C6 B5 A5 G5 E5:2 | D F#5 A5 D6:2 C6 A5 F#5:2 | G G5:2 G5 A5 G5:4 |
        Em B5:3 G5 E5:4 | D A5:3 F#5 D5:4 | C G5 E5 C5 E5 G5:2 A5:2 | G B5 A5 G5:2 D5:4 |
        Em B5:3 C6 B5 G5 E5:2 | D A5:3 B5 A5 F#5 D5:2 | D F#5 G5 A5 B5 C6 A5 F#5:2 | G G5:2 D5:2 G5:4`,
    },
    build: {
      beats: 6, pace: 268, lead: ["musicbox", "concertina"],
      bass: "R..5..", strum: ".xx.xx", drum: "h.sh.s",
      bars: `C G4 C5 E5 G5:3 | F A5:2 F5 C5:3 | C E5 D5 C5 E5:2 G5 | G D5:3 B4:3 |
        Am C5 E5 A5 C6:2 B5 | F A5:2 G5 F5:2 A5 | G G5:2 F5 D5:2 B4 | C C5:6`,
    },
    ritual: {
      beats: 6, pace: 190, lead: ["musicbox", "reed"],
      bass: "R.....", strum: "..x.x.", drum: "k.....",
      bars: `Em B4:2 E5:2 G5:2 | C G5:4 E5:2 | Am A4:2 C5:2 E5:2 | B D#5:6 |
        Em B4:2 E5:2 G5:2 | C C6:4 B5:2 | B A5:2 F#5:2 D#5:2 | Em E5:6`,
    },
    aftermath: {
      beats: 8, pace: 200, lead: ["whistle", "musicbox"],
      bass: "R.......", strum: "..x.x.x.", drum: "........",
      bars: `G B4:4 D5:4 | D A4:4 F#4:2 A4:2 | Em G4:2 B4:2 E5:4 | C E5:2 D5:2 C5:4 |
        G D5:4 G5:4 | D F#5:3 E5 D5:4 | C E5:2 C5:2 A4:2 C5:2 | G G4:8`,
    },
  },

  // Endless Undertow, from Day 5 of either mode: C minor, faster and darker.
  undertow: {
    sail: {
      beats: 6, pace: 336, lead: ["concertina", "reed"],
      bass: "R.RR.5", strum: "..x..x", drum: "k.kk.s",
      bars: `Cm C5 G4 C5 Eb5:2 D5 | Cm C5:2 G4 G4:3 | Ab C5 Eb5 Ab5 G5:2 Eb5 | G D5:3 B4:3 |
        Cm C5 G4 C5 Eb5:2 F5 | Eb G5:2 Bb5 G5:2 Eb5 | Fm F5 Ab5 G5 F5:2 C5 | G D5:2 Eb5 D5:2 B4 |
        Ab Ab5:2 G5 Eb5:3 | Bb Bb5:2 Ab5 F5:3 | Cm G5 Eb5 G5 C6:3 | G B5:3 G5:3 |
        Ab C6:2 Ab5 Eb5:3 | Bb Bb5:2 F5 D5:3 | G G5:2 F5 D5:2 B4 | Cm C5:6`,
    },
    build: {
      beats: 7, pace: 290, lead: ["reed", "musicbox"],
      bass: "R...5..", strum: "..x..x.", drum: "k.s.h.h",
      bars: `Fm F4 Ab4 C5 Ab4 C5 F5:2 | Db F5 Eb5 Db5 Ab4 Db5 F5:2 | Eb Eb5 Db5 Bb4 G4 Bb4 Eb5:2 | C C5 Bb4 G4 E4 G4 C5:2 |
        Fm F4 Ab4 C5 Ab4 C5 F5:2 | Bbm Db5 F5 Bb5 Ab5 F5 Db5:2 | C C5 E5 G5 Bb5 G5 E5:2 | Fm F5:3 C5:2 F4:2`,
    },
    ritual: {
      beats: 8, pace: 184, lead: ["reed", "concertina"],
      bass: "R.RR..R.", strum: "-.......", drum: "k.kk..k.",
      bars: `Cm C4:2 C4 Db4 C4:2 G4:2 | Db F4:3 Eb4 Db4:4 | Cm C4:2 Eb4 G4 C5:2 Bb4 G4 | G B4:4 G4:4 |
        Ab C5:3 Bb4 Ab4:2 Eb4:2 | Fm F4:3 Ab4 C5:4 | G D5:2 B4:2 G4:2 F4:2 | Cm C4:8`,
    },
    aftermath: {
      beats: 6, pace: 190, lead: ["musicbox", "whistle"],
      bass: "R.....", strum: "..x.xx", drum: "......",
      bars: `Eb G4:3 Bb4:3 | Cm C5:2 Bb4 G4:3 | Ab Ab4:2 Bb4 C5:2 Eb5 | Bb D5:6 |
        Cm Eb5:2 D5 C5:3 | Ab C5:2 Bb4 Ab4:3 | Bb Bb4:2 Ab4 F4:2 D4 | Eb Eb4:6`,
    },
  },
};
