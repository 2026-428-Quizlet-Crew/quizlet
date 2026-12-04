import { TextEncoder } from "node:util";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeckInstance, ZipArchive } from "@/shared/classes";
import { StorageLocation } from "@/shared/types/StorageLocation";
import CustomCardManager from "./CustomCardManager";

const deck = DeckInstance.create({
  name: "Test deck",
  cards: [],
  belongs_to: null,
  storage: StorageLocation.Local,
});

describe("CustomCardManager ZIP controls", () => {
  let click: jest.SpyInstance;

  beforeEach(() => {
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

  afterEach(() => jest.restoreAllMocks());

  test("uploads files into memory and downloads those same files", async () => {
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
    await userEvent.click(button);
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(exportZip).toHaveBeenCalledWith([
      expect.objectContaining({
        path: "README.txt",
        content: expect.objectContaining({ byteLength: expect.any(Number) }),
      }),
    ]);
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
