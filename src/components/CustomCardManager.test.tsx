// import { render, screen } from "@testing-library/react";
// import {
//   BaseDeck,
//   BaseFlashcard,
//   CardType,
//   ContentFormat,
// } from "@/shared/classes";
// import { StorageLocation } from "@/shared/types/StorageLocation";
// import CustomCardManager from "./CustomCardManager";

// // this test page only tests for Definition Cards. it will fail when custom cards are implemented

// const card = (id: string, type: CardType, question: string) =>
//   BaseFlashcard.fromDto({
//     id,
//     type,
//     question: { format: ContentFormat.Plain, source: question },
//     answer: { format: ContentFormat.Plain, source: `${question} answer` },
//   });

// describe("CustomCardManager", () => {
//   test("displays Definition cards and excludes other card types", () => {
//     const deck = BaseDeck.create({
//       name: "Biology",
//       cards: [
//         card("definition-card", CardType.Definition, "Definition question"),
//         card("concept-card", CardType.Concept, "Concept question"),
//         card("function-card", CardType.Function, "Function question"),
//       ],
//       belongs_to: null,
//       storage: StorageLocation.Local,
//     });

//     render(<CustomCardManager deck={deck} />);

//     expect(
//       screen.getByText("Biology — Custom Card Manager"),
//     ).toBeInTheDocument();
//     expect(screen.getByText("Definition question")).toBeInTheDocument();
//     expect(screen.queryByText("Concept question")).not.toBeInTheDocument();
//     expect(screen.queryByText("Function question")).not.toBeInTheDocument();
//   });
// });
