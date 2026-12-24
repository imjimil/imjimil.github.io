// What is on the map: who the territories are, where they sit on each shape of screen, and what neighbours share.

/** Order matches the list in index.html. */
export const IDS = ["home", "folio", "marquee", "statsify", "opal", "filefolk", "transdrop", "darkroom", "burrow",
  "portfolio-watcher", "fluxmetric", "raintrain", "many-hands", "beauvocab", "graph-colouring"];

/** id: [x, y, share of the map] with x and y as fractions of the frame. */
export const LAYOUTS = {
  wide: {
    home: [.17, .30, 2.5], folio: [.47, .13, 1.35], marquee: [.70, .14, 1.15], statsify: [.92, .12, .85],
    opal: [.43, .47, 1.35], filefolk: [.34, .84, 1.05], transdrop: [.55, .86, 1], darkroom: [.60, .62, .7],
    burrow: [.75, .90, .7], "portfolio-watcher": [.92, .40, .85], fluxmetric: [.72, .40, 1.15],
    raintrain: [.93, .78, .95], "many-hands": [.77, .66, .85], beauvocab: [.59, .32, .72], "graph-colouring": [.10, .84, 1.1],
  },
  tall: {
    home: [.45, .12, 3.3], folio: [.25, .38, 1.25], marquee: [.77, .37, 1.15], statsify: [.86, .52, .8],
    opal: [.45, .51, 1.3], filefolk: [.13, .61, .95], transdrop: [.15, .77, .95], darkroom: [.43, .67, .85],
    burrow: [.17, .93, .85], "portfolio-watcher": [.83, .80, .95], fluxmetric: [.80, .66, 1.05],
    raintrain: [.50, .94, .9], "many-hands": [.84, .94, .9], beauvocab: [.90, .24, .8], "graph-colouring": [.48, .81, 1],
  },
};

/** The colours each layout starts from (0 pink, 1 marigold, 2 green, 3 blue), chosen so each covers about a quarter. */
export const PREFERRED = {
  wide: [0, 3, 1, 3, 1, 3, 2, 3, 1, 1, 2, 2, 0, 0, 2],
  tall: [0, 1, 2, 1, 3, 2, 3, 1, 1, 3, 2, 3, 2, 1, 0],
};
export const INKS = ["pink", "marigold", "green", "blue"];

/** Sites for a layout on a w by h frame, before relaxing. */
export function sitesFor(name, w, h) {
  const L = LAYOUTS[name], total = IDS.reduce((s, id) => s + L[id][2], 0);
  return IDS.map((id) => ({ id, x: L[id][0] * w, y: L[id][1] * h, w: 0, target: (L[id][2] / total) * w * h }));
}

/** What two neighbours share. Keys are the two ids in alphabetical order. */
export const BORDERS = {
  "folio+marquee": "Both are SwiftUI apps for iOS 26, and both ship widgets.",
  "beauvocab+folio": "One teaches the words, the other opens the book. Neither has an account.",
  "folio+opal": "Both keep a library on your own device, one of books and one of photos.",
  "marquee+statsify": "Both store moments: a film on a date, a song at a time. Both had to get time zones right.",
  "fluxmetric+marquee": "Both are iPhone apps in beta on TestFlight, with SwiftUI widgets.",
  "beauvocab+marquee": "BeauVocab learns which French words come first from film subtitles. Marquee remembers the films.",
  "portfolio-watcher+statsify": "Both start from a raw log, one of trades and one of plays, and work out the rest.",
  "fluxmetric+statsify": "Both begin with a file that somebody else’s system exported.",
  "filefolk+opal": "Both walk through folders of your own files, and both expect to be interrupted halfway.",
  "beauvocab+opal": "Both lean on language data: a dictionary in one, a text model in the other.",
  "darkroom+opal": "Neither keeps a queue. What is left to do is worked out from what is already done.",
  "opal+transdrop": "Both had to keep memory steady while something much larger went through.",
  "filefolk+graph-colouring": "The newest project on the map, beside the research the map runs on.",
  "filefolk+transdrop": "Both move files in pieces, and both care about what happens when a move stops halfway.",
  "darkroom+transdrop": "Both write straight to your disk through the File System Access API, in browsers that have it.",
  "burrow+transdrop": "Both handle files in a browser tab, and no server receives them.",
  "beauvocab+darkroom": "Both keep your progress in the browser, with no account.",
  "darkroom+fluxmetric": "Both take an exported file and turn it into something you can use.",
  "darkroom+many-hands": "Both live in a browser tab and neither asks you to sign in.",
  "burrow+darkroom": "Both do long jobs in the browser and hand you files at the end.",
  "burrow+many-hands": "Both ask a browser tab for heavy work: an office suite in one, 3D scenes in the other.",
  "burrow+raintrain": "Both keep opening without a connection once they have loaded.",
  "portfolio-watcher+raintrain": "Both turn a feed of numbers into something you take in at a glance: a sentence, or a street.",
  "many-hands+portfolio-watcher": "Both change all day long, one with the time and one with the market.",
  "fluxmetric+portfolio-watcher": "Both are about money, and both answer in plain sentences.",
  "beauvocab+fluxmetric": "Both decide what you should see today: the words that are due, or the money that is left.",
  "fluxmetric+many-hands": "Both animate soft things: a character called Flux, and cats that tell the time.",
  "many-hands+raintrain": "Both are three.js toys that run on something real: the time, and the weather.",
};
