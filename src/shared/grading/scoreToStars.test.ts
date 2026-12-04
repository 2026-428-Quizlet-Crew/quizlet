import { scoreToStars } from "./scoreToStars";

describe("scoreToStars", () => {
  test.each([
    [0, 1],
    [0.004919, 1],
    [0.2, 1],
    [0.21, 2],
    [0.345631, 2],
    [0.543713, 3],
    [0.63, 4],
    [0.8, 4],
    [0.81, 5],
    [1, 5],
    [-0.5, 1],
    [1.5, 5],
    [Number.NaN, 1],
  ])("%f -> %i", (output, stars) => {
    expect(scoreToStars(output)).toBe(stars);
  });
});
