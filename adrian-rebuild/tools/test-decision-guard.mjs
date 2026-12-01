/* PL: Test hooka decision-guard.mjs (D-083, D-163, D-187) uruchamianego tak jak Claude Code: JSON na stdin, kod
   wyjścia, stderr i stdout. Najpierw przypadki D-083 na fikcyjnych transkryptach: liczy się tylko zakończone,
   nie-błędne wywołanie sesji głównej po poprzednim pytaniu; Read, Grep i Bash grep, sed -n, cat z argumentem źródła;
   błąd strażnika przy pytaniu blokuje. Potem forma pytania według D-163 i D-187: nowy wpis `.night/questions.md` po
   angielsku (kopia narzędzia w katalogu tymczasowym z własnym plikiem pytań, nigdy prawdziwy plik) i zdarzenie Stop
   z ostatnią wiadomością tury po polsku (wiadomość z 1.12, para zalet i wad każdej opcji, linia rekomendacji
   z ważeniem, niepusta linia `Only Adrian:` albo `Zależy od Ciebie:`, jedna blokada na turę, a błąd wewnętrzny tej
   gałęzi, wywołany wstrzykniętym wyjątkiem, kończy się ostrzeżeniem). Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-decision-guard.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const TOOL_PATH = "adrian-rebuild/tools/decision-guard.mjs";
const TOOL = join(ROOT, TOOL_PATH);
const GATE = "adrian-rebuild/input/gate-2-decisions.md";
const TASTE = "adrian-rebuild/taste.md";
const RUBRIC = "adrian-rebuild/input/zasady-budowy-harnessu.md";
const PLAN = "adrian-rebuild/plan.md";
const QUESTIONS_PATH = "adrian-rebuild/.night/questions.md";
const QUESTIONS = join(ROOT, QUESTIONS_PATH);
const work = mkdtempSync(join(tmpdir(), "decision-guard-"));
after(() => rmSync(work, { recursive: true, force: true }));

let ids = 0;
// A string entry is written as it is: a line that is not JSON.
const jsonl = (entries) =>
	entries.map((entry) => (typeof entry === "string" ? entry : JSON.stringify(entry))).join("\n");
/** A tool call as its two transcript entries: the `tool_use`, then its `tool_result` (`result: false` leaves it out). */
function call(name, input, { error = false, result = true, sidechain = false } = {}) {
	ids += 1;
	const id = `toolu_${ids}`;
	const use = {
		type: "assistant",
		isSidechain: sidechain,
		message: { content: [{ type: "tool_use", id, name, input }] },
	};
	const done = { type: "tool_result", tool_use_id: id, content: "output", ...(error ? { is_error: true } : {}) };
	const reply = { type: "user", isSidechain: sidechain, message: { content: [done] } };
	return result ? [use, reply] : [use];
}

const read = (path, options) => call("Read", { file_path: join(ROOT, path) }, options);
const bash = (command, options) => call("Bash", { command }, options);
const push = (message, options) => call("PushNotification", { message }, options);
const SOURCES = [GATE, TASTE, RUBRIC, PLAN];
const searchAll = () => SOURCES.flatMap((path) => read(path));

/** Runs the hook in `root` on a tool call with the given transcript entries; returns its exit code and stderr. */
function guard(toolName, toolInput, entries, { transcript, root = ROOT } = {}) {
	ids += 1;
	const path = transcript ?? join(work, `transcript-${ids}.jsonl`);
	if (transcript === undefined) {
		writeFileSync(path, `${jsonl(entries.flat())}\n`);
	}
	const input = { hook_event_name: "PreToolUse", tool_name: toolName, tool_input: toolInput, transcript_path: path };
	const run = spawnSync(process.execPath, [join(root, TOOL_PATH)], { input: JSON.stringify(input), encoding: "utf8" });
	return { status: run.status, stderr: run.stderr };
}

/**
 * A copy of the tool in a new temporary root, with `questions` as that root's `questions.md` when it is given, so that
 * no test reads the real `questions.md` and each test sets the entries on disk.
 */
function repo(questions) {
	const root = mkdtempSync(join(work, "root-"));
	mkdirSync(join(root, dirname(TOOL_PATH)), { recursive: true });
	copyFileSync(TOOL, join(root, TOOL_PATH));
	mkdirSync(join(root, dirname(QUESTIONS_PATH)), { recursive: true });
	if (questions !== undefined) {
		writeFileSync(join(root, QUESTIONS_PATH), questions);
	}
	return root;
}

/** Reads of the four sources in `root`, so that a write of its `questions.md` passes the search check. */
const searchIn = (root) => SOURCES.flatMap((path) => call("Read", { file_path: join(root, path) }));

/** Runs the hook in `root` on a Write (`content`) or an Edit (`new_string`) of its `questions.md` with `text`. */
function writeQuestions(root, toolName, text, entries = searchIn(root)) {
	const path = join(root, QUESTIONS_PATH);
	const input = toolName === "Write" ? { file_path: path, content: text } : { file_path: path, new_string: text };
	return guard(toolName, input, entries, { root });
}

// A night entry as written before D-163 (`evidence/decision-form/ticket.md` → Problem, Fact 5): numbered options with
// an inline `Recommended:`.
const OLD_ENTRY = [
	"## Q-122 R-118 Does the watcher's open point get a fix ticket",
	"Options:",
	"1. A fix ticket, S, night. Recommended: every deletion of main rings.",
	"2. Accept the risk.",
	"",
].join("\n");
const WEIGHING = "Recommended (1), chosen after weighing the pros and cons of both options: root pins the repository.";
// D-187: what of Adrian's knowledge or values the answer turns on, and why no source settles it (D-186).
const ONLY = "Only Adrian: whether he accepts one more root step per project; no source weighs it against the risk.";
const ENGLISH_OPTIONS = [
	"- **Pros:** the identity never comes from a file that a job can write.",
	"- **Cons:**",
	"  - Each project with the module on needs one root step.",
	"Alternative (2): the poller pins the repository on its first read.",
	"Pros: no root step.",
	"Cons: a job can pin its own repository before that read.",
];
/**
 * A night entry for the question `id`, with `lines` after its heading: by default a weighing line, the `Only Adrian:`
 * line and two options.
 */
const entry = (id, lines = [WEIGHING, ONLY, ...ENGLISH_OPTIONS]) =>
	[`## ${id} R-057 Who pins the repository`, ...lines, ""].join("\n");

const ask = (entries) => guard("PushNotification", { message: "Q-36 R-033: which account?" }, entries);
/** A question after Reads of the three other sources and one Bash command, so the command alone decides `source`. */
const shell = (command, source) =>
	ask([...SOURCES.filter((path) => path !== source).flatMap((path) => read(path)), bash(command)]);

test("D-083: a decision question without a search is blocked", () => {
	const { status, stderr } = ask([]);
	assert.equal(status, 2);
	assert.match(stderr, /taste\.md/);
});

test("D-083: a search before the previous question does not count", () => {
	assert.equal(ask([...searchAll(), push("Q-35: hook or memory?")]).status, 2);
});

test("D-083: a search of all four sources passes", () => {
	assert.deepEqual(ask([push("Q-35: hook or memory?"), ...searchAll()]), { status: 0, stderr: "" });
});

test("D-083: a push without a question id passes", () => {
	assert.equal(guard("PushNotification", { message: "R-026 done, gate green" }, []).status, 0);
});

test("D-083: a write of questions.md without a search is blocked", () => {
	// The entry is well-formed (D-163), so the missing search is the only reason to block it.
	assert.equal(writeQuestions(repo(), "Write", entry("Q-36"), []).status, 2);
});

test("an edit of questions.md without a search is blocked", () => {
	assert.equal(writeQuestions(repo(), "Edit", "b", []).status, 2);
});

test("an edit of another file passes without reading the transcript", () => {
	const input = { file_path: join(ROOT, PLAN), old_string: "a", new_string: "b" };
	assert.equal(guard("Edit", input, [], { transcript: join(work, "missing.jsonl") }).status, 0);
});

test("the block message names only the sources not searched", () => {
	const { stderr } = ask([read(GATE), read(TASTE)]);
	assert.match(stderr, /zasady-budowy-harnessu\.md/);
	assert.match(stderr, /plan\.md/);
	assert.doesNotMatch(stderr, /gate-2-decisions\.md|taste\.md/);
});

test("a search whose result is an error does not count", () => {
	assert.equal(ask([read(GATE, { error: true }), read(TASTE), read(RUBRIC), read(PLAN)]).status, 2);
});

test("a search without its result yet does not count", () => {
	assert.equal(ask([read(GATE, { result: false }), read(TASTE), read(RUBRIC), read(PLAN)]).status, 2);
});

test("a question that was blocked is not the previous question", () => {
	assert.equal(ask([...searchAll(), push("Q-36 R-033: which account?", { error: true })]).status, 0);
});

test("a question without its result yet is not the previous question", () => {
	assert.equal(ask([...searchAll(), push("Q-36 R-033: which account?", { result: false })]).status, 0);
});

test("a write of questions.md is a previous question", () => {
	const write = call("Write", { file_path: QUESTIONS, content: "## Q-35 R-033 Alerts\n" });
	assert.equal(ask([...searchAll(), write]).status, 2);
});

test("a subagent's search does not count", () => {
	const subagent = [GATE, TASTE, RUBRIC, PLAN].flatMap((path) => read(path, { sidechain: true }));
	assert.equal(ask(subagent).status, 2);
});

test("a tool_use outside an assistant entry does not count", () => {
	const blobs = searchAll().map((entry) =>
		entry.type === "assistant" ? { ...entry, type: "api-request-blob" } : entry,
	);
	assert.equal(ask(blobs).status, 2);
});

test("a tool_result outside a user entry does not count", () => {
	const blobs = searchAll().map((entry) => (entry.type === "user" ? { ...entry, type: "api-request-blob" } : entry));
	assert.equal(ask(blobs).status, 2);
});

test("a Grep with the source as its path counts", () => {
	const grep = (path) => call("Grep", { pattern: "D-0", path: join(ROOT, path) });
	assert.equal(ask([grep(GATE), grep(TASTE), grep(RUBRIC), grep(PLAN)]).status, 0);
});

test("a Grep over a directory does not count", () => {
	const grep = call("Grep", { pattern: "D-0", path: join(ROOT, "adrian-rebuild") });
	assert.equal(ask([read(GATE), read(RUBRIC), read(PLAN), grep]).status, 2);
});

test("a Bash grep with the source as an argument counts", () => {
	assert.equal(shell(`grep -n 'D-083' ${GATE}`, GATE).status, 0);
});

test("a Bash git grep with the source as an argument counts", () => {
	assert.equal(shell(`git grep -n T-10 -- ${TASTE}`, TASTE).status, 0);
});

test("a Bash sed -n in a flag group counts", () => {
	assert.equal(shell(`sed -En '1,40p' ${RUBRIC}`, RUBRIC).status, 0);
});

test("a Bash cat with the source as an argument counts", () => {
	assert.equal(shell(`cat ${PLAN}`, PLAN).status, 0);
});

test("an absolute path in double quotes names the source", () => {
	assert.equal(shell(`cat "${join(ROOT, PLAN)}"`, PLAN).status, 0);
});

test("a search after && counts", () => {
	assert.equal(shell(`git log -1 && cat ${PLAN}`, PLAN).status, 0);
});

test("a search after ; counts", () => {
	assert.equal(shell(`git status; cat ${PLAN}`, PLAN).status, 0);
});

test("a search after a pipe counts", () => {
	assert.equal(shell(`git status | grep -n x ${PLAN}`, PLAN).status, 0);
});

test("a search on its own line counts", () => {
	assert.equal(shell(`git status\ncat ${PLAN}`, PLAN).status, 0);
});

test("a search in a subshell counts", () => {
	assert.equal(shell(`(cat ${PLAN})`, PLAN).status, 0);
});

test("a command without a search naming the source does not count", () => {
	assert.equal(shell(`git add ${PLAN}`, PLAN).status, 2);
});

test("a redirection target is not a searched argument", () => {
	assert.equal(shell(`cat notes.txt >> ${PLAN}`, PLAN).status, 2);
});

test("a redirection of stderr keeps the command's arguments", () => {
	assert.equal(shell(`grep -n D-0 ${GATE} 2>/dev/null`, GATE).status, 0);
});

test("a quoted ; or | in a pattern does not split the command", () => {
	assert.equal(shell(`grep -n 'a;b|c' ${GATE}`, GATE).status, 0);
});

test("an escaped quote inside double quotes does not end the quote", () => {
	assert.equal(shell(String.raw`grep -n "say \"hi\"" ${GATE}`, GATE).status, 0);
});

test("an escaped backslash inside double quotes leaves the closing quote", () => {
	assert.equal(shell(String.raw`grep -n "x\\" ${GATE}`, GATE).status, 0);
});

test("a grep pattern is not a searched file", () => {
	assert.equal(shell(`grep -rn ${PLAN} adrian-rebuild/tools`, PLAN).status, 2);
});

test("a git grep pattern is not a searched file", () => {
	assert.equal(shell(`git grep -n ${TASTE} -- adrian-rebuild/tools`, TASTE).status, 2);
});

test("a grep option's separate argument is not the pattern", () => {
	assert.equal(shell(`grep -rn -C 3 ${PLAN} adrian-rebuild/tools`, PLAN).status, 2);
});

test("an option's attached argument leaves the pattern in place", () => {
	assert.equal(shell(`grep -C3 D-0 ${GATE}`, GATE).status, 0);
});

test("a second -e pattern is not a searched file", () => {
	assert.equal(shell(`grep -rn -e x -e ${PLAN} adrian-rebuild/tools`, PLAN).status, 2);
});

test("with an -e pattern every other word is a file", () => {
	assert.equal(shell(`grep -n -e D-0 ${GATE}`, GATE).status, 0);
});

test("a --regexp= pattern leaves every other word a file", () => {
	assert.equal(shell(`grep -n --regexp=D-0 ${GATE}`, GATE).status, 0);
});

test("a --regexp pattern in the next word is not a file", () => {
	assert.equal(shell(`grep -rn --regexp ${PLAN} adrian-rebuild/tools`, PLAN).status, 2);
});

test("a long option without = takes the next word", () => {
	assert.equal(shell(`grep -rn --include '*.mjs' ${PLAN} adrian-rebuild/tools`, PLAN).status, 2);
});

test("a long option with = takes no further word", () => {
	assert.equal(shell(`grep --color=auto D-0 ${GATE}`, GATE).status, 0);
});

test("a git grep option's separate argument is not the pattern", () => {
	assert.equal(shell(`git grep -n -C 3 ${TASTE} -- adrian-rebuild/tools`, TASTE).status, 2);
});

test("after -- a word with a dash is the pattern", () => {
	assert.equal(shell(`grep -n -- -x ${PLAN}`, PLAN).status, 0);
});

test("sed --in-place is not a search", () => {
	assert.equal(shell(`sed -n --in-place=.bak 1p ${PLAN}`, PLAN).status, 2);
});

test("sed without -n is not a search", () => {
	assert.equal(shell(`sed 's/a/b/' ${PLAN}`, PLAN).status, 2);
});

test("sed -i in the first flag group is not a search", () => {
	assert.equal(shell(`sed -ni 's/a/b/' ${PLAN}`, PLAN).status, 2);
});

test("sed with a later -i flag is not a search", () => {
	assert.equal(shell(`sed -n -i 's/a/b/' ${PLAN}`, PLAN).status, 2);
});

test("a heredoc body is not a command", () => {
	assert.equal(shell(`git commit -F - <<'EOF'\ncat ${PLAN}\nEOF`, PLAN).status, 2);
});

test("a path outside the repository with the same suffix does not count", () => {
	const elsewhere = call("Read", { file_path: join(work, PLAN) });
	assert.equal(ask([read(GATE), read(TASTE), read(RUBRIC), elsewhere]).status, 2);
});

test("a torn last line of the transcript is skipped", () => {
	const path = join(work, "torn.jsonl");
	writeFileSync(path, `${jsonl(searchAll())}\n{"type":"assistant","mess`);
	assert.equal(guard("PushNotification", { message: "Q-36" }, [], { transcript: path }).status, 0);
});

test("an unreadable transcript blocks a decision question", () => {
	const { status, stderr } = guard("PushNotification", { message: "Q-36" }, [], { transcript: join(work, "none") });
	assert.equal(status, 2);
	assert.match(stderr, /transcript/);
});

test("an unreadable hook input blocks", () => {
	const run = spawnSync(process.execPath, [TOOL], { input: "{not json", encoding: "utf8" });
	assert.equal(run.status, 2);
	assert.match(run.stderr, /hook input/);
});

test("a line that is not JSON before the end counts as a question", () => {
	assert.equal(ask([...searchAll(), "{not json"]).status, 2);
});

test("a JSON line that is not an object counts as a question", () => {
	assert.equal(ask([...searchAll(), "[1,2]"]).status, 2);
});

test("a blank line is not a question", () => {
	assert.equal(ask([...searchAll(), "   "]).status, 0);
});

test("a search after a line that is not JSON counts", () => {
	assert.equal(ask(["{not json", ...searchAll()]).status, 0);
});

test("a repeated tool_use of a completed call keeps it counted", () => {
	const gate = read(GATE);
	assert.equal(ask([...gate, gate[0], read(TASTE), read(RUBRIC), read(PLAN)]).status, 0);
});

test("a hook input without tool_name blocks", () => {
	const input = JSON.stringify({ toolName: "PushNotification", tool_input: { message: "Q-36" } });
	const run = spawnSync(process.execPath, [TOOL], { input, encoding: "utf8" });
	assert.equal(run.status, 2);
	assert.match(run.stderr, /tool_name/);
});

test("a hook input without tool_input blocks", () => {
	const input = JSON.stringify({ tool_name: "PushNotification", toolInput: { message: "Q-36" } });
	const run = spawnSync(process.execPath, [TOOL], { input, encoding: "utf8" });
	assert.equal(run.status, 2);
	assert.match(run.stderr, /tool_input/);
});

test("the block message does not name the transcript's path", () => {
	const path = join(work, "none");
	const { stderr } = guard("PushNotification", { message: "Q-36" }, [], { transcript: path });
	assert.equal(stderr.includes(path), false);
});

// D-163: the form of a new night entry, in English.

test("D-163: a new questions.md entry in the English form passes, and with Polish labels it blocks", () => {
	const root = repo(OLD_ENTRY);
	assert.deepEqual(writeQuestions(root, "Edit", entry("Q-124")), { status: 0, stderr: "" });
	const polishLabels = entry("Q-124").replaceAll("Pros:", "Zalety:").replaceAll("Cons:", "Wady:");
	assert.equal(writeQuestions(root, "Edit", polishLabels).status, 2);
});

test("D-163: a new questions.md entry without Pros: and Cons: lines blocks", () => {
	const text = `${OLD_ENTRY}${entry("Q-124", [WEIGHING, "Alternative (2): the poller pins the repository."])}`;
	const { status, stderr } = writeQuestions(repo(OLD_ENTRY), "Write", text);
	assert.equal(status, 2);
	assert.match(stderr, /Q-124: 0 pairs of `Pros:` and `Cons:` lines/);
	assert.doesNotMatch(stderr, /not searched|Q-122/);
});

test("an edit of an entry whose id is on disk is not checked for form", () => {
	const root = repo(OLD_ENTRY);
	const edited = `${OLD_ENTRY}Answer: 1.\n`;
	assert.equal(writeQuestions(root, "Edit", edited).status, 0);
	assert.equal(writeQuestions(root, "Edit", edited.replace("Q-122", "Q-125")).status, 2);
});

test("missing sources and a missing form are named in one message", () => {
	const { status, stderr } = writeQuestions(repo(OLD_ENTRY), "Edit", entry("Q-124", [WEIGHING]), []);
	assert.equal(status, 2);
	assert.match(stderr, /not searched: .*taste\.md.*Q-124: 0 pairs/s);
	assert.equal(stderr.match(/decision-guard:/g).length, 1);
});

test("with no questions.md on disk every entry is new", () => {
	const { status, stderr } = writeQuestions(repo(), "Write", OLD_ENTRY);
	assert.equal(status, 2);
	assert.match(stderr, /Q-122: /);
});

test("a questions.md that cannot be read blocks", () => {
	const root = repo();
	mkdirSync(join(root, QUESTIONS_PATH));
	const { status, stderr } = writeQuestions(root, "Write", entry("Q-124"));
	assert.equal(status, 2);
	assert.match(stderr, /cannot read adrian-rebuild\/\.night\/questions\.md: EISDIR/);
});

test("an entry ends at the next line that starts with `## `", () => {
	const { status, stderr } = writeQuestions(
		repo(),
		"Write",
		entry("Q-124", [WEIGHING, "## Notes", ...ENGLISH_OPTIONS]),
	);
	assert.equal(status, 2);
	assert.match(stderr, /Q-124: 0 pairs/);
});

test("a write of questions.md without a string content blocks", () => {
	const root = repo();
	const { status, stderr } = guard("Write", { file_path: join(root, QUESTIONS_PATH) }, searchIn(root), { root });
	assert.equal(status, 2);
	assert.match(stderr, /no string content/);
});

test("D-187: a new questions.md entry without an Only Adrian: line blocks and the message spells the line out", () => {
	const { status, stderr } = writeQuestions(repo(OLD_ENTRY), "Edit", entry("Q-124", [WEIGHING, ...ENGLISH_OPTIONS]));
	assert.equal(status, 2);
	assert.match(stderr, /Q-124: no `Only Adrian:` line; name what of Adrian's knowledge or values/);
	assert.match(stderr, /a line such as "Only Adrian: /);
});

test("D-187: an empty Only Adrian: line blocks", () => {
	const lines = [WEIGHING, "Only Adrian:", ...ENGLISH_OPTIONS];
	const { status, stderr } = writeQuestions(repo(), "Write", entry("Q-124", lines));
	assert.equal(status, 2);
	assert.match(stderr, /Q-124: `Only Adrian:` no\. 1 is empty/);
});

test("D-187: Only Adrian: none blocks, since such a question is the session's to settle", () => {
	const lines = [WEIGHING, "- **Only Adrian:** none.", ...ENGLISH_OPTIONS];
	const { status, stderr } = writeQuestions(repo(), "Write", entry("Q-124", lines));
	assert.equal(status, 2);
	assert.match(stderr, /Q-124: `Only Adrian:` no\. 1 says only `none\.`; .*settled by the session/);
});

test("D-187: an Only Adrian: label with its text in a deeper list item passes", () => {
	const lines = [WEIGHING, "- **Only Adrian:**", "  - how he weighs a root step; no source does.", ...ENGLISH_OPTIONS];
	assert.deepEqual(writeQuestions(repo(), "Write", entry("Q-124", lines)), { status: 0, stderr: "" });
});

// D-163: the form of a decision question in the session's last message, in Polish, at the Stop event.

/** Runs the hook on a hook input, after the module `preload` when one is given; returns its exit code, stdout, stderr. */
function hook(input, { preload } = {}) {
	const args = preload === undefined ? [TOOL] : ["--require", preload, TOOL];
	const run = spawnSync(process.execPath, args, { input: JSON.stringify(input), encoding: "utf8" });
	return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/**
 * Runs the hook on a Stop input whose last assistant message is `message`. Its transcript path names no file, so every
 * Stop test also shows that the Stop branch does not read the transcript.
 */
const stop = (message, { active = false } = {}) =>
	hook({
		hook_event_name: "Stop",
		stop_hook_active: active,
		transcript_path: join(work, "none"),
		last_assistant_message: message,
	});
const SILENT = { status: 0, stdout: "", stderr: "" };

// `evidence/decision-form/ticket.md` → Problem, Fact 4: the session's message of 2026-12-01 with Q-122 and Q-123, quoted
// as data. It has a table, bold labels, `Wady:` with its text in nested list items, three options in Q-123 and a
// paragraph after the last question.
const FACT_4 = [
	"Noc skończyła się o 00:32 z `no-ticket`, czyli zrobiła wszystko, co było gotowe. W gate'ach nic nie padło, niczego nie odrzuciły uprawnienia, a `compare --git` za każdym razem dał exit 0.",
	"- **R-118** (`65c2521`): obserwator `main` trzyma odrzuconą wysyłkę, dopóki jej nie wyśle.",
	"- **R-121** (`a7a2e73`): Bash koordynatora kończy się po 120 s.",
	"- **R-123** (`2be9f04`): prune workspace czyta niezarejestrowane foldery wszystkich repozytoriów.",
	"",
	"Zostawiła dwa pytania. Oba przedstawiam w nowym formacie; źródła przeszukałem przed zadaniem pytania.",
	"",
	"## Q-122: czy R-118 Open point 1 dostaje ticket naprawczy R-124?",
	"",
	"**Fakty**",
	"- Po R-118 może zdarzyć się taka sekwencja:",
	"  - Ntfy odrzuca wysyłkę alertu o usunięciu `main`.",
	"  - W następnym przebiegu `main` wraca, a alert idzie z opóźnieniem.",
	"  - Zanim minie kolejny przebieg, `main` znika drugi raz. Watcher podnosi wtedy stan pierwszego usunięcia, który jest już wysłany, więc drugie usunięcie nie dzwoni.",
	"- Przed R-118 ta sama sekwencja gubiła pierwszy alert i wysyłała drugi.",
	"- Wymaga to odmowy ntfy i dwóch usunięć `main` w ciągu około dwóch przebiegów watchera.",
	"",
	"**Rekomendacja (1), wybrana po zważeniu zalet i wad obu opcji: tak, ticket S, `delegated`, `night`.** Stan usunięcia, którego alert nie był jeszcze wysłany, kończy się, gdy przebieg znowu widzi `main`, więc kolejne usunięcie liczy się osobno.",
	"- **Dlaczego:**",
	"  - D-110 (1) wymaga, żeby każde usunięcie `main` dotarło na telefon.",
	"  - Gate 2 nazywa dzwonek jedyną ścieżką eskalacji (A-066).",
	"  - Na `main` może pisać tylko kanał właściciela, więc jego usunięcie to sygnał bezpieczeństwa (priorytet 1).",
	"  - Tak samo potraktowaliśmy otwarty punkt R-119 (D-162).",
	"- **Konsekwencje:** zmienia się format plików stanu `.deleted` i `.failures` (trzecie słowo albo osobny plik), więc ticket musi czytać też starą formę i mieć na to test.",
	"- **Zalety:** każde usunięcie dzwoni; zmiana dotyczy jednego modułu (`seat/main-watch.ts`).",
	"- **Wady:**",
	"  - To koszt kolejnego ticketu za przypadek rzadki, wymagający odmowy ntfy i dwóch usunięć w ciągu kilku minut.",
	"  - W tym przypadku pierwszy alert i tak dociera, z opóźnieniem. Wiedziałbyś już, że `main` zniknął, więc drugi alert dodaje niewiele informacji.",
	"",
	"**Alternatywa (2): ryzyko zaakceptowane, wracamy do tematu, gdy na seacie przepadnie usunięcie `main`.**",
	"- **Zalety:** nie kosztuje nic i format się nie zmienia.",
	"- **Wady:** w tym oknie drugie usunięcie przechodzi cicho, wbrew literze D-110 (1), na jedynej ścieżce eskalacji.",
	"",
	"Pełna odpowiedź: „1” albo „2”.",
	"",
	"## Q-123: jaki effort recenzenta po pomiarze D-161 (c)?",
	"",
	"**Fakty z pięciu ticketów na `high`** (R-119, R-117, R-118, R-121, R-123) wobec 34 ticketów na `xhigh`:",
	"",
	"| Na `high` | Na `xhigh` | Miara |",
	"|---|---|---|",
	"| 1,6 | 2,5 | rund na ticket |",
	"| 0,13 | 0,13 | znalezisk blokujących na rundę |",
	"| 2,1 | 3,9 | uwag na rundę |",
	"| 0,13 | 0,12 | werdyktów FAIL na rundę |",
	"",
	"- Jedyne znalezisko blokujące na `high` było moim brakiem przy R-117, a nie defektem zmiany.",
	"- Kosztu w $ na `high` noc nie policzyła.",
	"- Żaden późniejszy etap nie znalazł defektu w części, którą recenzja przepuściła.",
	"- Wszystkie pięć ticketów miało rozmiar S, a baza miesza S, M i L.",
	"",
	"**Rekomendacja (2), wybrana po zważeniu zalet i wad trzech opcji: `high` na pięć kolejnych ticketów, w tym M z etapu 5, potem to samo porównanie, już z kosztem w $ liczonym w dzień.**",
	"- **Dlaczego:**",
	"  - Mniej rund i uwag może wynikać z rozmiaru ticketów, a nie z effortu.",
	"  - Z. 40 mówi, że porównanie wymaga tych samych warunków, a pięć ticketów S nie jest porównywalne z mieszaną bazą.",
	"- **Konsekwencje:** w każdym `review.md` dalej zapisuję rundy, znaleziska, czas i tokeny recenzenta; reguła zapadnie za pięć ticketów.",
	"- **Zalety:** będzie dowód na większych zmianach, zanim powstanie reguła; pomiar nic nie dokłada, bo `high` jest tańszy.",
	"- **Wady:**",
	"  - Decyzja się opóźnia. Kolejne tickety etapu 5 to M i L, więc pięć ticketów może zająć kilka dni.",
	"  - Księgowanie w `review.md` kosztuje mój czas i kontekst.",
	"",
	"**Alternatywa (1): `high` zostaje regułą.**",
	"- **Zalety:** najprościej i najtaniej, bez dalszego księgowania.",
	"- **Wady:** dowód pochodzi tylko z ticketów S; nie wiemy, czy na M i L recenzja czegoś nie przepuści.",
	"",
	"**Alternatywa (3): powrót do `xhigh`.**",
	"- **Zalety:** to sprawdzone ustawienie bazy.",
	"- **Wady:** droższy przebieg (dokładnej różnicy w $ jeszcze nie policzyłem), a pięć ticketów nie pokazało spadku jakości na `high`.",
	"",
	"Pełna odpowiedź: „2”, „1” albo „3”.",
	"",
	"Jeśli śpisz, odpowiesz rano. W tym czasie, bez Twoich decyzji, mogę zrobić commit `Tools:` z hookiem formy pytania (D-163).",
].join("\n");

const WEIGHED = "**Rekomendacja (1), wybrana po zważeniu zalet i wad obu opcji: a fix ticket.**";
const ONLY_PL = "- **Zależy od Ciebie:** jak ważysz koszt ticketu wobec rzadkiego przypadku; źródła tego nie ważą.";
const MARKER = "Pełna odpowiedź: „1” albo „2”.";
const FIRST = ["- **Zalety:** every deletion rings.", "- **Wady:** one more ticket."];
const SECOND = [
	"**Alternatywa (2): accept the risk.**",
	"- **Zalety:** it costs nothing.",
	"- **Wady:** a deletion is lost.",
];
/**
 * A Polish decision question: its weighing line, its `Zależy od Ciebie:` line, the lines of its options, and the
 * marker that ends it.
 */
const polish = (options, weighing = WEIGHED, only = [ONLY_PL]) => [weighing, ...only, ...options, MARKER].join("\n");
const WELL_FORMED = polish([...FIRST, ...SECOND]);

test("D-187: Fact 4 as sent blocks for the Zależy od Ciebie: line of each question, and with that line it passes", () => {
	const { status, stderr } = stop(FACT_4);
	assert.equal(status, 2);
	assert.match(stderr, /question 1: no `Zależy od Ciebie:` line.*question 2: no `Zależy od Ciebie:` line/s);
	assert.doesNotMatch(stderr, /Zalety:` no|Wady:` no|pair|rekomend`/);
	const withLine = FACT_4.replaceAll(
		"\n**Rekomendacja (",
		"\n**Zależy od Ciebie:** jak ważysz koszt ticketu wobec rzadkiego przypadku.\n\n**Rekomendacja (",
	);
	assert.equal(withLine.match(/Zależy od Ciebie:/g).length, 2);
	assert.deepEqual(stop(withLine), SILENT);
});

test("D-187: an empty Zależy od Ciebie: line blocks", () => {
	const { status, stderr } = stop(polish([...FIRST, ...SECOND], WEIGHED, ["**Zależy od Ciebie:**"]));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: `Zależy od Ciebie:` no\. 1 is empty/);
});

test("D-187: Zależy od Ciebie: brak blocks", () => {
	const { status, stderr } = stop(polish([...FIRST, ...SECOND], WEIGHED, ["- **Zależy od Ciebie:** brak."]));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: `Zależy od Ciebie:` no\. 1 says only `brak\.`/);
});

test("D-187: the block spells the Zależy od Ciebie: line out", () => {
	const { stderr } = stop(polish([...FIRST, ...SECOND], WEIGHED, []));
	assert.match(stderr, /question 1: no `Zależy od Ciebie:` line/);
	assert.match(stderr, /a line such as "\*\*Zależy od Ciebie:\*\* /);
});

test("a message without a Pełna odpowiedź: line passes with no output", () => {
	assert.deepEqual(stop(["R-118 is done.", FIRST[0]].join("\n")), SILENT);
});

test("a marker inside a fenced code block is no question", () => {
	assert.deepEqual(stop([FIRST[0], "```", MARKER, "```"].join("\n")), SILENT);
});

test("a marker after a closed code fence ends a question", () => {
	const { status, stderr } = stop(["```", MARKER, "```", polish(FIRST)].join("\n"));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: 1 pair/);
});

test("a marker after a backtick is no question", () => {
	assert.deepEqual(stop([FIRST[0], `\`${MARKER}\` ends each question.`].join("\n")), SILENT);
});

test("an option without its Wady: line blocks", () => {
	const { status, stderr } = stop(polish([...FIRST, ...SECOND.slice(0, 2)]));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: `Zalety:` no\. 2 has no `Wady:` after it/);
});

test("a Wady: line before its Zalety: line blocks", () => {
	const { status, stderr } = stop(polish([...FIRST, SECOND[0], SECOND[2], SECOND[1]]));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: `Wady:` no\. 2 has no `Zalety:` before it/);
});

test("a question with one pair of Zalety: and Wady: lines blocks", () => {
	const { status, stderr } = stop(polish(FIRST));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: 1 pair of `Zalety:` and `Wady:` lines/);
});

test("a question without a weighing line blocks", () => {
	const { status, stderr } = stop(polish([...FIRST, ...SECOND], "**Rekomendacja (1): a fix ticket.**"));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: no line holds both `rekomend` and `po zważeniu zalet i wad`/);
});

test("the weighing phrase on a line without the recommendation word does not count", () => {
	const weighing = "**Rekomendacja (1): a fix ticket.**\nWybrana po zważeniu zalet i wad obu opcji.";
	assert.match(stop(polish([...FIRST, ...SECOND], weighing)).stderr, /question 1: no line holds both/);
});

test("Wady: brak with no reason blocks", () => {
	const { status, stderr } = stop(polish([...FIRST, ...SECOND.slice(0, 2), "- **Wady:** brak."]));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: `Wady:` no\. 2 says only `brak\.`/);
});

test("Wady: brak with its reason passes", () => {
	assert.deepEqual(
		stop(polish([...FIRST, ...SECOND.slice(0, 2), "- **Wady:** brak, bo nic się nie zmienia."])),
		SILENT,
	);
});

test("an empty label line followed by a deeper list item passes", () => {
	assert.deepEqual(stop(polish([FIRST[0], "- **Wady:**", "", "  - one more ticket.", ...SECOND])), SILENT);
});

test("an empty label line followed by a plain line blocks", () => {
	const { status, stderr } = stop(polish([FIRST[0], "- **Wady:**", "one more ticket.", ...SECOND]));
	assert.equal(status, 2);
	assert.match(stderr, /question 1: `Wady:` no\. 1 is empty/);
});

test("a malformed second question blocks and is named", () => {
	const { status, stderr } = stop(`${WELL_FORMED}\n\n${polish(FIRST)}`);
	assert.equal(status, 2);
	assert.match(stderr, /question 2: /);
	assert.doesNotMatch(stderr, /question 1: /);
});

test("the block asks for the whole question again with the labels and the weighing phrase spelled out", () => {
	const { stderr } = stop(polish(FIRST));
	assert.match(
		stderr,
		/again, whole, in one message, in this form: .*Rekomendacja \(1\), wybrana po zważeniu zalet i wad/,
	);
	assert.match(stderr, /a `Zalety:` line, then a `Wady:` line/);
});

test("after a block a question that still lacks parts passes with a systemMessage", () => {
	const { status, stdout, stderr } = stop(polish(FIRST), { active: true });
	assert.equal(status, 0);
	assert.equal(stderr, "");
	assert.match(JSON.parse(stdout).systemMessage, /^decision-guard: .*the turn ends.*question 1: 1 pair/s);
});

test("after a block a corrected question passes with no output", () => {
	assert.deepEqual(stop(WELL_FORMED, { active: true }), SILENT);
});

test("a Stop input without last_assistant_message passes with a systemMessage", () => {
	const { status, stdout } = hook({ hook_event_name: "Stop", stop_hook_active: false });
	assert.equal(status, 0);
	assert.match(JSON.parse(stdout).systemMessage, /^decision-guard: .*not checked.*no last_assistant_message/);
});

// The Stop branch does string work only, so no message makes it throw; the test injects the fault instead: a preload
// makes `String.prototype.split` throw on a text that holds `FAULT`, which only the message does.
const FAULT = "injected-fault-7f3a";

test("an error while the Stop branch checks a message passes with a systemMessage naming it", () => {
	const preload = join(work, "fault.cjs");
	writeFileSync(
		preload,
		`const split = String.prototype.split;
String.prototype.split = function (...args) {
	if (String(this).includes(${JSON.stringify(FAULT)})) {
		throw new Error(${JSON.stringify(`${FAULT} thrown`)});
	}
	return split.apply(this, args);
};
`,
	);
	const input = { hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: `${FAULT}\n${MARKER}` };
	const { status, stdout } = hook(input, { preload });
	assert.equal(status, 0);
	assert.match(JSON.parse(stdout).systemMessage, new RegExp(`^decision-guard: .*not checked.*${FAULT} thrown`));
});
