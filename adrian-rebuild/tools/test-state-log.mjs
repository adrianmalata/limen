/* PL: Test modułu state-log.mjs (D-220 (2)); jeden test sprawdza jeden mechanizm (T-29). Pokrywa kształt sekcji
   `## State` (wskaźnik na początku, dokładnie jeden `Next`, najwyżej jeden wpis sesji albo nocy), przeniesienie
   starszych akapitów do dziennika przez `logPrevious` (kolejność, kopia `Next`, wstawiony wskaźnik, nowy dziennik ze
   streszczeniem, sekcja po `## State` nietknięta, blok kodu przeniesiony w całości, brak pracy przy samym wskaźniku
   i `Next`, odmowa bez `Next` i bez sekcji) oraz to, że dziennik tylko rośnie (`checkLog`, także dopisek do ostatniej
   linii HEAD jest zmianą). Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-state-log.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkLog, checkState, logPrevious, POINTER } from "./state-log.mjs";

const plan = (...paragraphs) => `# Plan\n\n## Agents\n\nText.\n\n## State\n\n${paragraphs.join("\n\n")}\n`;
const ENTRY = "`limen-rebuild-9` (2026-12-04, by day): the entry.\n- R-001 `done`.";
const NEXT = "Next (for `limen-rebuild-10`):\n1. R-002.";
const HANDOVER = "Handover of 2026-12-04: `limen-rebuild-9` starts `limen-rebuild-10`.";

test("a section of the pointer, one entry, Next and a handover has the shape", () => {
	assert.deepEqual(checkState(plan(POINTER, ENTRY, NEXT, HANDOVER)), []);
});

test("a section that does not open with the pointer is refused", () => {
	assert.match(checkState(plan(ENTRY, NEXT)).join("\n"), /does not open with the pointer/);
});

test("a section with two Next paragraphs is refused", () => {
	assert.match(checkState(plan(POINTER, ENTRY, NEXT, NEXT)).join("\n"), /2 paragraphs that start with `Next`/);
});

test("a section without a Next paragraph is refused", () => {
	assert.match(checkState(plan(POINTER, ENTRY)).join("\n"), /0 paragraphs that start with `Next`/);
});

test("a second session's entry is refused", () => {
	const older = "`limen-rebuild-8` (2026-12-03, by day): the older entry.";
	assert.match(checkState(plan(POINTER, older, ENTRY, NEXT)).join("\n"), /2 entries/);
});

test("a night run's entry beside a session's is refused", () => {
	const night = "Night run 1 of 2026-12-05 (until 08:30): the night's entry.";
	assert.match(checkState(plan(POINTER, ENTRY, night, NEXT)).join("\n"), /2 entries/);
});

test("a paragraph that opens with a session's name but no parenthesis is no entry", () => {
	const line = "`limen-rebuild-9` starts `limen-rebuild-10` with the handover tool.";
	assert.deepEqual(checkState(plan(POINTER, ENTRY, line, NEXT)), []);
});

test("a plan without the section is refused", () => {
	assert.match(checkState("# Plan\n\n## Agents\n\nText.\n").join("\n"), /no section `## State`/);
});

test("logPrevious keeps the pointer and the last Next and appends the rest, with a copy of Next, in order", () => {
	const log = `<!-- PL: Dziennik. -->\n\n# State log\n\nOld paragraph.\n`;
	const older = "Next (for `limen-rebuild-9`):\n1. R-001.";
	const result = logPrevious(plan(POINTER, older, ENTRY, NEXT, HANDOVER), log);
	assert.equal(result.plan, plan(POINTER, NEXT));
	assert.equal(result.log, `${log}\n${[older, ENTRY, NEXT, HANDOVER].join("\n\n")}\n`);
	assert.equal(result.moved, 3);
});

test("logPrevious inserts the pointer when the section has none, and moves the paragraph that was first", () => {
	const result = logPrevious(plan("Updated by day.", ENTRY, NEXT), "<!-- PL: Dziennik. -->\n\n# State log\n");
	assert.equal(result.plan, plan(POINTER, NEXT));
	assert.ok(result.log.endsWith(`# State log\n\n${["Updated by day.", ENTRY, NEXT].join("\n\n")}\n`));
});

test("logPrevious creates the log with its Polish summary and heading when there is none", () => {
	const result = logPrevious(plan(POINTER, ENTRY, NEXT), undefined);
	assert.match(result.log, /^<!-- PL: [\s\S]*?-->\n\n# State log\n\n/);
	assert.ok(result.log.endsWith(`\n\n${ENTRY}\n\n${NEXT}\n`));
});

test("logPrevious leaves the sections after `## State` as they are", () => {
	const text = `${plan(POINTER, ENTRY, NEXT).trimEnd()}\n\n\n## After\n\nKept.\n`;
	const result = logPrevious(text, undefined);
	assert.equal(result.plan, `${plan(POINTER, NEXT).trimEnd()}\n\n## After\n\nKept.\n`);
});

test("logPrevious moves a fenced block whole, with the blank lines inside it", () => {
	const fenced = "`limen-rebuild-9` (2026-12-04): the entry.\n```\na\n\n\nb\n```";
	const result = logPrevious(plan(POINTER, fenced, NEXT), undefined);
	assert.ok(result.log.endsWith(`\n\n${fenced}\n\n${NEXT}\n`), result.log);
	assert.equal(result.moved, 1);
});

test("logPrevious has nothing to do when the section holds only the pointer and Next", () => {
	assert.equal(logPrevious(plan(POINTER, NEXT), undefined), undefined);
});

test("logPrevious refuses a section without Next", () => {
	assert.throws(() => logPrevious(plan(POINTER, ENTRY), undefined), /no paragraph that starts with `Next`/);
});

test("logPrevious refuses a plan without the section", () => {
	assert.throws(() => logPrevious("# Plan\n", undefined), /no section `## State`/);
});

const HEAD_LOG = "<!-- PL: Stare. -->\n\n# State log\n\nOne.\n";

test("checkLog accepts a log appended to", () => {
	assert.deepEqual(checkLog(`${HEAD_LOG}\nTwo.\n`, HEAD_LOG), []);
});

test("checkLog accepts a changed summary comment", () => {
	assert.deepEqual(checkLog(HEAD_LOG.replace("Stare", "Nowe"), HEAD_LOG), []);
});

test("checkLog refuses a changed earlier line", () => {
	assert.match(
		checkLog(HEAD_LOG.replace("One.", "Uno."), HEAD_LOG).join("\n"),
		/changes or removes text of HEAD's log/,
	);
});

test("checkLog accepts any log when HEAD has none", () => {
	assert.deepEqual(checkLog("<!-- PL: x -->\n", undefined), []);
});

test("checkLog refuses a missing log when HEAD has one", () => {
	assert.match(checkLog(undefined, HEAD_LOG).join("\n"), /is missing/);
});

test("checkLog refuses text added to the end of HEAD's last line", () => {
	const edited = HEAD_LOG.replace("One.\n", "One. changed\n");
	assert.match(checkLog(edited, HEAD_LOG).join("\n"), /changes or removes text of HEAD's log/);
});
