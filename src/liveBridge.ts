import { useEffect, useLayoutEffect, useRef } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { parseCall, targetOf, type LiveCall } from "./liveTools";

type Handler = (call: LiveCall, scene?: unknown) => Promise<unknown>;
export function useLiveBridge(handler: Handler) {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!isTauri()) return;
    let closed = false;
    const label = getCurrentWindow().label;
    async function receive() {
      while (!closed) {
        const message = await invoke<[string, string] | null>("mcp_next").catch(
          async (error) => {
            if (!closed) console.error("Studio MCP receive", error);
            await new Promise((resolve) => setTimeout(resolve, 2000));
            return null;
          },
        );
        if (!message) continue;
        const [key, raw] = message;
        let response: string;
        try {
          const request = JSON.parse(raw);
          if (
            closed ||
            !Number.isFinite(request.expires) ||
            request.expires < Date.now()
          )
            throw Error("Expired Studio command");
          const call = parseCall(request.name, request.args);
          if (targetOf(call) !== label) throw Error("Incorrect window");
          const data = await latest.current(call, request.scene);
          response = JSON.stringify({ data: data ?? { ok: true } });
          if (response.length > 34 * 1024 * 1024)
            throw Error("Response exceeds 34 MiB");
        } catch (e) {
          response = JSON.stringify({ error: String(e).slice(0, 1800) });
        }
        await invoke("mcp_reply", { key, response }).catch((error) =>
          console.error("Studio MCP reply", error),
        );
      }
    }
    void receive().catch((e) => {
      if (!closed) console.error("Studio MCP", e);
    });
    return () => {
      closed = true;
    };
  }, []);
}

// A handle refers to the current element and label, not a client-supplied selector.
const controls = new Map<string, { el: HTMLElement; label: string }>();
function labelOf(el: HTMLElement) {
  return (
    el.getAttribute("aria-label") ||
    el.title ||
    el.closest("label")?.firstChild?.textContent ||
    el.getAttribute("placeholder") ||
    el.getAttribute("name") ||
    el.innerText ||
    el.tagName
  )
    .trim()
    .slice(0, 160);
}
function visible(el: HTMLElement) {
  return (
    !!el.getClientRects().length &&
    !el.closest("[inert],[hidden],.settings-page,[data-human-only]") &&
    getComputedStyle(el).visibility !== "hidden"
  );
}
export function uiCommand(call: LiveCall) {
  const root =
    document.querySelector<HTMLElement>("dialog[open]") ?? document.body;
  if (
    root.matches(".settings-page,[data-human-only]") ||
    root.querySelector("[data-human-only]")
  )
    throw Error("Complete this dialog locally in Studio.");
  if (call.name === "ui_inspect") {
    controls.clear();
    const items = Array.from(
      root.querySelectorAll<HTMLElement>(
        "button,summary,input,textarea,select,canvas",
      ),
    )
      .filter(visible)
      .filter(
        (el) =>
          !el.matches(
            "input[type=password],input[type=file],input[type=hidden]",
          ),
      );
    const prefix = crypto.randomUUID().slice(0, 8);
    return {
      text: root.innerText.slice(0, 16000),
      controls: items.map((el, i) => {
        const id = prefix + "-" + i,
          label = labelOf(el);
        controls.set(id, { el, label });
        return {
          id,
          label,
          tag: el.tagName.toLowerCase(),
          disabled: el.matches(":disabled"),
          selected:
            el.getAttribute("aria-selected") ?? el.getAttribute("aria-pressed"),
          type: el.getAttribute("type"),
          value:
            el instanceof HTMLInputElement && el.type === "checkbox"
              ? el.checked
              : el instanceof HTMLInputElement ||
                  el instanceof HTMLSelectElement ||
                  el instanceof HTMLTextAreaElement
                ? el.value.slice(0, 3000)
                : undefined,
          options:
            el instanceof HTMLSelectElement
              ? Array.from(el.options, (o) => ({
                  value: o.value,
                  label: o.label,
                }))
              : undefined,
        };
      }),
    };
  }
  if (call.name !== "ui_action" && call.name !== "capture_canvas")
    throw Error("Not a UI command");
  const entry = controls.get(call.args.id),
    el = entry?.el;
  if (
    !el ||
    !root.contains(el) ||
    !visible(el) ||
    entry.label !== labelOf(el) ||
    el.matches(":disabled")
  )
    throw Error("Control unavailable. Refresh ui_inspect.");
  if (call.name === "capture_canvas") {
    if (!(el instanceof HTMLCanvasElement)) throw Error("Choose a canvas.");
    return { png: el.toDataURL("image/png").split(",")[1] };
  }
  controls.clear();
  if (call.args.action === "focus") {
    el.focus();
    return { focused: document.activeElement === el };
  }
  if (
    el.matches("input[type=file],input[type=password],[readonly]") ||
    /approve|accept storyboard|apply proposal|apply changes|confirm character|save character|provider|settings|prepare mcp/i.test(
      entry.label,
    )
  )
    throw Error("This control requires local interaction.");
  if (call.args.action === "click") {
    el.click();
    return { clicked: entry.label };
  }
  const value = call.args.value;
  if (el instanceof HTMLInputElement && el.type === "checkbox") {
    if (typeof value !== "boolean") throw Error("Use a boolean value");
    if (el.checked !== value) el.click();
  } else {
    if (
      !(
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      ) ||
      typeof value !== "string"
    )
      throw Error("Expected a field and string value");
    if (
      el instanceof HTMLSelectElement &&
      !Array.from(el.options).some((o) => o.value === value && !o.disabled)
    )
      throw Error("Unknown option");
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(el),
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? "change" : "input", {
        bubbles: true,
      }),
    );
    el.blur();
  }
  return { updated: entry.label };
}
