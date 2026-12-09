// src/job/result.ts: a cut result counts the bytes it left out from where its shown characters end in the raw bytes.
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { RESULT_SHOWN, resultView } from "../../src/job/result.ts";

const ID = "2026-12-09-demo-1a2b3c4d";

/**
 * Sequences of UTF-8, each put across the last shown character of a cut result: valid letters, and invalid sequences
 * that Node decodes into one U+FFFD per maximal invalid part, so one character can come from 1 to 3 bytes.
 */
const SEQUENCES = {
	"a euro sign": [0xe2, 0x82, 0xac],
	"a real replacement character": [0xef, 0xbf, 0xbd],
	"an emoji": [0xf0, 0x9f, 0x98, 0x80],
	"a 3-byte letter cut after 2 bytes": [0xe2, 0x82, 0x41],
	"a 4-byte letter cut after 3 bytes": [0xf0, 0x9f, 0x98, 0x41],
	"an encoded surrogate": [0xed, 0xa0, 0x80],
	"an overlong slash": [0xc0, 0xaf],
	"a lone continuation byte": [0x80, 0x41],
	"a byte UTF-8 never uses": [0xff, 0x41],
};

// R-190 (R-051 OP 6): the count re-encoded the shown text, so each U+FFFD counted 3 bytes whatever it came from.
test("a cut result's bytes left end where Node's decoding of the shown characters ends, for valid and invalid sequences", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "limen-result-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const shown: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const [name, sequence] of Object.entries(SEQUENCES)) {
		const bytes = Buffer.concat([
			Buffer.from("a".repeat(RESULT_SHOWN - 1)),
			Buffer.from(sequence),
			Buffer.from("b".repeat(20)),
		]);
		await writeFile(join(dir, "result"), bytes);
		const lines = resultView(ID, dir).split("\n");
		const left = Number(/^\[cut here: ([\d,]+) more bytes;/.exec(lines[2] ?? "")?.[1]?.replaceAll(",", ""));
		const at = bytes.length - left;
		// Decoded apart at a boundary of characters, the first part is the shown text and the second the rest of the whole.
		const head = bytes.subarray(0, at).toString("utf8");
		shown[name] = {
			shown: Array.from(lines[1] ?? "").length,
			head: head === lines[1],
			rest: bytes.subarray(at).toString("utf8"),
		};
		const rest = Array.from(bytes.toString("utf8")).slice(RESULT_SHOWN).join("");
		expected[name] = { shown: RESULT_SHOWN, head: true, rest };
	}
	assert.deepEqual(shown, expected);
});
