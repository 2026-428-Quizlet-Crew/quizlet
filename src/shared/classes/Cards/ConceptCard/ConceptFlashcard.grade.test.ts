import { predictConceptScore } from "@/shared/grading/conceptModel";
import { ConceptFlashcard } from "./ConceptFlashcard";

jest.mock("@/shared/grading/conceptModel", () => ({
  predictConceptScore: jest.fn(),
}));
const predict = jest.mocked(predictConceptScore);

const card = new ConceptFlashcard(
  "concept",
  "What is special about the square root of 2?",
  "It is an irrational number",
);

describe("ConceptFlashcard.grade", () => {
  test("scores with the model as ceil(output × 5)", async () => {
    predict.mockResolvedValue(0.63);

    await expect(card.grade("It is not a rational number")).resolves.toEqual({
      correct: true,
      score: 4,
      maxScore: 5,
    });
    expect(predict).toHaveBeenCalledWith(
      "It is not a rational number",
      "It is an irrational number",
    );
  });

  test("counts 1–2 out of 5 as incorrect", async () => {
    predict.mockResolvedValue(0.35);

    await expect(card.grade("It makes energy")).resolves.toEqual({
      correct: false,
      score: 2,
      maxScore: 5,
    });
  });

  test("gives an exact match (ignoring case and spacing) 5 without the model", async () => {
    await expect(card.grade("  it is an IRRATIONAL   number")).resolves.toEqual(
      { correct: true, score: 5, maxScore: 5 },
    );
    expect(predict).not.toHaveBeenCalled();
  });

  test("rejects when the model can't run, so the student can grade it", async () => {
    predict.mockRejectedValue(new Error("offline"));

    await expect(card.grade("something")).rejects.toThrow("offline");
  });
});
