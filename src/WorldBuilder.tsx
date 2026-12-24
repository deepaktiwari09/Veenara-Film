import { useState } from "react";
import { ShotPreview } from "./ShotPreview";
import {
  worldSchema,
  worldNode,
  type WorldNode,
  type Scene,
} from "./engine/scene";
import { worldAt } from "./engine/physics";
import { id } from "./model";
import { spaceSchema, type Space } from "./engine/space";
import { reframe } from "./spaceQA";

export function WorldBuilder({
  scene,
  frame,
  apply,
  dimensions,
}: {
  scene: Scene;
  frame: number;
  apply: (nodes: WorldNode[], space?: Space) => void;
  dimensions: readonly [number, number];
}) {
  const [nodes, set] = useState(scene.world ?? []),
    [selected, select] = useState(nodes[0]?.id ?? ""),
    [at, seek] = useState(frame),
    [error, report] = useState("");
  const node = nodes.find((n) => n.id === selected);
  const [space, stage] = useState(scene.space);
  const [source, write] = useState(JSON.stringify(scene.space, null, 2) ?? "");
  function setStage(value?: Space) {
    stage(value);
    write(JSON.stringify(value, null, 2) ?? "");
    report("");
  }
  const resolved = worldAt({ ...scene, world: nodes }, at),
    position = resolved.find((n) => n.id === selected);
  function update(patch: Partial<WorldNode>) {
    const result = worldSchema.safeParse(
      nodes.map((n) => (n === node ? { ...n, ...patch } : n)),
    );
    if (!result.success) {
      report(result.error.issues[0].message);
      return;
    }
    report("");
    set(result.data);
  }
  function add(group: boolean) {
    const n: WorldNode = {
      id: id(),
      parent: node?.kind === "Group" ? node.id : null,
      name: `${group ? "Group" : "Object"} ${nodes.length + 1}`,
      kind: group ? "Group" : "Tree",
      x: group ? 0 : -150,
      y: group ? 0 : 100,
      depth: 0,
      angle: 0,
      scale: 1,
      color: "#47988a",
      hidden: false,
    };
    const result = worldSchema.safeParse([...nodes, n]);
    if (!result.success) {
      report(result.error.issues[0].message);
      return;
    }
    set(result.data);
    select(n.id);
    report("");
  }
  return (
    <div className="cast-studio">
      <div>
        <ShotPreview
          scene={{ ...scene, world: nodes, space }}
          aspect={dimensions[0] / dimensions[1]}
          at={at}
          seek={seek}
        />
        {space ? (
          <p>
            XYZ stage ·{" "}
            {space.groups.reduce((n, g) => n + g.rows * g.columns, 0)}{" "}
            performers · {space.camera.length} camera keys. X right, Y up, Z
            forward. Metres, seconds and 30 fps.
          </p>
        ) : (
          <>
            <p>
              Depth 0 and below sits behind the actor. Positive depth is
              foreground. Coordinates are relative to the parent.
            </p>
            {position && (
              <small>
                World X {position.x.toFixed(1)} · Y {position.y.toFixed(1)} ·
                Depth {position.depth}
              </small>
            )}
          </>
        )}
      </div>
      <div>
        {space ? (
          <fieldset>
            <legend>XYZ stage</legend>
            <label htmlFor="space-data">
              Formations, objects, trajectories and camera
            </label>
            <textarea
              id="space-data"
              rows={15}
              style={{ width: "100%", fontFamily: "monospace" }}
              value={source}
              onChange={(e) => write(e.target.value)}
            />
            <button
              type="button"
              onClick={() => {
                try {
                  const result = spaceSchema.safeParse(JSON.parse(source));
                  if (!result.success) {
                    const e = result.error.issues[0];
                    report(`${e.path.join(".")}: ${e.message}`);
                    return;
                  }
                  setStage(result.data);
                } catch (e) {
                  report(String(e));
                }
              }}
            >
              Preview changes
            </button>
            <button
              type="button"
              disabled={source !== JSON.stringify(space, null, 2)}
              onClick={() => {
                const result = reframe(
                  space,
                  scene.frames,
                  dimensions[0],
                  dimensions[1],
                );
                setStage(result.space);
                report(result.message);
              }}
            >
              Review and reframe impacts
            </button>
            <button type="button" onClick={() => setStage(undefined)}>
              Return to layered stage
            </button>
          </fieldset>
        ) : (
          <>
            <button
              type="button"
              onClick={() =>
                setStage({
                  camera: [
                    { frame: 0, eye: [0, 2, -6], look: [0, 1, 0], fov: 50 },
                  ],
                  groups: [],
                  props: [],
                  shots: [],
                  gravity: 9.81,
                  wind: [1, 0, 0],
                  moon: [0, 1, 3],
                  sky: "#111839",
                  ground: "#494150",
                  fog: "#85899c",
                })
              }
            >
              Create XYZ stage
            </button>
            <button disabled={nodes.length >= 64} onClick={() => add(true)}>
              Add group
            </button>
            <button disabled={nodes.length >= 64} onClick={() => add(false)}>
              Add object
            </button>
            {node && (
              <>
                <label>
                  Layer
                  <select
                    aria-label="Layer"
                    value={selected}
                    onChange={(e) => {
                      report("");
                      select(e.target.value);
                    }}
                  >
                    {resolved.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.depth} · {n.name} {n.hidden ? "(hidden)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Name
                  <input
                    value={node.name}
                    maxLength={80}
                    onChange={(e) => update({ name: e.target.value })}
                  />
                </label>
                <label>
                  Object
                  <select
                    aria-label="Object"
                    value={node.kind}
                    onChange={(e) =>
                      update({
                        kind: worldNode.shape.kind.parse(e.target.value),
                      })
                    }
                  >
                    {worldNode.shape.kind.options
                      .filter(
                        (v) => v !== "None" && (v !== "Artwork" || node.art),
                      )
                      .map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                  </select>
                </label>
                {node.kind === "Artwork" && node.art && (
                  <details key={node.id}>
                    <summary>Edit {node.art.length} vector shapes</summary>
                    <textarea
                      aria-label="Vector shapes"
                      rows={6}
                      defaultValue={JSON.stringify(node.art, null, 1)}
                      onBlur={(e) => {
                        try {
                          update({ art: JSON.parse(e.target.value) });
                        } catch {
                          report(
                            "Invalid vector JSON. Correct the shapes to apply.",
                          );
                        }
                      }}
                    />
                  </details>
                )}
                <label>
                  Parent
                  <select
                    aria-label="Parent"
                    value={node.parent ?? ""}
                    onChange={(e) => update({ parent: e.target.value || null })}
                  >
                    <option value="">World</option>
                    {nodes
                      .filter((n) => n !== node)
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name}
                        </option>
                      ))}
                  </select>
                </label>
                {node.kind !== "Group" && (
                  <label>
                    Condition
                    <select
                      aria-label="Condition"
                      value={node.condition ?? "Intact"}
                      onChange={(e) =>
                        update({
                          condition: worldNode.shape.condition.parse(
                            e.target.value,
                          ),
                        })
                      }
                    >
                      {worldNode.shape.condition.unwrap().options.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                )}
                {node.kind !== "Group" && node.kind !== "None" && (
                  <fieldset>
                    <legend>Surface and collisions</legend>
                    <label htmlFor="world-surface">Material</label>
                    <select
                      id="world-surface"
                      value={node.surface ?? ""}
                      onChange={(e) =>
                        update({
                          surface: worldNode.shape.surface.parse(
                            e.target.value || undefined,
                          ),
                        })
                      }
                    >
                      <option value="">Original paint</option>
                      {worldNode.shape.surface.unwrap().options.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                    <label htmlFor="world-radius">
                      Collision radius · {node.collisionRadius || "Off"}
                    </label>
                    <input
                      id="world-radius"
                      type="range"
                      min={0}
                      max={240}
                      value={node.collisionRadius ?? 0}
                      onChange={(e) =>
                        update({ collisionRadius: +e.target.value })
                      }
                    />
                    {!node.parent && !!node.collisionRadius && (
                      <>
                        <label>
                          <input
                            type="checkbox"
                            checked={!!node.velocity}
                            onChange={(e) =>
                              update({
                                velocity: e.target.checked
                                  ? { x: 0, y: 0, mass: 1 }
                                  : undefined,
                              })
                            }
                          />{" "}
                          Simulate gravity and impacts instead of drift
                        </label>
                        {node.velocity &&
                          (["x", "y", "mass"] as const).map((k) => (
                            <label key={k}>
                              {k === "mass" ? "Mass" : "Velocity " + k} ·{" "}
                              {node.velocity![k].toFixed(1)}
                              <input
                                type="range"
                                min={k === "mass" ? 0.1 : -2400}
                                max={k === "mass" ? 100 : 2400}
                                step={k === "mass" ? 0.1 : 1}
                                value={node.velocity![k]}
                                onChange={(e) =>
                                  update({
                                    velocity: {
                                      ...node.velocity!,
                                      [k]: +e.target.value,
                                    },
                                  })
                                }
                              />
                            </label>
                          ))}
                      </>
                    )}
                  </fieldset>
                )}
                {(["x", "y", "depth", "angle", "scale"] as const).map((k) => {
                  const spec = worldNode.shape[k];
                  return (
                    <label key={k}>
                      {k} · {node[k]}
                      <input
                        aria-label={k}
                        type="range"
                        min={spec.minValue!}
                        max={spec.maxValue!}
                        step={k === "scale" ? 0.05 : 1}
                        value={node[k]}
                        onChange={(e) => update({ [k]: +e.target.value })}
                      />
                    </label>
                  );
                })}
                {(["driftX", "driftY", "spin"] as const).map((k) => {
                  const spec = worldNode.shape[k].unwrap();
                  return (
                    <label key={k}>
                      {k} · {node[k] ?? 0}
                      <input
                        type="range"
                        min={spec.minValue!}
                        max={spec.maxValue!}
                        value={node[k] ?? 0}
                        onChange={(e) => update({ [k]: +e.target.value })}
                      />
                    </label>
                  );
                })}
                {node.kind !== "Artwork" && (
                  <label>
                    Color
                    <input
                      type="color"
                      value={node.color}
                      onChange={(e) => update({ color: e.target.value })}
                    />
                  </label>
                )}
                <label>
                  Hidden
                  <input
                    type="checkbox"
                    checked={node.hidden}
                    onChange={(e) => update({ hidden: e.target.checked })}
                  />
                </label>
                <button
                  title="Reparent children before removing a parent"
                  disabled={nodes.some((n) => n.parent === selected)}
                  onClick={() => {
                    const rest = nodes.filter((n) => n !== node);
                    set(rest);
                    select(rest[0]?.id ?? "");
                    report("");
                  }}
                >
                  Remove layer
                </button>
              </>
            )}
          </>
        )}
        <button
          disabled={!!space && source !== JSON.stringify(space, null, 2)}
          className="accent"
          onClick={() => apply(nodes, space)}
        >
          Apply world
        </button>
        <small role="status">{error}</small>
      </div>
    </div>
  );
}
