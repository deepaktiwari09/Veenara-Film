// Assemble a fresh cut only after every numbered part passes the duration check.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const cwd = resolve(process.argv[2]),
  stem = process.argv[3] ?? "Ash-Crown";
if (!/^[\w-]+$/.test(stem)) throw Error("Use a simple output stem");
const run = (exe, args) =>
  execFileSync(exe, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
const json = (name) => JSON.parse(readFileSync(resolve(cwd, name), "utf8"));
const parts = json("qa.json").checks.length;
const manifest = [];
for (let i = 0; i < parts; i++) {
  const file = `${i}.mp4`;
  const [frames, rate] = run("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=nb_frames,r_frame_rate",
    "-of",
    "csv=p=0",
    file,
  ])
    .trim()
    .split(",")
    .reverse();
  if (+frames !== 150 || rate !== "30/1")
    throw Error("Unexpected part duration " + file);
  manifest.push(`file '${file}'`);
}
writeFileSync(resolve(cwd, "cut.txt"), manifest.join("\n") + "\n");
run("ffmpeg", [
  "-v",
  "error",
  "-n",
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  "cut.txt",
  "-i",
  "Master.wav",
  "-vf",
  `subtitles=${stem}.srt:force_style='FontName=Arial,Fontsize=17,Bold=1,Outline=1.4,Shadow=0,MarginV=22'`,
  "-af",
  "loudnorm=I=-17:TP=-2:LRA=11,aresample=48000",
  "-c:v",
  "libx264",
  "-crf",
  "17",
  "-preset",
  "fast",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-b:a",
  "224k",
  "-movflags",
  "+faststart",
  stem + ".mp4",
]);
const { streams } = JSON.parse(
  run("ffprobe", [
    "-v",
    "error",
    "-count_frames",
    "-show_entries",
    "stream=codec_name,width,height,r_frame_rate,nb_read_frames,channels,sample_rate,duration",
    "-of",
    "json",
    stem + ".mp4",
  ]),
);
if (
  +streams[0].nb_read_frames !== parts * 150 ||
  streams[0].r_frame_rate !== "30/1" ||
  streams[1].channels !== 2 ||
  streams.some((a) => Math.abs(+a.duration - parts * 5) > 0.025)
)
  throw Error("Master stream mismatch");
writeFileSync(resolve(cwd, "streams.json"), JSON.stringify(streams, null, 2));
console.log(streams);
