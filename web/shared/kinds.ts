// What a habit can be about. The same as in design/tokens.json, which adds colours and icons.

const DOMAINS = {
  body: ['move', 'strength', 'mobility', 'stretch', 'health', 'nourish', 'rest', 'otherBody'],
  mind: ['learn', 'focus', 'otherMind'],
  emotion: ['mindful', 'reflect', 'gratitude', 'otherEmotion'],
  social: ['contact', 'together', 'kindness', 'otherSocial'],
  practical: ['home', 'organise', 'otherPractical'],
  creative: ['music', 'write', 'make', 'otherCreative'],
  other: ['other'],
};
export const KINDS = Object.values(DOMAINS).flat();
/** Only the kind is stored, the domain follows from it. */
export const domainOf = (kind: string) => Object.entries(DOMAINS).find(([, kinds]) => kinds.includes(kind))?.[0] ?? 'other';
