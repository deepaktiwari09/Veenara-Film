import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { copyFile, mkdir } from "node:fs/promises";
import { join, resolve, delimiter } from "node:path";

if (process.platform === "win32") {
  const bin =
    process.env.STUDIO_FFMPEG_BIN ||
    process.env.PATH.split(delimiter).find((dir) =>
      existsSync(join(dir, "ffmpeg.exe")),
    );
  if (!bin)
    throw Error("Install Gyan FFmpeg 9.1 full or set STUDIO_FFMPEG_BIN");
  const dest = resolve("gen/windows-media");
  await mkdir(dest, { recursive: true });
  for (const [file, expected] of Object.entries({
    "ffmpeg.exe":
      "3ab4a9c404504ebff6662d6a48661db952f88ee7fb7d5949a711cad7a763b2cf",
    "ffprobe.exe":
      "ff181a5b52664aae7a9f673c3a718440706b33511e8a3e38064ff4f21f1a7bed",
  })) {
    const target = join(dest, file);
    await copyFile(join(bin, file), target);
    const hash = createHash("sha256");
    for await (const data of createReadStream(target)) hash.update(data);
    if (hash.digest("hex") !== expected)
      throw Error(`Unexpected ${file}; expected Gyan FFmpeg 9.1 full`);
  }
  for (const file of ["LICENSE", "README.txt"])
    await copyFile(join(bin, "..", file), join(dest, file));
}
