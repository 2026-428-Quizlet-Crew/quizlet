# Custom card iframe host

Visit `/custom-cards/sandbox` to exercise the example without uploading anything.
The host follows the supplied React sandbox prototype: an `allow-scripts` iframe,
an opaque origin, and a private `MessageChannel`. Source is compiled and executed
inside the iframe. React state survives prop updates while that frame remains mounted.
The sandbox currently uses the prototype's pinned React 18 and Babel CDN scripts;
loading it requires access to unpkg.com. Bootstrap errors/timeouts appear with a retry.

## Uploading and persistence

Use the Custom Card Manager at `/decks/[id]/manager` to download a working template
or upload a ZIP. Uploads are additive: the manager keeps multiple archives per deck,
lists their files, previews text, and exports the selected archive again. File paths
and binary bytes are stored directly in IndexedDB in this browser.

A card package contains exactly one `manifest.json`, either at the root or in a
folder. Its `entry` names a UTF-8 script relative to that manifest's folder. The
manifest requires `id`, `version`, `label`, `description`, and `entry`; optional
`minHeight` must be positive. ZIPs without a manifest are saved as files without
installing a type. Malformed packages are rejected before saving.

`CustomCardService` registers valid packages after their IndexedDB writes commit,
and restores installed types before saved decks or editors load. Registration makes
them available in edit, study, and quiz modes. Storage failures are shown with retry;
an individual saved package that cannot be installed produces a warning while its
files remain accessible. Deleting a deck does not uninstall its packages, since other
decks may use those types.

Saving a deck also snapshots each custom type it uses into the deck's optional
`customCards` field. Each package contains its name and files with base64 contents,
so deck storage and JSON exports preserve source, paths, and binary assets. Multiple
cards of the same type share one package; unrelated uploads are omitted. Packages
are also associated with the saved deck in IndexedDB, even when originally uploaded
for another deck. Removing all cards of a type removes its package from the next
deck save/export, without deleting the shared installation.

JSON deck imports validate embedded packages without registering or running them,
then persist and install the required implementations before hydrating cards. Deck
loads can likewise restore missing IndexedDB packages from the saved snapshot.
Imports retain fresh deck/card identities and caller-selected storage/ownership.
Older built-in-only exports still work. Conflicts and package storage failures are
reported without saving a dependent deck; an already installed definition is never
silently replaced. Existing decks gain snapshots the next time they are saved or
exported.

Only one definition per type id can be installed. Identical packages may be uploaded
for multiple decks; different source, metadata, or versions under the same id are
rejected. Built-in ids cannot be overwritten. Upgrades/uninstallation are not yet
implemented. `registerCustomCardType(manifest, source)` remains the in-memory
registration API; its cleanup unregisters the type and closes its background frame.

The iframe receives the entry file as one script. Additional files are preserved
for viewing and export, but relative asset loading and imports are not yet supported.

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
