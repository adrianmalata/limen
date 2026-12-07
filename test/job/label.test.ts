// src/job/label.ts: the one builder of a job's label, from its record's role, round and ticket and its ticket's title,
// or from its task's first line for a job of no ticket, within the registry's label-characters (T-24, R-067).
import assert from "node:assert/strict";
import test from "node:test";
import { jobLabel, type LabelFacts } from "../../src/job/label.ts";
import { limitValue } from "../../src/limit-registry.ts";

/** A title short enough to stand whole beside every role word of the golden. */
const TITLE = "Sessions survive";

/** The builder's golden (T-24 → Check): each job's facts and the label it gets, written out. */
const GOLDEN: ReadonlyArray<readonly [LabelFacts, string]> = [
	[{ role: "worker", round: 1, ticket: "F001", title: TITLE }, "Sessions survive · worker r1 · F001"],
	// R-069 Decision (2): a worker of a later round repairs the ticket after a counted round.
	[{ role: "worker", round: 2, ticket: "F001", title: TITLE }, "Sessions survive · repair r2 · F001"],
	[{ role: "reviewer", round: 2, ticket: "F001", title: TITLE }, "Sessions survive · review r2 · F001"],
	// Limen counts no round of a researcher's job, so its record holds none, and neither does a record before R-069.
	[{ role: "researcher", round: undefined, ticket: "F001", title: TITLE }, "Sessions survive · researcher · F001"],
	[{ role: "worker", round: undefined, ticket: "F001", title: TITLE }, "Sessions survive · worker · F001"],
	// The title is cut at its last word that fits, with a visible …, so the whole is exactly the limit here.
	[
		{ role: "worker", round: 1, ticket: "F001", title: "Sign-in keeps a user across restarts" },
		"Sign-in keeps a user… · worker r1 · F001",
	],
	// A title of one word longer than the room is cut inside that word.
	[
		{ role: "worker", round: 1, ticket: "F001", title: "Internationalisation-everywhere-in-the-app" },
		"Internationalisation… · worker r1 · F001",
	],
	[{ role: "worker", subject: "say done" }, "say done · worker"],
	[{ role: "reviewer", subject: "Review the candidate" }, "Review the candidate · review"],
	[
		{ role: "worker", subject: "Print the smoke line, then finish with no change" },
		"Print the smoke line, then… · worker",
	],
];

test("T-24: the builder gives a worker, a repair, a review, another role, a job of no round, two cuts and a job of no ticket their labels", () => {
	assert.deepEqual(
		GOLDEN.map(([facts]) => jobLabel(facts)),
		GOLDEN.map(([, label]) => label),
	);
});

test("a label built from a long title or task line is at most 40 characters, the registry's label-characters", () => {
	const long = "word ".repeat(30);
	const labels = [
		jobLabel({ role: "reviewer", round: 12, ticket: "F12345", title: long }),
		jobLabel({ role: "worker", subject: long }),
		jobLabel({ role: "worker", round: 1, ticket: "F001", title: `${"ż".repeat(19)} 🦀🦀🦀` }),
	];
	assert.deepEqual(
		[limitValue("label-characters"), labels.map((label) => [...label].length <= 40)],
		[40, [true, true, true]],
		labels.join("\n"),
	);
});

test("a title's runs of blanks and line breaks are one space in its label", () => {
	assert.equal(
		jobLabel({ role: "worker", round: 1, ticket: "F001", title: "  Sessions\t\nsurvive  " }),
		"Sessions survive · worker r1 · F001",
	);
});
