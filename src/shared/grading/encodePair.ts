import type { Tokenizer } from "@huggingface/tokenizers";

/** Training truncated (student, reference) pairs to this many tokens. */
export const MAX_TOKENS = 256;

/** `[CLS] a [SEP] b [SEP]` */
const SPECIAL_TOKENS_IN_PAIR = 3;

export interface EncodedPair {
  inputIds: number[];
  tokenTypeIds: number[];
}

/**
 * Tokenizes a sentence pair the way Python's
 * `tokenizer(a, b, truncation=True, max_length=256)` does for BERT:
 * `[CLS] a [SEP] b [SEP]`, segment 0 for `a` and 1 for `b`, with "longest
 * first" truncation. `@huggingface/tokenizers` has no truncation option, so it
 * happens here.
 */
export function encodePair(
  tokenizer: Tokenizer,
  first: string,
  second: string,
  maxTokens: number = MAX_TOKENS,
): EncodedPair {
  const a = tokenizer.encode(first, { add_special_tokens: false }).ids;
  const b = tokenizer.encode(second, { add_special_tokens: false }).ids;
  const [keepA, keepB] = truncatedLengths(
    a.length,
    b.length,
    maxTokens - SPECIAL_TOKENS_IN_PAIR,
  );

  const cls = specialId(tokenizer, "[CLS]");
  const sep = specialId(tokenizer, "[SEP]");
  const firstPart = [cls, ...a.slice(0, keepA), sep];
  const secondPart = [...b.slice(0, keepB), sep];
  return {
    inputIds: [...firstPart, ...secondPart],
    tokenTypeIds: [...firstPart.map(() => 0), ...secondPart.map(() => 1)],
  };
}

/**
 * How many tokens of each sequence to keep, following the "longest_first"
 * strategy in Hugging Face `tokenizers`: keep the shorter sequence whole when
 * it fits and cut the longer one, otherwise split the budget evenly.
 */
export function truncatedLengths(
  lengthA: number,
  lengthB: number,
  budget: number,
): [number, number] {
  if (lengthA + lengthB <= budget) return [lengthA, lengthB];

  const swap = lengthA > lengthB;
  let short = swap ? lengthB : lengthA;
  let long = short > budget ? short : Math.max(short, budget - short);
  if (short + long > budget) {
    short = Math.floor(budget / 2);
    long = short + (budget % 2);
  }
  return swap
    ? [Math.min(lengthA, long), Math.min(lengthB, short)]
    : [Math.min(lengthA, short), Math.min(lengthB, long)];
}

function specialId(tokenizer: Tokenizer, token: string): number {
  const id = tokenizer.token_to_id(token);
  if (id === undefined) throw new Error(`Tokenizer has no ${token} token`);
  return id;
}
