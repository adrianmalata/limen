/**
 * The owner channel (A-006, B1″, D-181 (2), D-182, R-055): a separate account that holds the only GitHub token with
 * write access and publishes each project's `main` by the coverage rule (src/project/coverage-rule.ts). Every minute
 * its service fetches GitHub's `main` as the published tip and the agents' `main`, held branches and proposed owner
 * changes from their checkout, as data, into a bare clone of its own (no checkout, so no hook of the agents'
 * repository runs), reads the `landed` markers of the checkout's job records read-only and its own land-owner records,
 * pushes the newest covered commit to GitHub's `main` without force, writes the copy of the published tree and the
 * state beside it (src/project/published-copy.ts), which the agents read and the alerts ring from, and the repository
 * file of each entry, whose check runs the seat sweep reads (R-122). What is published, and where, comes only from
 * root's entries (D-117 (3)): `/etc/limen/owner`, loaded as the credential `owner`; the agents' registries only name a
 * registered project with no entry. The token reaches git only through this tool's credential helper, which reads the
 * service's credential, never through an address, an argument or an environment. The account's key gets the forced
 * command, whose actions are `hold` (R-134), `land-owner` (R-135), and `round` and `abandon` of an escalation (R-178).
 *
 *   node /opt/limen/seat/owner-channel.ts run                       the service, every minute, on the account
 *   node /opt/limen/seat/owner-channel.ts command                   the forced command of the account's key
 *   node /opt/limen/seat/owner-channel.ts credential get            git's credential helper, inside a run
 *   node /opt/limen/seat/owner-channel.ts install --account <name>  root, once: the rights, the units, the timer
 *   node /opt/limen/seat/owner-channel.ts units --account <name>    root, from seat/deploy.ts: this version's units
 */
import { existsSync, realpathSync, type Stats } from "node:fs";
import { lstat, mkdir, readdir, readFile, realpath, rm, stat, symlink } from "node:fs/promises";
import { basename, dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicRename, temporaryPath } from "../src/atomic-write.ts";
import { MAIN_REF, PROJECT_NAME, SHA1_ID } from "../src/git-names.ts";
import { landedMarkers, QUESTION_ID, type Resolution } from "../src/job/record.ts";
import { limitValue } from "../src/limit-registry.ts";
import { environmentError, LimenError, type Refusal, refused, usageError } from "../src/outcome.ts";
import { ROOT_NODE } from "../src/platform/engine-install.ts";
import { type GitReader, type Judgment, judgeTips } from "../src/project/coverage-rule.ts";
import { isOwnerPath } from "../src/project/owner-files.ts";
import {
	type CopyBlock,
	type CopyLayout,
	type CopyState,
	copyFolder,
	copyLayout,
	copyStateFiles,
	copyTrees,
	type EscalationRecord,
	escalationRecord,
	firstCopyState,
	GITHUB_ADDRESS,
	githubRepository,
	holdRecord,
	holdRecordPath,
	missingOf,
	type OwnerRecord,
	ownerRecord,
	readCopy,
	readCopyState,
	readEscalationRecords,
	readHoldRecord,
	readOwnerRecords,
	repositoryFile,
	repositoryFileOrDamage,
	repositoryFilePath,
	treeName,
	writeCopyState,
	writeEscalationRecord,
	writeHoldRecord,
	writeOwnerRecord,
	writeRepositoryFile,
} from "../src/project/published-copy.ts";
import { heldBranch } from "../src/project/replaying.ts";
import { bestEffort, bestEffortSync, type SyncSideFailureSink } from "../src/side.ts";
import { hasCode, missingPath } from "../src/system-error.ts";
import { type AccountEntry, accountEntry } from "./accounts.ts";
import { failed, type Ran, type Runner, runProgram, why } from "./program.ts";
import { readRegistry, registryPaths } from "./registries.ts";
import {
	counted,
	modeOf,
	printable,
	problemSink,
	reason,
	requiredText,
	type SeatOutcome,
	shapeOf,
	toolOutcome,
	unreadablePath,
} from "./tool-outcome.ts";
import {
	accountName,
	OWNER_CREDENTIAL,
	OWNER_FOLDER,
	OWNER_SERVICE,
	OWNER_STATE_FOLDER,
	OWNER_TIMER,
	OWNER_TOKEN_FILE,
	ownerChannelUnitFiles,
	placeSystemUnits,
} from "./units.ts";

const SCRIPT = "/opt/limen/seat/owner-channel.ts";
const INSTALL = `node ${SCRIPT} install --account <account>`;
const USAGE = [
	`usage: node ${SCRIPT} run`,
	`       node ${SCRIPT} command`,
	`       node ${SCRIPT} credential get`,
	`       node ${SCRIPT} install --account <account>`,
	`       node ${SCRIPT} units --account <account>`,
].join("\n");
/** git's credential helper: this tool by absolute paths, which reads the token from the service's credentials. */
const HELPER = `${ROOT_NODE} ${SCRIPT} credential`;
/** A credential of the entry folder is named after the credential, `_`, and the file, as systemd hands it over. */
const PREFIX = `${OWNER_CREDENTIAL}_`;
/** The credential of the write token (seat/units.ts). */
const TOKEN = "token";
/** A token as GitHub gives one: one word of printable characters, which the helper alone prints. */
const TOKEN_TEXT = /^[\x21-\x7e]+$/;
/** The refs of the clone that hold the tip of `main` (`MAIN_REF`) on each side (Decision 12 (8)). */
const GITHUB_REF = "refs/owner/github";
const AGENTS_REF = "refs/owner/agents";
/** The agents' held branches (R-134), and the folder and the refs of the clone that keep them. */
const HELD_BRANCHES = "refs/heads/limen/held/*";
const HELD_FOLDER = "refs/owner/held/";
const HELD_REFS = `${HELD_FOLDER}*`;
/**
 * The agents' branches of proposed owner changes, `limen/owner/<name>` (R-135 Decision 5), and the folder and the refs
 * of the clone that keep them, which the action `land-owner` judges a commit by.
 */
const PROPOSED_BRANCHES = "refs/heads/limen/owner/*";
const PROPOSED_FOLDER = "refs/owner/proposed/";
const PROPOSED_REFS = `${PROPOSED_FOLDER}*`;
/** The characters of a commit the run's output shows. */
const SHORT = 12;
/**
 * The bounds of an owner file that land-owner refuses above (T-10, R-135 Decision 12): the lines a context message
 * keeps of it, and the runner's output, which its text must fit to be read (seat/program.ts).
 */
const MAX_CONTEXT_LINES = limitValue("context-lines");
const MAX_OUTPUT_BYTES = limitValue("output-bytes");
/**
 * Each git call's own bound: a fetch or a push over the network, the checkout of a tree, the clone's gc, which may
 * repack it, and any other call on the clone alone.
 */
const NETWORK_TIMEOUT_MS = 120_000;
const CHECKOUT_TIMEOUT_MS = 120_000;
const GC_TIMEOUT_MS = 120_000;
const LOCAL_TIMEOUT_MS = 30_000;
/** The PATH of a run whose environment names none. */
const FALLBACK_PATH = "/usr/bin:/bin";
/** The umask of the copy's writer, the service's `UMask=`, so no entry of the copy is writable by group or others. */
const COPY_UMASK = 0o022;
/**
 * The system tools the install and the runs need, declared here and checked by the install before it changes
 * anything (T-12), each by a call that only prints its version.
 */
const SEAT_TOOLS: ReadonlyArray<{ readonly probe: readonly [string, ...string[]]; readonly need: string }> = [
	{ probe: ["setfacl", "--version"], need: "the install grants the account its read rights (the package acl)" },
	{ probe: ["install", "--version"], need: "the install makes the folder of the copies (coreutils)" },
	{ probe: ["systemd-analyze", "--version"], need: "the install verifies the units before they are loaded (D-010)" },
	{
		probe: ["systemctl", "--version"],
		need: "the install reloads the units, enables the timer and starts the service",
	},
	{ probe: ["git", "--version"], need: "each run fetches, judges and pushes main, and writes the copy (git)" },
];

export type OwnerChannelInput = {
	/** The command-line arguments: the subcommand and its flags. */
	readonly args: readonly string[];
	/** The password file whose home directories hold the project registries, and whose lines name the accounts. */
	readonly passwd: string;
	/**
	 * The environment: systemd names the service's credentials and state folders, and ssh the forced command's words
	 * (`SSH_ORIGINAL_COMMAND`).
	 */
	readonly env: NodeJS.ProcessEnv;
	/** The user id this runs as, and the one that counts as root's: 0 on the seat; a test gives its own. */
	readonly uid: number;
	readonly rootUid: number;
	readonly run: Runner;
	/** The folder of the system manager's units. */
	readonly unitFolder: string;
	/** The root-owned file, mode 0600, of the write token, which the install checks. */
	readonly tokenFile: string;
	/** The root-owned folder, mode 0700, of the entries, which the install checks. */
	readonly entryFolder: string;
	/** The folder of the copies (src/project/published-copy.ts). */
	readonly copyFolder: string;
	/**
	 * The service's state folder, which holds each project's clone: the forced command, which ssh runs with no
	 * STATE_DIRECTORY, reads the clones there (R-135 Decision 5); the run takes STATE_DIRECTORY, the same folder. On the
	 * seat the unit's `StateDirectory=` (seat/units.ts); a test gives its own.
	 */
	readonly stateFolder: string;
	/** The standard input, which only the credential helper reads: git's request. */
	readonly stdin: () => Promise<string>;
	/** The time of a run: a block's and a run of failures' first time hold it. */
	readonly now: () => Date;
};

/** One project of root's entries: its name, the agents' checkout, and its GitHub address. */
type Entry = { readonly project: string; readonly checkout: string; readonly remote: string };

/** The tool's exit code and its text; only the entry point sets the code. */
export async function runOwnerChannel(input: OwnerChannelInput): Promise<SeatOutcome> {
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

async function perform(input: OwnerChannelInput, said: string[]): Promise<void> {
	const [command, ...rest] = input.args;
	switch (command) {
		case "run":
			noArguments("run", rest);
			return channelRun(input, said);
		case "command":
			noArguments("command", rest);
			return forcedCommand(input, said);
		case "credential":
			return credential(input, rest, said);
		case "install":
			return install(input, accountArgument(rest), said);
		case "units":
			return refreshUnits(input, accountArgument(rest), said);
		default:
			throw command === undefined
				? usage("BAD_ARGUMENT", "no subcommand")
				: usage("UNKNOWN_COMMAND", `unknown subcommand ${JSON.stringify(command)}`);
	}
}

/**
 * A usage error (exit 2) with the code `code`: what is wrong, `why`, then the usage lines, which are its step, so no
 * other step follows them (R-225 `outcome.md`, Deviation 2).
 */
function usage(code: string, why: string): Refusal {
	return usageError(code, `${why}\n${USAGE}`);
}

function noArguments(command: string, rest: readonly string[]): void {
	if (rest.length > 0) {
		throw usage("BAD_ARGUMENT", `${command} takes no arguments (given: ${rest.join(" ")})`);
	}
}

/** The account of `--account <name>`, the only flag of `install` and `units`. */
function accountArgument(rest: readonly string[]): string {
	const [flag, name] = rest;
	if (rest.length !== 2 || flag !== "--account" || name === undefined) {
		throw usage(
			"BAD_ARGUMENT",
			`expected --account <account> (given: ${rest.length === 0 ? "nothing" : rest.join(" ")})`,
		);
	}
	if (!accountName(name)) {
		throw usage(
			"BAD_ACCOUNT_NAME",
			`${JSON.stringify(name)} is not a system account name (lower-case letters, digits, - and _)`,
		);
	}
	return name;
}

/**
 * The failure of a read of `what`, a record of the owner channel's own, that failed with `error`: the reader's code,
 * BAD_DATA for a record that does not read, else PATH_UNREADABLE (exit 4 each), with `step` at its message's end.
 */
function unreadRecord(what: string, error: unknown, step: string): LimenError {
	return new LimenError({
		class: "environment",
		code: error instanceof LimenError ? error.code : "PATH_UNREADABLE",
		message: `cannot read ${what}: ${reason(error)}; ${step}`,
		next: null,
		cause: error,
	});
}

/** An action of the forced command: its arguments, the words after its name, and the lines of its output. */
type Action = (input: OwnerChannelInput, args: readonly string[], said: string[]) => Promise<void>;
/** The forced command's actions, by name, in one table (R-055, Decision 6). */
const ACTIONS: ReadonlyMap<string, Action> = new Map([
	["hold", holdCommit],
	["land-owner", landOwner],
	["round", escalationAction("round")],
	["abandon", escalationAction("abandon")],
]);
/** The words of the action `hold` (R-134 Change 1). */
const HOLD_USAGE = "hold <project> <commit>";
/** The words of the action `land-owner` (R-135 Change 1). */
const LAND_OWNER_USAGE = "land-owner <project> <commit>";
/**
 * A commit as the owner names one to hold or to land: 12 to 40 hex digits, as the alert's 12 or the whole id. No other
 * caller takes this range, so it stays here, an exception of the scan of src/git-names.ts.
 */
const ASKED_SHA = /^[0-9a-f]{12,40}$/;

/**
 * The action `hold <project> <commit>` (T-22 (1), R-134 Change 1): the owner's decision that the commit holding the
 * project's publication goes aside, recorded where the agents' account reads it, as the hold record beside the state
 * file (src/project/published-copy.ts); the owner channel never moves the agents' `main` itself, and the seat sweep's
 * hold step moves it when no job of the project runs. Under ssh the action reads no entry of root's, so it finds the
 * project by the name its state file holds. It takes only the commit the state names as blocked, `uncovered` or
 * `owner-files` (R-134 Decision 1), so a mistyped commit moves nothing aside; a `diverged` block, the agents' `main` that
 * left the published one, a person repairs (R-156). The same commit again changes nothing, another replaces the record.
 */
async function holdCommit(input: OwnerChannelInput, args: readonly string[], said: string[]): Promise<void> {
	const [project, asked, ...more] = args;
	if (project === undefined || asked === undefined || more.length > 0) {
		throw usageError(
			"BAD_ARGUMENT",
			`hold takes a project and a commit (given: ${args.join(" ") || "nothing"}); usage: ${HOLD_USAGE}`,
		);
	}
	const { state, path } = await projectState(input.copyFolder, project, HOLD_USAGE);
	const blocked = heldCommitOf(project, asked, state);
	const record = holdRecordPath(path);
	const branch = heldBranch(blocked.sha);
	const earlier = await readHoldRecord(record).catch((error: unknown) => {
		throw unreadRecord(`the hold record ${record}`, error, `remove ${record}, then hold again`);
	});
	if (earlier?.sha === blocked.sha) {
		said.push(`${project}: ${short(blocked.sha)} is held already; the next sweep with no job running moves it`);
		return;
	}
	await writeHoldRecord(record, holdRecord(project, blocked.sha, input.now().toISOString())).catch((error: unknown) => {
		throw environmentError(
			"STEP_FAILED",
			`cannot write the hold record ${record}: ${reason(error)}; fix it, then hold again`,
		);
	});
	said.push(
		`${project}: held ${short(blocked.sha)} (${blocked.reason}); the next sweep with no job running moves it and every commit after it onto ${branch}`,
	);
}

/**
 * The state file of the project named `project` among the state files of `folder`; PROJECT_AMBIGUOUS (exit 1) when
 * several name it, and PROJECT_NOT_FOUND (exit 1) naming the found ones when none does, with `usage`, the words of the
 * action asked, in its step.
 */
async function projectState(
	folder: string,
	project: string,
	usage: string,
): Promise<{ readonly state: CopyState; readonly path: string }> {
	const found: { readonly state: CopyState; readonly path: string }[] = [];
	// A state file that does not read names no project; the refusal of a project no file names lists it with its reason,
	// so its read is a side channel of the search, whose sink keeps that reason (T-01).
	const unread: string[] = [];
	const sink: SyncSideFailureSink = {
		add: ({ channel, error }) => {
			unread.push(`${channel} (${reason(error)})`);
		},
	};
	for (const path of await copyStateFiles(folder)) {
		const state = await bestEffort(sink, path, async () => (await readCopyState(path)) ?? null);
		if (state === null) {
			unread.push(`${path} (gone)`);
		} else if (state !== undefined) {
			found.push({ state, path });
		}
	}
	const matching = found.filter(({ state }) => state.project === project);
	const [only] = matching;
	if (only !== undefined && matching.length === 1) {
		return only;
	}
	if (matching.length > 1) {
		const paths = matching.map(({ path }) => path).join(", ");
		throw refused(
			"PROJECT_AMBIGUOUS",
			`refused: the state files ${paths} all name ${project}; remove the stale ones as root`,
		);
	}
	const names = found.map(({ state }) => state.project).join(", ") || "none";
	const damaged = unread.length === 0 ? "" : `; these state files do not read: ${unread.join(", ")}`;
	throw refused(
		"PROJECT_NOT_FOUND",
		`refused: no state file of ${folder} names the project ${project}; the projects there: ${names}${damaged}; name one of them: ${usage}`,
	);
}

/**
 * The block of `state` that `asked`, the commit the owner named, holds; refused (exit 1) with COMMIT_ID_FORM unless
 * `asked` is 12 to 40 hex digits, with NOTHING_TO_HOLD when no commit holds, with COMMIT_NOT_BLOCKING unless the
 * blocked commit's id starts with it, and with MAIN_DIVERGED unless the block's reason is `uncovered` or `owner-files`.
 */
function heldCommitOf(project: string, asked: string, state: CopyState): CopyBlock {
	const { blocked } = state;
	if (!ASKED_SHA.test(asked)) {
		throw refused("COMMIT_ID_FORM", `refused: ${asked} is no commit of 12 to 40 hex digits; usage: ${HOLD_USAGE}`);
	}
	if (blocked === null) {
		throw refused(
			"NOTHING_TO_HOLD",
			`refused: no commit holds the publication of ${project}, so there is nothing to hold; wait for the alert ${project} uncovered-commit <commit>, then hold that commit`,
		);
	}
	if (!blocked.sha.startsWith(asked)) {
		throw refused(
			"COMMIT_NOT_BLOCKING",
			`refused: ${asked} is not ${short(blocked.sha)}, the commit that holds ${project}; run hold ${project} ${short(blocked.sha)}`,
		);
	}
	if (blocked.reason === "diverged") {
		throw refused(
			"MAIN_DIVERGED",
			`refused: ${short(blocked.sha)} holds ${project} because GitHub's main left the agents' main (diverged), which a hold does not mend; repair the agents' main as docs/seat/README.md → The owner channel → Repair of a diverged main says`,
		);
	}
	return blocked;
}

/**
 * The action `land-owner <project> <commit>` (D-182 (3), R-135 Change 1): the owner's decision that one commit the
 * coordinator prepared on a branch `limen/owner/<name>` of the agents' repository changes the project's owner files,
 * recorded where the agents' account reads it, as a land-owner record beside the state file
 * (src/project/published-copy.ts); the owner channel never moves the agents' `main` itself, and the seat sweep's owner
 * step brings the commit into it when no job of the project runs. Under ssh the action reads no entry of root's and no
 * STATE_DIRECTORY, so it finds the project by the name its state file holds and judges the commit in the project's
 * clone in the service's state folder, as of the last run, which fetched the proposed branches: it trusts the clone's
 * refs alone, never the agents' checkout, which a job can write. It takes a commit of 12 to 40 hex digits that a
 * proposed branch reaches, with one parent that the agents' `main` holds, so it brings nothing but itself (Decisions 1
 * and 2), that changes owner files alone, each at most `MAX_OUTPUT_BYTES` and `MAX_CONTEXT_LINES` lines (T-10,
 * Decisions 3 and 12). A commit the agents' `main` holds already, and one recorded already, change nothing.
 */
async function landOwner(input: OwnerChannelInput, args: readonly string[], said: string[]): Promise<void> {
	const [project, asked, ...more] = args;
	if (project === undefined || asked === undefined || more.length > 0) {
		const given = args.join(" ") || "nothing";
		throw usageError(
			"BAD_ARGUMENT",
			`land-owner takes a project and a commit (given: ${given}); usage: ${LAND_OWNER_USAGE}`,
		);
	}
	const { path } = await projectState(input.copyFolder, project, LAND_OWNER_USAGE);
	if (!ASKED_SHA.test(asked)) {
		throw refused(
			"COMMIT_ID_FORM",
			`refused: ${asked} is no commit of 12 to 40 hex digits; usage: ${LAND_OWNER_USAGE}`,
		);
	}
	const clone = await actionClone(input, project);
	const sha = askedCommit(clone, project, asked);
	refuseUnproposed(clone, sha);
	const recorded = ownerRecordsBeside(path).some((record) => record.sha === sha);
	if (ancestorIn(clone, sha, AGENTS_REF)) {
		said.push(
			recorded
				? `${project}: ${short(sha)} is recorded and on the agents' main already, so nothing changes`
				: `${project}: ${short(sha)} is on the agents' main already, where land-owner records nothing; a commit there that holds publication goes aside with ${HOLD_USAGE}`,
		);
		return;
	}
	judgeOwnerChange(clone, sha);
	if (recorded) {
		said.push(`${project}: ${short(sha)} is recorded already; the next sweep with no job running brings it into main`);
		return;
	}
	await writeOwnerRecord(path, ownerRecord(project, sha, input.now().toISOString())).catch((error: unknown) => {
		const what = `the land-owner record of ${short(sha)} beside ${path}`;
		throw environmentError(
			"STEP_FAILED",
			`cannot write ${what}: ${reason(error)}; fix it, then ${LAND_OWNER_USAGE} again`,
		);
	});
	said.push(
		`${project}: recorded the owner change ${short(sha)}; the next sweep with no job running brings it into main, and the owner channel's next run after that publishes it`,
	);
}

/** The step of a refusal of the commit itself: the coordinator's remedy, then the owner's action again. */
const PREPARE_AGAIN = `the coordinator prepares the change again as one commit on the current main, on a branch limen/owner/<name>; after the next run of ${OWNER_SERVICE}: ${LAND_OWNER_USAGE}`;

/**
 * The clone of `project` in the service's state folder, as the forced command reads it: a folder, never a link;
 * CLONE_MISSING (exit 1) while the first run has not made it, which the next run does, CLONE_INVALID (exit 4) for
 * another kind of entry, and PATH_UNREADABLE (exit 4) for one it cannot read.
 */
async function actionClone(input: OwnerChannelInput, project: string): Promise<Clone> {
	const clone = cloneOf(project, input.stateFolder, input, undefined);
	const info = await lstat(clone.bare).catch((error: unknown) => {
		if (missingPath(error)) {
			return undefined;
		}
		throw environmentError(
			"PATH_UNREADABLE",
			`cannot read the clone ${clone.bare}: ${reason(error)}; fix it, then ${LAND_OWNER_USAGE}`,
		);
	});
	if (info === undefined) {
		throw refused(
			"CLONE_MISSING",
			`refused: the owner channel has no clone of ${project} in ${input.stateFolder} yet; its next run makes it; after the next run of ${OWNER_SERVICE}: ${LAND_OWNER_USAGE}`,
		);
	}
	if (!info.isDirectory()) {
		throw environmentError(
			"CLONE_INVALID",
			`the clone ${clone.bare} is no folder; as root, move it aside; the next run makes it`,
		);
	}
	return clone;
}

/**
 * A git call of the forced command on `clone`, whose exit status must be one of `accepted`; else GIT_FAILED (exit 4),
 * as src/ names a git that fails.
 */
function cloneGit(clone: Clone, args: readonly string[], accepted: readonly number[] = [0]): Ran {
	const ran = clone.call(args);
	if (ran.error !== undefined || ran.status === null || !accepted.includes(ran.status)) {
		const command = args.find((word) => !word.startsWith("-")) ?? args[0];
		throw environmentError(
			"GIT_FAILED",
			`git ${command} failed in the clone ${clone.bare}: ${why(ran)}; check the clone, then ${LAND_OWNER_USAGE}`,
		);
	}
	return ran;
}

/** Whether `ancestor` is `commit` or an ancestor of it in `clone`. */
function ancestorIn(clone: Clone, ancestor: string, commit: string): boolean {
	return cloneGit(clone, ["merge-base", "--is-ancestor", ancestor, commit], [0, 1]).status === 0;
}

/**
 * The full id of the commit `asked` names in `clone`; COMMIT_NOT_FOUND (exit 1) when it names none there, as of the
 * last run.
 */
function askedCommit(clone: Clone, project: string, asked: string): string {
	const ran = cloneGit(clone, ["rev-parse", "--verify", "--quiet", `${asked}^{commit}`], [0, 1]);
	const sha = ran.stdout.trim();
	if (ran.status === 1 || !SHA1_ID.test(sha)) {
		throw refused(
			"COMMIT_NOT_FOUND",
			`refused: ${asked} names no one commit of the owner channel's clone of ${project}, as of its last run, which fetches the agents' branches limen/owner/<name>; after the next run of ${OWNER_SERVICE}: ${LAND_OWNER_USAGE}`,
		);
	}
	return sha;
}

/** A path a commit changes against its parent, as `diff-tree` gives it: the new mode, object and the change's letter. */
type Change = { readonly path: string; readonly mode: string; readonly oid: string; readonly status: string };
/** The modes of a file whose text the size limit counts: a file, an executable and a link. */
const TEXT_MODES: ReadonlySet<string> = new Set(["100644", "100755", "120000"]);
/** The most files a refusal names; it counts the rest. */
const NAMED_FILES = limitValue("named-files");

/**
 * Refuses with OWNER_CHANGE_INVALID (exit 1), writing nothing, a commit `sha` that no branch `limen/owner/<name>` of
 * the clone reaches, as a commit made by hand on the agents' `main` or on another branch, since only a proposed owner
 * change is one.
 */
function refuseUnproposed(clone: Clone, sha: string): void {
	const proposed = ["for-each-ref", `--contains=${sha}`, "--format=%(refname)", PROPOSED_FOLDER];
	if (cloneGit(clone, proposed).stdout.trim() === "") {
		const what = `no branch limen/owner/<name> of the agents' repository reaches ${short(sha)} as of the owner channel's last run`;
		throw invalidChange(what);
	}
}

/**
 * OWNER_CHANGE_INVALID (exit 1): the commit the owner named is no owner change the action takes, for the reason
 * `what`, with the coordinator's preparation again as its step.
 */
function invalidChange(what: string): Refusal {
	return refused("OWNER_CHANGE_INVALID", `refused: ${what}; ${PREPARE_AGAIN}`);
}

/**
 * Refuses with OWNER_CHANGE_INVALID (exit 1), writing nothing, an owner change `sha` that brings more than itself or
 * more than owner files: it has no parent or more than one, its parent is not on the agents' `main` (Decisions 1 and
 * 2), it changes no file, it changes a file that is no owner file (`--no-renames`, so a rename counts at both ends), or
 * it makes an owner file larger than the runner's output, which the line count reads whole, or longer than
 * `MAX_CONTEXT_LINES` lines (T-10, Decisions 3 and 12).
 */
function judgeOwnerChange(clone: Clone, sha: string): void {
	const [, ...parents] = cloneGit(clone, ["rev-list", "--parents", "--max-count=1", sha]).stdout.trim().split(" ");
	const [parent] = parents;
	if (parent === undefined || parents.length !== 1) {
		const what = `${short(sha)} has ${counted(parents.length, "parent")}, and an owner change is one commit`;
		throw invalidChange(`${what} that brings nothing but itself`);
	}
	if (!ancestorIn(clone, parent, AGENTS_REF)) {
		throw invalidChange(
			`the parent ${short(parent)} of ${short(sha)} is not on the agents' main, so it would bring more than itself`,
		);
	}
	const changes = changesOf(clone, parent, sha);
	const others = changes.map(({ path }) => path).filter((path) => !isOwnerPath(path));
	if (changes.length === 0 || others.length > 0) {
		const what = changes.length === 0 ? "changes no file" : `changes files that are no owner files: ${named(others)}`;
		throw invalidChange(`${short(sha)} ${what}; an owner change changes owner files alone`);
	}
	const texts = changes.filter(({ mode, status }) => status !== "D" && TEXT_MODES.has(mode));
	const large = largeFiles(clone, texts);
	if (large.length > 0) {
		throw invalidChange(
			`${short(sha)} makes owner files too large to publish, over ${MAX_OUTPUT_BYTES} bytes: ${named(large)}`,
		);
	}
	const long = longFiles(clone, texts);
	if (long.length > 0) {
		throw invalidChange(`${short(sha)} makes owner files longer than ${MAX_CONTEXT_LINES} lines: ${named(long)}`);
	}
}

/** The paths the commit `sha` changes against `parent` in `clone`, without renames, each with its new mode and object. */
function changesOf(clone: Clone, parent: string, sha: string): readonly Change[] {
	const fields = cloneGit(clone, ["diff-tree", "-r", "--no-renames", "-z", parent, sha]).stdout.split("\0");
	const changes: Change[] = [];
	// Each change is a field `:<old mode> <new mode> <old object> <new object> <letter>`, then its path.
	for (let index = 0; index + 1 < fields.length; index += 2) {
		const [, mode = "", , oid = "", status = ""] = (fields[index] ?? "").slice(1).split(" ");
		changes.push({ path: fields[index + 1] ?? "", mode, oid, status });
	}
	return changes;
}

/**
 * Each of `texts` whose object is larger than `MAX_OUTPUT_BYTES`, as `<path> (<n> bytes)`: its text would overflow the
 * runner's output, so it is read by its size alone (`cat-file -s`), before any text is (R-135 Decision 12).
 */
function largeFiles(clone: Clone, texts: readonly Change[]): readonly string[] {
	const large: string[] = [];
	for (const { path, oid } of texts) {
		const size = cloneGit(clone, ["cat-file", "-s", oid]).stdout.trim();
		if (!/^\d+$/.test(size)) {
			const what = `git cat-file gave no size for ${path} in the clone ${clone.bare}`;
			throw environmentError("GIT_FAILED", `${what}; check the clone, then ${LAND_OWNER_USAGE}`);
		}
		if (Number(size) > MAX_OUTPUT_BYTES) {
			large.push(`${path} (${size} bytes)`);
		}
	}
	return large;
}

/** Each of `texts` that holds more than `MAX_CONTEXT_LINES` lines, as `<path> (<n> lines)`. */
function longFiles(clone: Clone, texts: readonly Change[]): readonly string[] {
	const long: string[] = [];
	for (const { path, oid } of texts) {
		const text = cloneGit(clone, ["cat-file", "blob", oid]).stdout;
		const lines = text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
		if (lines > MAX_CONTEXT_LINES) {
			long.push(`${path} (${lines} lines)`);
		}
	}
	return long;
}

/** The first `NAMED_FILES` of `items`, and how many more there are. */
function named(items: readonly string[]): string {
	const more = items.length - NAMED_FILES;
	return `${items.slice(0, NAMED_FILES).join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
}

/**
 * The action `round <project> <Q-NNN>` or `abandon <project> <Q-NNN>`, by `action` (A-015 L3, R-178 Change 6): the
 * owner's resolution of the escalation Q-NNN, one more round of its ticket or its abandon, recorded where the agents'
 * account reads it, as the escalation record `<id>.escalation/<Q-NNN>` beside the state file
 * (src/project/published-copy.ts); the owner channel changes nothing of the agents', and the seat sweep's escalation
 * step applies the record when no job of the project runs. Under ssh the action reads no entry of root's and no
 * `.limen/` of the agents', so it finds the project by the name its state file holds and checks only the form of the
 * question's number, while the step checks the question (Decision (8)). One file per question makes one owner action
 * per escalation: the same action again changes nothing, and the other one refuses with exit 1 and writes nothing. The
 * record is written only where none is (`writeEscalationRecord`), so of two actions at the same moment, which both
 * found no record, only the first writes, and the other answers from the record that won (R-178 review round 1 (3)).
 */
function escalationAction(action: Resolution): Action {
	return async (input, args, said) => {
		const usage = `${action} <project> <Q-NNN>`;
		const [project, asked, ...more] = args;
		if (project === undefined || asked === undefined || more.length > 0) {
			const given = args.join(" ") || "nothing";
			throw usageError(
				"BAD_ARGUMENT",
				`${action} takes a project and a question number (given: ${given}); usage: ${usage}`,
			);
		}
		const { path } = await projectState(input.copyFolder, project, usage);
		if (!QUESTION_ID.test(asked)) {
			throw refused("QUESTION_ID_FORM", `refused: ${asked} is no question number such as Q-007; usage: ${usage}`);
		}
		const recorded = () => escalationRecordsBeside(path, usage).find(({ question }) => question === asked);
		const earlier = recorded();
		if (earlier !== undefined) {
			recordedAlready(earlier, action, project, said);
			return;
		}
		const record = escalationRecord(project, asked, action, input.now().toISOString());
		const unwritten = (error: unknown) => {
			const what = `the escalation record of ${asked} beside ${path}`;
			const again = `fix it, then ${action} ${project} ${asked} again`;
			return environmentError("STEP_FAILED", `cannot write ${what}: ${reason(error)}; ${again}`);
		};
		try {
			await writeEscalationRecord(path, record);
		} catch (error) {
			// EEXIST: another action wrote the record first, which answers this one; anything else is the write's failure.
			if (!hasCode(error, "EEXIST")) {
				throw unwritten(error);
			}
			const won = recorded();
			if (won === undefined) {
				throw unwritten(error);
			}
			recordedAlready(won, action, project, said);
			return;
		}
		const then =
			action === "round"
				? "gives its ticket one more round and wakes the coordinator"
				: "abandons its ticket's finished jobs, keeping their work on limen/abandon/<id>, drops the ticket and wakes the coordinator";
		said.push(`${project}: recorded ${action} of ${asked}; the next sweep with no job running ${then}`);
	};
}

/**
 * The answer of the owner's `action` on the escalation of `project` that `earlier` records already: the same action
 * changes nothing and says so in `said`; the other one refuses with QUESTION_CLOSED (exit 1), as src/ names a question
 * answered already, since one owner action resolves one escalation.
 */
function recordedAlready(earlier: EscalationRecord, action: Resolution, project: string, said: string[]): void {
	const asked = earlier.question;
	if (earlier.action !== action) {
		throw refused(
			"QUESTION_CLOSED",
			`refused: ${asked} of ${project} is recorded with ${earlier.action} already, and one owner action resolves one escalation; limen status in ${project} names the escalations that still wait for the owner`,
		);
	}
	said.push(`${project}: ${action} of ${asked} is recorded already; the next sweep with no job running applies it`);
}

/**
 * The escalation records beside the state file `state`; a damaged one ends with the reader's BAD_DATA (exit 4), naming
 * it, with `usage` to run again.
 */
function escalationRecordsBeside(state: string, usage: string): readonly EscalationRecord[] {
	try {
		return readEscalationRecords(state);
	} catch (error) {
		throw unreadRecord(
			`the escalation records beside ${state}`,
			error,
			`as root, move the damaged record aside, to a name that is no question number, then ${usage} again`,
		);
	}
}

/** The land-owner records beside the state file `state`; a damaged one ends with the reader's BAD_DATA (exit 4). */
function ownerRecordsBeside(state: string): readonly OwnerRecord[] {
	try {
		return readOwnerRecords(state);
	} catch (error) {
		throw unreadRecord(
			`the land-owner records beside ${state}`,
			error,
			`as root, move the damaged record aside, to a name that is no commit id, then ${LAND_OWNER_USAGE} again`,
		);
	}
}

/**
 * The forced command of the account's key: the words ssh was asked to run (`SSH_ORIGINAL_COMMAND`), split on spaces
 * with no shell, name an action of `ACTIONS` and its arguments; no action (BAD_ARGUMENT), or an unknown one
 * (UNKNOWN_COMMAND), exits 2 naming the known ones, so a key that reaches the account runs nothing else.
 */
async function forcedCommand(input: OwnerChannelInput, said: string[]): Promise<void> {
	const [name, ...args] = (input.env.SSH_ORIGINAL_COMMAND ?? "").split(" ").filter(Boolean);
	const action = name === undefined ? undefined : ACTIONS.get(name);
	if (action === undefined) {
		const known = [...ACTIONS.keys()].join(", ");
		const asked = name === undefined ? "no action" : `the unknown action ${JSON.stringify(name)}`;
		throw usageError(
			name === undefined ? "BAD_ARGUMENT" : "UNKNOWN_COMMAND",
			`the owner channel was asked ${asked}; its actions: ${known}; ask for one: ${known}`,
		);
	}
	return action(input, args, said);
}

/**
 * git's credential helper (Decision 12 (4)): for `get` of GitHub over HTTPS it answers the token of the service's
 * credential as the password; every other request, and `store` and `erase`, get nothing, since the token is root's.
 */
async function credential(input: OwnerChannelInput, rest: readonly string[], said: string[]): Promise<void> {
	const [operation, ...more] = rest;
	if (operation === undefined || more.length > 0) {
		throw usage(
			"BAD_ARGUMENT",
			`credential takes one operation, get, store or erase (given: ${rest.join(" ") || "nothing"})`,
		);
	}
	if (operation !== "get") {
		return;
	}
	const asked = new Map(
		(await input.stdin())
			.split("\n")
			.filter((line) => line.includes("="))
			.map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)] as const),
	);
	if (asked.get("protocol") !== "https" || asked.get("host") !== "github.com") {
		return;
	}
	said.push(
		"username=x-access-token",
		`password=${await tokenText(serviceFolder(input.env, "CREDENTIALS_DIRECTORY"))}`,
	);
}

/**
 * The token of the credential `token` in `credentials`; no failure names its text: one it cannot read ends with
 * PATH_UNREADABLE, and one that holds no token with CREDENTIAL_INVALID (exit 4 each).
 */
async function tokenText(credentials: string): Promise<string> {
	const path = join(credentials, TOKEN);
	let text: string;
	try {
		text = (await readFile(path, "utf8")).trim();
	} catch (error) {
		throw environmentError(
			"PATH_UNREADABLE",
			`cannot read the credential ${path}: ${reason(error)}; check ${OWNER_TOKEN_FILE}`,
		);
	}
	if (!TOKEN_TEXT.test(text)) {
		throw environmentError(
			"CREDENTIAL_INVALID",
			`the credential ${path} holds no token on one line; check ${OWNER_TOKEN_FILE}`,
		);
	}
	return text;
}

/**
 * The folder systemd names in `variable` for the service, its credentials or its state; no other source counts, so a
 * run outside the service ends with NOT_IN_SERVICE (exit 4).
 */
function serviceFolder(env: NodeJS.ProcessEnv, variable: "CREDENTIALS_DIRECTORY" | "STATE_DIRECTORY"): string {
	const folder = env[variable];
	if (!folder) {
		throw environmentError(
			"NOT_IN_SERVICE",
			`${variable} is not set: the owner channel runs only as ${OWNER_SERVICE}, which systemd gives its credentials and its state folder; as root: systemctl start ${OWNER_SERVICE}`,
		);
	}
	return folder;
}

/**
 * A failure of one project's run: a git call, or a file of its clone or its copy; it counts one failed run. It marks
 * which failures are the project's publication's, which `publicationFailure` gives back as a value and `publishProject`
 * counts in the project's state file and names among the run's problems, from any other error, which ends the run as
 * itself (T-02). It never leaves the module: the run ends with RUN_INCOMPLETE, which names it by its message, so no
 * final line carries a class or a code of it (R-249).
 */
class ChannelFailure extends Error {}

/** `work`, whose failure is the project's, with what it was doing. */
async function fileStep<T>(doing: string, work: () => Promise<T>): Promise<T> {
	try {
		return await work();
	} catch (error) {
		throw error instanceof ChannelFailure ? error : new ChannelFailure(`cannot ${doing}: ${reason(error)}`);
	}
}

/** What one run reads once: its input, the service's folders, and the lines of its output. */
type RunContext = {
	readonly input: OwnerChannelInput;
	readonly credentials: string;
	readonly state: string;
	readonly said: string[];
};

/**
 * One run of the service: every entry, each in turn, its repository file kept and then its `main` published, so a
 * project whose run fails counts one more failed run in its state file and the next one still publishes; a commit the
 * rule holds is no failure (T-02). The run ends with RUN_INCOMPLETE (exit 4) when any project failed, its repository
 * file could not be kept, or an entry is malformed, and exits 0 otherwise. A registered project with no entry is named,
 * never published.
 */
async function channelRun(input: OwnerChannelInput, said: string[]): Promise<void> {
	const credentials = serviceFolder(input.env, "CREDENTIALS_DIRECTORY");
	const state = serviceFolder(input.env, "STATE_DIRECTORY");
	await requireToken(credentials);
	const found = await runEntries(credentials);
	said.push(...(await unentered(input.passwd, found.entries)));
	const problems = [...found.problems];
	const run: RunContext = { input, credentials, state, said };
	for (const entry of found.entries) {
		await keepRepositoryFile(entry, run, problems);
		await publishProject(entry, run, problems);
	}
	if (problems.length > 0) {
		throw environmentError(
			"RUN_INCOMPLETE",
			`${problems.join("\n")}; check each cause above; the next run of ${OWNER_SERVICE} tries again`,
		);
	}
}

/**
 * The credential of the token must be there, a file, which only git's helper reads; this run never reads it. One it
 * cannot find ends with PATH_UNREADABLE, and one that is no file with a token with CREDENTIAL_INVALID (exit 4 each).
 */
async function requireToken(credentials: string): Promise<void> {
	const path = join(credentials, TOKEN);
	const info = await lstat(path).catch((error: unknown) => {
		throw environmentError(
			"PATH_UNREADABLE",
			`cannot find the credential ${path}: ${reason(error)}; check ${OWNER_TOKEN_FILE}`,
		);
	});
	if (!info.isFile() || info.size === 0) {
		throw environmentError(
			"CREDENTIAL_INVALID",
			`the credential ${path} is no file with a token; check ${OWNER_TOKEN_FILE}`,
		);
	}
}

/** The entries a run reads from its credentials, and what is wrong with the others. */
async function runEntries(credentials: string): Promise<{ readonly entries: Entry[]; readonly problems: string[] }> {
	const names = (await readdir(credentials)).filter((name) => name.startsWith(PREFIX));
	const files = entryNames(names.map((name) => name.slice(PREFIX.length)));
	const entries: Entry[] = [];
	const problems = files.unknown.map(
		(name) => `cannot publish: ${join(credentials, `${PREFIX}${name}`)} is no <project>.checkout or .remote`,
	);
	for (const project of files.projects) {
		const wrong: string[] = [];
		const [checkout, remote] = [
			await runEntryLine(credentials, project, "checkout", wrong),
			await runEntryLine(credentials, project, "remote", wrong),
		];
		if (checkout !== undefined && remote !== undefined) {
			entries.push({ project, checkout, remote });
		} else {
			problems.push(`cannot publish main of ${project}: ${wrong.join("; ")}`);
		}
	}
	return { entries, problems };
}

/**
 * The line of the entry file of `kind` of `project` among the run's credentials, or undefined once what is wrong with
 * it is a line of `wrong`, which names the project's problem of the run, so the other entries are still published
 * (T-01, z. 10): a missing file, one it cannot read, or one that holds no line of its kind.
 */
async function runEntryLine(
	credentials: string,
	project: string,
	kind: "checkout" | "remote",
	wrong: string[],
): Promise<string | undefined> {
	const path = join(credentials, `${PREFIX}${project}.${kind}`);
	const text = await bestEffort(problemSink(wrong), `cannot read ${path}`, () =>
		readFile(path, "utf8").catch((error: unknown) => {
			if (missingPath(error)) {
				return null;
			}
			throw error;
		}),
	);
	if (text === null) {
		wrong.push(`${path} is missing`);
	}
	if (typeof text !== "string") {
		return undefined;
	}
	const line = entryLine(kind, text);
	if (line === undefined) {
		wrong.push(`${path} holds no ${kind === "checkout" ? "absolute path" : "address"}`);
	}
	return line;
}

/** The projects that the file names `names` of an entry folder name, sorted, and the names that name none. */
function entryNames(names: readonly string[]): { readonly projects: string[]; readonly unknown: string[] } {
	const projects = new Set<string>();
	const unknown: string[] = [];
	for (const name of names) {
		const dot = name.lastIndexOf(".");
		const [project, suffix] = [name.slice(0, dot), name.slice(dot + 1)];
		if (dot > 0 && PROJECT_NAME.test(project) && (suffix === "checkout" || suffix === "remote")) {
			projects.add(project);
		} else {
			unknown.push(name);
		}
	}
	return { projects: [...projects].sort(), unknown };
}

/**
 * The one line of an entry file of `kind`, or undefined when it holds none: a checkout's absolute path, or a remote's
 * address as one word that does not start with `-`; root's install also holds the remote to GitHub over HTTPS.
 */
function entryLine(kind: "checkout" | "remote", text: string): string | undefined {
	const line = text.endsWith("\n") ? text.slice(0, -1) : text;
	if (line === "" || /[\s\p{Cc}]/u.test(line) || line.startsWith("-")) {
		return undefined;
	}
	return kind === "remote" || isAbsolute(line) ? line : undefined;
}

/**
 * The line of each registered project that no entry names (D-117 (3)): named, never published. A registry the run
 * cannot read, and a registered root with no entry whose `.limen` it cannot read, are a line each too, with the read's
 * words, since either may hide such a project (T-01); a registry in a home closed to the account is not its own to read
 * (seat/registries.ts), and a root an entry names is published, whose publication reads it itself.
 */
async function unentered(passwd: string, entries: readonly Entry[]): Promise<string[]> {
	const entered = new Set(entries.map((entry) => entry.checkout));
	const lines = new Set<string>();
	for (const path of registryPaths(await requiredText(passwd, `systemctl start ${OWNER_SERVICE}`))) {
		const read = await readRegistry(path);
		if (read.kind === "unreadable") {
			lines.add(`cannot read the registry ${path}: ${reason(read.error)}; a project of it with no entry is not named`);
		}
		for (const line of read.kind === "read" ? read.lines : []) {
			if (entered.has(line.root)) {
				continue;
			}
			if (line.kind === "unreadable") {
				lines.add(
					`main of ${line.root}: registered with no entry, but cannot read ${line.path}, so whether it is a project is unknown: ${reason(line.error)}`,
				);
			} else if (line.kind === "project") {
				lines.add(`main of ${line.root}: registered, but no entry (${PREFIX}<project>.checkout and .remote)`);
			}
		}
	}
	return [...lines];
}

/**
 * The repository file of `entry` beside its copy (R-122 Change 1, Decision 4): `<id>.repository`, the GitHub repository
 * its remote names, whose check runs the seat sweep's checks step reads; written when it is missing, names another
 * repository or project, or is damaged, so root's entry alone decides it, before the publication and whatever becomes
 * of it, since it needs no network. A remote that is no GitHub address, which root's install refuses, gets no file, and
 * the run says so; a file that cannot be read or written is a line of `problems`, the run's problems, so the project is
 * still published (T-01, z. 10).
 */
async function keepRepositoryFile(entry: Entry, run: RunContext, problems: string[]): Promise<void> {
	const repository = githubRepository(entry.remote);
	if (repository === undefined) {
		run.said.push(
			`main of ${entry.project}: no repository file, since its remote is no ${GITHUB_ADDRESS}<owner>/<name> address; the seat sweep reads no check runs of it`,
		);
		return;
	}
	const path = repositoryFilePath(copyLayout(entry.checkout, run.input.copyFolder).state);
	const sink = problemSink(problems);
	// A damaged file is a value, written anew below, which mends it; any other failed read is the run's problem.
	const read = bestEffortSync(sink, `cannot read the repository file ${path} of ${entry.project}`, () => ({
		present: repositoryFileOrDamage(path),
	}));
	if (read === undefined) {
		return;
	}
	const { present } = read;
	if (!(present instanceof LimenError) && present?.project === entry.project && present.repository === repository) {
		return;
	}
	const written = await bestEffort(sink, `cannot write the repository file ${path} of ${entry.project}`, async () => {
		await writeRepositoryFile(path, repositoryFile(entry.project, repository));
		return true;
	});
	if (written) {
		run.said.push(`main of ${entry.project}: wrote ${path}, naming ${repository}`);
	}
}

/**
 * One project's run: its state file read, then one publication. A failure of the publication, a `ChannelFailure`,
 * counts one more failed run in the state file, since when the run of failures lasts, and what the last one said
 * (Decision 12 (7)), and is a line of `problems`, the run's problems, so the next project is still published (T-01,
 * z. 10); any other error ends the run as itself (`publicationFailure`, T-02). A state file it cannot read stops the
 * project before anything else.
 */
async function publishProject(entry: Entry, run: RunContext, problems: string[]): Promise<void> {
	const layout = copyLayout(entry.checkout, run.input.copyFolder);
	const now = run.input.now().toISOString();
	const unread: SyncSideFailureSink = {
		add: ({ error }) => {
			problems.push(
				`cannot publish main of ${entry.project}: ${reason(error)}; remove ${layout.state}, and its state starts again`,
			);
		},
	};
	const before = await bestEffort(
		unread,
		`the state ${layout.state}`,
		async () => (await readCopyState(layout.state)) ?? firstCopyState(entry.project),
	);
	if (before === undefined) {
		return;
	}
	const failure = await publicationFailure(entry, layout, before, run, now);
	if (failure !== undefined) {
		problems.push(await countedFailure(entry.project, layout.state, before, failure, now));
	}
}

/**
 * One publication of `entry`'s project and the write of the state it leaves, after the state `before`; undefined once
 * done, or the `ChannelFailure` it ended with, given back as a value for `publishProject` to count: the publication
 * marks a failure of the project's run only by throwing that class from any depth of its steps (`fileStep`,
 * `checked`), so only a handler reads it, listed with this reason among the handler scan's exceptions
 * (test/structure.test.ts, R-240 Decision 1). Any other error is thrown on and ends the run as itself (T-02, R-249).
 */
async function publicationFailure(
	entry: Entry,
	layout: CopyLayout,
	before: CopyState,
	run: RunContext,
	now: string,
): Promise<ChannelFailure | undefined> {
	try {
		const after = await publishOnce(entry, layout, before, run, now);
		if (JSON.stringify(after) !== JSON.stringify(before)) {
			await fileStep(`write ${layout.state}`, () => writeCopyState(layout.state, after));
		}
		return undefined;
	} catch (error) {
		if (error instanceof ChannelFailure) {
			return error;
		}
		throw error;
	}
}

/**
 * The run's problem of the project `project` whose publication failed with `failure`: one more failed run counted in
 * its state file at `path`, which held `before`. The count's write is a side channel of that problem, which the run
 * names whatever it gives (T-01): a write that fails is named at the problem's end.
 */
async function countedFailure(
	project: string,
	path: string,
	before: CopyState,
	failure: ChannelFailure,
	now: string,
): Promise<string> {
	const failures = {
		runs: (before.failures?.runs ?? 0) + 1,
		since: before.failures?.since ?? now,
		last: failure.message,
	};
	const streak = `${counted(failures.runs, "failed run")} in a row since ${failures.since}`;
	const unwritten: string[] = [];
	await bestEffort(problemSink(unwritten), `the count could not be written to ${path}`, () =>
		writeCopyState(path, { ...before, failures }),
	);
	const written = unwritten.map((line) => `; ${line}`).join("");
	return `cannot publish main of ${project}, ${streak}: ${failure.message}${written}`;
}

/**
 * How a git call on the clone runs: its own bound, whether it uses the clone's temporary index, and whether it talks to
 * GitHub, which alone gets the credential helper and the folder the helper reads the token from.
 */
type CallOptions = { readonly timeoutMs?: number; readonly index?: boolean; readonly github?: boolean };

/** One project's bare clone in the service's state folder, and git on it with the run's environment. */
type Clone = {
	readonly bare: string;
	readonly index: string;
	readonly call: (args: readonly string[], options?: CallOptions) => Ran;
	readonly reader: GitReader;
};

/**
 * The publication of one project (R-055, Change 5): both tips into the clone, the markers and the channel's own
 * land-owner records (R-135 Change 5), the judgment, the push of a target past GitHub's `main`, and the copy of the
 * target; the state it leaves. The markers are read after the fetch of the agents' `main`, never before, so a land
 * whose merge the fetch took and whose marker it wrote meanwhile is covered (Decision 14, F3). The first run takes
 * GitHub's `main` as published (D-182 (4)), as every run does.
 */
async function publishOnce(
	entry: Entry,
	layout: CopyLayout,
	before: CopyState,
	run: RunContext,
	now: string,
): Promise<CopyState> {
	const clone = cloneOf(entry.project, run.state, run.input, run.credentials);
	await makeClone(clone);
	fetchTips(clone, entry);
	const base = tipOf(clone, GITHUB_REF);
	const candidate = tipOf(clone, AGENTS_REF);
	const read = await fileStep(`read the job records of ${entry.checkout}`, () => landedMarkers(entry.checkout));
	for (const line of read.unreadable) {
		run.said.push(`main of ${entry.project}: a record gives no marker: ${line}`);
	}
	const owned = await fileStep(`read the land-owner records beside ${layout.state}`, async () =>
		readOwnerRecords(layout.state),
	);
	const judgment = judgeTips({
		git: clone.reader,
		base,
		candidate,
		markers: read.markers,
		held: keptHeldNames(clone),
		ownerChanges: owned.map((record) => record.sha),
	});
	if (judgment.target !== base) {
		must(clone, ["push", "--quiet", entry.remote, `${judgment.target}:${MAIN_REF}`], {
			timeoutMs: NETWORK_TIMEOUT_MS,
			github: true,
		});
	}
	await keepCopy(clone, layout, judgment.target);
	run.said.push(summary(entry.project, base, judgment));
	return { ...before, sha: judgment.target, blocked: heldBy(judgment, before.blocked, now), failures: null };
}

/**
 * The block of `judgment`: while the same commit holds for the same reason, the first time of `before` and one more run
 * that found it, which the alerts wait for (R-055, Decision 14, F3); else this run's time and its one run.
 */
function heldBy(judgment: Judgment, before: CopyBlock | null, now: string): CopyBlock | null {
	const { blocked } = judgment;
	if (blocked === undefined) {
		return null;
	}
	const same = before !== null && before.sha === blocked.sha && before.reason === blocked.reason;
	const seen = same ? { since: before.since, runs: before.runs + 1 } : { since: now, runs: 1 };
	return { sha: blocked.sha, reason: blocked.reason, ...seen };
}

/** The run's line for a project: what it published, or that main stays, and the commit that holds the rest. */
function summary(project: string, base: string, judgment: Judgment): string {
	const moved =
		judgment.target === base
			? `main stays at ${short(base)}`
			: `published ${short(judgment.target)} on main, from ${short(base)}`;
	const held =
		judgment.blocked === undefined ? "" : `; ${short(judgment.blocked.sha)} holds: ${judgment.blocked.reason}`;
	return `main of ${project}: ${moved}${held}`;
}

const short = (sha: string) => sha.slice(0, SHORT);

/** The words that make git ask this tool's helper alone for a credential (Decision 12 (4)). */
const helper = () => ["-c", "credential.helper=", "-c", `credential.helper=${HELPER}`];

/**
 * The clone of `project` in the state folder `state`, reached with git's whole environment set here: no system or user
 * configuration, no prompt. A call to GitHub gets the helper's words and the folder of the service's credentials,
 * `credentials`, which the helper reads the token from, so the token itself is in no environment (Decision 12 (4));
 * every other call gets neither, so the fetch from the agents' checkout, whose `upload-pack` reads that checkout's
 * configuration, has no way to the token (Decision 14, F4). The forced command, which never talks to GitHub, gives no
 * credentials.
 */
function cloneOf(project: string, state: string, input: OwnerChannelInput, credentials: string | undefined): Clone {
	const bare = join(state, `${project}.git`);
	const index = join(state, `${project}.index`);
	const env = {
		PATH: input.env.PATH ?? FALLBACK_PATH,
		GIT_CONFIG_NOSYSTEM: "1",
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_TERMINAL_PROMPT: "0",
	};
	const call: Clone["call"] = (args, options = {}) =>
		input.run(["git", `--git-dir=${bare}`, ...(options.github ? helper() : []), ...args], {
			env: {
				...env,
				...(options.github && credentials !== undefined ? { CREDENTIALS_DIRECTORY: credentials } : {}),
				...(options.index ? { GIT_INDEX_FILE: index } : {}),
			},
			timeoutMs: options.timeoutMs ?? LOCAL_TIMEOUT_MS,
		});
	const reader: GitReader = (args, stdin) => {
		const ran = input.run(["git", `--git-dir=${bare}`, ...args], {
			env,
			timeoutMs: LOCAL_TIMEOUT_MS,
			...(stdin === undefined ? {} : { input: stdin }),
		});
		return checked(args, ran).stdout;
	};
	return { bare, index, call, reader };
}

/** `ran`, a git call with `args`, when it succeeded; its failure is the project's, with git's last line. */
function checked(args: readonly string[], ran: Ran): Ran {
	if (failed(ran)) {
		const command = args.find((word) => !word.startsWith("-") && !word.includes("=")) ?? args[0];
		throw new ChannelFailure(`git ${command} failed: ${why(ran).trim().split("\n").at(-1) ?? ""}`);
	}
	return ran;
}

/** A git call on the clone that must succeed. */
function must(clone: Clone, args: readonly string[], options: CallOptions = {}): Ran {
	return checked(args, clone.call(args, options));
}

/** The clone as a bare repository with no templates, so no hook lands in it, made on the first run. */
async function makeClone(clone: Clone): Promise<void> {
	const info = await fileStep(`read ${clone.bare}`, () =>
		lstat(clone.bare).catch((error: unknown) => {
			if (missingPath(error)) {
				return undefined;
			}
			throw error;
		}),
	);
	if (info?.isDirectory()) {
		return;
	}
	if (info !== undefined) {
		throw new ChannelFailure(`${clone.bare} is no folder`);
	}
	must(clone, ["init", "--bare", "--quiet", "--template=", clone.bare]);
}

/**
 * GitHub's `main` with the token, as the published tip, and the agents' `main` from their checkout as data, each into
 * a ref of the clone; `safe.directory` names the checkout, since git refuses a local fetch from another account's
 * repository, and only `upload-pack` runs there (Decision 12 (3)). With the agents' `main` come their held branches,
 * forced and never pruned, so the original of each commit `limen replay` recreated is in the clone when the rule
 * judges the copy, and a held ref a job moved gains nothing, since the rule judges content (R-134 Decision 10); a held
 * branch a job deleted keeps its name here, which the rule takes (R-134 Decision 14). The branches of proposed owner
 * changes, `limen/owner/*`, come too, forced and never pruned, so the forced command's `land-owner` judges a commit as
 * of the last run with no fetch of its own (R-135 Change 2, Decision 5).
 * `--no-auto-gc`: a gc git starts in the background would outlive the oneshot run, whose processes systemd ends; so the
 * run then starts the gc itself, `--auto` and in the foreground, and the clone's loose objects do not pile up
 * (Decision 14, F5).
 */
function fetchTips(clone: Clone, entry: Entry): void {
	const fetch = ["fetch", "--quiet", "--no-tags", "--no-write-fetch-head", "--no-auto-gc", "--refmap="];
	must(clone, [...fetch, entry.remote, `+${MAIN_REF}:${GITHUB_REF}`], {
		timeoutMs: NETWORK_TIMEOUT_MS,
		github: true,
	});
	const tips = [
		`+${MAIN_REF}:${AGENTS_REF}`,
		`+${HELD_BRANCHES}:${HELD_REFS}`,
		`+${PROPOSED_BRANCHES}:${PROPOSED_REFS}`,
	];
	const local = ["-c", `safe.directory=${entry.checkout}`, ...fetch, entry.checkout, ...tips];
	must(clone, local, { timeoutMs: NETWORK_TIMEOUT_MS });
	must(clone, ["-c", "gc.autoDetach=false", "gc", "--auto", "--quiet"], { timeoutMs: GC_TIMEOUT_MS });
}

/**
 * The names of the clone's held refs after their folder, `refs/owner/held/<name>`: the run fetches the agents' held
 * branches there, forced and never pruned, so a job that deletes a held branch in the checkout takes no name from the
 * coverage rule, which covers no land that brought a held commit back (R-134 Decision 14, z. 14).
 */
function keptHeldNames(clone: Clone): readonly string[] {
	return clone.reader(["for-each-ref", "--format=%(refname:lstrip=3)", HELD_FOLDER]).split("\n").filter(Boolean);
}

/** The commit `ref` of the clone holds. */
function tipOf(clone: Clone, ref: string): string {
	const tip = must(clone, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).stdout.trim();
	if (!SHA1_ID.test(tip)) {
		throw new ChannelFailure(`git rev-parse ${ref} named no commit`);
	}
	return tip;
}

/**
 * The copy at `sha` (D-181 (2), Decision 3), written when the link is absent or names another commit, or names `sha`
 * but its tree is gone, which the prompt readers refuse as a missing copy naming this service's install as the remedy
 * (`missingOf`, R-133 Decision 12 F5): the tree of the commit through Git's index tools, a temporary index read from the
 * commit and checked out into `.<id>-<sha>` beside the old tree, never `git archive`, which leaves out what an
 * `export-ignore` attribute of the tree names; then a new link renamed over `<id>` in one rename, so a reader finds the
 * old tree or the new one, never a part. The previous tree stays for a reader that resolved the old link, and older
 * trees go. The writer's umask is the service's, so no entry of the copy is writable by group or others, whatever umask
 * started it.
 */
async function keepCopy(clone: Clone, layout: CopyLayout, sha: string): Promise<void> {
	const current = await fileStep(`read the copy ${layout.link}`, () => readCopy(layout));
	if (
		current?.sha === sha &&
		(await fileStep(`read the copy ${layout.link}`, async () => missingOf(layout))) === undefined
	) {
		return;
	}
	const tree = join(layout.folder, treeName(layout, sha));
	const mask = process.umask(COPY_UMASK);
	try {
		await fileStep(`make ${tree}`, async () => {
			await rm(tree, { recursive: true, force: true });
			await rm(clone.index, { force: true });
			await mkdir(tree);
		});
		must(clone, ["read-tree", sha], { index: true });
		must(clone, [`--work-tree=${tree}`, "checkout-index", "--all", "--force"], {
			timeoutMs: CHECKOUT_TIMEOUT_MS,
			index: true,
		});
		await fileStep(`swap the copy ${layout.link}`, () => swapLink(layout, sha));
	} finally {
		process.umask(mask);
	}
	await fileStep(`remove the older trees beside ${layout.link}`, async () => {
		for (const older of (await copyTrees(layout)).filter((each) => each !== sha && each !== current?.sha)) {
			await rm(join(layout.folder, treeName(layout, older)), { recursive: true, force: true });
		}
		await rm(clone.index, { force: true });
	});
}

/** A new link to the tree at `sha`, made beside `<id>` and renamed over it, so the swap is one rename. */
async function swapLink(layout: CopyLayout, sha: string): Promise<void> {
	const temporary = temporaryPath(layout.link);
	try {
		await symlink(treeName(layout, sha), temporary);
		await atomicRename(temporary, layout.link);
	} finally {
		await rm(temporary, { force: true });
	}
}

/**
 * Root's install (D-085's pattern): it refuses before any change unless it runs as root, the account exists, has a
 * login shell that runs commands (R-134 Decision 11) and is not the agents' (uid 0, or the owner of an entry's
 * checkout, is refused, Decision 12 (6)), the token file is root's
 * with mode 0600, the entries folder is root's with mode 0700 and holds whole entries of root's, and every seat tool
 * runs. Then it grants the account its read rights by ACL, makes the folder of the copies the account's, places and
 * verifies the units, enables the timer and starts the service once, so each project's copy exists when it ends. Run
 * again, it changes nothing that is in place.
 */
async function install(input: OwnerChannelInput, account: string, said: string[]): Promise<void> {
	refuseUnlessRoot(input, "install");
	const again = `node ${SCRIPT} install --account ${account}`;
	const passwd = await requiredText(input.passwd, again);
	const owner = accountEntry(
		passwd,
		account,
		input.passwd,
		`as root, create the owner channel's account, then ${again}`,
	);
	requireLoginShell(owner, account, again);
	await requireRootFile(input, input.tokenFile, "the token file", "0600");
	const entries = await checkEntryFolder(input, again);
	await requireOwnAccount(owner, account, entries);
	for (const { probe, need } of SEAT_TOOLS) {
		const ran = input.run(probe);
		if (failed(ran)) {
			throw environmentError(
				"MISSING_TOOL",
				`${probe[0]} cannot run (${why(ran)}); ${need}; install ${probe[0]}, then ${again}`,
			);
		}
	}
	const grants = await grantsOf(passwd, entries, said);
	grant(input.run, account, grants, said);
	const folder = input.copyFolder;
	step(input.run, ["install", "-d", "-o", "root", "-g", "root", "-m", "0755", dirname(folder)], "making the parent");
	step(input.run, ["install", "-d", "-o", owner.uid, "-m", "0755", folder], "making the folder of the copies");
	said.push(`made ${folder} ${account}'s with mode 0755, so the agents' account reads the copies and writes none`);
	await placeUnits(input, account, said);
	step(input.run, ["systemctl", "enable", "--now", OWNER_TIMER], "enabling the timer");
	step(input.run, ["systemctl", "start", OWNER_SERVICE], "running the service once");
	said.push(`enabled ${OWNER_TIMER} and ran ${OWNER_SERVICE} once: each project's copy is in ${folder}`);
}

/** The units step of `seat/deploy.ts`: this version's units for the account the installed service holds. */
async function refreshUnits(input: OwnerChannelInput, account: string, said: string[]): Promise<void> {
	refuseUnlessRoot(input, "units");
	const again = `node ${SCRIPT} units --account ${account}`;
	accountEntry(await requiredText(input.passwd, again), account, input.passwd, `as root, run ${INSTALL}`);
	await placeUnits(input, account, said);
}

/** Refuses with NOT_ROOT (exit 1) unless the tool runs as root, since `command` writes root's units. */
function refuseUnlessRoot(input: OwnerChannelInput, command: string): void {
	if (input.uid !== input.rootUid) {
		throw refused(
			"NOT_ROOT",
			`refused: ${command} writes units into ${input.unitFolder}, so it runs only as root; as root: node ${SCRIPT} ${command} --account <account>`,
		);
	}
}

/**
 * What is at `path` for root's install, not following a link; undefined when nothing is; a failed read ends with
 * PATH_UNREADABLE (exit 4).
 */
async function installStat(path: string): Promise<Stats | undefined> {
	try {
		return await lstat(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw unreadablePath(path, error, `fix it, then ${INSTALL}`);
	}
}

/**
 * The file or folder at `path` must be root's with `mode`, a regular file unless `folder`, since systemd hands it over,
 * else ROOT_FILE_UNSAFE (exit 1).
 */
async function requireRootFile(
	input: OwnerChannelInput,
	path: string,
	what: string,
	mode: "0600" | "0700",
	folder = false,
): Promise<void> {
	const make = folder
		? `as root, make ${path} root's with mode 0700 (install -d -o root -g root -m 0700), then ${INSTALL}`
		: `as root, write ${path} (install -o root -g root -m 0600), then ${INSTALL}`;
	const info = await installStat(path);
	if (info === undefined) {
		throw refused("ROOT_FILE_UNSAFE", `refused: ${what} ${path} is missing; ${make}`);
	}
	const kind = folder ? info.isDirectory() : info.isFile();
	if (!kind || info.uid !== input.rootUid || modeOf(info) !== mode) {
		const shape = `${folder ? "a folder" : "a regular file"} of root's with mode ${mode}`;
		throw refused(
			"ROOT_FILE_UNSAFE",
			`refused: ${what} ${path} must be ${shape}; it is ${shapeOf(info, input.rootUid)}; ${make}`,
		);
	}
}

/**
 * Root's entries (D-117 (3)): the folder, root's with mode 0700, whose every file is root's with mode 0600, no link
 * and no folder, and names `<project>.checkout`, an absolute path, or `<project>.remote`, an `https://github.com/`
 * address; each project with both, and one project at least, or the owner channel would publish nothing, else
 * ENTRIES_INVALID (exit 1).
 */
async function checkEntryFolder(input: OwnerChannelInput, again: string): Promise<Entry[]> {
	const folder = input.entryFolder;
	const fix = `as root, write each project's ${folder}/<project>.checkout and .remote, root's with mode 0600, then ${again}`;
	await requireRootFile(input, folder, "the entries folder", "0700", true);
	const names = await readdir(folder).catch((error: unknown) => {
		throw environmentError(
			"PATH_UNREADABLE",
			`cannot read the entries folder ${folder}: ${reason(error)}; fix it, then ${again}`,
		);
	});
	const files = entryNames(names);
	const [unknown] = files.unknown;
	if (unknown !== undefined) {
		throw refused("ENTRIES_INVALID", `refused: ${join(folder, unknown)} is no <project>.checkout or .remote; ${fix}`);
	}
	if (files.projects.length === 0) {
		throw refused(
			"ENTRIES_INVALID",
			`refused: ${folder} holds no entry, so the owner channel would publish nothing; ${fix}`,
		);
	}
	const entries: Entry[] = [];
	for (const project of files.projects) {
		const line = async (kind: "checkout" | "remote") => {
			const path = join(folder, `${project}.${kind}`);
			await requireRootFile(input, path, "the entry file", "0600");
			const text = entryLine(kind, await requiredText(path, again));
			if (text === undefined || (kind === "remote" && !text.startsWith(GITHUB_ADDRESS))) {
				const holds = kind === "checkout" ? "absolute path" : `address that starts with ${GITHUB_ADDRESS}`;
				throw refused("ENTRIES_INVALID", `refused: the entry file ${path} holds no ${holds} on one line; ${fix}`);
			}
			return text;
		};
		entries.push({ project, checkout: await line("checkout"), remote: await line("remote") });
	}
	return entries;
}

/** The login shells that refuse every command, as `useradd --shell /usr/sbin/nologin` or `/bin/false` sets them. */
const REFUSING_SHELLS: ReadonlySet<string> = new Set(["nologin", "false"]);

/**
 * The account's login shell must run commands (R-134 Decision 11): OpenSSH runs every command of a key, its forced one
 * too, as `<login shell> -c <command>`, so under `nologin` or `false` no action of the forced command could ever run.
 * The key's `restrict` option drops what a real shell would add (a pty, forwarding, the user's rc), and the forced
 * command is all the key runs. A shell that refuses every command is refused with LOGIN_SHELL_REFUSES (exit 1).
 */
function requireLoginShell(owner: AccountEntry, account: string, again: string): void {
	if (REFUSING_SHELLS.has(basename(owner.shell))) {
		throw refused(
			"LOGIN_SHELL_REFUSES",
			`refused: the login shell of ${account} is ${owner.shell}, which refuses every command, so the forced command of its key could never run; as root: usermod --shell /bin/sh ${account}, then ${again}`,
		);
	}
}

/**
 * G2: the owner channel runs on an account of its own. Root's account writes everything, and an account that owns an
 * entry's checkout is the agents' (Decision 12 (6)), whose jobs would then hold the write token; either is refused with
 * ACCOUNT_NOT_OWN (exit 1).
 */
async function requireOwnAccount(owner: AccountEntry, account: string, entries: readonly Entry[]): Promise<void> {
	const another = `as root, create an account for the owner channel alone (useradd --system), then ${INSTALL}`;
	if (owner.uid === "0") {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: ${account} has uid 0, root's; the owner channel runs on its own account; ${another}`,
		);
	}
	for (const { checkout } of entries) {
		const info = await stat(checkout).catch((error: unknown) => {
			throw environmentError(
				"PATH_UNREADABLE",
				`cannot read the checkout ${checkout}: ${reason(error)}; fix it, then ${INSTALL}`,
			);
		});
		if (String(info.uid) === owner.uid) {
			throw refused(
				"ACCOUNT_NOT_OWN",
				`refused: ${account} owns the checkout ${checkout}, so it is the agents' account; the owner channel runs on its own account; ${another}`,
			);
		}
	}
}

/** The paths that get each right: traverse, read with the defaults of new files (recursive), and read. */
type Grants = {
	readonly traverse: readonly string[];
	readonly trees: readonly string[];
	readonly files: readonly string[];
};

/**
 * The read rights a run needs, by the narrowest access, along real paths only, so no link an agent planted moves a
 * right onto another file: `--x` on every folder above each checkout and each registry, on the checkout and on its
 * `.limen`; read, with default ACLs so new files stay readable, on its `.git`, `.limen/jobs` and `.limen/archive`; and
 * read on each registry (Decision 12 (5), `registryGrants`). A folder a project does not have yet gets nothing, and the
 * install says so.
 */
async function grantsOf(passwd: string, entries: readonly Entry[], said: string[]): Promise<Grants> {
	const [traverse, trees, files] = [new Set<string>(), new Set<string>(), new Set<string>()];
	for (const { checkout } of entries) {
		await requireRealPath(checkout, `the checkout ${checkout}`);
		if (!(await installStat(join(checkout, ".git")))?.isDirectory()) {
			throw refused(
				"NO_GIT_FOLDER",
				`refused: the checkout ${checkout} has no .git folder; fix the entry, then ${INSTALL}`,
			);
		}
		for (const folder of [...parents(checkout), checkout]) {
			traverse.add(folder);
		}
		for (const path of [".git", ".limen", ".limen/jobs", ".limen/archive"].map((each) => join(checkout, each))) {
			if (!(await installStat(path))?.isDirectory()) {
				said.push(`${path} does not exist yet: run the install again once it does, so the account reads it`);
			} else if (basename(path) === ".limen") {
				traverse.add(path);
			} else {
				await requireRealPath(path, `the folder ${path}`);
				trees.add(path);
			}
		}
	}
	await registryGrants(passwd, said, traverse, files);
	return { traverse: [...traverse].sort(), trees: [...trees].sort(), files: [...files].sort() };
}

/**
 * Read on each registry of `passwd` the install can read, added to `files`, and `--x` on every folder above it, added
 * to `traverse`. A registry it cannot read gets no right, and it and a line of one whose root's `.limen` it cannot read
 * are a line of `said` each, with the read's words (T-01); root enters every home, so a registry closed to it is one it
 * cannot read too.
 */
async function registryGrants(
	passwd: string,
	said: string[],
	traverse: Set<string>,
	files: Set<string>,
): Promise<void> {
	for (const path of registryPaths(passwd)) {
		const read = await readRegistry(path);
		if (read.kind === "closed" || read.kind === "unreadable") {
			said.push(`cannot read the registry ${path}: ${reason(read.error)}; the account gets no read right on it`);
		}
		if (read.kind !== "read") {
			continue;
		}
		await requireRealPath(path, `the registry ${path}`);
		files.add(path);
		for (const folder of parents(path)) {
			traverse.add(folder);
		}
		for (const line of read.lines) {
			if (line.kind === "unreadable") {
				said.push(`cannot read ${line.path} of ${line.root}, which the registry ${path} names: ${reason(line.error)}`);
			}
		}
	}
}

/** Grants the account the rights of `grants` by ACL, each without following a link (`-P`). */
function grant(run: Runner, account: string, grants: Grants, said: string[]): void {
	const user = `u:${account}`;
	for (const [entries, paths, recursive] of [
		[`${user}:--x`, grants.traverse, false],
		[`${user}:rX,d:${user}:rX`, grants.trees, true],
		[`${user}:r--`, grants.files, false],
	] as const) {
		if (paths.length > 0) {
			step(run, ["setfacl", "-P", ...(recursive ? ["-R"] : []), "-m", entries, ...paths], `granting ${entries}`);
		}
	}
	said.push(
		`granted ${account} --x on ${counted(grants.traverse.length, "folder")}, read with defaults on ${counted(grants.trees.length, "folder")} and r-- on ${counted(grants.files.length, "registry", "registries")}`,
	);
}

/** Every folder above `path` but `/`, which every account can enter already. */
function parents(path: string): string[] {
	const found: string[] = [];
	for (let folder = dirname(path); folder !== dirname(folder); folder = dirname(folder)) {
		found.push(folder);
	}
	return found;
}

/**
 * Refuses with NOT_REAL_PATH (exit 1) a path that a symbolic link leads through: root would grant the right on what the
 * link names; a path whose real path cannot be read ends with PATH_UNREADABLE (exit 4).
 */
async function requireRealPath(path: string, what: string): Promise<void> {
	const real = await realpath(path).catch((error: unknown) => {
		throw unreadablePath(path, error, `fix it, then ${INSTALL}`);
	});
	if (real !== path) {
		throw refused(
			"NOT_REAL_PATH",
			`refused: ${what} is ${real} by its real path, and the install grants rights only along a real path; name the real path in the entry or the registry, then ${INSTALL}`,
		);
	}
}

/**
 * Places this version's units through the one placement of the seat's system units (`placeSystemUnits`,
 * seat/units.ts): only a unit whose text differs is written, both are verified with `systemd-analyze verify` (D-010)
 * when one was, and a failure puts every unit back as it was; then the manager reloads, also when no unit changed.
 */
async function placeUnits(input: OwnerChannelInput, account: string, said: string[]): Promise<void> {
	const files = ownerChannelUnitFiles(account);
	const written = await placeSystemUnits(input.run, input.unitFolder, files, "run the same command again");
	step(input.run, ["systemctl", "daemon-reload"], "reloading the units");
	said.push(
		written.length === 0
			? `${OWNER_SERVICE} and ${OWNER_TIMER} unchanged in ${input.unitFolder}; reloaded`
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

/** The whole standard input of this process, which git's credential request is. */
async function standardInput(): Promise<string> {
	const chunks: Buffer[] = [];
	for await (const chunk of process.stdin) {
		chunks.push(Buffer.from(chunk));
	}
	return Buffer.concat(chunks).toString("utf8");
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a
// symlinked path runs the tool too, and an import by a test runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = await runOwnerChannel({
		args: process.argv.slice(2),
		passwd: "/etc/passwd",
		env: process.env,
		uid: process.getuid?.() ?? -1,
		rootUid: 0,
		run: runProgram,
		unitFolder: "/etc/systemd/system",
		tokenFile: OWNER_TOKEN_FILE,
		entryFolder: OWNER_FOLDER,
		copyFolder: copyFolder(),
		stateFolder: OWNER_STATE_FOLDER,
		stdin: standardInput,
		now: () => new Date(),
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
