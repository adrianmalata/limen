// src/runtime/engine-login.ts: the one reading of Pi 1.11.0's end on a route whose provider has no login (A-116), its
// failure for the job's wrapper and the research runner, the registry's bound on the line it keeps, and the first line
// of the engine's stderr that it reads.
import assert from "node:assert/strict";
import test from "node:test";
import { limitValue } from "../../src/limit-registry.ts";
import { noLoginFailure, noLoginLine, stderrFirstLine } from "../../src/runtime/engine-login.ts";

/** The bound of the line kept (T-10). */
const LINE_CHARACTERS = limitValue("engine-line-characters");

/** Pi 1.11.0's line for an OAuth provider with no login (`core/agent-session.js:1853-1855`). */
const oauthLine = (provider: string) =>
	`Authentication failed for "${provider}". Credentials may have expired or network is unavailable. Run '/login ${provider}' to re-authenticate.`;

test("the reading takes Pi's no-API-key line and names its provider", () => {
	const line = "No API key found for openai-codex.";
	assert.deepEqual(noLoginLine(line), { provider: "openai-codex", line });
});

test("the reading takes Pi's authentication line of an OAuth provider and names its provider", () => {
	const line = oauthLine("anthropic");
	assert.deepEqual(noLoginLine(line), { provider: "anthropic", line });
});

test("the reading refuses a line of neither form", () => {
	const lines = [
		"",
		"Extension error (/opt/limen/hook/steering.ts): boom",
		"Error: No API key found for openai-codex.",
		"No API key found for openai-codex",
		"No API key found for the selected model.",
		"Authentication failed for openai-codex. Run '/login openai-codex' to re-authenticate.",
		"No models available. Use /login to log into a provider via OAuth or API key. See:",
	];
	assert.deepEqual(
		lines.map((line) => noLoginLine(line)),
		lines.map(() => undefined),
	);
});

// T-10: stderr is the engine's text, so the line a failure keeps has the registry's bound.
test("T-10: a no-login line of 200 characters is kept whole, and a longer one is cut at a word to at most 200, the last an ellipsis", () => {
	const whole = `No API key found for ${"p".repeat(178)}.`;
	const provider = "a-provider-whose-name-runs-far-past-what-any-route-names";
	const cut = `Authentication failed for "${provider}". Credentials may have expired or network is unavailable. Run '/login…`;
	assert.deepEqual(
		[LINE_CHARACTERS, whole.length, noLoginLine(whole)?.line, noLoginLine(oauthLine(provider))],
		[200, 200, whole, { provider, line: cut }],
	);
});

test("the failure of a no-login line is kind launch, its detail the route's provider and Pi's line", () => {
	assert.deepEqual(noLoginFailure("No API key found for openai-codex.", "openai-codex"), {
		kind: "launch",
		detail: "the route's provider openai-codex has no login for the engine: No API key found for openai-codex.",
	});
});

test("a line of neither form gives no failure, so the end stays the engine's exit", () => {
	assert.equal(noLoginFailure("Error: something else", "openai-codex"), undefined);
});

// A record from before routes came from the routes file can hold no provider (src/job/record.ts, `Route`).
test("a route that names no provider takes the provider Pi's line names", () => {
	const line = oauthLine("anthropic");
	assert.equal(
		noLoginFailure(line, null)?.detail,
		`the route's provider anthropic has no login for the engine: ${line}`,
	);
});

test("the first stderr line is the text before the first line break, whatever chunks it comes in", () => {
	const first = stderrFirstLine();
	for (const chunk of ["No API key ", "found for p.\n\nUse /login to log", " into a provider\n", "later\n"]) {
		first.add(chunk);
	}
	assert.equal(first.line(), "No API key found for p.");
});

test("a letter whose bytes two chunks of stderr split is kept whole", () => {
	const first = stderrFirstLine();
	const bytes = Buffer.from("No API key found for café.\n");
	const split = bytes.indexOf(0xc3) + 1;
	first.add(bytes.subarray(0, split));
	first.add(bytes.subarray(split));
	assert.equal(first.line(), "No API key found for café.");
});

// T-10: an engine that writes no line break keeps no more of its stderr than the reading needs to see the cut.
test("a stderr with no line break keeps one character past the bound, so the reading still cuts it", () => {
	const first = stderrFirstLine();
	for (let chunk = 0; chunk < 100; chunk += 1) {
		first.add("x".repeat(1000));
	}
	assert.equal(first.line(), "x".repeat(LINE_CHARACTERS + 1));
});
