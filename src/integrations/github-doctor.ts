import { spawnSync } from "node:child_process";
import type { Stats } from "node:fs";
import { lstat, readFile, readlink, realpath, stat } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { testKnob } from "../config.ts";
import { type LockHolder, readHolder } from "../lock.ts";
import { type CommandText, environmentError, LimenError } from "../outcome.ts";
import { ROOT_NODE } from "../platform/engine-install.ts";
import { platform } from "../platform/platform.ts";
import { checkRequirements, GITHUB_DOCTOR_TOOLS, NODE_MAJOR, nodeFailure } from "../platform/requirements.ts";
import {
	type RootOwnedWalk,
	rootOwnedNodeTop,
	rootOwnedProblem,
	rootOwnedTop,
	rootOwnedTreeProblem,
	rootOwnedUid,
} from "../platform/root-owned.ts";
import { COORDINATOR_START, liveRegistration } from "../runtime/coordinator-registration.ts";
import { hasCode, isSystemError, unlessMissing } from "../system-error.ts";
import {
	bindingPath,
	githubDir,
	githubOrigin,
	pinPath,
	pollLock,
	privateFolder,
	projectState,
	readableFolder,
	readBinding,
	readPin,
} from "./github-review.ts";
import {
	appKeyFile,
	POLLER,
	pollerStateRoot,
	readGithubSettings,
	SETTINGS_MODE,
	SETUP,
	settingsFile,
	settingsOwner,
} from "./github-settings.ts";

type Seat = {
	release: string;
	key: string;
	/** Root's settings file of the poller (T-03). */
	settings: string;
	state: string;
	registry: string;
	timer: string;
	poller: string;
	node: string;
	herdr: string;
	cli?: string;
	alternateNode?: string;
	service?: string;
	sudoers?: string;
};
/**
 * The seat's fixed path `path`, which root's setup and deploy install: itself, or in test mode the same path below the
 * folder the test knob LIMEN_GITHUB_SEAT names, which stands for `/` there, so a test's account can lay out the seat
 * that only root's account can make (R-253). Outside test mode the knob is not read (T-03), so the seat's run reads
 * these paths whatever its environment holds.
 */
function seatPath(path: string): string {
	const folder = testKnob("LIMEN_GITHUB_SEAT");
	return folder === undefined ? path : join(folder, path);
}

/**
 * The seat the doctor checks: the fixed paths of root's install (`seatPath`), and the key, root's settings file, the
 * poller's state and the project registry from the modules that own them, each read from a test knob in test mode only.
 */
const seatDefaults = (): Seat => ({
	release: seatPath("/opt/limen"),
	key: appKeyFile(),
	settings: settingsFile(),
	state: pollerStateRoot(),
	registry: join(testKnob("LIMEN_HOME") || homedir(), ".limen/projects"),
	timer: "limen-github.timer",
	poller: POLLER,
	node: seatPath(ROOT_NODE),
	herdr: seatPath("/usr/local/bin/herdr"),
	cli: seatPath("/usr/local/bin/limen"),
	service: seatPath("/etc/systemd/system/limen-github.service"),
	alternateNode: seatPath("/usr/local/bin/node"),
	sudoers: seatPath("/etc/sudoers.d/limen-github"),
});

/**
 * The worker's uid, the account the doctor runs as: its own, or in test mode the test knob LIMEN_WORKER_UID's, so the
 * test's account, which owns the fixture's files of the poller and so stands for the poller, has a worker of another
 * uid beside it (R-253). Outside test mode the knob is not read (T-03).
 */
function workerAccountUid(): number {
	const knob = testKnob("LIMEN_WORKER_UID");
	return knob === undefined ? (process.getuid?.() ?? -1) : Number(knob);
}

function command(bin: string, args: string[]): string | undefined {
	const result = spawnSync(bin, args, { encoding: "utf8", timeout: 3000 });
	return result.status === 0 ? result.stdout.trim() : undefined;
}

/** The stats of `path` through every link, or undefined when it is missing. */
async function info(path: string): Promise<Stats | undefined> {
	return unlessMissing(() => stat(path));
}

/** The stats of `path` itself, a link not followed, or undefined when it is missing. */
async function entryOf(path: string): Promise<Stats | undefined> {
	return unlessMissing(() => lstat(path));
}

/** What a check's read gave (`value`), or the failure of the environment that kept it from reading (`failure`). */
type CheckRead<T> = { readonly read: true; readonly value: T } | { readonly read: false; readonly failure: unknown };

/**
 * What `read` gives, or, when it fails in the environment, its failure, which the check names on its FIX line, so one
 * read that fails ends no other check of the report (T-01): Limen's typed error, such as a pin or a registration that
 * is damaged, or a system error (`isSystemError`), such as a file the doctor's account may not read. Any other
 * failure, Node's own coded error included, is a defect of the code and goes on, so it ends the doctor as itself (T-02).
 */
async function checkRead<T>(read: () => Promise<T>): Promise<CheckRead<T>> {
	try {
		return { read: true, value: await read() };
	} catch (error) {
		if (!(error instanceof LimenError || isSystemError(error))) {
			throw error;
		}
		return { read: false, failure: error };
	}
}

/** The words of `failure`, as a FIX line names it. */
function failureWords(failure: unknown): string {
	return failure instanceof Error ? failure.message : String(failure);
}

/**
 * Whether root's account and the poller's `pollerUid` alone can change the folders above the real path of `path`, up
 * to the top of a walk to `/` (src/platform/root-owned.ts); the file itself is the caller's to judge.
 */
function pollerFolders(path: string, pollerUid: number): boolean {
	const walk: RootOwnedWalk = { owners: [rootOwnedUid(), pollerUid], start: "above" };
	return rootOwnedProblem(path, rootOwnedTop(), walk) === undefined;
}

/**
 * Whether the link at `path`, whose own entry is `entry`, is root's, lies in a folder that is root's alone with every
 * folder above its real path up to `top`, since an account that writes there could point the link elsewhere, and
 * names its real file: a second link on the way could lie in a folder another account writes, which no check here
 * judges (A-111).
 */
async function rootLink(path: string, entry: Stats, top: string): Promise<boolean> {
	if (entry.uid !== rootOwnedUid() || rootOwnedProblem(dirname(path), top) !== undefined) {
		return false;
	}
	const named = resolve(await realpath(dirname(path)), await readlink(path));
	return (await unlessMissing(() => realpath(named))) === named;
}

/**
 * Whether only root can change the executable at `path` or what it runs: its real file and every folder above it up
 * to `top` are root's alone (src/platform/root-owned.ts), and that file is a regular file that can run. A link, as
 * phase 4 of docs/seat/agent-setup.md makes `/usr/bin/node` and `/usr/local/bin/node` into root's release tree of
 * Node, is followed when `rootLink` takes it (A-111).
 */
async function rootExecutable(path: string, top = rootOwnedTop()): Promise<boolean> {
	const entry = await entryOf(path);
	if (entry?.isSymbolicLink() && !(await rootLink(path, entry, top))) {
		return false;
	}
	if (rootOwnedProblem(path, top) !== undefined) {
		return false;
	}
	const file = await info(path);
	return !!file?.isFile() && (file.mode & 0o111) !== 0;
}

/**
 * Whether this account can read `path`: the kernel's answer through `test -r`, as the repair line asks root to verify
 * both identities, since a refused read is the answer here, not a failure; a probe that cannot run is its error (T-01).
 */
function canRead(path: string): boolean {
	const probe = spawnSync("test", ["-r", path], { timeout: 3000 });
	if (probe.error !== undefined) {
		throw probe.error;
	}
	return probe.status === 0;
}

function aclAllows(path: string, poller: string, permission: "r" | "x", uid: number, gid: number): boolean {
	const entry = command("getfacl", ["-cp", path]);
	if (!entry) {
		return false;
	}
	const owner = Number(command("stat", ["-c", "%u", path]));
	const group = Number(command("stat", ["-c", "%g", path]));
	const rows = entry.split("\n");
	const rights = (prefix: string) => rows.find((row) => row.startsWith(prefix))?.split(":")[2];
	if (owner === uid) {
		return !!rights("user::")?.includes(permission);
	}
	const mask = rights("mask::") ?? "rwx";
	const named = rights(`user:${poller}:`);
	if (named !== undefined) {
		return named.includes(permission) && mask.includes(permission);
	}
	if (group === gid) {
		return !!rights("group::")?.includes(permission) && mask.includes(permission);
	}
	return !!rights("other::")?.includes(permission);
}

type Report = (ok: boolean, label: string, fix: string) => void;
/**
 * What every later check needs: the seat, the report line writer, where the report goes, and the poller and worker
 * identities.
 */
type Doctor = {
	readonly root: string;
	readonly seat: Seat;
	readonly report: Report;
	readonly out: CommandText;
	readonly pollerUid: number;
	readonly gid: number;
	readonly worker: string;
};
/**
 * `limen github doctor`: the seat's safety checks for the GitHub module, one line each in `out`; any repair needed
 * fails after the report (GITHUB_DOCTOR_FAILED). This inspects metadata and access, and reads root's settings file of
 * the poller only to check that it parses (T-03). Never read or print the App key or sudo output.
 */
export async function githubDoctor(root: string, out: CommandText, seat: Seat = seatDefaults()): Promise<void> {
	// The system tools its checks run, declared beside the requirements (T-12, R-228 review round 1, note 4): one that
	// is not on PATH refuses before any line, where a missing getfacl read as an ACL that grants nothing.
	checkRequirements(GITHUB_DOCTOR_TOOLS);
	let failures = 0;
	const report: Report = (ok, label, fix) => {
		out.line(`${ok ? "OK" : "FIX"} ${label}${ok ? "" : ` — ${fix}`}`);
		if (!ok) {
			failures++;
		}
	};
	const doctor: Doctor = { root, seat, report, out, ...checkSeatIdentities(seat, report) };
	const releaseSafe = await checkRootInstall(doctor);
	await checkPollerService(doctor, releaseSafe);
	await checkPollerSettings(doctor, doctor.worker);
	await checkPollerSecrets(doctor);
	const projects = await checkSeatRegistry(doctor);
	const seen = new Set<string>();
	for (const project of [root, ...projects]) {
		if (seen.has(project)) {
			continue;
		}
		seen.add(project);
		await checkProject(doctor, project);
	}
	// The failed checks are the seat's permissions, files and services (T-02 class 4), and each failed line names its
	// repair, so the failure names no next command.
	if (failures) {
		throw environmentError(
			"GITHUB_DOCTOR_FAILED",
			`github doctor: ${failures} prerequisite${failures === 1 ? "" : "s"} need repair`,
		);
	}
}
/** The worker has no sudo, the poller is its own user, and the worker is in the limen-github group. */
function checkSeatIdentities(seat: Seat, report: Report): { pollerUid: number; gid: number; worker: string } {
	const pollerId = command("id", ["-u", seat.poller]);
	const pollerUid = pollerId && /^\d+$/.test(pollerId) ? Number(pollerId) : -1;
	const workerUid = workerAccountUid();
	const worker = userInfo().username;
	const groups = command("id", ["-nG"]);
	const sudo = spawnSync("sudo", ["-n", "-l"], { encoding: "utf8", timeout: 2000 });
	report(
		workerUid > 0 &&
			workerUid !== pollerUid &&
			!!groups &&
			!/\b(?:sudo|wheel|admin)\b/.test(groups) &&
			sudo.status !== 0,
		"worker has no sudo and is distinct from poller",
		"remove worker sudo/admin groups and noninteractive sudo grants as root; log in again",
	);
	report(pollerUid > 0, "isolated poller identity", `as root run ${SETUP} to create ${seat.poller}`);
	const group = command("getent", ["group", "limen-github"]);
	const gid = Number(group?.split(":")[2]);
	report(
		Number.isSafeInteger(gid) && gid > 0 && (process.getgroups?.() ?? []).includes(gid),
		"worker in limen-github group",
		`add ${worker} to limen-github as root; log in again`,
	);
	return { pollerUid, gid, worker };
}
/**
 * The release, the CLI link, Node and Herdr are root-owned: the release with everything it holds, as the module of root
 * ownership walks a folder (R-228). Returns whether the release is safe.
 */
async function checkRootInstall({ seat, report }: Doctor): Promise<boolean> {
	const top = rootOwnedTop();
	const releaseSafe =
		(await rootExecutable(join(seat.release, "bin/limen"))) && rootOwnedTreeProblem(seat.release, top) === undefined;
	report(
		!!releaseSafe,
		"root-owned poller release",
		`install the same landed Limen revision as this CLI at ${seat.release} with npm ci; keep all parents root-owned, not worker-writable`,
	);
	if (seat.cli) {
		const cli = seat.cli;
		const link = await entryOf(cli);
		const directory = await entryOf(dirname(cli));
		const target = await unlessMissing(() => realpath(cli));
		const selected = command("/bin/sh", ["-c", "command -v limen"]);
		report(
			!!link?.isSymbolicLink() &&
				link.uid === rootOwnedUid() &&
				!!directory?.isDirectory() &&
				rootOwnedProblem(dirname(cli), top) === undefined &&
				rootOwnedProblem(cli, top) === undefined &&
				target === join(seat.release, "bin/limen") &&
				selected === cli,
			"root-owned Limen CLI available on PATH",
			`as root run ln -sfnT ${seat.release}/bin/limen ${seat.cli}; keep /usr/local/bin root-owned mode 0755 and include it in the coordinator's noninteractive SSH PATH`,
		);
	}
	await checkRootNode({ seat, report });
	report(
		await rootExecutable(seat.herdr),
		"root-owned Herdr handoff binary",
		`install a root-owned Herdr binary at ${seat.herdr}, with root-owned non-writable parents; stop the timer until repaired`,
	);
	return !!releaseSafe;
}

/** What the lines of root's Node read: its paths and where the report goes. */
type NodeDoctor = Pick<Doctor, "report"> & { readonly seat: Pick<Seat, "node" | "alternateNode"> };

/**
 * Root's Node, which the poller's unit runs: root's alone through its link (`rootExecutable`) up to the top of the
 * Node's walk (`rootOwnedNodeTop`), and of major `NODE_MAJOR` or newer, the Node Limen requires (T-12), as phase 4 of
 * docs/seat/agent-setup.md installs it (A-111).
 */
export async function checkRootNode({ seat, report }: NodeDoctor): Promise<void> {
	const version = (await rootExecutable(seat.node, rootOwnedNodeTop()))
		? command(seat.node, ["-p", "process.versions.node"])
		: undefined;
	report(
		version !== undefined && nodeFailure(version) === undefined,
		`root-owned Node ${NODE_MAJOR} or newer interpreter`,
		`install root's Node as docs/seat/agent-setup.md phase 4 says: root's release tree of Node ${NODE_MAJOR} or newer, which ${seat.node} links to; never link to the worker's NVM home; stop the timer until repaired`,
	);
}

/**
 * The other `node` on the poller's PATH: absent, or root's alone through its link as root's Node is (A-111), so no
 * other account decides what it runs.
 */
export async function checkAlternateNode({ seat, report }: NodeDoctor): Promise<void> {
	if (seat.alternateNode === undefined) {
		return;
	}
	const alternate = await entryOf(seat.alternateNode);
	report(
		!alternate || (await rootExecutable(seat.alternateNode, rootOwnedNodeTop())),
		"alternate Node path is not worker-controlled",
		`make ${seat.alternateNode} root's link to root's Node, as docs/seat/agent-setup.md phase 4 says, or remove it; never link to a worker NVM home`,
	);
}

/** The poller service runs the root-owned interpreter, the sudo policy is narrow, and poller and CLI share a revision. */
async function checkPollerService({ seat, report }: Doctor, releaseSafe: boolean): Promise<void> {
	const unitFile = seat.service;
	const service = unitFile === undefined ? undefined : await info(unitFile);
	const unit = unitFile === undefined ? undefined : await unlessMissing(() => readFile(unitFile, "utf8"));
	await checkAlternateNode({ seat, report });
	report(
		!!service?.isFile() &&
			service.uid === rootOwnedUid() &&
			(service.mode & 0o022) === 0 &&
			!!unit &&
			pollerServiceText(unit, seat) &&
			platform.systemUnitProperty("limen-github.service", "FragmentPath") === seat.service &&
			platform.systemUnitProperty("limen-github.service", "DropInPaths") === "" &&
			platform.systemUnitProperty("limen-github.service", "User") === seat.poller &&
			(platform.systemUnitProperty("limen-github.service", "ExecStart") ?? "").includes(
				`${seat.node} ${seat.release}/bin/limen github poll`,
			),
		"safe poller service command and PATH",
		`as root run ${SETUP}, which writes limen-github.service from its typed definition with root's interpreter and no EnvironmentFile=`,
	);
	// An account that cannot search /etc/sudoers.d, as on GitHub's runner, fails the file's stat with EACCES, which the
	// line names, and the doctor goes on with its other checks (T-01, A-123).
	const policy = seat.sudoers;
	const read = policy === undefined ? undefined : await checkRead(() => info(policy));
	const sudoers = read?.read ? read.value : undefined;
	const unread = read === undefined || read.read ? undefined : `cannot read ${policy}: ${failureWords(read.failure)}`;
	report(
		!!sudoers?.isFile() && sudoers.uid === rootOwnedUid() && (sudoers.mode & 0o777) === 0o440,
		"root-owned narrow sudo policy file",
		unread ?? `as root run ${SETUP}, which writes the sudo policy and validates it with visudo -cf`,
	);
	if (releaseSafe) {
		const installed = command("git", ["-c", `safe.directory=${seat.release}`, "-C", seat.release, "rev-parse", "HEAD"]);
		const cliRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
		const cli = command("git", ["-c", `safe.directory=${cliRoot}`, "-C", cliRoot, "rev-parse", "HEAD"]);
		report(
			!!installed && !!cli && installed === cli,
			"poller and CLI revision match",
			"deploy the same landed Git revision to /opt/limen and the coordinator CLI; restart the timer",
		);
	}
}
/**
 * Whether the poller's unit text `text` runs the poll by root's interpreter from the release, on the poller's account,
 * with the narrow PATH, and loads no environment file: the poller's settings come from root's settings file alone, so
 * an `EnvironmentFile=` is the unit of the shell script the setup replaced, and the setup writes it again (T-03).
 */
export function pollerServiceText(text: string, seat: Pick<Seat, "node" | "release" | "poller">): boolean {
	return (
		text.includes(`ExecStart=${seat.node} ${seat.release}/bin/limen github poll`) &&
		text.includes(`User=${seat.poller}`) &&
		text.includes("Environment=PATH=/usr/bin:/usr/local/bin") &&
		!/^\s*EnvironmentFile\s*=/m.test(text)
	);
}

/** What the check of root's settings file reads: its path, where the report goes, and the poller's group. */
type SettingsDoctor = Pick<Doctor, "report" | "gid"> & { readonly seat: Pick<Seat, "settings"> };

/**
 * Root's settings file of the poller (T-03): root's, in the poller's group, mode 0640, and version 1 of its format,
 * which the poller then reads. `rootUid` is the owner the poller requires (`settingsOwner`): root's, or in test mode
 * the tests' own account. The fix names `worker`, the account whose uid the file holds. Only a missing file is an
 * absence; any other failure of the environment to read the file's entry or its settings is named (`checkRead`, T-01).
 */
export async function checkPollerSettings(
	{ seat, report, gid }: SettingsDoctor,
	worker: string,
	rootUid = settingsOwner(),
): Promise<void> {
	const read = await checkRead(() => lstat(seat.settings));
	const entry = read.read ? read.value : undefined;
	const unread =
		read.read || hasCode(read.failure, "ENOENT")
			? undefined
			: `cannot read ${seat.settings}: ${failureWords(read.failure)}`;
	const settings = await checkRead(() => readGithubSettings(seat.settings, rootUid));
	const unusable = settings.read ? undefined : failureWords(settings.failure);
	const placed =
		!!entry?.isFile() && entry.uid === rootUid && entry.gid === gid && (entry.mode & 0o777) === SETTINGS_MODE;
	const rewrite = `as root run ${SETUP} --worker ${worker} --app-id <App id> --key <key file>, which writes ${seat.settings} root's, group ${POLLER}, mode 0640`;
	report(
		placed && unread === undefined && unusable === undefined,
		"root's poller settings file",
		unread ?? unusable ?? `${seat.settings} is not root's, in group ${POLLER}, with mode 0640; ${rewrite}`,
	);
}

/** The App key and the poller state are poller-only, and the timer runs. */
async function checkPollerSecrets(doctor: Doctor): Promise<void> {
	const { seat, report, pollerUid, gid } = doctor;
	const key = await info(seat.key);
	const keyLink = await entryOf(seat.key);
	const keySafe =
		key?.isFile() &&
		keyLink?.isFile() &&
		key.uid === pollerUid &&
		pollerUid > 0 &&
		(key.mode & 0o077) === 0 &&
		pollerFolders(seat.key, pollerUid) &&
		aclAllows(dirname(seat.key), seat.poller, "x", pollerUid, gid);
	const workerCannotRead = !canRead(seat.key);
	report(
		!!keySafe && workerCannotRead,
		"App PEM poller-only and unreadable by worker",
		"install the PEM outside worker homes as poller:poller mode 0600 under root-owned /etc/limen-github; verify both identities with test -r",
	);
	await checkPollerState(doctor);
	report(
		platform.systemUnitState(seat.timer, "is-enabled") === "enabled" &&
			platform.systemUnitState(seat.timer, "is-active") === "active",
		"enabled active GitHub timer",
		"systemctl daemon-reload && systemctl enable --now limen-github.timer; inspect journalctl -u limen-github.service",
	);
}
/** What the checks of the poller's state read: its root, where the report goes, and the poller's and group's ids. */
type StateDoctor = Pick<Doctor, "report" | "pollerUid" | "gid"> & { readonly seat: Pick<Seat, "state"> };

/**
 * The root of the poller's state: a folder the poller owns at 0710, as the setup makes it, or 0700, under parents no
 * worker writes (`pollerFolders`); the limen-github group traverses it to its project's folder and lists no project
 * (R-057 Decision 3).
 */
export async function checkPollerState({ seat, report, pollerUid }: Omit<StateDoctor, "gid">): Promise<void> {
	const state = await info(seat.state);
	const mode = (state?.mode ?? 0) & 0o777;
	report(
		!!state?.isDirectory() &&
			state.uid === pollerUid &&
			pollerUid > 0 &&
			(mode === 0o710 || mode === 0o700) &&
			pollerFolders(seat.state, pollerUid),
		"private poller state",
		`install ${seat.state} as poller:poller mode 0710 (${SETUP} does); keep parents non-worker-writable`,
	);
}

/** The project's `.limen/github`, which the poller only reads, since it writes nothing in the project (A-062). */
export async function checkGithubFolder({ report }: Pick<Doctor, "report">, project: string, label: string) {
	const github = await info(githubDir(project));
	report(
		!!github?.isDirectory() && (github.mode & 0o020) === 0,
		`${label} .limen/github not writable by the limen-github group`,
		"run limen github connect again in the project's coordinator; it sets .limen/github to 2750",
	);
}

/** Root's pin of the project's repository in the poller's state (D-170): present, naming the binding's repository. */
export async function checkPin(
	{ seat, report }: Pick<StateDoctor, "report" | "seat">,
	project: string,
	label: string,
): Promise<void> {
	const state = projectState(project, seat.state);
	const read = await checkRead(() => readPin(state));
	const pin = read.read ? read.value : undefined;
	const unread = read.read ? undefined : `cannot read ${pinPath(state)}: ${failureWords(read.failure)}`;
	const binding = await readBinding(project);
	const fix =
		unread ??
		(pin === undefined
			? `as root run ${SETUP} again with --pin ${project} <owner/repo>; the poller skips it until then`
			: `root's pin names ${pin} and the binding ${binding?.repo ?? "nothing"}; connect to the pinned repository, or as root run ${SETUP} again with --pin ${project} naming the right one`);
	report(
		pin !== undefined && binding !== undefined && pin.toLowerCase() === binding.repo.toLowerCase(),
		`${label} root's pin of its repository`,
		fix,
	);
}

/** Whether `entry` is a folder the poller owns at exactly `mode`, in the group `gid` when one is given. */
function pollerFolder(entry: Stats | undefined, pollerUid: number, mode: number, gid?: number): boolean {
	return (
		!!entry?.isDirectory() &&
		entry.uid === pollerUid &&
		(entry.mode & 0o777) === mode &&
		(gid === undefined || entry.gid === gid)
	);
}

/**
 * The project's folder of the poller's state: the poller's, group limen-github, 0750, as the setup and each poll leave
 * it; its own claims at 0700 and the readable copies at 0750, once a poll made them (D-164).
 */
export async function checkProjectState(
	{ seat, report, pollerUid, gid }: StateDoctor,
	project: string,
	label: string,
): Promise<void> {
	const state = projectState(project, seat.state);
	const [folder, claims, readable] = await Promise.all([
		info(state),
		info(privateFolder(state)),
		info(readableFolder(state)),
	]);
	report(
		pollerFolder(folder, pollerUid, 0o750, gid) &&
			(claims === undefined || pollerFolder(claims, pollerUid, 0o700)) &&
			(readable === undefined || pollerFolder(readable, pollerUid, 0o750, gid)),
		`${label} folder of the poller's state`,
		`as root run ${SETUP} again with --pin ${project} <owner/repo> (0750, group limen-github); a poll then sets claims/ to 0700 and readable/ to 0750`,
	);
}

/** What holds a poll lock, in words. */
function holderText(holder: LockHolder): string {
	if (holder.kind === "free") {
		return "free";
	}
	const owner = holder.pid === undefined ? "an owner an older Limen did not name" : `pid ${holder.pid}`;
	return holder.kind === "live"
		? `held by a live poller (${owner})`
		: `abandoned by ${owner}, which the next poll takes over`;
}

/**
 * The project's poll lock, read only: free, held by a live poller, or abandoned by one that died, which the next poll
 * takes over, so each is an OK line that names it (A-018, R-057 Decision 5); a lock it cannot read is a repair.
 */
export async function checkPollLock(
	{ seat, report }: Pick<StateDoctor, "report" | "seat">,
	project: string,
	label: string,
): Promise<void> {
	const holder = await checkRead(() => readHolder(pollLock(projectState(project, seat.state))));
	if (!holder.read) {
		report(false, `${label} poll lock`, `cannot read it: ${failureWords(holder.failure)}`);
		return;
	}
	report(true, `${label} poll lock: ${holderText(holder.value)}`, "");
}

/** The poller can read the seat's project registry, and this project is in it. Returns the registered projects. */
async function checkSeatRegistry({ root, seat, report, pollerUid, gid }: Doctor): Promise<string[]> {
	const registry = await unlessMissing(() => readFile(seat.registry, "utf8"));
	let registryAccess =
		registry !== undefined && pollerUid > 0 && aclAllows(seat.registry, seat.poller, "r", pollerUid, gid);
	for (let parent = dirname(seat.registry); parent !== dirname(parent); parent = dirname(parent)) {
		registryAccess &&= aclAllows(parent, seat.poller, "x", pollerUid, gid);
	}
	report(
		registryAccess,
		"readable seat project registry",
		`create ${seat.registry} with limen init; grant poller read/traverse ACL`,
	);
	const projects = registry?.split("\n").filter(Boolean) ?? [];
	report(
		projects.includes(root),
		"project registered on this seat",
		"run limen init in this checkout, then grant the poller traverse ACLs on its parents",
	);
	return projects;
}
async function checkProject(doctor: Doctor, project: string): Promise<void> {
	if (!isAbsolute(project) || resolve(project) !== project) {
		doctor.report(
			false,
			`project registry path ${JSON.stringify(project)}`,
			"replace with an absolute normalized project root",
		);
		return;
	}
	const label = `project ${project}`;
	if (!(await checkProjectAccess(doctor, project, label))) {
		return;
	}
	await checkGithubFolder(doctor, project, label);
	await checkPin(doctor, project, label);
	await checkProjectState(doctor, project, label);
	await checkPollLock(doctor, project, label);
	await checkProjectCoordinator(doctor, project, label);
}
/** Poller traverse and group access to the project's binding; false when another project has no binding. */
async function checkProjectAccess(
	{ root, seat, report, out, pollerUid, gid }: Doctor,
	project: string,
	label: string,
): Promise<boolean> {
	const registryPath = await info(project);
	const limen = await info(join(project, ".limen"));
	const github = await info(join(project, ".limen/github"));
	const bindingFile = await info(bindingPath(project));
	if (project !== root && !bindingFile) {
		out.line(`SKIP ${label} has no GitHub binding`);
		return false;
	}
	let traverse = !!registryPath?.isDirectory();
	for (let parent = project; parent !== dirname(parent); parent = dirname(parent)) {
		traverse &&= aclAllows(parent, seat.poller, "x", pollerUid, gid);
	}
	traverse &&= aclAllows(join(project, ".limen"), seat.poller, "x", pollerUid, gid);
	traverse &&=
		aclAllows(join(project, ".limen/github"), seat.poller, "x", pollerUid, gid) &&
		aclAllows(bindingPath(project), seat.poller, "r", pollerUid, gid);
	report(
		!!traverse &&
			!!limen?.isDirectory() &&
			!!github?.isDirectory() &&
			!!bindingFile?.isFile() &&
			gid > 0 &&
			limen.gid === gid &&
			github.gid === gid &&
			bindingFile.gid === gid &&
			(bindingFile.mode & 0o007) === 0,
		`${label} registry ACL and binding access`,
		"run limen init then limen github connect in its coordinator; grant poller traverse ACL to checkout parents and group access to .limen/github",
	);
	return true;
}
/** The project's binding names this worker and its origin, and its registered coordinator is live in a Herdr pane. */
async function checkProjectCoordinator(doctor: Doctor, project: string, label: string): Promise<void> {
	const { report, worker } = doctor;
	const binding = await readBinding(project);
	const origin = githubOrigin(project);
	report(
		!!binding?.user && !!origin && binding.repo.toLowerCase() === origin.toLowerCase() && binding.user === worker,
		`${label} coordinator binding`,
		"from the project's registered coordinator run limen github connect (or disconnect before changing origin)",
	);
	await checkRegisteredCoordinator(doctor, project, label);
}

/**
 * The project's registered coordinator is live and runs in a Herdr pane, which its registration names and where the
 * GitHub module prompts (R-131): the registration decides, no longer Herdr's agent status of a pane the binding held. A
 * registration that does not read, damaged or one the account cannot read, is a repair that names its error
 * (`checkRead`).
 */
export async function checkRegisteredCoordinator(
	{ report }: Pick<Doctor, "report">,
	project: string,
	label: string,
): Promise<void> {
	const read = await checkRead(() => liveRegistration(project));
	const damaged = read.read
		? undefined
		: `${failureWords(read.failure)}; move it aside, then start the coordinator again`;
	report(
		read.read && read.value?.pane !== undefined,
		`${label} live registered coordinator in a Herdr pane`,
		damaged ??
			`in a Herdr pane of this seat run ${COORDINATOR_START} ${project};` +
				" the GitHub module prompts the pane its registration names",
	);
}
