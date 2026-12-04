import { IDBFactory } from "fake-indexeddb";
import {
  IndexedDbCustomCardRepository,
  type CustomCardRepository,
  type DeckRepository,
} from "@/storage";
import { ZipArchive } from "@/shared/classes/ZipArchive";
import {
  exampleManifest,
  exampleSource,
} from "@/shared/classes/CustomCard/example";
import { cardTypes } from "@/shared/classes/Cards/CardTypes";
import { CustomFlashcard } from "@/shared/classes/CustomCard/CustomFlashcard";
import { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { StorageLocation } from "@/shared/types/StorageLocation";
import { CustomCardService } from "./CustomCardService";
import { DeckService } from "./DeckService";

const services: CustomCardService[] = [];
const service = (repository: CustomCardRepository) => {
  const instance = new CustomCardService(repository);
  services.push(instance);
  return instance;
};
const manifest = { ...exampleManifest, id: "stored-custom-card" };
const files = () => [
  {
    path: "package/manifest.json",
    content: new TextEncoder().encode(JSON.stringify(manifest)),
  },
  {
    path: `package/${manifest.entry}`,
    content: new TextEncoder().encode(exampleSource),
  },
  { path: "package/assets/binary.dat", content: new Uint8Array([0, 255, 128]) },
];
const zip = async (entries = files()) =>
  new File([await new ZipArchive().exportZip(entries)], "custom.zip", {
    type: "application/zip",
  });
afterEach(() => {
  services.forEach((entry) => entry.dispose());
  services.length = 0;
  jest.restoreAllMocks();
});

test("installs a package and restores it before a saved custom deck is hydrated", async () => {
  const factory = new IDBFactory();
  const repository = new IndexedDbCustomCardRepository(factory);
  const first = service(repository);
  const saved = await first.importArchive("deck-1", await zip());
  expect(first.getSnapshot().archives).toHaveLength(1);
  expect(cardTypes[manifest.id].label).toBe(manifest.label);
  first.dispose();
  await repository.close();
  expect(Object.hasOwn(cardTypes, manifest.id)).toBe(false);

  const restored = service(new IndexedDbCustomCardRepository(factory));
  const dto = {
    id: "deck-1",
    name: "Saved custom deck",
    belongs_to: null,
    storage: StorageLocation.Local,
    created_at: 1,
    updated_at: 1,
    cards: [
      {
        id: "card-1",
        cardType: manifest.id,
        version: manifest.version,
        question: "Question",
        answer: true,
      },
    ],
  };
  const local: DeckRepository = {
    location: StorageLocation.Local,
    list: async () => [DeckInstance.fromDto(dto)],
    get: async () => DeckInstance.fromDto(dto),
    save: async () => {},
    delete: async () => {},
  };
  const decks = DeckService.resetForTests({ local, customCards: restored });
  const loaded = await decks.get(dto.id);
  expect(loaded?.cards[0]).toBeInstanceOf(CustomFlashcard);
  expect(loaded?.toDto()).toEqual(dto);
  expect((await decks.list())[0].id).toBe(dto.id);
  expect(restored.getSnapshot().archives[0].id).toBe(saved.id);
  expect(
    Array.from(restored.getSnapshot().archives[0].files[2].content),
  ).toEqual([0, 255, 128]);
});

test("stores file-only archives without inventing a card type", async () => {
  const library = service(new IndexedDbCustomCardRepository(new IDBFactory()));
  const archive = await library.importArchive(
    "deck-1",
    await zip([{ path: "assets/file.bin", content: new Uint8Array([0, 255]) }]),
  );
  expect(archive.files[0].path).toBe("assets/file.bin");
  expect(library.getSnapshot().warnings[0]).toMatchObject({
    archiveId: archive.id,
    message: expect.stringContaining("no manifest.json"),
  });
});

test("rejects malformed packages and conflicts before changing stored archives", async () => {
  const repository = new IndexedDbCustomCardRepository(new IDBFactory());
  const library = service(repository);
  await library.importArchive("deck-1", await zip());
  const original = cardTypes[manifest.id];
  await expect(
    library.importArchive(
      "deck-1",
      await zip([
        {
          path: "manifest.json",
          content: new TextEncoder().encode("not JSON"),
        },
      ]),
    ),
  ).rejects.toThrow("valid UTF-8 JSON");
  const conflicting = files();
  conflicting[0] = {
    ...conflicting[0],
    content: new TextEncoder().encode(
      JSON.stringify({ ...manifest, version: "99" }),
    ),
  };
  await expect(
    library.importArchive("deck-1", await zip(conflicting)),
  ).rejects.toThrow("already installed");
  expect(await repository.list()).toHaveLength(1);
  expect(cardTypes[manifest.id]).toBe(original);
});

test("identical packages can be associated with more than one deck", async () => {
  const repository = new IndexedDbCustomCardRepository(new IDBFactory());
  const library = service(repository);
  await library.importArchive("deck-a", await zip());
  const original = cardTypes[manifest.id];
  await library.importArchive("deck-b", await zip());
  expect(cardTypes[manifest.id]).toBe(original);
  expect(
    library.getSnapshot().archives.map((archive) => archive.deckId),
  ).toEqual(["deck-a", "deck-b"]);
});

test("a storage failure leaves the registry and existing packages unchanged and allows retry", async () => {
  const repository: CustomCardRepository = {
    list: async () => [],
    save: jest
      .fn()
      .mockRejectedValueOnce(new Error("Quota exceeded"))
      .mockResolvedValue(undefined),
  };
  const library = service(repository);
  await expect(library.importArchive("deck-1", await zip())).rejects.toThrow(
    "Quota exceeded",
  );
  expect(Object.hasOwn(cardTypes, manifest.id)).toBe(false);
  expect(library.getSnapshot().archives).toEqual([]);
  await library.importArchive("deck-1", await zip());
  expect(Object.hasOwn(cardTypes, manifest.id)).toBe(true);
});

test("failed library startup is retryable", async () => {
  const repository: CustomCardRepository = {
    list: jest
      .fn()
      .mockRejectedValueOnce(new Error("Blocked"))
      .mockResolvedValue([]),
    save: async () => {},
  };
  const library = service(repository);
  await expect(library.ready()).rejects.toThrow("Blocked");
  expect(library.getSnapshot().status).toBe("error");
  await library.ready();
  expect(library.getSnapshot()).toMatchObject({ status: "ready", error: null });
});
