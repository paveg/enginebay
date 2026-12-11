# Law tests

Property tests in the style of TanStack Oracles, on fast-check. The helper is one file,
`tests/oracles/oracle.ts`, that depends only on fast-check and `vite-plus/test`.

| Part           | What it holds                                                                     |
| -------------- | --------------------------------------------------------------------------------- |
| `law`          | The behaviour in one sentence. It becomes the test name                           |
| `histories`    | A fast-check arbitrary. A failure shrinks to the smallest input                   |
| `model`        | A separate, deliberately naive implementation that gives the expected answer      |
| `run`          | Calls the production code                                                         |
| `check`        | Compares actual and expected. Deep equality when left out                         |
| `calibrations` | Deliberately wrong answers. Each must fail `check`: proof the law can fail at all |

```ts
oracle({
	id: "SL1",
	law: "keeps whole words that fit within max - 1 code points, then an ellipsis",
	histories,
	run: (h) => summarize(h.text, h.max),
	model, // adds whole words while they fit; the code cuts and looks back for a space
	calibrations: [{ name: "a cut in UTF-16 units", corrupt: (_e, h) => h.text.slice(0, h.max) }],
});
```

## Rules

- Write the model another way than the code. The same approach makes the same mistake.
- Generate past the edges: empty input, a zero budget, emoji, mixed whitespace.
- When a law finds a bug, keep the shrunk input as a plain unit test too.
- What a law cannot see, mutation testing (`bun run mutation`) finds.

## Where things live

- `tests/oracles/oracle.ts`: the helper
- `tests/oracles/*.oracle.test.ts`: laws (ID prefix per subject, e.g. SL = summarize)
