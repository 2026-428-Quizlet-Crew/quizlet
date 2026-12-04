import { CustomCardBridge } from "./CustomCardBridge";
import { exampleManifest } from "./example";

class FakePort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage = jest.fn();
  start = jest.fn();
  close = jest.fn();
  emit(data: unknown) {
    this.onmessage?.({ data });
  }
}
const channels: { port1: FakePort; port2: FakePort }[] = [];
const bundle = { manifest: exampleManifest, code: "function Card() {}" };

const setup = () => {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const send = jest
    .spyOn(frame.contentWindow!, "postMessage")
    .mockImplementation(() => {});
  const bridge = new CustomCardBridge(frame, bundle, 1000);
  const hello = (
    source: MessageEventSource | null = frame.contentWindow,
    origin = "null",
  ) =>
    window.dispatchEvent(
      new MessageEvent("message", {
        source,
        origin,
        data: { channel: "card-sandbox", type: "ready" },
      }),
    );
  const connect = async () => {
    hello();
    const channel = channels[channels.length - 1];
    channel.port1.emit({
      type: "ready",
      cardType: bundle.manifest.id,
      version: bundle.manifest.version,
    });
    await bridge.ready;
    return channel.port1;
  };
  return { frame, send, bridge, hello, connect };
};

beforeEach(() => {
  channels.length = 0;
  Object.defineProperty(globalThis, "MessageChannel", {
    configurable: true,
    value: class {
      port1 = new FakePort();
      port2 = new FakePort();
      constructor() {
        channels.push(this);
      }
    },
  });
});
afterEach(() => {
  jest.useRealTimers();
  document.body.replaceChildren();
  jest.restoreAllMocks();
});

test("only the expected opaque-origin frame can receive the private channel", async () => {
  const { bridge, hello, send, connect } = setup();
  hello(window, "null");
  hello(undefined, "https://example.com");
  expect(send).not.toHaveBeenCalled();
  await connect();
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      channel: "card-host",
      type: "init",
      code: bundle.code,
    }),
    "*",
    [channels[0].port2],
  );
  bridge.dispose();
});

test("correlates concurrent requests, supports false/null, and ignores unknown replies", async () => {
  const { bridge, connect } = setup();
  const port = await connect();
  const first = bridge.request({ type: "emptyResponse" });
  const second = bridge.request({ type: "createEmpty" });
  await Promise.resolve();
  const [a, b] = port.postMessage.mock.calls.map(([message]) => message);
  expect(a.requestId).not.toBe(b.requestId);
  port.emit({
    type: "result",
    requestId: "unknown",
    ok: true,
    value: "ignored",
  });
  port.emit({ type: "result", requestId: b.requestId, ok: true, value: null });
  port.emit({ type: "result", requestId: a.requestId, ok: true, value: false });
  await expect(first).resolves.toBe(false);
  await expect(second).resolves.toBeNull();
  bridge.dispose();
});

test("rejects failed and malformed RPC responses", async () => {
  const { bridge, connect } = setup();
  const port = await connect();
  const first = bridge.request({ type: "emptyResponse" });
  await Promise.resolve();
  port.emit({
    type: "result",
    requestId: port.postMessage.mock.calls[0][0].requestId,
    ok: false,
    error: "Module failed",
  });
  await expect(first).rejects.toThrow("Module failed");
  const invalid = bridge.request({ type: "emptyResponse" });
  await Promise.resolve();
  port.emit({
    type: "result",
    requestId: port.postMessage.mock.calls[1][0].requestId,
    ok: true,
    value: NaN,
  });
  await expect(invalid).rejects.toThrow("invalid result");
  bridge.dispose();
});

test("validates unsolicited events before forwarding them", async () => {
  const { bridge, connect } = setup();
  const port = await connect();
  const event = jest.fn();
  bridge.subscribe(event);
  port.emit({ type: "responseChanged", response: false, complete: "yes" });
  port.emit({ type: "resize", height: Infinity });
  port.emit({ type: "dataChanged", data: { question: "missing metadata" } });
  expect(event).not.toHaveBeenCalled();
  port.emit({ type: "responseChanged", response: false, complete: true });
  expect(event).toHaveBeenCalledWith({
    type: "responseChanged",
    response: false,
    complete: true,
  });
  bridge.dispose();
});

test("times out startup and individual requests", async () => {
  jest.useFakeTimers();
  const first = setup();
  const startup = first.bridge.ready.catch((error: unknown) => error);
  jest.advanceTimersByTime(1000);
  expect(await startup).toEqual(
    expect.objectContaining({
      message: expect.stringContaining("did not become ready"),
    }),
  );
  const second = setup();
  await second.connect();
  const request = second.bridge.request({ type: "emptyResponse" });
  const timedOut = request.catch((error: unknown) => error);
  await Promise.resolve();
  jest.advanceTimersByTime(1000);
  expect(await timedOut).toEqual(
    expect.objectContaining({
      message: expect.stringContaining("request timed out"),
    }),
  );
  second.bridge.dispose();
});

test("disposing a frame rejects pending work and closes its channel", async () => {
  const { bridge, connect } = setup();
  const port = await connect();
  const request = bridge.request({ type: "emptyResponse" });
  await Promise.resolve();
  bridge.dispose();
  await expect(request).rejects.toThrow("closed");
  expect(port.close).toHaveBeenCalledTimes(1);
  await expect(bridge.request({ type: "emptyResponse" })).rejects.toThrow(
    "closed",
  );
});

test("a manifest mismatch rejects readiness", async () => {
  const { bridge, hello } = setup();
  hello();
  channels[0].port1.emit({
    type: "ready",
    cardType: "another-type",
    version: "1",
  });
  await expect(bridge.ready).rejects.toThrow("identity");
});
