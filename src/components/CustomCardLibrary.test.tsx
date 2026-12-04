import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CustomCardService } from "@/service";
import type { CustomCardArchive } from "@/shared/types/CustomCardArchive";
import CustomCardLibrary from "./CustomCardLibrary";

afterEach(() => CustomCardService.getInstance().dispose());

test("waits for package restoration before rendering children", async () => {
  let finish!: (archives: CustomCardArchive[]) => void;
  CustomCardService.resetForTests({
    list: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    save: async () => {},
  });
  render(
    <CustomCardLibrary>
      <p>Editor ready</p>
    </CustomCardLibrary>,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Loading custom card packages",
  );
  expect(screen.queryByText("Editor ready")).not.toBeInTheDocument();
  await act(async () => finish([]));
  expect(screen.getByText("Editor ready")).toBeInTheDocument();
});

test("reports storage failure and lets startup be retried", async () => {
  CustomCardService.resetForTests({
    list: jest
      .fn()
      .mockRejectedValueOnce(new Error("Storage blocked"))
      .mockResolvedValue([]),
    save: async () => {},
  });
  render(
    <CustomCardLibrary>
      <p>Editor ready</p>
    </CustomCardLibrary>,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("Storage blocked");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Editor ready")).toBeInTheDocument();
});
