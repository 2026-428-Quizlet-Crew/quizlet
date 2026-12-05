import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";

export const MODEL_DIR = join(process.cwd(), "public", "models", "asag");

export const loadTokenizer = (): Tokenizer =>
  new Tokenizer(
    JSON.parse(readFileSync(join(MODEL_DIR, "tokenizer.json"), "utf8")),
    JSON.parse(readFileSync(join(MODEL_DIR, "tokenizer_config.json"), "utf8")),
  );

const IRRATIONAL = "It is an irrational number";

/**
 * Printed by `scripts/model/export_onnx.py` from PyTorch (and checked against
 * onnxruntime there): the token ids and model output for each pair.
 */
export const PYTHON_REFERENCE = [
  {
    student: IRRATIONAL,
    reference: IRRATIONAL,
    inputIds: [
      101, 2009, 2003, 2019, 23179, 2193, 102, 2009, 2003, 2019, 23179, 2193,
      102,
    ],
    output: 0.543713,
  },
  {
    student: "It is not a rational number",
    reference: IRRATIONAL,
    inputIds: [
      101, 2009, 2003, 2025, 1037, 11581, 2193, 102, 2009, 2003, 2019, 23179,
      2193, 102,
    ],
    output: 0.472702,
  },
  {
    student: "It is a prime number",
    reference: IRRATIONAL,
    inputIds: [
      101, 2009, 2003, 1037, 3539, 2193, 102, 2009, 2003, 2019, 23179, 2193,
      102,
    ],
    output: 0.522736,
  },
  {
    student: "I don't know",
    reference: IRRATIONAL,
    inputIds: [
      101, 1045, 2123, 1005, 1056, 2113, 102, 2009, 2003, 2019, 23179, 2193,
      102,
    ],
    output: 0.004919,
  },
  {
    student: "Mitochondria make energy for the cell by producing ATP.",
    reference:
      "The mitochondria is the powerhouse of the cell; it produces ATP through cellular respiration.",
    inputIds: [
      101, 10210, 11663, 15422, 4360, 2191, 2943, 2005, 1996, 3526, 2011, 5155,
      12649, 1012, 102, 1996, 10210, 11663, 15422, 4360, 2003, 1996, 24006,
      1997, 1996, 3526, 1025, 2009, 7137, 12649, 2083, 12562, 24501, 16781,
      1012, 102,
    ],
    output: 0.345631,
  },
];
