import { useState } from "react";
import { id } from "./model";
import { rankedSources, verify, type Research } from "./research";
export function ResearchStudio({
  initial,
  script,
  save,
}: {
  initial?: Research;
  script: string;
  save: (value: Research) => void;
}) {
  const [data, set] = useState<Research>(
    initial ?? { sources: [], claims: [] },
  );
  const [si, pick] = useState(0),
    [ci, select] = useState(0);
  const { sources, claims } = data,
    s = sources[si],
    c = claims[ci];
  const status = c ? verify(c, sources) : "";
  function change(patch: Partial<Research["claims"][number]>) {
    set({
      ...data,
      claims: claims.map((a, i) =>
        i === ci ? { ...a, reviewed: false, ...patch } : a,
      ),
    });
  }
  function add(text = "") {
    select(claims.length);
    set({
      ...data,
      claims: [
        ...claims,
        { text: text.slice(0, 3000), links: [], reviewed: false },
      ],
    });
  }
  const lines = script
    .split(/[\n।!?]|[.]\s/u)
    .map((v) => v.trim())
    .filter((v) => v && !claims.some((c) => c.text === v));
  return (
    <div className="cast-studio">
      <div>
        <button
          disabled={sources.length >= 200}
          onClick={() => {
            pick(sources.length);
            set({
              ...data,
              sources: [
                ...sources,
                {
                  id: id(),
                  title: "",
                  locator: "",
                  publisher: "",
                  excerpt: "",
                },
              ],
            });
          }}
        >
          New source
        </button>
        {s && (
          <>
            <label>
              Source by claim overlap
              <select
                aria-label="Source"
                value={si}
                onChange={(e) => pick(+e.target.value)}
              >
                {rankedSources(c?.text ?? "", sources).map(({ i, score }) => (
                  <option key={sources[i].id} value={i}>
                    {sources[i].title || `Source ${i + 1}`} · {score} terms
                  </option>
                ))}
              </select>
            </label>
            {(["title", "publisher", "locator", "excerpt"] as const).map(
              (k, i) => (
                <label key={k}>
                  {
                    [
                      "Title",
                      "Publisher",
                      "URL or reference and page",
                      "Source excerpt",
                    ][i]
                  }
                  <textarea
                    aria-label={k}
                    rows={i === 3 ? 7 : 1}
                    maxLength={[300, 300, 1500, 30000][i]}
                    value={s[k]}
                    onChange={(e) =>
                      set({
                        sources: sources.map((a) =>
                          a === s ? { ...s, [k]: e.target.value } : a,
                        ),
                        claims: claims.map((a) =>
                          a.links.some((l) => l.source === s.id)
                            ? { ...a, reviewed: false }
                            : a,
                        ),
                      })
                    }
                  />
                </label>
              ),
            )}
            <button
              disabled={claims.some((a) =>
                a.links.some((l) => l.source === s.id),
              )}
              onClick={() => {
                set({ ...data, sources: sources.filter((a) => a !== s) });
                pick(0);
              }}
            >
              Remove unused source
            </button>
          </>
        )}
        <p>
          Quotes are checked against the supplied excerpts. Two distinct
          publisher names and no contradictions allow creator review. Check
          independence and accuracy yourself.
        </p>
      </div>
      <div>
        <button disabled={claims.length >= 300} onClick={() => add()}>
          New claim
        </button>
        <button
          disabled={!lines.length || claims.length >= 300}
          onClick={() => add(lines[0])}
        >
          Pull next script claim
        </button>
        {c && (
          <>
            <label>
              Claims
              <select
                aria-label="Claims"
                value={ci}
                onChange={(e) => select(+e.target.value)}
              >
                {claims.map((a, i) => (
                  <option key={i} value={i}>
                    {i + 1} · {verify(a, sources)} · {a.text.slice(0, 35)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Claim
              <textarea
                aria-label="Claim"
                maxLength={3000}
                value={c.text}
                onChange={(e) => change({ text: e.target.value })}
              />
            </label>
            <button
              disabled={!s || c.links.length >= 50}
              onClick={() =>
                change({
                  links: [
                    ...c.links,
                    { source: s.id, quote: "", stance: "Supports" },
                  ],
                })
              }
            >
              Link source
            </button>
            {c.links.map((l, i) => (
              <fieldset key={i}>
                <legend>
                  {sources.find((a) => a.id === l.source)?.title ||
                    "Missing title"}
                </legend>
                <select
                  aria-label="Stance"
                  value={l.stance}
                  onChange={(e) =>
                    change({
                      links: c.links.map((a) =>
                        a === l
                          ? { ...l, stance: e.target.value as typeof l.stance }
                          : a,
                      ),
                    })
                  }
                >
                  {["Supports", "Contradicts", "Context"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                <label>
                  Exact quote
                  <textarea
                    aria-label="Quote"
                    maxLength={3000}
                    value={l.quote}
                    onChange={(e) =>
                      change({
                        links: c.links.map((a) =>
                          a === l ? { ...l, quote: e.target.value } : a,
                        ),
                      })
                    }
                  />
                </label>
                <button
                  onClick={() =>
                    change({ links: c.links.filter((a) => a !== l) })
                  }
                >
                  Unlink
                </button>
              </fieldset>
            ))}
            <p role="status">{status}</p>
            <button
              disabled={status !== "Ready for review" && !c.reviewed}
              onClick={() => change({ reviewed: !c.reviewed })}
            >
              {c.reviewed ? "Reopen claim" : "Confirm reviewed"}
            </button>
            <button
              onClick={() => {
                set({ ...data, claims: claims.filter((a) => a !== c) });
                select(0);
              }}
            >
              Remove claim
            </button>
          </>
        )}
        <button className="accent" onClick={() => save(data)}>
          Save research
        </button>
      </div>
    </div>
  );
}
