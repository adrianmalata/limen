/* PL: Test reguł wierszy ticketów i plików ticket.md (tools/ticket-rules.mjs, D-054) na napisach, bez repozytorium.
   Sprawdza status `ready` z ticket.md albo wpisem decyzji, `Run` = `night` ticketu pair z zapisanymi wyborami,
   wyciąganie poleceń kryteriów (tylko „`polecenie` → exit”) i dopasowanie poleceń do allow-listy Claude Code
   według faktów z nocnych logów: goły program pasuje do reguły z „ *”, każda część złożonego polecenia osobno,
   `$`, przekierowanie i reguła deny odrzucają; ścieżka w jednym spanie z `git rm` albo `git mv` w `## Change`
   ticketu `ready` lub `active` jest błędem (D-099), także za blokiem kodu z backtickami (D-264), tak jak plik
   testu albo pathspec `git grep` z kryterium, który nie istnieje i nie stoi sam w spanie `## Change` (D-105);
   wzorzec grepa, magia pathspeca, opcje, plik po `--out` (D-146 (7)) i globy nie są sprawdzane.
   Ticket `ready` albo `active` z `pi` albo `bridge` w kolumnie API bez istniejącej ścieżki pod
   `adrian-rebuild/input/vendor/` w osobnym spanie jest błędem; ścieżka z numerem linii jest
   sprawdzana bez niego, a sam katalog vendor ani polecenie z taką ścieżką się nie liczą (D-209 (1)). Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-ticket-rules.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReady, checkRuns, criteria, loadPermissions, refusal, STATUS, section } from "./ticket-rules.mjs";

const settings = (allow, deny = []) =>
	loadPermissions(JSON.stringify({ permissions: { allow: allow.map((rule) => `Bash(${rule})`), deny } }));
const listed = settings(
	[
		"git status *",
		"git grep *",
		"sort *",
		"node --test *",
		"node adrian-rebuild/tools/fails-before.mjs *",
		"git apply --include=*",
	],
	["Bash(* --no-verify*)"],
);

const row = (fields) => ({
	ID: "R-017",
	Stage: "2",
	Depends: "—",
	Mode: "delegated",
	Run: "night",
	API: "—",
	Status: "planned",
	...fields,
});
const ticketText = (acceptance, decisions = "") =>
	`# R-017 Title\n## Problem\n## Change\n## Out of scope\n## Acceptance\n${acceptance}\n## Migration\n## Risk\n## Rollback\n## Decisions\n${decisions}`;
const file = (text) => new Map([["R-017", { path: "adrian-rebuild/R-017-x/ticket.md", text }]]);
const decisions =
	"- 2026-11-20 D-055 (Adrian): R-017 keeps its name.\n  More text.\n- 2026-11-20 D-056 (Adrian): other.\n";

test("A command that an allow rule matches is let through", () => {
	assert.equal(refusal("node --test test/boundary.test.ts", listed), undefined);
});

test("A trailing ' *' of a rule also matches the bare command, as the night logs show", () => {
	assert.equal(refusal("node adrian-rebuild/tools/fails-before.mjs", listed), undefined);
});

test("A trailing ' *' of a rule needs a space before the rest of the command", () => {
	assert.match(refusal("git statusx", listed), /no allow rule/);
});

test("A star inside a rule matches any text", () => {
	assert.equal(refusal("git apply --include=src/a.ts node_modules/.rebuild-review/R-017.diff", listed), undefined);
});

test("A command that no allow rule matches is refused with its part named", () => {
	assert.match(refusal("git --version", listed), /git --version.*no allow rule/);
	assert.match(refusal("TMPDIR=/x node --test a.test.ts", listed), /no allow rule/);
});

test("Every part of a compound command must match a rule", () => {
	assert.equal(refusal("git grep -n a -- src | sort -u", listed), undefined);
	assert.match(refusal("git status --short && npm publish", listed), /npm publish/);
	assert.match(refusal("git status --short; npm publish", listed), /npm publish/);
});

test("A single & splits the command, so the part after it must match a rule too", () => {
	assert.match(refusal("git status --short & npm publish", listed), /`npm publish` matches no allow rule/);
});

test("An operator inside quotes does not split the command", () => {
	assert.equal(refusal("git grep -n -E 'jg|jevgrep; x' -- src", listed), undefined);
	assert.equal(refusal('git grep -n "a && b" -- src', listed), undefined);
});

test("A deny rule refuses a command that an allow rule matches", () => {
	assert.match(refusal("git status --no-verify", listed), /deny rule/);
});

test("A variable or command expansion outside single quotes is refused", () => {
	const echo = settings(["echo *", "git grep *"]);
	assert.match(refusal('echo "exit $?"', echo), /expansion/);
	assert.match(refusal("echo $(git rev-parse HEAD)", echo), /expansion/);
	assert.equal(refusal("git grep -n 'end$' -- src", echo), undefined);
});

test("A redirection is refused (D-016)", () => {
	assert.match(refusal("node --test a.test.ts > out.txt", listed), /redirection/);
	assert.match(refusal("node --test a.test.ts 2>&1", listed), /redirection/);
});

test("An unbalanced quote is refused", () => {
	assert.match(refusal("git grep -n 'open -- src", listed), /quote/);
});

test("Only the Bash rules of the settings are read", () => {
	const permissions = loadPermissions(
		JSON.stringify({ permissions: { allow: ["Edit(/**)", "Agent(rebuild-reviewer)", "Bash(ls *)"], deny: [] } }),
	);
	assert.equal(permissions.allow.length, 1);
});

test("Settings that are not valid JSON throw", () => {
	assert.throws(() => loadPermissions("{"));
});

test("An ask rule refuses, since dontAsk mode refuses what it would ask", () => {
	const asking = loadPermissions(
		JSON.stringify({ permissions: { allow: ["Bash(git *)"], ask: ["Bash(git push *)"] } }),
	);
	assert.match(refusal("git push origin adrian-rebuild", asking), /ask rule Bash\(git push \*\)/);
	assert.equal(refusal("git status", asking), undefined);
});

test("A bare Bash rule stands for every command", () => {
	const all = loadPermissions(JSON.stringify({ permissions: { allow: ["Bash"] } }));
	assert.equal(refusal("npm publish", all), undefined);
	const none = loadPermissions(JSON.stringify({ permissions: { allow: ["Bash(git *)"], deny: ["Bash"] } }));
	assert.match(refusal("git status", none), /deny rule Bash/);
});

test("A criterion's commands are the backticked spans followed by → exit", () => {
	const text = ticketText(
		"- AC-1: `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `outcome.md` → `## Fails before` holds it.",
	);
	assert.deepEqual(criteria(text)[0].commands, ["node adrian-rebuild/tools/fails-before.mjs"]);
});

test("A criterion's wrapped lines are joined, so a wrapped command is read whole", () => {
	const text = ticketText("- AC-1: `node --test a.test.ts` → exit 0; `git grep -n x --\n  src` → exit 1 (wrapped).");
	assert.deepEqual(criteria(text)[0].commands, ["node --test a.test.ts", "git grep -n x -- src"]);
});

test("A criterion line without its colon still counts, so its command is checked", () => {
	const text = ticketText("- AC-1: `ls` → exit 0\n- AC-2 `node seat/deploy.ts` → exit 2");
	assert.deepEqual(criteria(text)[1], { id: "AC-2", judgment: false, commands: ["node seat/deploy.ts"] });
});

test("A criterion marked (judgment) is a judgment, and the others are not", () => {
	const text = ticketText("- AC-1: `ls` → exit 0\n- AC-2 (judgment): `src/a.ts` → reads well.");
	assert.deepEqual(
		criteria(text).map(({ id, judgment }) => ({ id, judgment })),
		[
			{ id: "AC-1", judgment: false },
			{ id: "AC-2", judgment: true },
		],
	);
});

test("The status column accepts ready, with or without the decisions it names", () => {
	for (const status of ["ready", "ready (D-055)", "ready (D-055, D-056)", "planned", "dropped (by Adrian)"]) {
		assert.match(status, STATUS);
	}
	for (const status of ["ready ()", "ready (R-016)", "ready(D-055)", "Ready"]) {
		assert.doesNotMatch(status, STATUS);
	}
});

test("A ready ticket whose dependencies are done needs its ticket.md", () => {
	const tickets = [row({ Status: "ready (D-055)" })];
	assert.match(checkReady(tickets, { files: new Map(), decisions }).join("\n"), /R-017.*ticket\.md/);
	assert.deepEqual(checkReady(tickets, { files: file(ticketText("- AC-1: `ls` → exit 0")), decisions }), []);
});

test("A ready ticket whose dependencies are not done needs its ticket.md or a named decision entry", () => {
	const tickets = (status) => [row({ ID: "R-016", Status: "planned" }), row({ Depends: "R-016", Status: status })];
	const check = (status) => checkReady(tickets(status), { files: new Map(), decisions }).join("\n");
	assert.equal(check("ready (D-055)"), "");
	assert.match(check("ready"), /R-017.*ready \(D-NNN\)/);
	assert.match(check("ready (D-056)"), /D-056 does not name R-017/);
	assert.match(check("ready (D-099)"), /D-099 is no entry/);
	assert.equal(checkReady(tickets("ready"), { files: file(ticketText("")), decisions }).join(""), "");
});

test("A criterion of a ready or active ticket names a command with its exit code", () => {
	const text = ticketText("- AC-1: the test fails before the change.\n- AC-2 (judgment): reads well.");
	for (const status of ["ready", "active"]) {
		const errors = checkReady([row({ Status: status })], { files: file(text), decisions });
		assert.deepEqual(errors.length, 1);
		assert.match(errors[0], /AC-1.*no command/);
	}
});

test("A criterion command of a ready or active ticket must pass the allow-list when it is given", () => {
	const text = ticketText("- AC-1: `node --test a.test.ts` → exit 0; `node seat/deploy.ts` → exit 2");
	for (const status of ["ready", "active"]) {
		const errors = checkReady([row({ Status: status })], { files: file(text), decisions, permissions: listed });
		assert.deepEqual(errors.length, 1);
		assert.match(errors[0], /R-017-x\/ticket\.md: AC-1: `node seat\/deploy\.ts`.*no allow rule/);
	}
	assert.deepEqual(checkReady([row({ Status: "ready" })], { files: file(text), decisions }), []);
});

test("D-099 (2): a ready or active ticket names each deleted or moved path of ## Change in its own backticks", () => {
	const withChange = (change) => ticketText("- AC-1: `ls` → exit 0").replace("## Change\n", `## Change\n${change}\n`);
	const joined = withChange("(h) Cuts: `git rm docs/seat/quota-resume.ts`; and `git mv a/b.ts c/d.ts`.");
	for (const status of ["ready", "active"]) {
		const errors = checkReady([row({ Status: status })], { files: file(joined), decisions });
		assert.deepEqual(errors.length, 2);
		assert.match(errors[0], /R-017-x\/ticket\.md: ## Change: `git rm docs\/seat\/quota-resume\.ts`.*own backticks/);
	}
	const apart = withChange("(h) Cuts: `docs/seat/quota-resume.ts` with `git rm`; `picture/` with `git rm -r`.");
	assert.deepEqual(checkReady([row({ Status: "ready" })], { files: file(apart), decisions }), []);
	assert.deepEqual(checkReady([row({ Status: "done" })], { files: file(joined), decisions }), []);
});

// regression: 6844313e (R-078's ticket.md): the backticks of a text quoted in a fence shifted the pairing of the spans
// after it, so its one-span `git rm` of four goldens passed the check and voided the implementer's run.
test("D-264: a git rm span after a fenced text of ## Change is found", () => {
	const fenced = "1. The text:\n\n   ```\n   Write `a` and ` / ` between.\n   ```\n\n2. `git rm docs/x.md docs/y.md`.";
	const text = ticketText("- AC-1: `ls` → exit 0").replace("## Change\n", `## Change\n${fenced}\n`);
	const errors = checkReady([row({ Status: "active" })], { files: file(text), decisions });
	assert.deepEqual(errors.length, 1);
	assert.match(errors[0], /## Change: `git rm docs\/x\.md docs\/y\.md`.*own backticks/);
});

test("D-105: a file that a ready or active criterion names must exist", () => {
	const text = ticketText("- AC-6: `node --test test/cli/prune.test.ts` → exit 0");
	for (const status of ["ready", "active"]) {
		const errors = checkReady([row({ Status: status })], { files: file(text), decisions, exists: () => false });
		assert.deepEqual(errors.length, 1);
		assert.match(errors[0], /R-017-x\/ticket\.md: AC-6: names the file test\/cli\/prune\.test\.ts, which does not/);
	}
	assert.deepEqual(checkReady([row({ Status: "ready" })], { files: file(text), decisions, exists: () => true }), []);
});

test("A test file the ticket creates counts once ## Change names it alone in backticks", () => {
	const check = (change) => {
		const text = ticketText("- AC-1: `node --test test/cli/stats.test.ts` → exit 0").replace(
			"## Change\n",
			`## Change\n${change}\n`,
		);
		return checkReady([row({ Status: "ready" })], { files: file(text), decisions, exists: () => false });
	};
	assert.deepEqual(check("(d) Tests, in the new `test/cli/stats.test.ts`."), []);
	assert.deepEqual(check("(d) A new folder `test/cli/` of scenario tests."), []);
	assert.equal(check("(d) The fixture of `test/cli/stats.test.ts:12` moves.").length, 1);
	assert.equal(check("(d) Tests, in the new ` test/cli/stats.test.ts `.").length, 1);
});

test("Only the files of a criterion's test runs and grep pathspecs are looked up, not a pattern, magic, option or glob", () => {
	const text = ticketText(
		"- AC-1: `node --test 'test/**/*.test.ts'` → exit 0; " +
			"`git grep -q land.test.ts -- src/a.ts ':!test/b.test.ts' 'seat/*.sh'` → exit 1; " +
			"`git grep -q -e '--json' -- test/f.test.ts` → exit 1\n" +
			"- AC-2: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0; " +
			"`node --test --test-concurrency=1 adrian-rebuild/tools/test-gate.mjs test/c.test.ts` → exit 0\n" +
			"- AC-3: `node --test test/d.test.ts&& git status` → exit 0; " +
			"`node adrian-rebuild/tools/fails-before.mjs test/e.test.ts` → exit 0",
	);
	const asked = [];
	const exists = (path) => {
		asked.push(path);
		return true;
	};
	assert.deepEqual(checkReady([row({ Status: "active" })], { files: file(text), decisions, exists }), []);
	assert.deepEqual(asked, [
		"src/a.ts",
		"test/f.test.ts",
		"adrian-rebuild/tools/test-pre-push.sh",
		"adrian-rebuild/tools/test-gate.mjs",
		"test/c.test.ts",
		"test/d.test.ts",
		"test/e.test.ts",
	]);
});

test("Tickets of other statuses keep their criteria unchecked", () => {
	const text = ticketText(
		"- AC-1: `node seat/deploy.ts` → exit 2; `node --test test/gone.test.ts` → exit 0\n- AC-2: no command here.",
	);
	for (const status of ["planned", "blocked", "done", "dropped (by Adrian)"]) {
		const context = { files: file(text), decisions, permissions: listed, exists: () => false };
		assert.deepEqual(checkReady([row({ Status: status })], context), []);
	}
});

test("Run follows from the mode and the dependencies of the stage", () => {
	const tickets = [
		row({ ID: "R-016" }),
		row({ ID: "R-017", Mode: "pair", Run: "day-after", Depends: "R-016" }),
		row({ ID: "R-018", Mode: "pair", Run: "day" }),
	];
	assert.deepEqual(checkRuns(tickets, new Map()), []);
	assert.match(checkRuns([row({ Run: "day" })], new Map()).join(""), /R-017: Run is "day".*"night"/);
});

test("A delegated ticket may not depend on a pair ticket of its stage (D-011)", () => {
	const pairFirst = [row({ ID: "R-016", Mode: "pair", Run: "day" }), row({ Depends: "R-016" })];
	assert.match(checkRuns(pairFirst, new Map()).join(""), /R-017: delegated, but depends on the pair ticket/);
});

test("A ticket on a cycle of dependencies is an error", () => {
	const cycle = [row({ ID: "R-016", Depends: "R-017" }), row({ Depends: "R-016" })];
	assert.match(checkRuns(cycle, new Map()).join(""), /lies on a cycle/);
});

test("A pair ticket after a night pair ticket of its stage runs day-after", () => {
	const answered = { path: "adrian-rebuild/R-016-x/ticket.md", text: ticketText("", "- 2026-11-20 (Adrian): 1a.\n") };
	const files = new Map([["R-016", answered]]);
	const tickets = (run) => [
		row({ ID: "R-016", Mode: "pair", Run: "night" }),
		row({ Mode: "pair", Run: run, Depends: "R-016" }),
	];
	assert.deepEqual(checkRuns(tickets("day-after"), files), []);
	assert.match(checkRuns(tickets("day"), files).join(""), /R-017: Run is "day".*"day-after"/);
});

test("A pair ticket may run at night once its ticket.md records its choices (D-054 (3))", () => {
	const pair = [row({ Mode: "pair", Run: "night" })];
	const answered = file(ticketText("", "- 2026-11-20 (Adrian, the variants sheet): 1a 2b.\n"));
	assert.deepEqual(checkRuns(pair, answered), []);
	assert.match(checkRuns(pair, new Map()).join(""), /R-017: Run is "night".*D-054 \(3\)/);
	assert.match(checkRuns(pair, file(ticketText("", "none yet\n"))).join(""), /D-054 \(3\)/);
});

test("section ignores a heading inside a fenced block", () => {
	const text = "## A\none\n```\n## B\n```\ntwo\n## C\nthree\n";
	assert.equal(section(text, "A"), "one\n```\n## B\n```\ntwo\n");
	assert.equal(section(text, "B"), "");
});

test("D-146 (7): a criterion's fails-before run with --out names its tests, not the --out file", () => {
	const text = ticketText(
		"- AC-1: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-001.fails " +
			"test/e.test.ts` → exit 0",
	);
	const asked = [];
	const exists = (path) => {
		asked.push(path);
		return true;
	};
	assert.deepEqual(checkReady([row({ Status: "active" })], { files: file(text), decisions, exists }), []);
	assert.deepEqual(asked, ["test/e.test.ts"]);
});

const BRIDGE_TARBALL = "adrian-rebuild/input/vendor/vanillagreen-pi-claude-bridge-5.0.3.tgz";
const quoting = (problem) =>
	file(ticketText("- AC-1: `ls` → exit 0").replace("## Problem\n", `## Problem\n${problem}\n`));

test("D-209 (1): a ready ticket whose API names the bridge needs a path under adrian-rebuild/input/vendor/", () => {
	const tickets = [row({ Status: "ready", API: "bridge" })];
	const errors = checkReady(tickets, { files: quoting("The bridge defers a steer."), decisions });
	assert.deepEqual(errors.length, 1);
	assert.match(errors[0], /^adrian-rebuild\/R-017-x\/ticket\.md: API "bridge": .*no path under .*D-209 \(1\)/);
	const named = quoting(`The bridge defers a steer (\`${BRIDGE_TARBALL}\`).`);
	assert.deepEqual(checkReady(tickets, { files: named, decisions }), []);
});

test("D-209 (1): a vendored path counts only when it exists, once exists is given", () => {
	const tickets = [row({ Status: "ready", API: "bridge" })];
	const files = quoting("`adrian-rebuild/input/vendor/pi-claude-bridge/src/index.ts` defers a steer.");
	const errors = checkReady(tickets, { files, decisions, exists: () => false });
	assert.deepEqual(errors.length, 1);
	assert.match(errors[0], /API "bridge": .*vendor\/pi-claude-bridge\/src\/index\.ts.*D-209 \(1\)/);
	assert.deepEqual(checkReady(tickets, { files, decisions, exists: () => true }), []);
});

test("D-209 (1): a vendored path with a line reference is looked up without it", () => {
	const source = "adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js";
	const asked = [];
	const exists = (path) => {
		asked.push(path);
		return path === source;
	};
	const files = quoting(`Pi queues a steer (\`${source}:120-134\`).`);
	assert.deepEqual(checkReady([row({ Status: "ready", API: "pi" })], { files, decisions, exists }), []);
	assert.deepEqual(asked, [source]);
});

test("D-209 (1): the vendor folder itself, or a command that holds a vendored path, names no vendored path", () => {
	const files = quoting(`Quoted from \`adrian-rebuild/input/vendor/\` (\`tar -xzf ${BRIDGE_TARBALL}\`).`);
	const errors = checkReady([row({ Status: "ready", API: "bridge" })], { files, decisions, exists: () => true });
	assert.deepEqual(errors.length, 1);
	assert.match(errors[0], /no path under/);
});

test("D-209 (1): an active ticket whose API names Pi with systemd is checked", () => {
	const errors = checkReady([row({ Status: "active", API: "pi, systemd" })], { files: quoting(""), decisions });
	assert.deepEqual(errors.length, 1);
	assert.match(errors[0], /API "pi, systemd": .*D-209 \(1\)/);
});

test("D-209 (1): a ticket with no Pi or bridge in its API, or not ready or active, needs no vendored path", () => {
	const context = { files: quoting(""), decisions, exists: () => false };
	for (const API of ["—", "herdr", "herdr, systemd"]) {
		assert.deepEqual(checkReady([row({ Status: "ready", API })], context), []);
	}
	for (const Status of ["done", "planned"]) {
		assert.deepEqual(checkReady([row({ Status, API: "pi" })], context), []);
	}
});
