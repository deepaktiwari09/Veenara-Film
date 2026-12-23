import { environmentDefaults, environmentIdea } from "./engine/environment";
import type { Group, Scene } from "./model";
export type StudioSpec = {
  name: string;
  group: Group;
  defaults: Partial<Scene>;
  example?: string;
  describe?: (idea: string) => Partial<Scene>;
  hint: string;
};
export const studios: StudioSpec[] = [
  {
    name: "Motion Refinement",
    group: "Performance",
    defaults: {
      curve: "Original",
      anticipation: 0,
      followThrough: 0,
      secondary: 0,
      motionBlur: 0,
    },
    hint: "Shape body travel and custom keys. Anticipation pulls back before the move. Follow-through overshoots, then settles. Secondary motion delays the head and wrist. Blur blends recent source samples.",
  },
  {
    name: "Transition Studio",
    group: "Camera",
    defaults: {
      transition: "Cut",
      bridgeFrames: 12,
      bridgeColor: "#17182d",
      bridgeCurve: "Smooth",
      bridgeEdge: "Left",
    },
    hint: "Outgoing transition into the next generated shot. Scrub across the cut. Match aligns subjects; iris opens around the prop. Duration is in frames and capped to the available shot.",
  },
  {
    name: "Cinematic Director",
    group: "Camera",
    defaults: {
      direction: "Manual",
      lookRoom: 0.65,
      headRoom: 0.13,
      framingMargin: 0.12,
      focusStyle: "Natural",
    },
    hint: "Auto selects a shot from action, attention and dialogue. Directed shots override manual framing and motion until you return to Manual. Insert falls back to Reaction without a visible prop.",
  },
  {
    name: "Camera Motion",
    group: "Camera",
    defaults: {
      cameraMove: "Off",
      moveAmount: 1,
      moveEase: "Smooth",
      controlX: 80,
      controlY: -120,
      endX: 160,
      endY: 0,
      endZoom: 1,
      endRoll: 0,
    },
    hint: "Move amount controls strength and direction. Custom draws a curved path from Camera Studio through a control handle to an endpoint. Zoom and roll endpoints are relative.",
  },
  {
    name: "Camera Studio",
    group: "Camera",
    defaults: {
      framing: "Manual",
      cameraX: 0,
      cameraY: 0,
      focalLength: 50,
      roll: 0,
      focusPlane: "Actor",
      defocus: 0,
    },
    hint: "Manual centers on the stage. Portrait and Detail follow the face. Object follows the prop. X/Y fine-tune framing; 50 mm is neutral. Raise defocus to soften other planes.",
  },
  {
    name: "Material Studio",
    group: "Prop",
    defaults: {
      finish: "Glow",
      glow: "#6cfbe1",
      roughness: 0.3,
      translucency: 0.45,
      textureDensity: 5,
      fillLevel: 0.65,
      viscosity: 0.3,
      physicalMaterial: false,
    },
    hint: "Use an orb or flask for liquid fill. Glass uses translucency. Roughness softens highlights. Physical material adjusts bounce and floor friction in simulations.",
  },
  {
    name: "Lighting Studio",
    group: "Lighting",
    defaults: {
      lightRig: "Classic",
      dayPhase: "Original",
      keyColor: "#ffe3b8",
      keyPower: 0.8,
      keyX: -180,
      keyY: -160,
      shadowStrength: 0.7,
      reflection: 0.26,
      bloom: 0.6,
    },
    hint: "Studio uses X/Y. Sweep moves across the shot. Sun follows time of day. Prop tracks the animated object. Use Classic for the original shading.",
  },
  {
    name: "Effects Studio",
    group: "Environment",
    defaults: {
      effect: "None",
      emitter: "World",
      effectFrame: 0,
      effectLength: 60,
      effectX: 0,
      effectY: 0,
      effectScale: 1,
      particles: 38,
      seed: 1,
      behindActor: false,
    },
    hint: "Set the start and duration in source frames. Attach to the wrist, prop or world. Change the seed for another repeatable pattern.",
  },
  {
    name: "Living Environments",
    group: "Environment",
    defaults: {
      weather: "Clear",
      intensity: 0.65,
      wind: 0,
      activity: "None",
      machinery: "None",
      machineX: -150,
      activitySpeed: 1,
    },
    hint: "Weather and activity sit outside room windows. Wind moves trees and loose clothing. Speed controls background activity and machinery.",
  },
  {
    name: "Physics Studio",
    group: "Prop",
    defaults: {
      simulation: "Off",
      releaseFrame: 0,
      gravity: 960,
      throwX: -160,
      throwY: -220,
      restitution: 0.65,
      friction: 0.18,
      massRatio: 1,
      obstacleX: -105,
    },
    hint: "Turn interactions off and choose a prop. Release from its attachment with a launch velocity in units/s. Negative Y throws upward. Collision adds a second orb on the floor.",
  },
  {
    name: "Interaction Studio",
    group: "Performance",
    defaults: {
      interaction: "Off",
      cue: 0,
      duration: 24,
      separation: 260,
      partnerCoat: "#ad4256",
      partnerHair: "#543628",
      targetProp: "Orb",
      targetColor: "#f5b767",
    },
    hint: "Choose a primary prop in Prop Studio for Pass, Catch or Strike. Cue starts the action. Duration counts source frames to contact. Strike hits a second prop.",
  },
  {
    name: "Prop Studio",
    group: "Prop",
    defaults: {
      prop: "Orb",
      finish: "Glow",
      attachment: "Right hand",
      actuation: "Manual",
      hingeFrame: 0,
      opening: 0,
      partColor: "#fff0cf",
      glow: "#6cfbe1",
    },
    hint: "Choose a chest, fan, lantern or flask for moving parts. Set Manual to adjust opening, or cue an action at a source frame.",
    example: "A wooden chest opening on the ground",
    describe: (idea) => ({
      prop: /chest|box/i.test(idea)
        ? "Chest"
        : /lamp|lantern/i.test(idea)
          ? "Lantern"
          : /fan/i.test(idea)
            ? "Fan"
            : /crystal/i.test(idea)
              ? "Crystal"
              : /bottle|flask/i.test(idea)
                ? "Flask"
                : "Orb",
      finish: /wood/i.test(idea)
        ? "Wood"
        : /glass/i.test(idea)
          ? "Glass"
          : /metal|iron/i.test(idea)
            ? "Metal"
            : "Glow",
      attachment: /ground|floor/i.test(idea)
        ? "World"
        : /left/i.test(idea)
          ? "Left hand"
          : "Right hand",
      actuation: /open/i.test(idea)
        ? "Open"
        : /clos/i.test(idea)
          ? "Close"
          : /loop/i.test(idea)
            ? "Loop"
            : "Manual",
    }),
  },
  {
    name: "Environment Studio",
    group: "Environment",
    defaults: { ...environmentDefaults, sky: "#28306b" },
    example:
      "A warm study with a wide window overlooking a lake and village at sunset",
    describe: environmentIdea,
    hint: "Choose a landscape other than Classic for building and terrain controls. Room walls frame the view.",
  },
];
export const customFields = new Set(
  studios.flatMap((s) =>
    Object.keys(s.defaults).filter((k) => !["sky", "prop", "glow"].includes(k)),
  ),
);
