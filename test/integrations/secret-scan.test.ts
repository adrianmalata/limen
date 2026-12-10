// src/integrations/secret-scan.ts: the scan finds each form of credential anywhere in a text and names its form, the
// OAuth forms among them (R-200 Decision 4), and ordinary text and job ids hold none. Each sample is built from parts,
// so no file of the tree holds a credential.
import assert from "node:assert/strict";
import test from "node:test";
import { secretIn } from "../../src/integrations/secret-scan.ts";

/** A text with `secret` inside a sentence, so a hit is found anywhere in it, not only at its start. */
const inside = (secret: string) => `The job printed its settings:\n  value=${secret}; then it stopped.`;

/** One sample of each form the scan knows, with the name of the form it reports. */
const SAMPLES: ReadonlyArray<readonly [string, string]> = [
	...["ghp", "gho", "ghu", "ghs", "ghr"].map((prefix) => [`${prefix}_${"a1B2".repeat(9)}`, "a GitHub token"] as const),
	[`github_pat_${"A1b2".repeat(6)}_${"c3D4".repeat(14)}`, "a GitHub token"],
	[`sk-ant-api03-${"x9Y8".repeat(10)}`, "an Anthropic key or Claude token"],
	[`sk-ant-oat01-${"z7W6".repeat(10)}`, "an Anthropic key or Claude token"],
	[`-----BEGIN ${"RSA "}PRIVATE KEY-----\nMIIE${"q".repeat(20)}`, "a PEM private key block"],
	[`-----BEGIN ${"OPENSSH "}PRIVATE KEY-----`, "a PEM private key block"],
	[`-----BEGIN ${""}PRIVATE KEY-----`, "a PEM private key block"],
	[`${"AKIA"}${"Q7R2".repeat(4)}`, "an AWS access key id"],
	[`${"ASIA"}${"M3N4".repeat(4)}`, "an AWS access key id"],
	[["", "home", "worker", "project", "src"].join("/"), "a home path"],
	[["", "root", ".config"].join("/"), "a home path"],
	[
		[`${"eyJ"}hbGciOiJIUzI1NiJ9`, `${"eyJ"}zdWIiOiIxMjM0NTY3ODkwIn0`, "dozjgNryP4J3jVmNHl0w5N"].join("."),
		"a JSON Web Token",
	],
	[`${"ya29"}.${"a0AfH6SMBx".repeat(3)}`, "a Google OAuth token"],
	[`${"1//0"}${"gXyZ4kLm".repeat(4)}`, "a Google OAuth token"],
	[`${"xoxb"}-${"1234567890"}-${"AbCdEf".repeat(3)}`, "a Slack token"],
	[`${"xoxp"}-${"9876543210"}-${"QwErTy".repeat(3)}`, "a Slack token"],
	[`${"Bearer"} ${"Ab3".repeat(8)}`, "a bearer value"],
	[`${"bearer"} ${"zY9".repeat(8)}`, "a bearer value"],
];

test("the scan names the form of each credential it finds anywhere in a text", () => {
	assert.deepEqual(
		SAMPLES.map(([secret]) => secretIn(inside(secret))),
		SAMPLES.map(([, name]) => name),
	);
});

test("the scan finds nothing in ordinary text, the names of the OAuth forms, job ids, commit SHAs and paths inside a project", () => {
	const ordinary = [
		"Fixed the crash in widget.ts; 12 tests pass.",
		"2026-11-20-pr-7-task-1a2b3c4d",
		"2026-12-02-github-pr-7-104-review-9f8e7d6c",
		"a".repeat(40),
		"limen/github-pr-7-104",
		"src/integrations/github-poller.ts:476 and test/cli/github.test.ts",
		"The token goes through the GitHub App; ask the owner for a key.",
		"Bearer authentication sends the token in the Authorization header, and a JWT starts with eyJ.",
		"Slack names its bot tokens xoxb and Google its access tokens ya29.",
	];
	assert.deepEqual(
		ordinary.map((text) => secretIn(text)),
		ordinary.map(() => undefined),
	);
});
