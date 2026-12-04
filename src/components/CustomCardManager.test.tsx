import { TextEncoder } from "node:util";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeckInstance, ZipArchive } from "@/shared/classes";
import { StorageLocation } from "@/shared/types/StorageLocation";
import CustomCardManager from "./CustomCardManager";
import { IDBFactory } from "fake-indexeddb";
import { IndexedDbCustomCardRepository } from "@/storage";
import { CustomCardService } from "@/service";
import { parseCustomCardPackage } from "@/shared/classes/CustomCard/parseCustomCardPackage";

const deck = DeckInstance.create({
  name: "Test deck",
  cards: [],
  belongs_to: null,
  storage: StorageLocation.Local,
});

describe("CustomCardManager ZIP controls", () => {
  let click: jest.SpyInstance;

  beforeEach(() => {
    CustomCardService.resetForTests(
      new IndexedDbCustomCardRepository(new IDBFactory()),
    );
    Object.defineProperty(globalThis, "TextEncoder", {
      configurable: true,
      value: TextEncoder,
    });
    URL.createObjectURL = jest.fn(() => "blob:test");
    URL.revokeObjectURL = jest.fn();
    click = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
  });

  afterEach(() => {
    CustomCardService.getInstance().dispose();
    jest.restoreAllMocks();
  });

  test("restores files after the manager and library are recreated", async () => {
    const factory = new IDBFactory();
    CustomCardService.resetForTests(new IndexedDbCustomCardRepository(factory));
    const files = [
      { path: "nested/keep.bin", content: new Uint8Array([0, 128, 255]) },
    ];
    jest.spyOn(ZipArchive.prototype, "importZip").mockResolvedValue(files);
    const exportZip = jest
      .spyOn(ZipArchive.prototype, "exportZip")
      .mockResolvedValue(new Blob());
    const first = render(<CustomCardManager deck={deck} />);
    await waitFor(() =>
      expect(screen.getByLabelText("Custom card ZIP")).toBeEnabled(),
    );
    await userEvent.upload(
      screen.getByLabelText("Custom card ZIP"),
      new File(["zip"], "persistent.zip", { type: "application/zip" }),
    );
    await screen.findByText("nested/keep.bin (3 bytes)");
    first.unmount();
    CustomCardService.resetForTests(new IndexedDbCustomCardRepository(factory));
    render(<CustomCardManager deck={deck} />);
    expect(
      await screen.findByText("nested/keep.bin (3 bytes)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Saved in this browser in IndexedDB/),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Download Imported ZIP" }),
    );
    expect(Array.from(exportZip.mock.calls[0][0][0].content)).toEqual([
      0, 128, 255,
    ]);
    await userEvent.click(
      screen.getByRole("button", { name: "nested/keep.bin (3 bytes)" }),
    );
    expect(screen.getByText("Binary file (3 bytes).")).toBeInTheDocument();
  });

  test("a failed IndexedDB write preserves previously saved packages", async () => {
    const repository = new IndexedDbCustomCardRepository(new IDBFactory());
    CustomCardService.resetForTests(repository);
    jest
      .spyOn(ZipArchive.prototype, "importZip")
      .mockResolvedValue([{ path: "keep.txt", content: new Uint8Array([1]) }]);
    render(<CustomCardManager deck={deck} />);
    await waitFor(() =>
      expect(screen.getByLabelText("Custom card ZIP")).toBeEnabled(),
    );
    const file = new File(["zip"], "saved.zip", { type: "application/zip" });
    await userEvent.upload(screen.getByLabelText("Custom card ZIP"), file);
    await screen.findByText("keep.txt (1 bytes)");
    jest
      .spyOn(repository, "save")
      .mockRejectedValueOnce(new Error("Storage quota exceeded"));
    await userEvent.upload(screen.getByLabelText("Custom card ZIP"), file);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Storage quota exceeded",
    );
    expect(await repository.list()).toHaveLength(1);
    expect(screen.getByText("keep.txt (1 bytes)")).toBeInTheDocument();
  });

  test("persists uploaded files and downloads those same files", async () => {
    const files = [
      { path: "assets/image.bin", content: new Uint8Array([0, 255]) },
    ];
    const importZip = jest
      .spyOn(ZipArchive.prototype, "importZip")
      .mockResolvedValue(files);
    const exportZip = jest
      .spyOn(ZipArchive.prototype, "exportZip")
      .mockResolvedValue(new Blob());
    render(<CustomCardManager deck={deck} />);
    const input = screen.getByLabelText("Custom card ZIP");
    await waitFor(() => expect(input).toBeEnabled());
    const inputClick = jest.spyOn(input, "click");
    await userEvent.click(
      screen.getByRole("button", { name: "Upload New Custom Type" }),
    );
    expect(inputClick).toHaveBeenCalled();

    const file = new File(["zip"], "custom.zip", { type: "application/zip" });
    await userEvent.upload(input, file);
    expect(
      await screen.findByText("Imported 1 file(s) from custom.zip."),
    ).toBeInTheDocument();
    expect(importZip).toHaveBeenCalledWith(file);
    expect(screen.getByText("assets/image.bin (2 bytes)")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Download Imported ZIP" }),
    );
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(exportZip).toHaveBeenCalledWith(files);
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "custom.zip",
    );
    await waitFor(() =>
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test"),
    );
  });

  test("keeps the previous files after a failed or empty upload and allows retrying", async () => {
    const importZip = jest
      .spyOn(ZipArchive.prototype, "importZip")
      .mockResolvedValueOnce([
        { path: "keep.txt", content: new Uint8Array([1]) },
      ])
      .mockRejectedValueOnce(new Error("invalid ZIP"))
      .mockResolvedValueOnce([]);
    render(<CustomCardManager deck={deck} />);
    const input = screen.getByLabelText("Custom card ZIP");
    await waitFor(() => expect(input).toBeEnabled());
    const file = new File(["zip"], "custom.zip", { type: "application/zip" });
    await userEvent.upload(input, file);
    await screen.findByText("keep.txt (1 bytes)");
    await userEvent.upload(input, file);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not import",
    );
    expect(screen.getByText("keep.txt (1 bytes)")).toBeInTheDocument();
    await userEvent.upload(input, file);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "contains no files",
    );
    expect(importZip).toHaveBeenCalledTimes(3);
  });

  test("downloads a starter template and reports download errors", async () => {
    const exportZip = jest
      .spyOn(ZipArchive.prototype, "exportZip")
      .mockResolvedValueOnce(new Blob())
      .mockRejectedValueOnce(new Error("failed"));
    render(<CustomCardManager deck={deck} />);
    const button = screen.getByRole("button", {
      name: "Download Custom Template",
    });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(exportZip).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          path: "README.txt",
          content: expect.objectContaining({ byteLength: expect.any(Number) }),
        }),
      ]),
    );
    expect(parseCustomCardPackage(exportZip.mock.calls[0][0])).toMatchObject({
      manifest: { entry: "card.jsx" },
      code: expect.stringContaining("cardModule"),
    });
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "custom-card-template.zip",
    );
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not create the ZIP",
    );
  });

  test("disables ZIP controls while extracting", async () => {
    let finish!: (files: []) => void;
    jest.spyOn(ZipArchive.prototype, "importZip").mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<CustomCardManager deck={deck} />);
    await waitFor(() =>
      expect(screen.getByLabelText("Custom card ZIP")).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText("Custom card ZIP"), {
      target: { files: [new File(["zip"], "custom.zip")] },
    });
    expect(
      screen.getByRole("button", { name: "Upload New Custom Type" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Download Custom Template" }),
    ).toBeDisabled();
    finish([]);
    await screen.findByRole("alert");
    expect(
      screen.getByRole("button", { name: "Upload New Custom Type" }),
    ).toBeEnabled();
  });
});
