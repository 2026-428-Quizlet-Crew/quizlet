import { IDBFactory } from "fake-indexeddb";
import type { CustomCardArchive } from "@/shared/types/CustomCardArchive";
import { IndexedDbCustomCardRepository } from "./IndexedDbCustomCardRepository";

const archive = (): CustomCardArchive => ({
  id: "package-1",
  deckId: "deck-1",
  name: "cards.zip",
  importedAt: 123,
  files: [
    {
      path: "nested/card.jsx",
      content: new TextEncoder().encode("function Card() {}"),
    },
    { path: "assets/image.bin", content: new Uint8Array([0, 255, 128, 1]) },
    { path: "slice.bin", content: new Uint8Array([9, 1, 2, 9]).subarray(1, 3) },
    { path: "empty", content: new Uint8Array() },
  ],
});

test("stores file bytes and paths across repository instances and connection reopen", async () => {
  const factory = new IDBFactory();
  const first = new IndexedDbCustomCardRepository(factory);
  const original = archive();
  await first.save(original);
  original.files[1].content.fill(7);
  await first.close();
  const second = new IndexedDbCustomCardRepository(factory);
  const [stored] = await second.list();
  expect(stored).toMatchObject({
    id: "package-1",
    deckId: "deck-1",
    name: "cards.zip",
    importedAt: 123,
  });
  expect(stored.files.map((file) => file.path)).toEqual(
    archive().files.map((file) => file.path),
  );
  expect(Array.from(stored.files[1].content)).toEqual([0, 255, 128, 1]);
  expect(Array.from(stored.files[2].content)).toEqual([1, 2]);
  expect(stored.files[3].content.byteLength).toBe(0);
  await second.close();
});

test("a failed write does not overwrite previous files", async () => {
  const repository = new IndexedDbCustomCardRepository(new IDBFactory());
  await repository.save(archive());
  const invalid = {
    ...archive(),
    name: () => "not cloneable",
  } as unknown as CustomCardArchive;
  await expect(repository.save(invalid)).rejects.toThrow();
  expect((await repository.list())[0].name).toBe("cards.zip");
  expect(Array.from((await repository.list())[0].files[1].content)).toEqual([
    0, 255, 128, 1,
  ]);
  await repository.close();
});

test("multiple packages remain independent even when their archive file names match", async () => {
  const repository = new IndexedDbCustomCardRepository(new IDBFactory());
  await repository.save(archive());
  await repository.save({ ...archive(), id: "package-2", deckId: "deck-2" });
  expect((await repository.list()).map((value) => value.id)).toEqual([
    "package-1",
    "package-2",
  ]);
  await repository.close();
});

test("reports unavailable IndexedDB", async () => {
  await expect(new IndexedDbCustomCardRepository().list()).rejects.toThrow(
    "IndexedDB is unavailable",
  );
});
