# Custom card iframe host

Visit `/custom-cards/sandbox` to exercise the example without uploading anything.
The host follows the supplied React sandbox prototype: an `allow-scripts` iframe,
an opaque origin, and a private `MessageChannel`. Source is compiled and executed
inside the iframe. React state survives prop updates while that frame remains mounted.
The sandbox currently uses the prototype's pinned React 18 and Babel CDN scripts;
loading it requires access to unpkg.com. Bootstrap errors/timeouts appear with a retry.

## Connecting the uploader

Call `registerCustomCardType(manifest, source)` from `Cards/CardTypes` after loading
the source. It returns a cleanup function that unregisters the type and closes its
background frame. Registration makes the type available to the existing deck editor,
study and quiz flows. Persist the manifest/source in the upload layer and register
installed types before loading saved decks. Registration itself is in memory.
Existing built-in ids cannot be overwritten.

`manifest.entry` describes the source entry in the future upload package; the host
currently takes its contents as one script, rather than resolving ZIP files/imports.

## Authoring

Define a React component named `Card` and lifecycle functions in `cardModule`:

```jsx
const cardModule = {
  createEmpty() {
    return { question: "The sun is a star.", answer: true };
  },
  emptyResponse() {
    return null;
  },
  isComplete(response) {
    return typeof response === "boolean";
  },
  grade(data, response) {
    const correct = response === data.answer;
    return { correct, score: correct ? 1 : 0 };
  },
  validate(data) {
    return data.question.trim()
      ? []
      : [{ field: "question", message: "Write a question." }];
  },
};
function Card({ state, actions, setCss, onOutput }) {
  return <button onClick={() => actions.setResponse(true)}>True</button>;
}
```

The full example is in `example.ts`. `state.view` selects `edit`, `studyFront`,
`studyBack`, `quizFront` or `quizBack`, with the existing `CardViewState` data.
`actions.setData(dto)` edits a draft; `setResponse(value)` also reports completeness;
`requestSubmit()` asks the host to submit. `setCss(css)` replaces iframe-local CSS.
`onOutput(json)` preserves the prototype's optional arbitrary-output callback.
`React` and `manifest` are provided; source uses script syntax, without imports/exports.
A component-only source such as the supplied sample can be previewed; registering a
usable flashcard type also requires the lifecycle functions.

Alternatively implement the existing `CustomCardModule` including `render(root,
state, actions)` in `cardModule` and omit `Card`. React is then optional in the
card's own implementation. DOM renderers receive `unmount(root)` before a new view.

The parent owns card ids, type/version and submission state. RPC is correlated by
request id, bounded by timeouts, and checked before use. The synchronous
`validateCardData` checks the JSON envelope; asynchronous `Flashcard.validate()`
performs the module's authored-content validation. Unknown versions are rejected;
`migrate()` is exposed for a future installation/version-upgrade workflow.
