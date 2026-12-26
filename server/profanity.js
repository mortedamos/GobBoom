// Whether a name is too rude to show to other players. The lobby uses this to say
// so at once, and the relay uses it again, since a lobby can be tampered with.
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
// What the word list misses, and what it is wrong about.
const ALSO = /\b(nazis?|hitler|phuck\w*|goddamn\w*|douche\w*)\b/i;
const FINE = /shiitake|cockpit/gi;

export function rude(name) {
  const words = name.normalize('NFKC').replace(FINE, ' ');
  // Single letters in a row are read as one word: "f u c k", "f.u.c.k".
  const joined = words.replace(/(?<![\p{L}\p{N}])[\p{L}\p{N}](?:[^\p{L}\p{N}]+[\p{L}\p{N}](?![\p{L}\p{N}]))+/gu, (run) => run.replace(/[^\p{L}\p{N}]/gu, ''));
  return [words, joined].some((w) => matcher.hasMatch(w) || ALSO.test(w));
}
