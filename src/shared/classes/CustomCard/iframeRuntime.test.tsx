import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as ts from "typescript";
import * as React from "react";
import { createRoot, type Root } from "react-dom/client";
import { act, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CustomCardBridge } from "./CustomCardBridge";
import { exampleManifest, exampleSource } from "./example";
import type { CardToHost } from "./CardMessages";

class LinkedPort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onmessageerror = null;
  peer!: LinkedPort;
  closed = false;
  start() {}
  close() {
    this.closed = true;
  }
  postMessage(data: unknown) {
    const cloned = JSON.parse(JSON.stringify(data));
    queueMicrotask(() => {
      if (!this.closed && !this.peer.closed)
        this.peer.onmessage?.({ data: cloned });
    });
  }
}

const html = readFileSync(
  join(process.cwd(), "public/custom-card/sandbox.html"),
  "utf8",
);
const runtime = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
if (!runtime) throw new Error("Sandbox runtime missing");

beforeEach(() => {
  Object.defineProperty(globalThis, "MessageChannel", {
    configurable: true,
    value: class {
      port1 = new LinkedPort();
      port2 = new LinkedPort();
      constructor() {
        this.port1.peer = this.port2;
        this.port2.peer = this.port1;
      }
    },
  });
});
afterEach(() => jest.restoreAllMocks());

test("the actual iframe runtime renders JSX, preserves React state, and executes the lifecycle protocol", async () => {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const child = frame.contentWindow! as Window & typeof globalThis;
  child.document.body.innerHTML = '<div id="root"></div>';
  let reactRoot: Root | null = null;
  const create = jest.fn((element: Element) => {
    reactRoot = createRoot(element);
    return reactRoot;
  });
  Object.assign(child, {
    React,
    ReactDOM: { createRoot: create },
    Babel: {
      transform: (source: string) => ({
        code: ts.transpileModule(source, {
          compilerOptions: {
            jsx: ts.JsxEmit.React,
            target: ts.ScriptTarget.ES2020,
          },
        }).outputText,
      }),
    },
  });
  const events: CardToHost[] = [];
  const bridge = new CustomCardBridge(frame, {
    manifest: exampleManifest,
    code: exampleSource,
  });
  bridge.subscribe((event) => events.push(event));
  jest
    .spyOn(child, "postMessage")
    .mockImplementation(
      (
        data: unknown,
        originOrOptions?: string | WindowPostMessageOptions,
        transfer?: Transferable[],
      ) => {
        child.dispatchEvent(
          new MessageEvent("message", {
            source: window,
            origin: window.location.origin,
            data,
            ports: ((typeof originOrOptions === "object"
              ? originOrOptions.transfer
              : transfer) ?? []) as MessagePort[],
          }),
        );
      },
    );
  jest.spyOn(window, "postMessage").mockImplementation((data) => {
    window.dispatchEvent(
      new MessageEvent("message", { source: child, origin: "null", data }),
    );
  });
  const data = {
    id: "test-card",
    cardType: exampleManifest.id,
    version: "1",
    question: "The sun is a star.",
    answer: true,
  };
  const ctx = { theme: "light", seed: 1 } as const;
  try {
    await act(async () => {
      child.eval(runtime);
      await bridge.ready;
    });
    expect(await bridge.request({ type: "emptyResponse" })).toBeNull();
    expect(await bridge.request({ type: "createEmpty" })).toEqual({
      question: "The sun is a star.",
      answer: true,
    });
    await act(async () => {
      await bridge.send({
        type: "render",
        state: { view: "quizFront", data, response: null, ctx },
      });
    });
    const view = within(child.document.body);
    expect(view.getByText("Local React state: 0 clicks")).toBeInTheDocument();
    const user = userEvent.setup({ document: child.document });
    await act(async () => {
      await user.click(view.getByRole("button", { name: "false" }));
    });
    expect(events).toContainEqual({
      type: "responseChanged",
      response: false,
      complete: true,
    });
    expect(events).toContainEqual({ type: "output", payload: { clicks: 1 } });
    await act(async () => {
      await bridge.send({
        type: "render",
        state: {
          view: "quizFront",
          data: { ...data, question: "Updated question" },
          response: false,
          ctx,
        },
      });
    });
    expect(view.getByText("Updated question")).toBeInTheDocument();
    expect(view.getByText("Local React state: 1 clicks")).toBeInTheDocument();
    expect(create).toHaveBeenCalledTimes(1);
    expect(
      await bridge.request({ type: "grade", data, response: false }),
    ).toEqual({ correct: false, score: 0 });
    expect(
      await bridge.request({
        type: "validate",
        data: { ...data, question: "" },
      }),
    ).toEqual([{ field: "question", message: "Write a question." }]);
    await expect(
      bridge.request({ type: "migrate", data, fromVersion: "0" }),
    ).rejects.toThrow("cannot migrate");
    await act(async () => {
      await bridge.send({ type: "reset" });
    });
    expect(view.getByText("Local React state: 0 clicks")).toBeInTheDocument();
  } finally {
    bridge.dispose();
    await act(async () => {
      (reactRoot as Root | null)?.unmount();
    });
    frame.remove();
  }
});
