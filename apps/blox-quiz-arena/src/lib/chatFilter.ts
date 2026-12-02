// Words caught anywhere inside a word ("fucking", "bullshit").
const STRONG = ['fuck', 'fck', 'phuck', 'shit', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'motherfuck', 'asshole', 'whore', 'slut', 'retard', 'wanker', 'twat', 'pussy', 'bastard'];
// Words caught only as the whole word, so "hello" or "scrape" stay clean.
const EXACT = ['hell', 'damn', 'crap', 'piss', 'dick', 'cock', 'fag', 'ass', 'douche', 'dumbass', 'jackass', 'bollocks', 'damnit', 'dammit'];
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i', '|': 'i' };

const letters = (w: string) => w.toLowerCase().split('').map(c => LEET[c] ?? c).join('').replace(/[^a-z]/g, '');
const collapse = (list: string[]) => list.map(x => x.replace(/(.)\1+/g, '$1'));
const strong = collapse(STRONG);

/** Roblox-style filter: swaps profanity for hashtags. */
export function filterChat(text: string) {
  let hit = false;
  const clean = text.replace(/\S+/g, word => {
    const raw = letters(word);
    const n = raw.replace(/(.)\1+/g, '$1');
    if (raw && (strong.some(s => n.includes(s)) || EXACT.includes(raw) || EXACT.includes(raw.replace(/e?s$/, '')))) {
      hit = true;
      return '#'.repeat(word.length);
    }
    return word;
  });
  return { clean, hit };
}
