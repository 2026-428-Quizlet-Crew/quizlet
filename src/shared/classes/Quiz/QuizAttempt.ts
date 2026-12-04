import type { UUID } from "../../types/UUID";
import type { Json } from "@/shared/types/Json";
import type { GradeResult } from "@/shared/types/Card/GradeResult";
import { Flashcard } from "@/shared/types/Card/Flashcard";
import { Deck } from "@/shared/classes/Deck/Deck";
import { type CardResponse, maxPointsOf, pointsOf } from "./CardResponse";

export interface MissedCard {
  card: Flashcard;
  response: CardResponse;
  result: GradeResult;
}

export interface QuizResults {
  /** Graded cards that were correct, out of `total` graded cards. */
  correct: number;
  total: number;
  /** Sum of every graded card's points, out of `maxPoints`. */
  points: number;
  maxPoints: number;
  missed: MissedCard[];
}

/**
 * Immutable state of one quiz through a deck. Submitting records the answer;
 * the runner then calls the card's async `grade` and hands the result back with
 * {@link applyResult}. The student can change a grade with {@link override}.
 */
export class QuizAttempt {
  private constructor(
    readonly deck: Deck,
    readonly cards: readonly Flashcard[],
    readonly index: number,
    readonly responses: ReadonlyMap<UUID, CardResponse>,
  ) {}

  static start(deck: Deck): QuizAttempt {
    return new QuizAttempt(deck, deck.cards, 0, new Map());
  }

  get total(): number {
    return this.cards.length;
  }

  get current(): Flashcard | null {
    return this.cards[this.index] ?? null;
  }

  get currentResponse(): CardResponse | null {
    const card = this.current;
    return (card && this.responses.get(card.id)) ?? null;
  }

  /** Whether the current card has been answered (and so shows its answer). */
  get revealed(): boolean {
    return this.currentResponse !== null;
  }

  get isFinished(): boolean {
    return this.index >= this.total;
  }

  get hasPrevious(): boolean {
    return this.index > 0;
  }

  /** No skipping: the current card must be answered and graded first. */
  get hasNext(): boolean {
    return !this.isFinished && this.currentResponse?.result != null;
  }

  /** Records the answer to the current card, ungraded until {@link applyResult}. */
  submit(response: Json): QuizAttempt {
    const card = this.current;
    if (!card || this.revealed) return this;
    return this.withResponse(card.id, {
      response,
      result: null,
      overridden: false,
    });
  }

  /**
   * Stores the card's grade for `response`. Ignored if that answer is no longer
   * waiting on it (e.g. the student graded it themselves or restarted).
   */
  applyResult(cardId: UUID, response: Json, result: GradeResult): QuizAttempt {
    const entry = this.waitingFor(cardId, response);
    if (!entry) return this;
    return this.withResponse(cardId, { ...entry, result });
  }

  /** Records that grading `response` failed, so the student grades it. */
  gradingFailed(cardId: UUID, response: Json, message: string): QuizAttempt {
    const entry = this.waitingFor(cardId, response);
    if (!entry) return this;
    return this.withResponse(cardId, { ...entry, gradingError: message });
  }

  /**
   * The student's own grade for the current card, replacing the card's. Only
   * once there is something to change: a grade, or a failure to grade.
   */
  override(result: GradeResult): QuizAttempt {
    const card = this.current;
    const entry = this.currentResponse;
    if (!card || !entry || (!entry.result && !entry.gradingError)) return this;
    return this.withResponse(card.id, {
      response: entry.response,
      result,
      overridden: true,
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
      points: 0,
      maxPoints: 0,
      missed: [],
    };
    for (const card of this.cards) {
      const response = this.responses.get(card.id);
      const result = response?.result;
      if (!response || !result) continue;

      results.total++;
      results.points += pointsOf(result);
      results.maxPoints += maxPointsOf(result);
      if (result.correct) {
        results.correct++;
      } else {
        results.missed.push({ card, response, result });
      }
    }
    return results;
  }

  private waitingFor(cardId: UUID, response: Json): CardResponse | null {
    const entry = this.responses.get(cardId);
    return entry && entry.result === null && entry.response === response
      ? entry
      : null;
  }

  private withResponse(cardId: UUID, response: CardResponse): QuizAttempt {
    const responses = new Map(this.responses).set(cardId, response);
    return new QuizAttempt(this.deck, this.cards, this.index, responses);
  }
}
