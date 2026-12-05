import type { RenderContext } from "@/shared/types/Card/RenderContext";

/** What the app passes to card renders until it has themes. */
export const DEFAULT_RENDER_CONTEXT: RenderContext = {
  theme: "light",
  seed: 0,
};
