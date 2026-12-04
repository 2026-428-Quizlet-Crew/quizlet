import { encodePair, MAX_TOKENS, truncatedLengths } from "./encodePair";
import { loadTokenizer, PYTHON_REFERENCE } from "./testFixtures";

const tokenizer = loadTokenizer();

describe("encodePair", () => {
  test.each(PYTHON_REFERENCE)(
    "matches Python's tokens for $student",
    ({ student, reference, inputIds }) => {
      const encoded = encodePair(tokenizer, student, reference);

      expect(encoded.inputIds).toEqual(inputIds);
      const firstSep = inputIds.indexOf(102);
      expect(encoded.tokenTypeIds).toEqual(
        inputIds.map((_, i) => (i <= firstSep ? 0 : 1)),
      );
    },
  );

  test("truncates long pairs to the training length", () => {
    const long = "word ".repeat(400);
    const encoded = encodePair(tokenizer, long, "short reference");

    expect(encoded.inputIds).toHaveLength(MAX_TOKENS);
    expect(encoded.tokenTypeIds).toHaveLength(MAX_TOKENS);
    // The short reference survives whole; the long answer is cut.
    expect(encoded.inputIds.slice(-4)).toEqual(
      encodePair(tokenizer, "", "short reference").inputIds.slice(-4),
    );
  });

  test("handles an empty answer", () => {
    expect(encodePair(tokenizer, "", "x").inputIds).toEqual([
      101, 102, 1060, 102,
    ]);
  });
});

describe("truncatedLengths (longest first)", () => {
  test.each([
    [10, 20, 100, [10, 20]],
    [10, 300, 253, [10, 243]],
    [300, 10, 253, [243, 10]],
    [200, 200, 253, [126, 127]],
    [300, 300, 253, [126, 127]],
  ])("%i + %i in %i", (a, b, budget, expected) => {
    expect(truncatedLengths(a, b, budget)).toEqual(expected);
  });
});
