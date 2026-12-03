/**
 * When ffmpeg rejects its input it stops reading stdin, and the write fails
 * with EPIPE. That error used to win the race, so users saw only
 * "ffmpeg stdin write failed: EPIPE: broken pipe" (seen on a 4 h 48 min
 * recording whose stored file was Plaud's raw upload). The error must carry
 * ffmpeg's exit code and stderr.
 */

import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { runFfmpeg } from "@/lib/transcription/ffmpeg";

const hasFfmpeg =
    spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;

// Large enough that ffmpeg exits before it reads everything, so the
// stdin write fails with EPIPE.
function rawUpload(bytes: number): Buffer {
    const out = Buffer.alloc(bytes);
    let x = 0x7beb7d48;
    for (let i = 0; i < bytes; i++) {
        x = (x * 1103515245 + 12345) >>> 0;
        out[i] = x >>> 24;
    }
    out[0] = 0xb8;
    out[1] = 0x7b;
    return out;
}

const NULL_OUTPUT = [
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    "pipe:0",
    "-f",
    "null",
    "-",
];

describe.skipIf(!hasFfmpeg)("runFfmpeg on input ffmpeg rejects", () => {
    it("reports ffmpeg's exit code and stderr, not only EPIPE", async () => {
        const error = await runFfmpeg(rawUpload(8 * 1024 * 1024), NULL_OUTPUT)
            .then(() => undefined)
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(Error);
        const message = (error as Error).message;
        expect(message).toMatch(/^ffmpeg exited with code \d+: /);
        expect(message).toMatch(/Invalid data found when processing input/);
    });

    it("still resolves with the output for valid input", async () => {
        const wav = Buffer.alloc(44 + 16000 * 2);
        wav.write("RIFF", 0, "ascii");
        wav.writeUInt32LE(36 + 16000 * 2, 4);
        wav.write("WAVE", 8, "ascii");
        wav.write("fmt ", 12, "ascii");
        wav.writeUInt32LE(16, 16);
        wav.writeUInt16LE(1, 20);
        wav.writeUInt16LE(1, 22);
        wav.writeUInt32LE(16000, 24);
        wav.writeUInt32LE(32000, 28);
        wav.writeUInt16LE(2, 32);
        wav.writeUInt16LE(16, 34);
        wav.write("data", 36, "ascii");
        wav.writeUInt32LE(16000 * 2, 40);

        const out = await runFfmpeg(wav, [
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            "pipe:0",
            "-f",
            "s16le",
            "pipe:1",
        ]);
        expect(out.length).toBe(16000 * 2);
    });
});
