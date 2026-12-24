import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Bot,
  Monitor,
  SlidersHorizontal,
  Blocks,
  RefreshCw,
} from "lucide-react";
import { runAgent } from "./agent";
import { defaultsForSettings } from "./storage";
import { HardwarePanel } from "./HardwarePanel";
import { AudioConnection } from "./AudioAgent";
import { engines } from "./engines";
import { id } from "./model";
type Prefs = typeof defaultsForSettings;
const sections = [
  ["Video Agent", Bot],
  ["General", SlidersHorizontal],
  ["Performance", Monitor],
  ["Integrations", Blocks],
] as const;
function Models({
  prefs,
  change,
}: {
  prefs: Prefs;
  change: (value: string) => void;
}) {
  const [models, set] = useState<Record<string, string[]>>({}),
    [loading, load] = useState(false),
    [error, say] = useState(""),
    [revision, refresh] = useState(0);
  const [model, variant = ""] = prefs.model.split("#");
  useEffect(() => {
    let active = true;
    set({});
    say("");
    load(false);
    if (!prefs.program.trim() || (prefs.program !== "opencode" && !revision))
      return;
    load(true);
    invoke<Record<string, string[]>>("opencode_models", {
      program: prefs.program,
    })
      .then((data) => {
        if (active) set(data);
      })
      .catch((e) => {
        if (active) say(String(e));
      })
      .finally(() => {
        if (active) load(false);
      });
    return () => {
      active = false;
    };
  }, [prefs.program, revision]);
  const variants = models[model] ?? [];
  const missing =
    model &&
    !loading &&
    Object.keys(models).length > 0 &&
    !Object.hasOwn(models, model);
  return (
    <>
      <div className="settings-pair">
        <label htmlFor="oc-model">
          Model
          <select
            id="oc-model"
            value={model}
            onChange={(e) => change(e.target.value)}
          >
            <option value="">OpenCode default</option>
            {model && !Object.hasOwn(models, model) && (
              <option value={model}>
                {model}
                {missing ? " (unavailable)" : ""}
              </option>
            )}
            {Object.keys(models).map((key) => (
              <option key={key}>{key}</option>
            ))}
          </select>
        </label>
        <label htmlFor="oc-variant">
          Variant
          <select
            id="oc-variant"
            value={variant}
            disabled={!model || (!variants.length && !variant)}
            onChange={(e) =>
              change(model + (e.target.value ? "#" + e.target.value : ""))
            }
          >
            <option value="">Model default</option>
            {variant && !variants.includes(variant) && (
              <option value={variant}>{variant} (saved)</option>
            )}
            {variants.map((v) => (
              <option value={v} key={v}>
                {v === "xhigh" ? "Extra high" : v[0].toUpperCase() + v.slice(1)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="model-refresh">
        <button
          disabled={loading || !prefs.program.trim()}
          onClick={() => refresh((v) => v + 1)}
        >
          <RefreshCw />
          Refresh models
        </button>
        <span role="status">
          {loading
            ? "Reading OpenCode models…"
            : error ||
              (missing
                ? "Saved model unavailable. Choose another model."
                : !Object.keys(models).length
                  ? "Refresh to load models from this executable."
                  : !model
                    ? "Choose a model to see its reasoning variants."
                    : !variants.length
                      ? "No variants reported for this model."
                      : `${Object.keys(models).length} models · ${variants.length} variants for this model`)}
        </span>
      </div>
    </>
  );
}
export function SettingsPage({
  prefs,
  settings,
  reset,
}: {
  prefs: Prefs;
  settings: (next: Prefs) => void;
  reset: () => void;
}) {
  const [page, go] = useState(0),
    [status, say] = useState(""),
    [busy, lock] = useState(false);
  function update(k: keyof Prefs, v: string) {
    say("");
    settings({ ...prefs, [k]: v });
  }
  function choice(k: keyof Prefs, label: string, values: string[]) {
    return (
      <label htmlFor={"setting-" + k}>
        {label}
        <select
          id={"setting-" + k}
          value={prefs[k]}
          onChange={(e) => update(k, e.target.value)}
        >
          {values.map((value) => (
            <option key={value} value={value}>
              {value === "opencode" ? "OpenCode" : value}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function text(k: "program" | "python" | "model", label: string) {
    return (
      <label htmlFor={"setting-" + k}>
        {label}
        <input
          spellCheck={false}
          id={"setting-" + k}
          value={prefs[k]}
          onChange={(e) => update(k, e.target.value)}
        />
      </label>
    );
  }
  async function test() {
    lock(true);
    say("Checking CLI…");
    try {
      const v = await runAgent(prefs, "", id(), () => {});
      say(
        v.trim()
          ? `Connected · ${v.trim()}`
          : "No version returned. Check the executable path.",
      );
    } catch (e) {
      say(String(e));
    } finally {
      lock(false);
    }
  }
  return (
    <div className="settings-layout">
      <div
        className="settings-menu"
        role="navigation"
        aria-label="Settings sections"
      >
        {sections.map(([name, Icon], i) => (
          <button
            key={name}
            aria-current={i === page ? "page" : undefined}
            onClick={() => {
              go(i);
              say("");
            }}
          >
            <Icon />
            {name}
          </button>
        ))}
        <small>Changes save automatically on this device.</small>
      </div>
      <div className="settings-content">
        <h2>{sections[page][0]}</h2>
        {page === 0 && (
          <>
            <p>Choose how Video Agent works and which local CLI it uses.</p>
            <fieldset disabled={busy}>
              <legend>Provider and model</legend>
              <div className="settings-pair">
                {choice("adapter", "Provider", [
                  "opencode",
                  "codex",
                  "claude",
                  "gemini",
                  "stdin",
                ])}
                {choice("mode", "Working mode", [
                  "Manual",
                  "Assisted",
                  "Autonomous",
                ])}
              </div>
              {prefs.adapter === "opencode" ? (
                <Models
                  key={prefs.program}
                  prefs={prefs}
                  change={(value) => update("model", value)}
                />
              ) : (
                text("model", "Model (optional)")
              )}
            </fieldset>
            <fieldset disabled={busy}>
              <legend>Connection</legend>
              {text("program", "CLI executable")}
              <p>
                Use a command on PATH or the full executable path. Sign in
                through your terminal. Testing reads the version without sending
                a prompt.
              </p>
              <button
                className="accent"
                disabled={!prefs.program.trim()}
                onClick={() => void test()}
              >
                Test CLI version
              </button>
            </fieldset>
          </>
        )}
        {page === 1 && (
          <>
            <fieldset>
              <legend>Workspace</legend>
              <label htmlFor="creator-name">
                Display name
                <input
                  id="creator-name"
                  maxLength={40}
                  defaultValue={
                    localStorage.getItem("studio.creatorName") ?? ""
                  }
                  onChange={(e) =>
                    localStorage.setItem("studio.creatorName", e.target.value)
                  }
                />
              </label>
              {choice("resume", "Resume timeline", ["On", "Off"])}
              {choice("muted", "Start muted", ["On", "Off"])}
              {choice("retention", "Autosaves kept", [
                "25",
                "100",
                "250",
                "500",
              ])}
              <p>
                Named versions are kept separately. Playback defaults apply when
                you reopen a project.
              </p>
            </fieldset>
            <button
              onClick={() => {
                reset();
                say("Agent, playback and renderer settings reset.");
              }}
            >
              Reset settings
            </button>
          </>
        )}
        {page === 2 && (
          <>
            {choice("renderer", "Preview renderer", [
              "Skia Auto",
              "Skia CPU",
              "Canvas",
            ])}
            <HardwarePanel
              activate={(renderer) => settings({ ...prefs, renderer })}
            />
          </>
        )}
        {page === 3 && (
          <>
            <AudioConnection />
            {text("python", "Python executable for Render Lab")}
            <fieldset>
              <legend>MCP Platform</legend>
              <p>
                Prepare live access for a trusted local client using Node 22+.
                Connected agents can read and edit open projects, operate Studio
                controls, start AI jobs and export video. Keep Studio open.
              </p>
              <button
                onClick={async (e) => {
                  const target = e.currentTarget
                    .nextElementSibling as HTMLTextAreaElement;
                  try {
                    target.value = await invoke<string>("mcp_config");
                    say(
                      "Ready. Update the video-agent entry in your MCP client and restart the server.",
                    );
                    target.select();
                  } catch (e) {
                    say(String(e));
                  }
                }}
              >
                Prepare MCP server
              </button>
              <textarea aria-label="MCP configuration" readOnly rows={5} />
            </fieldset>
            <fieldset>
              <legend>Engine SDK · API 1</legend>
              {engines.list().map((a) => (
                <p key={a.id}>
                  {a.kind} · {a.id} · {a.name}
                </p>
              ))}
            </fieldset>
          </>
        )}
        <p role="status">{status}</p>
      </div>
    </div>
  );
}
