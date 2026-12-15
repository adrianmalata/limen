// seat/tool-outcome.ts: the one renderer of a seat tool's failure, for a Limen error of class internal.
import assert from "node:assert/strict";
import test from "node:test";
import { failureOutcome } from "../../seat/tool-outcome.ts";
import { LimenError } from "../../src/outcome.ts";
import { readOutcome } from "../final-line.ts";

/** An internal Limen error with `message`, and `cause` when one is given, as a broken invariant of a tool throws it. */
const internal = (message: string, cause?: unknown) =>
	new LimenError({ class: "internal", code: "INTERNAL", message, next: null, cause });

/**
 * The parts of the stderr text `stderr` that the renderer gives an internal error, for exit code `code`: its first
 * line, the lines between it and the last, and the final line as every caller of Limen reads it.
 */
function rendered(code: number, stderr: string) {
	const lines = stderr.trimEnd().split("\n");
	return {
		code,
		message: lines[0],
		between: lines.slice(1, -1).join("\n"),
		final: readOutcome({ status: code, stdout: "", stderr }),
	};
}

// R-226 Decision 1, T-02: a broken invariant is a bug of the tool, so its failure shows where it broke, as src/main.ts
// prints the stack of an internal failure.
test("INTERNAL: an internal Limen error ends with exit 5, its message, its own stack and the final line of class internal", () => {
	const error = internal("the event list holds no event of the step");
	const { code, stderr } = failureOutcome(error);
	assert.deepEqual(
		rendered(code, stderr),
		{
			code: 5,
			message: "the event list holds no event of the step",
			between: error.stack,
			final: { class: "internal", code: "INTERNAL", next: null },
		},
		stderr,
	);
});

// R-226 Decision 1: an internal error that wraps the value a step threw shows that value's stack, where the step broke,
// not the stack of the wrap.
test("an internal Limen error with a cause ends with its message, then the cause's stack, and the final line", () => {
	const cause = new TypeError("Cannot read properties of undefined (reading 'uid')");
	const { code, stderr } = failureOutcome(internal("unexpected failure after the checkout", cause));
	assert.deepEqual(
		rendered(code, stderr),
		{
			code: 5,
			message: "unexpected failure after the checkout",
			between: cause.stack,
			final: { class: "internal", code: "INTERNAL", next: null },
		},
		stderr,
	);
});
