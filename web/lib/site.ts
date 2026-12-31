/** Fill these in before launch: they appear on the terms, privacy and refund pages. */
export const SITE = {
  name: 'Chess Snap',
  /** The public address: link previews (the profile card) need absolute URLs. */
  url: 'https://chess-snap.ogama.one',
  operator: 'the Chess Snap owner', // your legal name or company
  contact: 'ogamajohnd@gmail.com', // support and feature requests
  updated: 'January 1, 2027',
  /** A tip page (Ko-fi, Buy Me a Coffee, a GCash link…). Empty hides every "Support Chess Snap" link. */
  support: '',
};

/** The one-time unlock. The price must match the Polar product (PHP); the trial length must match TRIAL_DAYS in the API. */
export const UNLOCK = { price: '₱99', trialDays: 14 };
