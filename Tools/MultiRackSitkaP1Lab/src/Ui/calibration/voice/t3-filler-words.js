// From T3 Code (github.com/pingdotgg/t3code, v0.1.18, apps/server/src/speech/fillerWords.ts), MIT licence: see LICENSE.t3code. Types removed, otherwise unchanged.
const UNIVERSAL_FILLER_WORDS = [
  "uh",
  "uhm",
  "umm",
  "uhh",
  "uhhh",
  "ehh",
  "ehm",
  "ahm",
  "hmm",
  "hm",
  "mmm",
  "хм",
  "ммм",
] ;

const LANGUAGE_FILLER_WORDS = {
  en: ["um", "ah", "eh"],
  de: ["äh", "ähm"],
  fr: ["euh"],
  pl: ["yyy", "yyyy", "eee", "eeee"],
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const WORD_CHARACTER = "[\\p{L}\\p{M}\\p{N}_]";
const COMMA = ",，،、､";
const SPACE = "[^\\S\\r\\n]";
const AFTER_WORD = /(?<=[\p{L}\p{M}\p{N}\p{Sc}\p{So}_%#](?:[\p{Pe}\p{Pf}"'“‘«]*|\s»(?=[\s,])))/uy;
const AFTER_SENTENCE = /(?<=(?:^|[\r\n]|[\p{Sentence_Terminal}…][\p{Pe}\p{Pf}"'“‘«\s]*))/uy;
const FILLER_REGEX_CACHE_MAX = 64;
const fillerRegexCache = new Map ();

function getFillerPattern(baseLanguage, cuePattern) {
  const key = `${baseLanguage ?? ""}\0${cuePattern ?? ""}`;
  let pattern = fillerRegexCache.get(key);
  if (!pattern) {
    const words = [
      ...UNIVERSAL_FILLER_WORDS,
      ...(baseLanguage ? (LANGUAGE_FILLER_WORDS[baseLanguage] ?? []) : []),
    ];
    const cue = `(?:${cuePattern || "(?!)"})(?!${WORD_CHARACTER})`;
    // A dot inside a name such as hmm.ai is not a sentence end.
    const filler = `(?!${cue})(?:${words.map(escapeRegex).join("|")})(?!\\.?${WORD_CHARACTER})`;
    const notCue = `(?!(?<!${WORD_CHARACTER})${cue})`;
    const comma = `${notCue}[${COMMA}]`;
    // An ASCII mark glued to what follows starts the next token: !important, :root, !=, :).
    const nextToken = `(?![!?:;]+\\.*[^\\s${COMMA}\\p{Terminal_Punctuation}\\p{Pe}\\p{Pf}"'“‘«…\\u2013\\u2014]|[:;]\\))`;
    // One full stop, or several marks such as "?!" and "...". French puts a space before "?".
    const ending = `(?:${SPACE}+(?!\\.))?(?:${notCue}${nextToken}(?![${COMMA}])[\\p{Terminal_Punctuation}…])+`;
    pattern = new RegExp(
      `(?<!${WORD_CHARACTER})(${cue})|(?<!${SPACE})((?:${SPACE}*${comma}){0,3}${SPACE}*)(?<!${WORD_CHARACTER})${filler}(?:(?:${comma}|${SPACE})+${filler})*(?:${comma})?(${ending}|\\s*$)?`,
      "giu",
    );
    if (fillerRegexCache.size >= FILLER_REGEX_CACHE_MAX) fillerRegexCache.clear();
    fillerRegexCache.set(key, pattern);
  }
  pattern.lastIndex = 0;
  return pattern;
}

export function removeSpeechFillerWords(
  text,
  language,
  correctionCue,
) {
  const baseLanguage = language?.split(/[-_]/, 1)[0]?.toLowerCase();
  const cuePattern = correctionCue?.trim().split(/\s+/).map(escapeRegex).join("\\s+");
  const pattern = getFillerPattern(baseLanguage, cuePattern);
  const filtered = text.replace(
    pattern,
    (match, cue, separator, ending = "", at) => {
      if (cue) return cue;
      if (!ending && at + match.length < text.length) return separator;
      AFTER_WORD.lastIndex = AFTER_SENTENCE.lastIndex = at;
      const afterWord = AFTER_WORD.test(text);
      // The period before a comma ends an abbreviation (etc., uh?), not the sentence.
      const afterComma = /\S/.test(separator);
      const ownsEnding =
        !afterComma && AFTER_SENTENCE.test(text)
          ? !/…|\.\./.test(ending)
          : /^[.。．｡।۔]$/.test(ending);
      if (!afterWord && ownsEnding) return "";
      return afterWord || afterComma ? ending : separator + ending;
    },
  );
  return filtered
    .replace(/[^\S\r\n]{2,}/g, " ")
    .replace(/[^\S\r\n]*([\r\n])[^\S\r\n]*/g, "$1")
    .trim();
}
