import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GradeControls } from "./GradeControls";

describe("GradeControls", () => {
  test("says it's grading until there is a result", () => {
    render(
      <GradeControls
        entry={{ response: "x", result: null, overridden: false }}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Grading…");
  });

  test("shows a suggested score that the student can change", async () => {
    const onChange = jest.fn();
    render(
      <GradeControls
        entry={{
          response: "x",
          result: { score: 3, maxScore: 5, correct: true },
          overridden: false,
        }}
        onChange={onChange}
      />,
    );

    expect(
      screen.getByText("Suggested: 3/5. Click to change"),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "3 stars" })).toBeChecked();

    await userEvent.click(screen.getByRole("radio", { name: "2 stars" }));
    expect(onChange).toHaveBeenCalledWith({
      score: 2,
      maxScore: 5,
      correct: false,
    });
  });

  test("labels a score the student set as theirs", () => {
    render(
      <GradeControls
        entry={{
          response: "x",
          result: { score: 4, maxScore: 5, correct: true },
          overridden: true,
        }}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText("Your score: 4/5")).toBeInTheDocument();
  });

  test("asks the student to grade it when automatic grading failed", async () => {
    const onChange = jest.fn();
    render(
      <GradeControls
        entry={{
          response: "x",
          result: null,
          overridden: false,
          gradingError: "offline",
        }}
        onChange={onChange}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't grade this automatically",
    );
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(onChange).toHaveBeenCalledWith({ score: 1, correct: true });
  });
});
