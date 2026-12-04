import { render, screen } from "@testing-library/react";
import { CustomCardTypeDefinition } from "./CustomCardTypeDefinition";
import { exampleManifest, exampleSource } from "./example";
import { registerCustomCardType, cardTypes } from "../Cards/CardTypes";
import { CustomFlashcard } from "./CustomFlashcard";

const dto = () => ({
  id: "card-1",
  cardType: exampleManifest.id,
  version: exampleManifest.version,
  question: { prompt: "Pick false" },
  answer: false,
});
const definition = () =>
  new CustomCardTypeDefinition(exampleManifest, exampleSource);

test("registers without replacing built-ins and can be removed", () => {
  expect(() =>
    registerCustomCardType(
      { ...exampleManifest, id: "definition" },
      exampleSource,
    ),
  ).toThrow("already registered");
  expect(() =>
    registerCustomCardType(
      { ...exampleManifest, id: "__proto__" },
      exampleSource,
    ),
  ).toThrow("reserved");
  const remove = registerCustomCardType(exampleManifest, exampleSource);
  expect(cardTypes[exampleManifest.id]).toBeInstanceOf(
    CustomCardTypeDefinition,
  );
  remove();
  expect(Object.hasOwn(cardTypes, exampleManifest.id)).toBe(false);
});

test("accepts incomplete structured drafts and validates asynchronously before saving", async () => {
  const type = definition();
  const request = jest
    .spyOn(type, "request")
    .mockResolvedValue([
      { field: "question.prompt", message: "Write a prompt." },
    ]);
  const card = type.fromDto(dto());
  expect(card).toBeInstanceOf(CustomFlashcard);
  expect(await card.validate()).toEqual([
    { field: "question.prompt", message: "Write a prompt." },
  ]);
  expect(request).toHaveBeenCalledWith({ type: "validate", data: dto() });
  expect(card.toDto()).toEqual(dto());
  expect(JSON.parse(JSON.stringify(card))).toEqual(dto());
  type.dispose();
});

test("assigns host-owned identity to newly created cards", async () => {
  const type = definition();
  jest.spyOn(type, "request").mockResolvedValue({
    id: "fake",
    cardType: "fake",
    version: "99",
    question: { prompt: "New" },
    answer: false,
  });
  const created = await type.createEmpty();
  expect(created).toMatchObject({
    cardType: exampleManifest.id,
    version: "1",
    answer: false,
  });
  expect(created.id).not.toBe("fake");
  type.dispose();
});

test("delegates JSON responses, grading and validation while rejecting malformed results", async () => {
  const type = definition();
  const request = jest.spyOn(type, "request");
  const card = type.fromDto(dto());
  request.mockResolvedValueOnce(null);
  expect(await card.emptyResponse()).toBeNull();
  request.mockResolvedValueOnce({ correct: true, score: 1 });
  expect(await card.grade(false)).toEqual({ correct: true, score: 1 });
  expect(request).toHaveBeenLastCalledWith({
    type: "grade",
    data: dto(),
    response: false,
  });
  request.mockResolvedValueOnce({ score: "1", correct: true });
  await expect(card.grade(false)).rejects.toThrow("invalid grade");
  request.mockResolvedValueOnce([{ field: 2, message: "Wrong" }]);
  await expect(card.validate()).rejects.toThrow("invalid validation issues");
  type.dispose();
});

test("envelope validation rejects unknown versions and non-JSON payloads", () => {
  const type = definition();
  const errors: string[] = [];
  expect(
    type.validateCardData({ ...dto(), version: "99" }, "Card 1", errors),
  ).toBeNull();
  expect(
    type.validateCardData(
      { ...dto(), question: { callback: () => {} } },
      "Card 2",
      errors,
    ),
  ).toBeNull();
  expect(errors).toHaveLength(2);
  type.dispose();
});

test("the visible frame uses the sandbox and disposes on unmount", () => {
  const type = definition();
  const { unmount } = render(
    <>
      {type
        .fromDto(dto())
        .renderStudyFront({ ctx: { theme: "light", seed: 1 } })}
    </>,
  );
  const frame = screen.getByTitle(`${exampleManifest.label}: studyFront`);
  expect(frame).toHaveAttribute("sandbox", "allow-scripts");
  expect(frame).toHaveAttribute("referrerpolicy", "no-referrer");
  expect(frame).toHaveAttribute(
    "src",
    expect.stringContaining("/custom-card/sandbox.html"),
  );
  unmount();
  type.dispose();
});
