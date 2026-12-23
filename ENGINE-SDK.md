# Engine SDK v1

Import `EngineSDK`, `Adapter`, `Requests`, `Results` and `context` from `src/sdk.ts`. Register trusted TypeScript adapters during startup. `src/engines.ts` is the live registry used by clip generation, queued MP4 export and file ingest.

```ts
const remove = engines.register({
  api: 1, id: "example.first", kind: "generate", name: "First shot",
  run: ({timeline}) => ({shot: timeline.clips[0], used: []})
})
const result = await engines.execute("generate", "example.first",
  {timeline, assets: [], selected: [], prompt: "Repeat opening"})
remove()
```

IDs are unique. Requests are structured clones. Return an editable shot and asset list, a nonempty render result, or a discriminated video/audio record backed by a stored media key. Adapters receive `signal`, `progress(text)`, asynchronous `checkpoint()` and `encoding()` for the final non-interruptible step. Release external resources in `finally`. Exceptions reject the job. The SDK checks manifests, cancellation, scene ranges and media descriptors; callers retain responsibility for creative locks and committing revisions.
