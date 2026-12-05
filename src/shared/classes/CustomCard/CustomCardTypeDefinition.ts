import type { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { newId } from "@/shared/types/UUID";
import type { CustomCardManifest } from "./CustomCardManifest";
import {
  CustomCardBridge,
  SANDBOX_URL,
  type CustomCardBundle,
  type RequestBody,
} from "./CustomCardBridge";
import { CustomFlashcard, type CustomCardHost } from "./CustomFlashcard";
import { isCardDto, isRecord, isJson } from "./validation";

/** Uploading/persistence can register this definition once its source is available. */
export class CustomCardTypeDefinition
  implements CardTypeDefinition, CustomCardHost
{
  readonly builtIn = false;
  readonly bundle: CustomCardBundle;
  readonly id: string;
  readonly version: string;
  readonly label: string;
  readonly description: string;
  private control: {
    frame: HTMLIFrameElement;
    bridge: CustomCardBridge;
  } | null = null;
  private removed = false;

  constructor(
    manifest: CustomCardManifest,
    source: string,
    private readonly timeoutMs = 15000,
  ) {
    if (
      !manifest.id.trim() ||
      !manifest.version.trim() ||
      !manifest.label.trim() ||
      !source.trim()
    )
      throw new Error(
        "A custom card needs an id, version, label and source code.",
      );
    if (
      manifest.minHeight !== undefined &&
      (!Number.isFinite(manifest.minHeight) || manifest.minHeight <= 0)
    )
      throw new Error("Custom card height must be positive.");
    this.bundle = { manifest: { ...manifest }, code: source };
    this.id = manifest.id;
    this.version = manifest.version;
    this.label = manifest.label;
    this.description = manifest.description;
  }

  private client(): CustomCardBridge {
    if (this.removed)
      throw new Error("This custom card type has been removed.");
    if (typeof document === "undefined")
      throw new Error("Custom cards can only run in the browser.");
    if (this.control?.bridge.disposed) {
      this.control.frame.remove();
      this.control = null;
    }
    if (!this.control) {
      const frame = document.createElement("iframe");
      frame.title = `${this.label}: card operations`;
      frame.setAttribute("sandbox", "allow-scripts");
      frame.referrerPolicy = "no-referrer";
      frame.hidden = true;
      frame.setAttribute("aria-hidden", "true");
      frame.tabIndex = -1;
      const bridge = new CustomCardBridge(frame, this.bundle, this.timeoutMs);
      this.control = { frame, bridge };
      document.body.append(frame);
      frame.src = SANDBOX_URL;
    }
    return this.control.bridge;
  }
  async request(message: RequestBody): Promise<unknown> {
    return this.client().request(message);
  }
  async prepareGrading(): Promise<void> {
    await this.client().ready;
  }

  async createEmpty(): Promise<FlashcardDto> {
    const value = await this.request({ type: "createEmpty" });
    if (
      !isRecord(value) ||
      !Object.hasOwn(value, "question") ||
      !Object.hasOwn(value, "answer") ||
      !isJson(value.question) ||
      !isJson(value.answer)
    )
      throw new Error("Custom card returned invalid initial data.");
    return {
      id: newId(),
      cardType: this.id,
      version: this.version,
      question: value.question,
      answer: value.answer,
    };
  }
  fromDto(data: FlashcardDto): CustomFlashcard {
    const errors: string[] = [];
    const dto = this.validateCardData(data, "Custom card", errors);
    if (!dto) throw new Error(errors.join(" "));
    return new CustomFlashcard(this, dto);
  }
  /** Synchronous envelope validation; module-specific checks happen in validate(). */
  validateCardData(
    data: unknown,
    where: string,
    errors: string[],
  ): FlashcardDto | null {
    if (
      !isCardDto(data) ||
      data.cardType !== this.id ||
      data.version !== this.version
    ) {
      errors.push(
        `${where} has invalid data or an unsupported version for "${this.id}".`,
      );
      return null;
    }
    return {
      id: data.id,
      cardType: data.cardType,
      version: data.version,
      question: data.question,
      answer: data.answer,
    };
  }
  async migrate(
    data: FlashcardDto,
    fromVersion: string,
  ): Promise<FlashcardDto> {
    const value = await this.request({ type: "migrate", data, fromVersion });
    const errors: string[] = [];
    const dto = this.validateCardData(value, "Migrated card", errors);
    if (!dto) throw new Error(errors.join(" "));
    return { ...dto, id: data.id };
  }
  dispose() {
    this.removed = true;
    this.control?.bridge.dispose();
    this.control?.frame.remove();
    this.control = null;
  }
}
