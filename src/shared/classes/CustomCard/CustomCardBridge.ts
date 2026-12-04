import type { HostToCard, CardToHost } from "./CardMessages";
import type { CustomCardManifest } from "./CustomCardManifest";
import { isCardDto, isJson, isRecord } from "./validation";

export interface CustomCardBundle {
  manifest: CustomCardManifest;
  /** A script defining `Card` and/or `cardModule`, evaluated only in the sandbox. */
  code: string;
}
export type CardRequest = Exclude<
  HostToCard,
  { type: "render" } | { type: "reset" }
>;
export type RequestBody = CardRequest extends infer R
  ? R extends CardRequest
    ? Omit<R, "requestId">
    : never
  : never;
export const SANDBOX_URL = "/custom-card/sandbox.html";

/** One frame, one private channel, and independently timed RPC requests. */
export class CustomCardBridge {
  readonly ready: Promise<void>;
  private port: MessagePort | null = null;
  private closed = false;
  private started = false;
  private resolveReady!: () => void;
  private rejectReady!: (error: Error) => void;
  private timer: ReturnType<typeof setTimeout>;
  private pending = new Map<
    string,
    {
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  private listeners = new Set<(event: CardToHost) => void>();

  constructor(
    private frame: HTMLIFrameElement,
    private bundle: CustomCardBundle,
    private timeoutMs = 15000,
  ) {
    this.ready = new Promise((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    // A frame can be disposed before its owner starts awaiting readiness.
    void this.ready.catch(() => {});
    this.timer = setTimeout(
      () => this.fail(new Error("Custom card did not become ready in time.")),
      timeoutMs,
    );
    window.addEventListener("message", this.connect);
  }

  private connect = (event: MessageEvent) => {
    if (
      this.closed ||
      event.source !== this.frame.contentWindow ||
      event.origin !== "null"
    )
      return;
    if (
      !isRecord(event.data) ||
      event.data.channel !== "card-sandbox" ||
      event.data.type !== "ready"
    )
      return;
    if (this.port) {
      this.fail(
        new Error("Custom card frame restarted. Reload it to continue."),
      );
      return;
    }
    try {
      const channel = new MessageChannel();
      this.port = channel.port1;
      this.port.onmessage = (message) => this.receive(message.data);
      this.port.onmessageerror = () =>
        this.fail(new Error("Custom card sent an unreadable message."));
      this.port.start();
      this.frame.contentWindow!.postMessage(
        {
          channel: "card-host",
          type: "init",
          manifest: this.bundle.manifest,
          code: this.bundle.code,
        },
        "*",
        [channel.port2],
      );
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(String(error)));
    }
  };

  private receive(value: unknown) {
    if (this.closed || !isRecord(value)) return;
    if (value.type === "ready") {
      if (this.started) return;
      if (
        value.cardType !== this.bundle.manifest.id ||
        value.version !== this.bundle.manifest.version
      ) {
        this.fail(
          new Error("Custom card identity does not match its manifest."),
        );
        return;
      }
      this.started = true;
      clearTimeout(this.timer);
      this.resolveReady();
      return;
    }
    if (value.type === "error" && typeof value.message === "string") {
      this.fail(new Error(value.message));
      return;
    }
    if (!this.started) return;
    if (
      value.type === "result" &&
      typeof value.requestId === "string" &&
      typeof value.ok === "boolean"
    ) {
      const request = this.pending.get(value.requestId);
      if (!request) return;
      this.pending.delete(value.requestId);
      clearTimeout(request.timer);
      if (value.ok && Object.hasOwn(value, "value") && isJson(value.value))
        request.resolve(value.value);
      else
        request.reject(
          new Error(
            typeof value.error === "string"
              ? value.error
              : "Custom card returned an invalid result.",
          ),
        );
      return;
    }
    const valid =
      (value.type === "responseChanged" &&
        isJson(value.response) &&
        typeof value.complete === "boolean") ||
      (value.type === "dataChanged" && isCardDto(value.data)) ||
      value.type === "submitRequested" ||
      (value.type === "resize" &&
        typeof value.height === "number" &&
        Number.isFinite(value.height) &&
        value.height > 0) ||
      (value.type === "output" && isJson(value.payload));
    if (valid)
      this.listeners.forEach((listener) => listener(value as CardToHost));
  }

  subscribe(listener: (event: CardToHost) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async send(message: HostToCard): Promise<void> {
    await this.ready;
    if (this.closed) throw new Error("Custom card frame is closed.");
    this.port!.postMessage(message);
  }

  async request(message: RequestBody): Promise<unknown> {
    await this.ready;
    if (this.closed) throw new Error("Custom card frame is closed.");
    return new Promise((resolve, reject) => {
      const requestId = crypto.randomUUID();
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`Custom card ${message.type} request timed out.`));
      }, this.timeoutMs);
      this.pending.set(requestId, { resolve, reject, timer });
      try {
        this.port!.postMessage({ ...message, requestId });
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(requestId);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  get disposed(): boolean {
    return this.closed;
  }

  private fail(error: Error) {
    if (this.closed) return;
    this.listeners.forEach((listener) =>
      listener({ type: "error", message: error.message }),
    );
    this.dispose(error);
  }

  dispose(error = new Error("Custom card frame was closed.")) {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    window.removeEventListener("message", this.connect);
    this.port?.close();
    this.rejectReady(error);
    for (const request of this.pending.values()) {
      clearTimeout(request.timer);
      request.reject(error);
    }
    this.pending.clear();
    this.listeners.clear();
  }
}
