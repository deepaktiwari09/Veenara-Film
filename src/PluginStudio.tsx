import { useEffect, useState } from "react";
import { createStore, entries, del, update } from "idb-keyval";
import {
  example,
  plugin,
  generatePack,
  installPack,
  type Plugin,
} from "./plugins";
import { revise, type Clip, type Timeline, type Project } from "./model";
const store = createStore("vas-plugins", "packages");
export function PluginStudio({
  commit,
}: {
  commit: (fn: (p: Project, t: Timeline, c: Clip) => void) => boolean;
}) {
  const [all, list] = useState<Plugin[]>([]),
    [text, write] = useState(JSON.stringify(example, null, 2)),
    [prompt, describe] = useState(""),
    [message, say] = useState("");
  async function refresh() {
    list(
      (await entries<string, unknown>(store)).map(([, value]) =>
        plugin.parse(value),
      ),
    );
  }
  useEffect(() => {
    void refresh().catch((e) => say(String(e)));
  }, []);
  async function run(fn: () => Promise<void>) {
    try {
      await fn();
      await refresh();
    } catch (e) {
      say(String(e));
    }
  }
  return (
    <div className="cast-studio">
      <div>
        <label>
          Plugin JSON
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                void run(async () => {
                  if (file.size > 1048576) throw Error("Use up to 1 MiB");
                  write(await file.text());
                });
            }}
          />
        </label>
        <textarea
          aria-label="Plugin JSON"
          rows={14}
          maxLength={1048576}
          value={text}
          onChange={(e) => write(e.target.value)}
        />
        <button
          onClick={() =>
            void run(async () => {
              const a = plugin.parse(JSON.parse(text));
              await update<Plugin>(
                a.id,
                (old) => {
                  if (old && old.version >= a.version)
                    throw Error("Increase version to update");
                  return a;
                },
                store,
              );
              say("Installed " + a.name);
            })
          }
        >
          Install plugin
        </button>
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([text], { type: "application/json" }),
            );
            a.download = "plugin.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 30000);
          }}
        >
          Save JSON
        </button>
        <p role="status">{message}</p>
      </div>
      <div>
        <label>
          Generator input
          <input
            value={prompt}
            maxLength={500}
            onChange={(e) => describe(e.target.value)}
          />
        </label>
        {all.map((a) => (
          <fieldset key={a.id}>
            <legend>
              {a.name} · v{a.version}
            </legend>
            <button onClick={() => write(JSON.stringify(a, null, 2))}>
              Edit manifest
            </button>
            <button
              onClick={() =>
                void run(async () => {
                  await del(a.id, store);
                  say("Removed " + a.name);
                })
              }
            >
              Uninstall
            </button>
            {a.effects.map((e, i) => (
              <button
                key={i}
                onClick={() =>
                  commit((_, __, c) =>
                    revise(c, e.settings, a.name + " · " + e.name),
                  )
                }
              >
                Apply {e.name}
              </button>
            ))}
            {a.generators.map((g, i) => (
              <button
                key={i}
                onClick={() =>
                  commit((p, t) =>
                    t.clips.push(...generatePack(g, prompt, t, p)),
                  )
                }
              >
                Append {g.name}
              </button>
            ))}
            {!!(a.assets.length + a.templates.length) && (
              <button onClick={() => commit((p) => installPack(p, a))}>
                Add {a.assets.length} assets · {a.templates.length} templates
              </button>
            )}
          </fieldset>
        ))}
      </div>
    </div>
  );
}
