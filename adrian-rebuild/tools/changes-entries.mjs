/* PL: Sprawdzanie wpisów changes.md według D-009 i D-138 (Node, bez zależności), wydzielone z check.mjs, żeby dało się
   je testować na fiksturze. Wpis ma nagłówek „YYYY-MM-DD R-NNN tytuł”, pola What, Why, Proof, Measurement, Commit
   i Rollback; kluczem jest temat commitu: `Commit: R-NNN`. Wpis zapisany w HEAD musi mieć na gałęzi ticketu
   (branches.mjs: do R-273 adrian-rebuild, dalej limen-a1.1.0) dokładnie jeden commit z tematem „R-NNN:”, który zmienia changes.md; wpis jeszcze niezacommitowany — zero. Rollback
   to `git revert $(git log --grep …)` z D-009, a gdy ten `--grep` trafia też w commit o innym temacie (linia „R-NNN:”
   w treści), dokładna postać z `awk` po temacie (D-138). Jedyny wyjątek to R-130 z dwoma commitami „R-130:” (D-192:
   pierwszy wypchnięty tylko z dwoma usunięciami), z wpisem w późniejszym. Historię każdej gałęzi czyta raz. Stan: działa; test w
   tools/test-changes-entries.mjs. */
import { spawnSync } from "node:child_process";
import { branchOf } from "./branches.mjs";

export const CHANGES = "adrian-rebuild/changes.md";
const FIELDS = ["What", "Why", "Proof", "Measurement", "Commit", "Rollback"];
/**
 * The tickets with more commits `<id>:` than D-009's one, each by Adrian's decision (D-192: R-130's first commit was
 * pushed holding only its two deletions, and published history is not rewritten); the latest commit carries the entry.
 */
const SPLIT_COMMITS = new Map([["R-130", 2]]);

function git(args, cwd) {
	const result = spawnSync("git", args, { cwd, maxBuffer: 1 << 28 });
	if (result.status !== 0) {
		throw new Error(`git ${args.join(" ")} exited with ${result.status}: ${result.stderr.toString("utf8").trim()}`);
	}
	return result.stdout.toString("utf8");
}

/** The rollback command of D-009; `--` ends the revisions, because `adrian-rebuild` is also a directory of the repo. */
export function rollbackCommand(id, branch = branchOf(id)) {
	return `git revert $(git log --format=%H --grep='^${id}:' ${branch} --)`;
}

/**
 * D-138's rollback command, for a ticket whose D-009 `--grep` also finds another commit: it reverts only the commits
 * whose subject's first word is `<id>:`.
 */
export function exactRollbackCommand(id, branch = branchOf(id)) {
	return `git revert $(git log --format='%H %s' ${branch} -- | awk '$2 == "${id}:" {print $1}')`;
}

/**
 * The history of `branch` that the entries are checked against, read once per branch: a `git log` per entry took 28 s
 * of a 30 s run at 276 entries. `carriers` are the commits that change changes.md.
 */
function historyOf(branch, cwd) {
	const commits = git(["log", "--format=%H%x1f%s%x1f%B%x1e", branch, "--"], cwd)
		.split("\x1e")
		.map((record) => record.trimStart().split("\x1f"))
		.filter((parts) => parts.length === 3)
		.map(([commit, subject, message]) => ({ commit, subject, lines: message.split("\n") }));
	const carriers = git(["log", "--full-history", "--format=%H", branch, "--", CHANGES], cwd);
	return { commits, carriers: new Set(carriers.split("\n").filter(Boolean)) };
}

/**
 * The commits whose subject's first word is `<id>:`, the commits D-009 keys an entry by (D-138 (1)): the words split as
 * `awk` splits them, so `exactRollbackCommand` reverts exactly the commits counted here.
 */
function commitsFor(id, { commits }) {
	return commits.filter(({ subject }) => subject.trim().split(/[ \t]+/)[0] === `${id}:`).map(({ commit }) => commit);
}

/**
 * The Rollback an entry must name (D-138 (2)): D-009's while every commit its `--grep` finds is a commit of the ticket,
 * since `--grep` matches any line of a message, so a body line `<id>: …` of another commit would be reverted too.
 */
function expectedRollback(id, branch, history) {
	const ticket = new Set(commitsFor(id, history));
	const grepped = history.commits.filter(({ lines }) => lines.some((line) => line.startsWith(`${id}:`)));
	return grepped.every(({ commit }) => ticket.has(commit))
		? rollbackCommand(id, branch)
		: exactRollbackCommand(id, branch);
}

/** The entries of a changes.md text: `## YYYY-MM-DD R-NNN <title>` and its `- Field: value` lines; fences skipped. */
export function parseEntries(text) {
	return text
		.replace(/^```[\s\S]*?^```/gm, "")
		.split(/^## /m)
		.slice(1)
		.map((block) => {
			const heading = block.slice(0, block.indexOf("\n"));
			const fields = Object.fromEntries(
				[...block.matchAll(/^- (\w+): (.+)$/gm)].map(([, name, value]) => [name, value]),
			);
			return { heading, id: heading.match(/^\d{4}-\d{2}-\d{2} (R-\d{3}) \S/)?.[1], fields };
		});
}

function checkFields({ id, fields }, errors, { branch, history }) {
	for (const name of FIELDS.filter((field) => !fields[field])) {
		errors.push(`${CHANGES}: ${id}: missing field ${name}`);
	}
	if (fields.Commit !== undefined && fields.Commit !== id) {
		errors.push(`${CHANGES}: ${id}: Commit is "${fields.Commit}", expected "${id}" (D-009)`);
	}
	const rollback = expectedRollback(id, branch, history);
	if (fields.Rollback !== undefined && !fields.Rollback.includes(rollback)) {
		errors.push(`${CHANGES}: ${id}: Rollback does not say ${rollback} (D-009, D-138)`);
	}
	const measurement = /^(measured|unmeasured \(plan\.md → Measurement: M-\d{2}.*\))$/;
	if (fields.Measurement !== undefined && !measurement.test(fields.Measurement)) {
		errors.push(`${CHANGES}: ${id}: Measurement is not "measured" or "unmeasured (plan.md → Measurement: M-NN)"`);
	}
}

/**
 * Errors of every entry. `text` is the working copy, `headText` the copy at HEAD; `folders` are the ticket folder
 * names; `done` holds the IDs whose plan status is `done`. An entry's branch comes from its ID (D-300).
 */
export function checkEntries({ text, headText, folders, done, cwd = "." }) {
	const errors = [];
	const committed = new Set(parseEntries(headText).map(({ id }) => id));
	const seen = new Set();
	const histories = new Map();
	for (const entry of parseEntries(text)) {
		const { heading, id } = entry;
		if (id === undefined) {
			errors.push(`${CHANGES}: heading "${heading}" is not "YYYY-MM-DD R-NNN <title>"`);
			continue;
		}
		if (seen.has(id)) {
			errors.push(`${CHANGES}: ${id} has more than one entry`);
		}
		seen.add(id);
		const branch = branchOf(id);
		if (!histories.has(branch)) {
			histories.set(branch, historyOf(branch, cwd));
		}
		const history = histories.get(branch);
		checkFields(entry, errors, { branch, history });
		if (!folders.some((folder) => folder.startsWith(`${id}-`))) {
			errors.push(`${CHANGES}: ${id}: no ticket folder adrian-rebuild/${id}-<slug>/`);
		}
		if (!done.has(id)) {
			errors.push(`${CHANGES}: ${id} is not a done ticket of plan.md`);
		}
		const commits = commitsFor(id, history);
		const expected = SPLIT_COMMITS.get(id) ?? 1;
		if (!committed.has(id) && commits.length >= expected) {
			errors.push(
				`${CHANGES}: ${id}: ${commits.length} commit(s) "${id}:" exist, but the entry is not in HEAD (D-009)`,
			);
		} else if (committed.has(id) && commits.length !== expected) {
			const rule = expected === 1 ? "exactly one (D-009)" : `exactly ${expected} (D-192)`;
			errors.push(`${CHANGES}: ${id}: ${commits.length} commits "${id}:" on ${branch}, expected ${rule}`);
		} else if (committed.has(id) && !history.carriers.has(commits[0])) {
			errors.push(`${CHANGES}: ${id}: commit ${commits[0]} does not carry the entry (D-009)`);
		}
	}
	return errors;
}
