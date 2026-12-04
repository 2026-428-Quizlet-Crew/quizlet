import type { Json } from "../../types/Json";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import type { GradeResult } from "@/shared/types/Card/GradeResult";
import type { RenderContext } from "@/shared/types/Card/RenderContext";

/**
 * Everything a custom card needs to draw one view, sent in each "render"
 * message. Switching on `view` narrows it, so e.g. `result` only exists on
 * the quiz back.
 */
export type CardViewState<
  C extends Json = Json,
  A extends Json = Json,
  R extends Json = Json,
> =
  | { view: "edit"; data: FlashcardDto<C, A>; ctx: RenderContext }
  | { view: "studyFront"; data: FlashcardDto<C, A>; ctx: RenderContext }
  | { view: "studyBack"; data: FlashcardDto<C, A>; ctx: RenderContext }
  | {
      view: "quizFront";
      data: FlashcardDto<C, A>;
      response: R;
      ctx: RenderContext;
    }
  | {
      view: "quizBack";
      data: FlashcardDto<C, A>;
      response: R;
      result: GradeResult;
      ctx: RenderContext;
    };

export type CardView = CardViewState["view"];
