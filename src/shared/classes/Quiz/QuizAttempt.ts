import type { UUID } from "../../types/UUID";
import type { CardResponse, Grade } from "./Grade";
import type { Flashcard } from "@/shared/types/Card/Flashcard";
import type { Json } from "@/shared/types/Json";
import type { Deck } from "@/shared/classes/Deck/Deck";

export interface MissedCard {
  card: Flashcard;
  response: CardResponse;
}

export interface QuizResults {
  correct: number;
  total: number;
  definitions: { correct: number; total: number };
  concepts: { averageStars: number | null; total: number };
  missed: MissedCard[];
}

export class QuizAttempt {
  private constructor(
    readonly deck: Deck,
    readonly cards: readonly Flashcard[],
    readonly index: number,
    readonly responses: ReadonlyMap<UUID, CardResponse>,
  ) {}

  static start(deck: Deck): QuizAttempt {
    // Flashcard has no quiz capability flag yet. Preserve the legacy exclusion.
    const cards = deck.cards.filter((card) => card.cardType !== "function");
    return new QuizAttempt(deck, cards, 0, new Map());
  }

  get total(): number {
    return this.cards.length;
  }
  get current(): Flashcard | null {
    return this.cards[this.index] ?? null;
  }
  get currentResponse(): CardResponse | null {
    return (this.current && this.responses.get(this.current.id)) ?? null;
  }
  get revealed(): boolean {
    return this.currentResponse !== null;
  }
  get isFinished(): boolean {
    return this.index >= this.total;
  }
  get hasPrevious(): boolean {
    return this.index > 0;
  }
  get hasNext(): boolean {
    const response = this.currentResponse;
    return (
      !!response &&
      (this.current?.cardType !== "concept" || response.stars !== null)
    );
  }

  async submit(response: Json): Promise<QuizAttempt> {
    const card = this.current;
    if (!card || this.revealed) return this;
    const result = await card.grade(response);
    return this.withResponse(card, { response, result, stars: null });
  }

  /** Runner-owned overrides until the card interface supports grading controls. */
  grade(grade: Grade): QuizAttempt {
    const card = this.current;
    const response = this.currentResponse;
    if (!card || !response) return this;
    if (grade.kind === "stars") {
      if (card.cardType !== "concept") return this;
      return this.withResponse(card, {
        ...response,
        stars: grade.stars,
        result: { correct: grade.stars >= 3, score: grade.stars * 20 },
      });
    }
    if (card.cardType !== "definition") return this;
    return this.withResponse(card, {
      ...response,
      result: { correct: grade.correct, score: grade.correct ? 100 : 0 },
    });
  }

  next(): QuizAttempt {
    if (!this.hasNext) return this;
    return new QuizAttempt(
      this.deck,
      this.cards,
      this.index + 1,
      this.responses,
    );
  }
  previous(): QuizAttempt {
    if (!this.hasPrevious) return this;
    return new QuizAttempt(
      this.deck,
      this.cards,
      this.index - 1,
      this.responses,
    );
  }
  restart(): QuizAttempt {
    return QuizAttempt.start(this.deck);
  }

  get results(): QuizResults {
    const results: QuizResults = {
      correct: 0,
      total: 0,
      definitions: { correct: 0, total: 0 },
      concepts: { averageStars: null, total: 0 },
      missed: [],
    };
    let starTotal = 0;
    for (const card of this.cards) {
      const response = this.responses.get(card.id);
      if (!response || (card.cardType === "concept" && response.stars === null))
        continue;
      results.total++;
      if (response.result.correct) results.correct++;
      else results.missed.push({ card, response });
      if (card.cardType === "definition") {
        results.definitions.total++;
        if (response.result.correct) results.definitions.correct++;
      } else if (card.cardType === "concept" && response.stars !== null) {
        results.concepts.total++;
        starTotal += response.stars;
      }
    }
    if (results.concepts.total > 0) {
      results.concepts.averageStars = starTotal / results.concepts.total;
    }
    return results;
  }

  private withResponse(card: Flashcard, response: CardResponse): QuizAttempt {
    const responses = new Map(this.responses).set(card.id, response);
    return new QuizAttempt(this.deck, this.cards, this.index, responses);
  }
}
