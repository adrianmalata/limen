/**
 * The research account's seat tool (G1.11, G2 B2c, D-251 (7), (14), R-201, R-210): root's install of the spool, where
 * `limen research submit` of the agents' account queues a question's request (src/research/requests.ts), of the
 * service that scans every request of the spool again on the research account, outside the agents' account, since a
 * job of that account can write the spool past the submit, and of the runner, which runs a queued question's
 * researchers and its judge. A scan takes the spool's files one at a time in name order through the one reader of a
 * request, which follows no link. A request whose project's published copy has the research module on and the routes
 * of its runs, the researchers' and the judge's, and which the scanner passes (src/research/scanner.ts), gets its
 * results folder and is written whole with those routes into the account's queue; any other request leaves its
 * refusal's code and message, with no text of the question (A-008), in `refused/`, where the agents' side reads it
 * (R-202); either way the spool's file goes after the writes, so the agents' side always finds one of the three. Any
 * other entry goes with a journal line and no refusal, since it names no project, and a temporary file of the
 * atomic-write module stays. The scan finds the copy by the project's id, which the reader checked against the
 * request's root, since its unit hides every home. Then the scan, which runs no model, advances each queued question
 * (src/research/runs.ts): it hands the runner run 1, collects a run the runner ended with the route it was handed,
 * fetches the cited sources of a done researcher's run into its results folder (src/research/fetch.ts, R-211), hands
 * it run 2 once run 1 is done and its sources are fetched, and run 3, the judge's, once run 2 is too (§6, R-214); it
 * removes the question from the queue once run 3 is collected or a run failed with a kind other than `quota`, and once
 * a day prunes old results and refusals (R-202 B10 (a)). A run the 5-hour limit stopped keeps its question in the
 * queue: a later spool request for it, which the agents' research step writes 5 minutes after the reset, removes that
 * collected run, never before its end's reset, so the run is handed again, and any other request for a question the
 * queue holds goes as a duplicate (R-216). The runner, a unit of its own in a sandbox, runs one
 * hand-off's engine a run (src/research/engine-run.ts). The agents' seat sweep files the collected reports and the
 * judgment on the project's `main` (src/runtime/research-step.ts, R-202).
 *
 *   node /opt/limen/seat/research-account.ts scan
 *       the scan's service, every minute, on the research account
 *   node /opt/limen/seat/research-account.ts run
 *       the runner's service, every minute, on the research account
 *   node /opt/limen/seat/research-account.ts install --account <name> --agents <name>
 *       root, once: the spool, the units and the timers
 *   node /opt/limen/seat/research-account.ts units --account <name>
 *       root, from seat/deploy.ts: this version's units
 */
import { existsSync, realpathSync, type Stats } from "node:fs";
import { lstat, readdir, readFile, realpath, rmdir, stat, unlink } from "node:fs/promises";
import { basename, dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWrite } from "../src/atomic-write.ts";
import { limitMilliseconds } from "../src/limit-registry.ts";
import { stepFailure } from "../src/operation.ts";
import {
	environmentError,
	failureOf,
	LimenError,
	type Refusal,
	refused,
	usageError,
	worstFailure,
} from "../src/outcome.ts";
import { moduleOnInCopy, switchPlace } from "../src/project/modules.ts";
import { copyRootOf } from "../src/project/published-copy.ts";
import { copyResearchRoutes, type ResearchRoutes } from "../src/project/routes.ts";
import { runResearchRun } from "../src/research/engine-run.ts";
import { fetchSources } from "../src/research/fetch.ts";
import {
	entryKind,
	isQueued,
	pruneRefusals,
	type QuestionRequest,
	type QueuedRequest,
	queuedFile,
	queuedNames,
	queueRequest,
	type RequestRefusal,
	readQueuedRequest,
	readSpoolRequest,
	refuseRequest,
	removeQueued,
	researchState,
	spoolFolder,
} from "../src/research/requests.ts";
import {
	collectedPath,
	collectRun,
	endPath,
	handOffFile,
	handOffName,
	hasSourcesIndex,
	hasWorkFolder,
	JUDGE_RUN,
	makeResultsFolder,
	pruneResults,
	RESEARCHER_RUNS,
	type RunEnd,
	type RunKey,
	readCollected,
	readEnd,
	readHandOff,
	removeCollected,
	removeHandOff,
	runWords,
	workFolder,
	writeHandOff,
} from "../src/research/runs.ts";
import { scanQuestion } from "../src/research/scanner.ts";
import { bestEffort, type SideError, type SyncSideFailureSink } from "../src/side.ts";
import { missingPath } from "../src/system-error.ts";
import { type AccountEntry, accountEntry } from "./accounts.ts";
import { failed, type Runner, runProgram, why } from "./program.ts";
import { readRegistry, registryOf, registryPaths } from "./registries.ts";
import { unreadable } from "./running-jobs.ts";
import {
	counted,
	printable,
	reason,
	requiredText,
	type SeatOutcome,
	toolOutcome,
	unreadablePath,
} from "./tool-outcome.ts";
import { accountName, placeSystemUnits, RESEARCH_RUN_TIMER, RESEARCH_TIMER, researchUnitFiles } from "./units.ts";

const SCRIPT = "/opt/limen/seat/research-account.ts";
const ACCOUNT_FLAGS = "--account <research account>";
const INSTALL_FLAGS = `${ACCOUNT_FLAGS} --agents <agents' account>`;
const INSTALL = `node ${SCRIPT} install ${INSTALL_FLAGS}`;
const USAGE = [
	`usage: node ${SCRIPT} scan`,
	`       node ${SCRIPT} run`,
	`       node ${SCRIPT} install ${INSTALL_FLAGS}`,
	`       node ${SCRIPT} units ${ACCOUNT_FLAGS}`,
].join("\n");
/**
 * The modes of the spool (R-201 B1 as Decision 6 amends it): its owner, the research account, reads, lists and removes;
 * the agents' group makes files in it and reads it, since the atomic-write module's folder sync opens the folder to
 * read once a request is placed (src/atomic-write.ts); and the sticky bit keeps each file from being removed by any
 * account but its own and the folder's owner. Every file there is the agents' account's own, so its listing shows only
 * what it made.
 */
const SPOOL_MODE = "1770";
/** The end of the name of the atomic-write module's temporary file, which the scan leaves (src/atomic-write.ts). */
const TEMPORARY = ".tmp";
/**
 * The system tools the install needs, declared here and checked by the install before it changes anything (T-12), each
 * by a call that only prints its version.
 */
const SEAT_TOOLS: ReadonlyArray<{ readonly probe: readonly [string, ...string[]]; readonly need: string }> = [
	{ probe: ["setfacl", "--version"], need: "the install gives the spool its default ACL (the package acl)" },
	{ probe: ["systemd-analyze", "--version"], need: "the install verifies the units before they are loaded (D-010)" },
	{ probe: ["systemctl", "--version"], need: "the install reloads the units and enables the timers" },
];
/**
 * The folders the runner's unit hides (`ProtectHome=yes`, seat/units.ts): a project root below neither is one it could
 * read, so the install and the units step refuse it (B12).
 */
const HIDDEN_HOMES = ["/home", "/root"] as const;

export type ResearchInput = {
	/** The command-line arguments: the subcommand and its flags. */
	readonly args: readonly string[];
	/** The password file, whose lines name the accounts and their homes. */
	readonly passwd: string;
	/** The user id this runs as, and the one that counts as root's: 0 on the seat; a test gives its own. */
	readonly uid: number;
	readonly rootUid: number;
	readonly run: Runner;
	/** The folder of the system manager's units. */
	readonly unitFolder: string;
};

/** The two accounts of `install`: the research account, which runs the scan, and the agents' account. */
type Accounts = { readonly account: string; readonly agents: string };

/**
 * The tool's exit code and its text, each line made safe for root's terminal and the journal; only the entry point sets
 * the code.
 */
export async function runResearch(input: ResearchInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const stdout = () => said.map((line) => `${printable(line, "escape")}\n`).join("");
	return toolOutcome(
		async () => {
			await perform(input, said);
			return { code: 0, stdout: stdout(), stderr: "" };
		},
		(failure) => ({ ...failure, stdout: stdout() }),
	);
}

async function perform(input: ResearchInput, said: string[]): Promise<void> {
	const [command, ...rest] = input.args;
	switch (command) {
		case "scan":
			if (rest.length > 0) {
				throw usage("BAD_ARGUMENT", `scan takes no arguments (given: ${rest.join(" ")})`);
			}
			return scan(said);
		case "run":
			if (rest.length > 0) {
				throw usage("BAD_ARGUMENT", `run takes no arguments (given: ${rest.join(" ")})`);
			}
			return runner(said);
		case "install": {
			const flags = accountFlags(rest, ["--account", "--agents"], INSTALL_FLAGS);
			return install(input, { account: flags.get("--account") ?? "", agents: flags.get("--agents") ?? "" }, said);
		}
		case "units":
			return refreshUnits(input, accountFlags(rest, ["--account"], ACCOUNT_FLAGS).get("--account") ?? "", said);
		default:
			throw command === undefined
				? usage("BAD_ARGUMENT", "no subcommand")
				: usage("UNKNOWN_COMMAND", `unknown subcommand ${JSON.stringify(command)}`);
	}
}

/**
 * A usage error (exit 2) with the code `code`: what is wrong, `problem`, then the usage lines, which are its step, so
 * no other step follows them (R-225 `outcome.md`, Deviation 2).
 */
function usage(code: string, problem: string): Refusal {
	return usageError(code, `${problem}\n${USAGE}`);
}

/**
 * The account each flag of `flags` names in `rest`: each flag once with its account, in any order, and nothing else;
 * `expected` is how the usage error writes them.
 */
function accountFlags(
	rest: readonly string[],
	flags: readonly string[],
	expected: string,
): ReadonlyMap<string, string> {
	const given = new Map<string, string>();
	const wrong = () =>
		usage("BAD_ARGUMENT", `expected ${expected} (given: ${rest.length === 0 ? "nothing" : rest.join(" ")})`);
	for (let index = 0; index < rest.length; index += 2) {
		const [flag = "", name] = [rest[index], rest[index + 1]];
		if (!flags.includes(flag) || given.has(flag) || name === undefined) {
			throw wrong();
		}
		if (!accountName(name)) {
			throw usage(
				"BAD_ACCOUNT_NAME",
				`${JSON.stringify(name)} is not a system account name (lower-case letters, digits, - and _)`,
			);
		}
		given.set(flag, name);
	}
	if (given.size !== flags.length) {
		throw wrong();
	}
	return given;
}

/**
 * Root's install (R-201 Change 1, R-210 Change 6): it refuses before any change unless it runs as root, both accounts
 * exist, the research account is its own (`requireOwnAccount`), no registered project root lies outside the homes
 * the runner's unit hides (`refuseVisibleRoots`, B12), and every seat tool runs. Then it makes the spool the research
 * account's, with the agents' primary group and `SPOOL_MODE`, and gives it the default ACL that lets the research
 * account read each file the agents make there, whatever their umask (B1); places and verifies the four units; and
 * enables both timers. Run again, it changes nothing that is already in place.
 */
async function install(input: ResearchInput, accounts: Accounts, said: string[]): Promise<void> {
	refuseUnlessRoot(input, "install", INSTALL);
	const { account, agents } = accounts;
	const again = `node ${SCRIPT} install --account ${account} --agents ${agents}`;
	const passwd = await requiredText(input.passwd, again);
	const create = `as root, create the research account (useradd --system), then ${again}`;
	const research = accountEntry(passwd, account, input.passwd, create);
	const named = `name the agents' account, whose home holds the Limen registry: ${INSTALL}`;
	const agentsEntry = accountEntry(passwd, agents, input.passwd, named);
	await requireOwnAccount(research, agentsEntry, accounts);
	await refuseVisibleRoots(input.passwd, passwd, again);
	for (const { probe, need } of SEAT_TOOLS) {
		const ran = input.run(probe);
		if (failed(ran)) {
			throw environmentError(
				"MISSING_TOOL",
				`${probe[0]} cannot run (${why(ran)}); ${need}; install ${probe[0]}, then ${again}`,
			);
		}
	}
	const spool = spoolFolder();
	const owner = ["-o", research.uid, "-g", agentsEntry.gid, "-m", SPOOL_MODE];
	step(input.run, ["install", "-d", ...owner, spool], "making the spool");
	step(input.run, ["setfacl", "-d", "-m", `u:${account}:r--`, spool], "giving the spool its default ACL");
	said.push(
		`made ${spool} ${account}'s with the group of ${agents} and mode ${SPOOL_MODE}, and a default ACL by which ${account} reads each file ${agents} makes there`,
	);
	await placeUnits(input, account, said);
	for (const timer of [RESEARCH_TIMER, RESEARCH_RUN_TIMER]) {
		step(input.run, ["systemctl", "enable", "--now", timer], `enabling ${timer}`);
	}
	said.push(
		`enabled ${RESEARCH_TIMER}: each minute it queues or refuses the spool's requests, hands a queued question's runs to the runner and collects each run that ended`,
		`enabled ${RESEARCH_RUN_TIMER}: each minute it runs one handed run's engine in its sandbox, a researcher's or the judge's, whose report the agents' seat sweep files`,
	);
}

/** The units step of `seat/deploy.ts`: this version's units for the account the installed service holds. */
async function refreshUnits(input: ResearchInput, account: string, said: string[]): Promise<void> {
	const again = `node ${SCRIPT} units --account ${account}`;
	refuseUnlessRoot(input, "units", again);
	const passwd = await requiredText(input.passwd, again);
	accountEntry(passwd, account, input.passwd, `as root, run ${INSTALL}`);
	await refuseVisibleRoots(input.passwd, passwd, again);
	await placeUnits(input, account, said);
}

/**
 * B12: the runner's unit hides `/home` and `/root` alone (`ProtectHome=yes`), so a project root registered outside
 * both is a repository a research run could read. Root reads the registry of every home of the password file `path`,
 * whose text is `passwd`, as the running-job check does (seat/running-jobs.ts), and refuses with PROJECT_OUTSIDE_HOMES
 * (exit 1) the first such root, naming it and its registry. A root that exists is checked by its real path too, since
 * a run reads it through any link (Decision 12 (4)), and the refusal then names both; a root that does not exist is
 * checked by its text. A registry or a root it cannot read ends the tool with exit 4, since the check could not see it.
 */
async function refuseVisibleRoots(path: string, passwd: string, again: string): Promise<void> {
	for (const registry of registryPaths(passwd)) {
		const read = await readRegistry(registry);
		if (read.kind === "closed" || read.kind === "unreadable") {
			throw unreadable(registry, read.error, again);
		}
		for (const line of read.kind === "read" ? read.lines : []) {
			if (line.kind === "unreadable") {
				throw unreadable(line.path, line.error, again);
			}
			if (line.kind === "skipped") {
				continue;
			}
			const real = await realRoot(line.root, again);
			if (!(hiddenByUnit(line.root) && (real === undefined || hiddenByUnit(real)))) {
				const named =
					real === undefined || real === line.root ? "" : `, whose real path is ${printable(real, "escape")},`;
				throw refused(
					"PROJECT_OUTSIDE_HOMES",
					`refused: the project root ${printable(line.root, "escape")} of ${registry}${named} lies outside ${HIDDEN_HOMES.join(" and ")}, which the research runner's unit does not hide, so a research run could read its repository (${path} names the homes); move the project below /home and register it there, or remove its line from ${registry}, then run ${again}`,
				);
			}
		}
	}
}

/** Whether the runner's unit hides `path`: it is `/home` or `/root`, or lies below one of them. */
function hiddenByUnit(path: string): boolean {
	return HIDDEN_HOMES.some((home) => path === home || path.startsWith(`${home}/`));
}

/**
 * The real path of the registered root `root`, every link on it resolved; undefined when it does not exist, and exit 4
 * when it cannot be resolved, as for a root that does not read.
 */
async function realRoot(root: string, again: string): Promise<string | undefined> {
	try {
		return await realpath(root);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw unreadable(root, error, again);
	}
}

/** Refuses with NOT_ROOT (exit 1) unless the tool runs as root, since `command` writes root's units. */
function refuseUnlessRoot(input: ResearchInput, command: string, again: string): void {
	if (input.uid !== input.rootUid) {
		throw refused(
			"NOT_ROOT",
			`refused: ${command} writes units into ${input.unitFolder}, so it runs only as root; as root: ${again}`,
		);
	}
}

/**
 * G2 B2c: the scan runs on an account of its own, outside the agents' account, whose jobs write the spool. Root's
 * account writes everything; the agents' account, by its name or its uid, is the one the scan guards against; and an
 * account whose home holds a Limen registry is an agents' account; each is refused with ACCOUNT_NOT_OWN (exit 1).
 */
async function requireOwnAccount(research: AccountEntry, agents: AccountEntry, accounts: Accounts): Promise<void> {
	const { account } = accounts;
	const another = `as root, create an account for the research scan alone (useradd --system), then ${INSTALL}`;
	if (research.uid === "0") {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: ${account} has uid 0, root's; the research scan runs on an account of its own; ${another}`,
		);
	}
	if (account === accounts.agents || research.uid === agents.uid) {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: ${account} is the agents' account (${accounts.agents}, uid ${agents.uid}), whose jobs write the spool; the research scan runs outside it; ${another}`,
		);
	}
	const registry = isAbsolute(research.home) ? registryOf(research.home) : undefined;
	if (registry !== undefined && (await entryAt(registry)) !== undefined) {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: the home of ${account} holds the Limen registry ${registry}, so it is an agents' account; the research scan runs on an account of its own; ${another}`,
		);
	}
}

/**
 * What is at `path`, its links followed; undefined when nothing is; a failed read ends the install with PATH_UNREADABLE
 * (exit 4).
 */
async function entryAt(path: string): Promise<Stats | undefined> {
	try {
		return await stat(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw unreadablePath(path, error, `fix it, then ${INSTALL}`);
	}
}

/**
 * Places this version's units in the system manager's folder through the one placement of the seat's system units
 * (`placeSystemUnits`, seat/units.ts): only a unit whose text differs is written, all are verified with
 * `systemd-analyze verify` (D-010) when one was, and a failure puts every unit back as it was. Then it reloads the
 * manager, also when no unit changed: a reload that failed before left the written units unloaded, and the next run
 * finds them unchanged.
 */
async function placeUnits(input: ResearchInput, account: string, said: string[]): Promise<void> {
	const files = researchUnitFiles(account);
	const written = await placeSystemUnits(input.run, input.unitFolder, files, "run the same command again");
	step(input.run, ["systemctl", "daemon-reload"], "reloading the units");
	const names = files.map((unit) => unit.file).join(" and ");
	said.push(
		written.length === 0
			? `${names} unchanged in ${input.unitFolder}; reloaded`
			: `wrote ${written.map((path) => basename(path)).join(" and ")} in ${input.unitFolder}; verified and reloaded`,
	);
}

/**
 * Runs one step of the install; a step that fails ends it with STEP_FAILED (exit 4), naming the step and what the
 * program said.
 */
function step(run: Runner, argv: readonly [string, ...string[]], doing: string): void {
	const result = run(argv);
	if (failed(result)) {
		throw environmentError(
			"STEP_FAILED",
			`${doing} failed: ${argv.join(" ")}: ${why(result)}; fix the cause, then run the same command again`,
		);
	}
}

/**
 * Whether this scan run may still fetch a collected run's sources: it fetches those of at most one run, so its unit's
 * bound holds one report's keys at their time each (R-211 Change 4, seat/units.ts).
 */
type FetchSlot = { free: boolean };

/**
 * One run of the scan's service (R-201 Change 3, R-210 Change 2): each file of the spool in name order but a temporary
 * one, each on its own, with one journal line for what became of it; then each queued question in name order, which it
 * advances (`advance`), fetching the sources of at most one collected run (R-211). A file it cannot take stays in the
 * spool, and a question it cannot advance in the queue, for the next run, and each is named once every other one is
 * done, so one never stops the rest (z. 10), with the class and the code of the worst of them (`scanFailure`).
 */
async function scan(said: string[]): Promise<void> {
	const spool = spoolFolder();
	const problems: string[] = [];
	const stalled: string[] = [];
	const thrown: unknown[] = [];
	// What the scan cannot take or advance stays for the next run, named once every other one is done (z. 10): each
	// failure is a line of its list and a value of `thrown`, whose worst the scan ends with (T-01).
	const kept = (lines: string[], line: (failure: SideError) => string): SyncSideFailureSink => ({
		add: (failure) => {
			lines.push(printable(line(failure), "escape"));
			thrown.push(failure.error);
		},
	});
	const named = ({ channel, error }: SideError) => `${channel}: ${reason(error)}`;
	for (const name of (await spoolNames(spool)).filter((each) => !each.endsWith(TEMPORARY))) {
		const line = await bestEffort(kept(problems, named), name, () => takeEntry(join(spool, name), name));
		said.push(...(line === undefined ? [] : [line]));
	}
	const slot: FetchSlot = { free: true };
	// A question's failure names the question itself, so its line is the failure's words alone.
	const own = kept(stalled, ({ error }) => reason(error));
	for (const name of await queuedNames()) {
		await bestEffort(own, `the queued question ${name}`, () => advance(name, said, slot));
	}
	await bestEffort(kept(stalled, named), "the prune of old results", () => pruneOnceADay(said));
	const failures = [
		...(problems.length > 0
			? [`the scan could not take ${counted(problems.length, "file")} of ${spool}, left there:`, ...problems]
			: []),
		...(stalled.length > 0
			? [`the scan could not advance ${counted(stalled.length, "queued question")}:`, ...stalled]
			: []),
	];
	if (failures.length > 0) {
		throw scanFailure(failures, thrown);
	}
}

/**
 * The scan's failure (T-02): the lines `failures`, then the next run as its step, with the class and the code of the
 * worst of the values `thrown`, the first among equals (`worstFailure` of src/outcome.ts), as the seat sweep ends its
 * run (src/runtime/sweeping.ts): a Limen error its own, such as BAD_DATA for a file of the state that does not read,
 * an untyped error of the file system STEP_FAILED (exit 4, `stepFailure` of src/operation.ts), and any other value
 * INTERNAL (exit 5), whose stack the tool prints from the value thrown, its cause.
 */
function scanFailure(failures: readonly string[], thrown: readonly unknown[]): LimenError {
	const worst = worstFailure(thrown.map((error) => ({ error, failure: failureOf(stepFailure(error)) })));
	return new LimenError({
		class: worst.failure.class,
		code: worst.failure.code,
		message: `${failures.join("\n")}; fix the cause; the next run of the scan takes each again`,
		next: null,
		cause: worst.error,
	});
}

/** How old a question's results folder and refusal are before the daily prune removes them (T-10, B10 (a)). */
const RESULTS_MS = limitMilliseconds("research-results-days");
/** The file of the scan's state that holds the time, ISO, of its last prune. */
const PRUNED = "pruned";
/** How old the last prune is before the next is due; a constant, as no setting chooses it. */
const DAY_MS = 24 * 60 * 60_000;

/**
 * The scan's daily prune (B10 (a), R-202): once its stamp is absent, unreadable, a day old or in the future, it removes
 * each results folder and each refusal older than `RESULTS_MS`, but the results of a question the queue still holds,
 * which may run on, then writes the stamp, with one journal line of the counts when it removed any. The agents' sweep
 * files a question's results within minutes, so a sweep down longer than the limit loses them (the ticket's Risk).
 */
async function pruneOnceADay(said: string[]): Promise<void> {
	const stamp = join(researchState(), PRUNED);
	const last = existsSync(stamp) ? Date.parse((await readFile(stamp, "utf8")).trim()) : Number.NaN;
	const age = Date.now() - last;
	if (age >= 0 && age < DAY_MS) {
		return;
	}
	const before = Date.now() - RESULTS_MS;
	const results = await pruneResults(before, new Set(await queuedNames()));
	const refusals = await pruneRefusals(before);
	await atomicWrite(stamp, new Date().toISOString(), { mode: 0o644 });
	if (results + refusals > 0) {
		const days = Math.round(RESULTS_MS / DAY_MS);
		said.push(`pruned ${counted(results, "result")} and ${counted(refusals, "refusal")} older than ${days} days`);
	}
}

/** A question's runs in their order: its two researchers', then its judge's (§6, R-214). */
const QUESTION_RUNS: readonly number[] = [...RESEARCHER_RUNS, JUDGE_RUN];

/**
 * Advances the queued question `name` of `queue/` (R-210 Change 2, Decision 1, R-214 Change 3), with one journal line
 * in `said` for each change, naming the project's id and the run's number, never the question or its folder. Run `n`
 * is the lowest of its runs, 1 and 2 its researchers' and 3 its judge's, with no collected run: a collected run whose
 * state is `failed` stops the question, which the agents' research step then ends, and so does a question whose three
 * runs are collected, whose judgment it files (R-202); either leaves the queue (`lastRun`) but a run the 5-hour limit
 * stopped; the hand-off of a collected run goes, one a run before this one left too. A collected
 * researcher's run whose sources are not fetched yet gets them before the question goes on, and while `slot` went to
 * another run the question waits for the next scan (`sourcesSettled`, R-211 Decision 4), so the judge is handed only
 * once both researchers' runs are collected `done` with their indexes. A queued request or a collected run that does
 * not read ends with BAD_DATA, naming its file (`unreadEntry`).
 */
async function advance(name: string, said: string[], slot: FetchSlot): Promise<void> {
	const queued = await readQueuedRequest(name);
	if (queued === undefined) {
		return;
	}
	if ("why" in queued) {
		const path = queuedFile(name);
		throw unreadEntry(path, `the queued request ${path} does not read: ${queued.why}`);
	}
	for (const n of QUESTION_RUNS) {
		const run: RunKey = { project: queued.project, folder: queued.folder, n };
		const collected = await readCollected(run);
		if (collected === undefined) {
			await advanceRun(queued, name, run, said, slot);
			return;
		}
		if ("why" in collected) {
			const path = collectedPath(run);
			throw unreadEntry(path, `the collected ${runWords(run)}, ${path}, does not read: ${collected.why}`);
		}
		if ((await readHandOff(handOffName(run))) !== undefined) {
			await removeHandOff(handOffName(run));
			said.push(`removed the hand-off of ${runWords(run)}, which is collected`);
		}
		if (await lastRun(name, collected, said)) {
			return;
		}
		if (collected.state === "failed" || !(await sourcesSettled(queued, collected, said, slot))) {
			return;
		}
	}
}

/**
 * Whether the collected run `end` of the queued question `name` leaves the question no run, the judge's run or one
 * that failed with a kind other than `quota`, which the 5-hour limit's re-queue takes up (`requeue`, R-216): then the
 * question's file of `queue/` goes, with a journal line that names the project's id alone (B10 (a)).
 */
async function lastRun(name: string, end: RunEnd, said: string[]): Promise<boolean> {
	const why =
		end.state === "failed" && end.failure?.kind !== "quota"
			? `its run ${end.n} failed, kind ${end.failure?.kind ?? "unknown"}`
			: end.n === JUDGE_RUN
				? `its run ${end.n} is collected`
				: undefined;
	if (why === undefined) {
		return false;
	}
	await removeQueued(name);
	said.push(`removed the queued question of project ${end.project}: ${why}`);
	return true;
}

/**
 * Whether the collected run `end` of `queued` lets its question go on: true for a run whose sources need no fetch, a
 * `failed` one or one of another role than `researcher`, such as the judge's, whose citations R-202 checks against its
 * researchers' fetched sources (B4 (a)), and for one whose index is there; else, while `slot` is free,
 * it takes the slot, fetches the run's sources (src/research/fetch.ts), with one journal line of the counts, which
 * names no URL, path or quote, and is true; false, fetching nothing, once the slot went to another run. The missing
 * index starts the fetch, not the step of the collection, so a scan cut between the two fetches at its next run
 * before any later hand-off of the question (R-211 Decision 4, V-3).
 */
async function sourcesSettled(queued: QueuedRequest, end: RunEnd, said: string[], slot: FetchSlot): Promise<boolean> {
	if (end.role !== "researcher" || end.state !== "done" || (await hasSourcesIndex(end))) {
		return true;
	}
	if (!slot.free) {
		return false;
	}
	slot.free = false;
	const { fetched, failed } = await fetchSources(end, queued.question);
	said.push(`fetched the sources of ${runWords(end)}: ${fetched} fetched, ${failed} failed`);
	return true;
}

/**
 * Advances the run `run` of `queued`, the queued question `queuedName`, which no collected run holds: with no
 * hand-off, it hands the run to the runner (`handOver`); once the runner's work folder of the run holds an end file,
 * it collects the end through its reader, an end the reader rejects, or of another role, as `failed`, kind
 * `internal`, with the reason, and with the hand-off's route (R-202), removes the hand-off, and removes the question
 * from the queue when the run was its last (`lastRun`); else it fetches the sources of a `done` researcher's run while
 * `slot` is free (`sourcesSettled`) and, after a `done` run 1 or 2 whose sources are fetched, hands the next run at
 * once, run 3 the judge's.
 */
async function advanceRun(
	queued: QueuedRequest,
	queuedName: string,
	run: RunKey,
	said: string[],
	slot: FetchSlot,
): Promise<void> {
	const name = handOffName(run);
	const handOff = await readHandOff(name);
	if (handOff === undefined) {
		await handOver(queued, queuedName, run, said);
		return;
	}
	if ("why" in handOff) {
		const path = handOffFile(name);
		throw unreadEntry(path, `the hand-off of ${runWords(run)}, ${path}, does not read: ${handOff.why}`);
	}
	const read = await readEnd(endPath(workFolder(name)), run);
	if (read === undefined) {
		return;
	}
	let end: RunEnd;
	if ("why" in read) {
		end = rejectedEnd(run, handOff.role, read.why);
	} else if (read.role !== handOff.role) {
		end = rejectedEnd(run, handOff.role, "an end file whose role is not its run's");
	} else {
		end = read;
	}
	await collectRun({ ...end, route: handOff.route });
	await removeHandOff(name);
	said.push(
		`collected ${runWords(run)}: ${end.failure === null ? end.state : `${end.state}, kind ${end.failure.kind}`}`,
	);
	if (await lastRun(queuedName, end, said)) {
		return;
	}
	if (end.state === "done" && (await sourcesSettled(queued, end, said, slot))) {
		await handOver(queued, queuedName, { ...run, n: run.n + 1 }, said);
	}
}

/**
 * BAD_DATA (exit 4, R-226 Decision 1): the file `path` of the research account's state, which `said` names with the
 * reader's reason, does not read; its step sets the file aside, out of its folder, so the next scan goes on without it.
 */
function unreadEntry(path: string, said: string): LimenError {
	return environmentError("BAD_DATA", `${said}; as root, move ${path} out of ${dirname(path)}`);
}

/** The collected end of `run` of `role` whose end file the reader rejected for `why`: `failed`, kind `internal`. */
function rejectedEnd(run: RunKey, role: string, why: string): RunEnd {
	const failure = { kind: "internal", detail: why } as const;
	const times = { startedAt: null, endedAt: new Date().toISOString() };
	return { version: 1, ...run, role, state: "failed", failure, resetAt: null, report: null, ...times };
}

/**
 * Writes the hand-off of `run` of `queued` with its question and the route the queue holds for its run: role `judge`
 * for run 3 and `researcher` for runs 1 and 2 (R-214 Change 3). A run re-queued after the 5-hour limit whose work
 * folder the runner has not removed yet gets none until a later scan, since the scan would collect the end of its
 * earlier try there as the new one's, and the runner would never run it (R-216). A queued request, `queuedName`, that
 * holds no route of the run ends with BAD_DATA, naming its file.
 */
async function handOver(queued: QueuedRequest, queuedName: string, run: RunKey, said: string[]): Promise<void> {
	const route = queued.routes[run.n - 1];
	if (route === undefined) {
		const path = queuedFile(queuedName);
		throw unreadEntry(path, `the queued request ${path} holds no route of ${runWords(run)}`);
	}
	if (await hasWorkFolder(handOffName(run))) {
		return;
	}
	const role = run.n === JUDGE_RUN ? "judge" : "researcher";
	await writeHandOff({ version: 1, ...run, role, question: queued.question, route });
	said.push(`handed ${runWords(run)} to the runner`);
}

/**
 * One run of the runner's service (R-210 Change 3): the runner settles the work folders and runs at most one engine
 * (src/research/engine-run.ts), with one journal line for each change; what it could not do ends it with
 * RUN_INCOMPLETE (exit 4), a run that left another process in its cgroup among them, which the unit's end then kills
 * (B8).
 */
async function runner(said: string[]): Promise<void> {
	const report = await runResearchRun();
	said.push(...report.lines);
	if (report.problems.length > 0) {
		throw environmentError(
			"RUN_INCOMPLETE",
			`${report.problems.join("\n")}; the next run of the runner, a minute after this one ends, records or takes each again`,
		);
	}
}

/**
 * The names in the spool `spool`, in order; a spool that is missing ends the run with SPOOL_MISSING, and one that
 * cannot be read with PATH_UNREADABLE (exit 4 each).
 */
async function spoolNames(spool: string): Promise<string[]> {
	try {
		return (await readdir(spool)).sort();
	} catch (error) {
		const missing = missingPath(error);
		const what = missing ? "is missing" : `cannot be read: ${reason(error)}`;
		throw environmentError(
			missing ? "SPOOL_MISSING" : "PATH_UNREADABLE",
			`the spool ${spool} ${what}, so no request reaches the research account; as root: ${INSTALL}`,
		);
	}
}

/**
 * Takes the spool's entry `name` at `path`, never through a link: an entry that is no regular file goes, and so does a
 * file the reader finds no request, each with the journal line that names why; a request for a question the queue
 * holds re-queues its run the 5-hour limit stopped or is a duplicate (`requeue`), and any other request is queued or
 * refused (`settle`), then goes. Its journal line names the file and what became of it, never the question's text;
 * undefined for an entry that went before the scan came to it.
 */
async function takeEntry(path: string, name: string): Promise<string | undefined> {
	const info = await entryInfo(path);
	if (info === undefined) {
		return undefined;
	}
	if (!info.isFile()) {
		await (info.isDirectory() ? rmdir(path) : unlink(path));
		return `removed ${name}: ${entryKind(info)}`;
	}
	const read = await readSpoolRequest(path);
	if ("why" in read) {
		await unlink(path);
		return `removed ${name}: ${read.why}`;
	}
	if (await isQueued(read)) {
		const line = await requeue(name, read);
		await unlink(path);
		return line;
	}
	const refusal = await settle(read);
	await unlink(path);
	return refusal === undefined ? `queued ${name}` : `refused ${name}: ${refusal.code}`;
}

/**
 * What the request `request`, the spool's `name`, does for a question the queue holds (B11 (a), R-216), its journal
 * line: when the question's first failed run stopped on the 5-hour limit and that run's end holds no reset or one that
 * passed, the collected run goes, before the caller removes the spool's file, so a scan cut between the two leaves a
 * duplicate and no stopped run, and `advance` hands the run again. Before that reset the request goes and the run
 * stays, since a job of the agents' account can write the spool early and the agents' research step writes it only 5
 * minutes after the reset; any other request goes as a duplicate. The queue's file stays as it is either way.
 */
async function requeue(name: string, request: QuestionRequest): Promise<string> {
	const stopped = await limitStopped(request);
	if (stopped === undefined) {
		return `removed ${name}: a duplicate of a question the queue holds`;
	}
	if (stopped.resetAt !== null && Date.now() < Date.parse(stopped.resetAt)) {
		return `removed ${name}: run ${stopped.n} of its question waits for the subscription limit's reset at ${stopped.resetAt}`;
	}
	await removeCollected(stopped);
	return `re-queued ${name}: run ${stopped.n} of its question, which the subscription limit stopped, goes to the runner again`;
}

/**
 * The collected end of the first failed run of `request`'s question when the 5-hour limit stopped it, kind `quota`;
 * undefined when its first failed run failed otherwise, or no collected run failed, or one does not read.
 */
async function limitStopped(request: QuestionRequest): Promise<RunEnd | undefined> {
	for (const n of QUESTION_RUNS) {
		const end = await readCollected({ project: request.project, folder: request.folder, n });
		if (end === undefined || "why" in end) {
			return undefined;
		}
		if (end.state === "failed") {
			return end.failure?.kind === "quota" ? end : undefined;
		}
	}
	return undefined;
}

/** What the spool's entry at `path` is, not followed through a link; undefined when it is gone. */
async function entryInfo(path: string): Promise<Stats | undefined> {
	try {
		return await lstat(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/**
 * Writes `request` into the queue with the routes of its runs from its project's copy, or its refusal among the
 * refusals, and returns the refusal, if any (R-201 B3, B4, B5 (a), R-214 Change 2).
 */
async function settle(request: QuestionRequest): Promise<RequestRefusal | undefined> {
	const checked = checkedRequest(request);
	if ("refusal" in checked) {
		await refuseRequest(request, checked.refusal);
		return checked.refusal;
	}
	// First the results folder, then the queue's file, then the caller's removal of the spool's, so the agents' side
	// finds the request, its refusal or this folder at every moment, and a record with none of them lost it (B8 (a)).
	await makeResultsFolder(request);
	await queueRequest(request, checked.routes);
	return undefined;
}

/**
 * The routes of the runs of `request`'s question, its two researchers' and its judge's, or why the scan refuses it, in
 * this order: MODULE_OFF while its project's published copy, found by its id, has no research module on or there is
 * no copy; ROUTE_MISSING while the copy's routes file gives no route of a run (`copyResearchRoutes`), so no question
 * waits for a route it lacks before its judge; and the scanner's refusal of its question. A failed read of the copy but
 * those is the environment's, and throws, so the request waits for the next run.
 */
function checkedRequest(
	request: QuestionRequest,
): { readonly routes: ResearchRoutes } | { readonly refusal: RequestRefusal } {
	const { project } = request;
	const copy = copyRootOf(project);
	if (copy === undefined) {
		const message = `the project ${project} has no published copy, so its research module is on in none; it is switched on in ${switchPlace("research")}`;
		return { refusal: { code: "MODULE_OFF", message } };
	}
	if (!moduleOnInCopy(copy, "research")) {
		const message = `the research module is off in the published copy of the project ${project}; it is switched on in ${switchPlace("research")}`;
		return { refusal: { code: "MODULE_OFF", message } };
	}
	const routes = researchRoutes(copy);
	if ("refusal" in routes) {
		return routes;
	}
	const refusal = scanQuestion(request.question);
	return refusal === undefined ? routes : { refusal: { code: refusal.code, message: refusal.message } };
}

/**
 * The routes of a question's runs from the routes file of the published copy at `copy`, or the request's refusal
 * ROUTE_MISSING: the routes reader reports a route the copy lacks only by throwing that code from any depth of its
 * validators, so this handler gives it back as a value, listed with its reason among the handler scan's exceptions
 * (test/structure.test.ts, R-240 Decision 1); any other failure goes on, and the request waits for the next run.
 */
function researchRoutes(copy: string): { readonly routes: ResearchRoutes } | { readonly refusal: RequestRefusal } {
	try {
		return { routes: copyResearchRoutes(copy) };
	} catch (error) {
		if (error instanceof LimenError && error.code === "ROUTE_MISSING") {
			return { refusal: { code: error.code, message: error.message } };
		}
		throw error;
	}
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a
// symlinked path runs the tool too, and an import by a test runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = await runResearch({
		args: process.argv.slice(2),
		passwd: "/etc/passwd",
		uid: process.getuid?.() ?? -1,
		rootUid: 0,
		run: runProgram,
		unitFolder: "/etc/systemd/system",
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
