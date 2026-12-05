import { IDBFactory } from "fake-indexeddb";
import { CustomCardService } from "./CustomCardService";
import { DeckService } from "./DeckService";
import { IndexedDbCustomCardRepository } from "@/storage";
import { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { DefinitionFlashcard } from "@/shared/classes/Cards/DefinitionCard/DefinitionFlashcard";
import {
  cardTypes,
  registerCustomCardType,
} from "@/shared/classes/Cards/CardTypes";
import {
  exampleManifest,
  exampleSource,
} from "@/shared/classes/CustomCard/example";
import {
  encodeCustomCardPackage,
  decodeCustomCardPackages,
} from "@/shared/classes/CustomCard/CustomCardPackage";
import { JsonDeckFormat } from "@/shared/classes/DeckFile/JsonDeckFormat";
import { downloadFile } from "@/shared/classes/DeckFile/downloadFile";
import { StorageLocation } from "@/shared/types/StorageLocation";

jest.mock("@/shared/classes/DeckFile/downloadFile", () => ({
  downloadFile: jest.fn(),
}));

const key = "quizlet-bb.decks";
const type = "portable-checkbox-demo";
const makePackage = (id = type) =>
  encodeCustomCardPackage(`${id}.zip`, [
    {
      path: "manifest.json",
      content: new TextEncoder().encode(
        JSON.stringify({ ...exampleManifest, id }),
      ),
    },
    {
      path: exampleManifest.entry,
      content: new TextEncoder().encode(exampleSource),
    },
    { path: "assets/picture.bin", content: new Uint8Array([0, 255, 128, 7]) },
  ]);
const pkg = makePackage();
const placement = { storage: StorageLocation.Local, belongs_to: null };
const freshLibrary = (
  repository = new IndexedDbCustomCardRepository(new IDBFactory()),
) => {
  const library = CustomCardService.resetForTests(repository);
  const decks = DeckService.resetForTests({ customCards: library });
  return { library, decks, repository };
};
const install = async (library: CustomCardService) => {
  await library.installDeckPackages({
    id: "original-upload",
    customCards: [pkg, makePackage("unused-type")],
  });
  const definition = cardTypes[type];
  return DeckInstance.create({
    name: "Portable quiz",
    ...placement,
    cards: [
      definition.fromDto({
        id: "one",
        cardType: type,
        version: exampleManifest.version,
        question: "The sun is a star.",
        answer: true,
      }),
      definition.fromDto({
        id: "two",
        cardType: type,
        version: exampleManifest.version,
        question: "Earth has two moons.",
        answer: false,
      }),
      new DefinitionFlashcard("definition", "Planet we live on", "Earth"),
    ],
  });
};
const importFile = (text: string) => {
  const file = new File([text], "portable.json", { type: "application/json" });
  // jsdom's File omits the browser Blob.text method.
  Object.defineProperty(file, "text", { value: async () => text });
  return file;
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  CustomCardService.getInstance().dispose();
  jest.restoreAllMocks();
});

test("save embeds only used packages once, associates them with the deck, and recovers from an empty IndexedDB", async () => {
  const { library, decks } = freshLibrary();
  const deck = await install(library);
  await decks.save(deck);
  const stored = JSON.parse(localStorage.getItem(key)!)[deck.id];
  expect(stored.customCards).toEqual([pkg]);
  expect(
    library
      .getSnapshot()
      .archives.filter((archive) => archive.deckId === deck.id),
  ).toHaveLength(1);
  await decks.save(deck);
  expect(
    library
      .getSnapshot()
      .archives.filter((archive) => archive.deckId === deck.id),
  ).toHaveLength(1);

  // Simulate an empty package database, while the saved deck JSON survives.
  const fresh = freshLibrary();
  expect(Object.hasOwn(cardTypes, type)).toBe(false);
  const restored = await fresh.decks.get(deck.id);
  expect(restored?.cards.map((card) => card.toDto())).toEqual(
    deck.cards.map((card) => card.toDto()),
  );
  expect(cardTypes[type].label).toBe(exampleManifest.label);
  expect(Object.hasOwn(cardTypes, "unused-type")).toBe(false);
  const [savedPackage] = fresh.library.getSnapshot().archives;
  expect(savedPackage.deckId).toBe(deck.id);
  expect(Array.from(savedPackage.files[2].content)).toEqual([0, 255, 128, 7]);
});

test("export/import into an empty library restores implementations, assets, and new deck/card identities", async () => {
  const { library, decks } = freshLibrary();
  const deck = await install(library);
  await decks.export(deck);
  const [filename, contents] = jest.mocked(downloadFile).mock.calls[0];
  expect(filename).toBe("Portable-quiz.json");
  const text = String(contents);
  const exported = JSON.parse(text).decks[0];
  expect(exported.customCards).toEqual([pkg]);
  expect(exported.id).toBeUndefined();
  expect(exported.storage).toBeUndefined();

  const fresh = freshLibrary();
  const result = await fresh.decks.importDecks(
    importFile(text),
    StorageLocation.Local,
  );
  expect(result.errors).toEqual([]);
  const imported = await fresh.decks.get(result.decks[0].id);
  expect(imported?.id).not.toBe(deck.id);
  expect(imported?.cards[0].id).not.toBe(deck.cards[0].id);
  expect(imported?.cards.map((card) => [card.question, card.answer])).toEqual(
    deck.cards.map((card) => [card.question, card.answer]),
  );
  expect(fresh.library.getSnapshot().archives).toHaveLength(1);
  expect(decodeCustomCardPackages(imported?.customCards)[0].bundle.code).toBe(
    exampleSource,
  );
  expect(
    Array.from(fresh.library.getSnapshot().archives[0].files[2].content),
  ).toEqual([0, 255, 128, 7]);
  // A repeated import gets new identities and reuses the installed definition.
  expect(
    (await fresh.decks.importDecks(importFile(text), StorageLocation.Local))
      .errors,
  ).toEqual([]);
});

test("parsing portable JSON validates private definitions without installing any types", () => {
  freshLibrary();
  const result = new JsonDeckFormat().parse(
    JSON.stringify({
      version: 1,
      decks: [
        {
          name: "Portable",
          customCards: [pkg],
          cards: [
            {
              cardType: type,
              version: exampleManifest.version,
              question: "Q",
              answer: false,
            },
          ],
        },
      ],
    }),
    placement,
  );
  expect(result.errors).toEqual([]);
  expect(result.decks[0].customCards).toEqual([pkg]);
  expect(Object.hasOwn(cardTypes, type)).toBe(false);
});

test.each([
  [
    "invalid base64",
    [{ ...pkg, files: [{ path: "manifest.json", base64: "???" }] }],
  ],
  [
    "path traversal",
    [{ ...pkg, files: [{ path: "../manifest.json", base64: "" }] }],
  ],
  ["duplicate package", [pkg, pkg]],
  ["missing manifest", [{ name: "missing.zip", files: [] }]],
  ["wrong shape", {}],
])(
  "rejects %s before installing or saving a deck",
  async (_label, customCards) => {
    const { decks, repository } = freshLibrary();
    const result = await decks.importDecks(
      importFile(
        JSON.stringify({
          version: 1,
          decks: [{ name: "Broken", cards: [], customCards }],
        }),
      ),
      StorageLocation.Local,
    );
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.decks).toEqual([]);
    expect(await repository.list()).toEqual([]);
    expect(localStorage.getItem(key)).toBeNull();
    expect(Object.hasOwn(cardTypes, type)).toBe(false);
  },
);

test("conflicting imported source leaves the existing definition and stored deck unchanged", async () => {
  const { library, decks } = freshLibrary();
  const deck = await install(library);
  await decks.save(deck);
  const before = localStorage.getItem(key);
  const definition = cardTypes[type];
  const conflicting = structuredClone(pkg);
  conflicting.files[1].base64 = btoa("const cardModule = {}; // different");
  const result = await decks.importDecks(
    importFile(
      JSON.stringify({
        version: 1,
        decks: [{ ...deck.toDto(), customCards: [conflicting] }],
      }),
    ),
    StorageLocation.Local,
  );
  expect(result.errors.join(" ")).toContain("different source");
  expect(cardTypes[type]).toBe(definition);
  expect(localStorage.getItem(key)).toBe(before);
});

test("a failed package write prevents saving the dependent deck", async () => {
  const { library, decks, repository } = freshLibrary();
  const deck = await install(library);
  jest
    .spyOn(repository, "save")
    .mockRejectedValueOnce(new Error("Quota exceeded"));
  await expect(decks.save(deck)).rejects.toThrow("Quota exceeded");
  expect(localStorage.getItem(key)).toBeNull();
  expect(
    library
      .getSnapshot()
      .archives.some((archive) => archive.deckId === deck.id),
  ).toBe(false);
});

test("saving after removing a custom type drops its snapshot but preserves the shared installation", async () => {
  const { library, decks } = freshLibrary();
  const deck = await install(library);
  await decks.save(deck);
  const loaded = await decks.get(deck.id);
  await decks.save(loaded!.update({ cards: [deck.cards[2]] }));
  expect(
    JSON.parse(localStorage.getItem(key)!)[deck.id].customCards,
  ).toBeUndefined();
  expect(Object.hasOwn(cardTypes, type)).toBe(true);
  expect(
    library
      .getSnapshot()
      .archives.some((archive) => archive.deckId === deck.id),
  ).toBe(true);
});

test("a directly registered implementation can be saved without an uploaded ZIP", async () => {
  const { decks, library } = freshLibrary();
  // Intentionally use a different property order than the manifest parser.
  const remove = registerCustomCardType(
    {
      label: "Direct",
      entry: "scripts/card.jsx",
      description: "Direct registration",
      version: "1",
      id: "direct-type",
    },
    exampleSource,
  );
  try {
    const deck = DeckInstance.create({
      name: "Direct",
      ...placement,
      cards: [
        cardTypes["direct-type"].fromDto({
          id: "card",
          cardType: "direct-type",
          version: "1",
          question: "Q",
          answer: true,
        }),
      ],
    });
    await decks.save(deck);
    expect(
      JSON.parse(localStorage.getItem(key)!)[deck.id].customCards[0].files.map(
        (file: { path: string }) => file.path,
      ),
    ).toEqual(["manifest.json", "scripts/card.jsx"]);
    expect(library.getSnapshot().archives).toHaveLength(1);
  } finally {
    remove();
  }
});
