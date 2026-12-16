import { spawnSync } from "node:child_process";
import { constants, type Stats } from "node:fs";
import { access, lstat, readdir, readFile, readlink, realpath, stat } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { testKnob } from "../config.ts";
import { type LockHolder, readHolder } from "../lock.ts";
import { type CommandText, LimenError } from "../outcome.ts";
import { ROOT_NODE } from "../platform/engine-install.ts";
import { platform } from "../platform/platform.ts";
import { NODE_MAJOR, nodeFailure } from "../platform/requirements.ts";
import { COORDINATOR_START, liveRegistration, type Registration } from "../runtime/coordinator-registration.ts";
import { hasCode } from "../system-error.ts";
import {
	bindingPath,
	githubDir,
	originRepository,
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
const seatDefaults = (): Seat => ({
	release: "/opt/limen",
	key: appKeyFile(),
	settings: settingsFile(),
	state: pollerStateRoot(),
	registry: join(testKnob("LIMEN_HOME") || homedir(), ".limen/projects"),
	timer: "limen-github.timer",
	poller: POLLER,
	node: ROOT_NODE,
	herdr: "/usr/local/bin/herdr",
	cli: "/usr/local/bin/limen",
	service: "/etc/systemd/system/limen-github.service",
	alternateNode: "/usr/local/bin/node",
	sudoers: "/etc/sudoers.d/limen-github",
});

function command(bin: string, args: string[]): string | undefined {
	const result = spawnSync(bin, args, { encoding: "utf8", timeout: 3000 });
	return result.status === 0 ? result.stdout.trim() : undefined;
}

async function info(path: string) {
	return stat(path).catch(() => undefined);
}

/**
 * Whose files count as root's and where a walk up from a path stops: uid 0 and `/` on the seat. A test gives its own
 * account and the top of its fixture, as the setup takes `rootUid` and `root` (A-111).
 */
export type SeatRoot = { readonly uid: number; readonly top: string };
const SEAT_ROOT: SeatRoot = { uid: 0, top: "/" };

/**
 * Whether the folder `folder`, a real path, and every folder above it up to `top`, or up to `/` when `top` is not
 * above it, belong to an account of `allowed` and are writable by neither group nor others.
 */
async function safeFolders(folder: string, allowed: readonly number[], top: string): Promise<boolean> {
	const end = await realpath(top).catch(() => "/");
	for (let current = folder; ; current = dirname(current)) {
		const entry = await info(current);
		if (!entry?.isDirectory() || !allowed.includes(entry.uid) || (entry.mode & 0o022) !== 0) {
			return false;
		}
		if (current === end || current === dirname(current)) {
			return true;
		}
	}
}

/** Whether the folders above the real path of `path` are safe as `safeFolders` judges them, up to `top`. */
async function safeParents(path: string, allowed: readonly number[], top = "/"): Promise<boolean> {
	return safeFolders(dirname(await realpath(path).catch(() => path)), allowed, top);
}

/**
 * Whether the link at `path`, whose own entry is `entry`, is root's, lies in a folder that is root's alone with every
 * folder above its real path, since an account that writes there could point the link elsewhere, and names its real
 * file: a second link on the way could lie in a folder another account writes, which no check here judges (A-111).
 */
async function rootLink(path: string, entry: Stats, root: SeatRoot): Promise<boolean> {
	const folder = await realpath(dirname(path)).catch(() => undefined);
	const target = await readlink(path).catch(() => undefined);
	if (folder === undefined || target === undefined) {
		return false;
	}
	const named = resolve(folder, target);
	return (
		entry.uid === root.uid &&
		(await safeFolders(folder, [root.uid], root.top)) &&
		(await realpath(named).catch(() => undefined)) === named
	);
}

/**
 * Whether only root can change the executable at `path` or what it runs: its real file is a regular file that root
 * owns, that its group and others cannot write and that can run, below folders root's alone. A link, as phase 4 of
 * docs/seat/agent-setup.md makes `/usr/bin/node` and `/usr/local/bin/node` into root's release tree of Node, is
 * followed when `rootLink` takes it (A-111).
 */
async function rootExecutable(path: string, root: SeatRoot = SEAT_ROOT): Promise<boolean> {
	const entry = await lstat(path).catch(() => undefined);
	if (entry?.isSymbolicLink() && !(await rootLink(path, entry, root))) {
		return false;
	}
	const real = await realpath(path).catch(() => undefined);
	const file = real === undefined ? undefined : await info(real);
	return (
		real !== undefined &&
		!!file?.isFile() &&
		file.uid === root.uid &&
		(file.mode & 0o022) === 0 &&
		(file.mode & 0o111) !== 0 &&
		(await safeParents(real, [root.uid], root.top))
	);
}

async function rootOwnedRelease(root: string): Promise<boolean> {
	const pending = [root];
	while (pending.length) {
		const dir = pending.pop() as string;
		const entries = await readdir(dir).catch(() => undefined);
		if (!entries) {
			return false;
		}
		for (const name of entries) {
			if (dir === root && (name === ".git" || name === "node_modules")) {
				continue;
			}
			const path = join(dir, name);
			const entry = await lstat(path).catch(() => undefined);
			if (entry?.uid !== 0 || (entry.mode & 0o022) !== 0 || entry.isSymbolicLink()) {
				return false;
			}
			if (entry.isDirectory()) {
				pending.push(path);
			}
		}
	}
	return true;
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
 * refuses after the report. This inspects metadata and access, and reads root's settings file of the poller only to
 * check that it parses (T-03). Never read or print the App key or sudo output.
 */
export async function githubDoctor(root: string, out: CommandText, seat: Seat = seatDefaults()): Promise<void> {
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
	if (failures) {
		throw new Error(`github doctor: ${failures} prerequisite${failures === 1 ? "" : "s"} need repair`);
	}
}
/** The worker has no sudo, the poller is its own user, and the worker is in the limen-github group. */
function checkSeatIdentities(seat: Seat, report: Report): { pollerUid: number; gid: number; worker: string } {
	const pollerId = command("id", ["-u", seat.poller]);
	const pollerUid = pollerId && /^\d+$/.test(pollerId) ? Number(pollerId) : -1;
	const workerUid = process.getuid?.() ?? -1;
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
/** The release, the CLI link, Node and Herdr are root-owned. Returns whether the release is safe. */
async function checkRootInstall({ seat, report }: Doctor): Promise<boolean> {
	const release = await info(seat.release);
	const releaseSafe =
		release?.isDirectory() &&
		release.uid === 0 &&
		(release.mode & 0o022) === 0 &&
		(await rootExecutable(join(seat.release, "bin/limen"))) &&
		(await rootOwnedRelease(seat.release));
	report(
		!!releaseSafe,
		"root-owned poller release",
		`install the same landed Limen revision as this CLI at ${seat.release} with npm ci; keep all parents root-owned, not worker-writable`,
	);
	if (seat.cli) {
		const link = await lstat(seat.cli).catch(() => undefined);
		const directory = await lstat(dirname(seat.cli)).catch(() => undefined);
		const target = await realpath(seat.cli).catch(() => undefined);
		const selected = command("/bin/sh", ["-c", "command -v limen"]);
		report(
			!!link?.isSymbolicLink() &&
				link.uid === 0 &&
				!!directory?.isDirectory() &&
				directory.uid === 0 &&
				(directory.mode & 0o022) === 0 &&
				(await safeParents(dirname(seat.cli), [0])) &&
				(await safeParents(seat.cli, [0])) &&
				target === join(seat.release, "bin/limen") &&
				selected === seat.cli,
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
 * Root's Node, which the poller's unit runs: root's alone through its link (`rootExecutable`), and of major
 * `NODE_MAJOR` or newer, the Node Limen requires (T-12), as phase 4 of docs/seat/agent-setup.md installs it (A-111).
 */
export async function checkRootNode({ seat, report }: NodeDoctor, root: SeatRoot = SEAT_ROOT): Promise<void> {
	const version = (await rootExecutable(seat.node, root))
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
export async function checkAlternateNode({ seat, report }: NodeDoctor, root: SeatRoot = SEAT_ROOT): Promise<void> {
	if (seat.alternateNode === undefined) {
		return;
	}
	const alternate = await lstat(seat.alternateNode).catch(() => undefined);
	report(
		!alternate || (await rootExecutable(seat.alternateNode, root)),
		"alternate Node path is not worker-controlled",
		`make ${seat.alternateNode} root's link to root's Node, as docs/seat/agent-setup.md phase 4 says, or remove it; never link to a worker NVM home`,
	);
}

/** The poller service runs the root-owned interpreter, the sudo policy is narrow, and poller and CLI share a revision. */
async function checkPollerService({ seat, report }: Doctor, releaseSafe: boolean): Promise<void> {
	const service = seat.service ? await info(seat.service) : undefined;
	const unit = seat.service && (await readFile(seat.service, "utf8").catch(() => ""));
	await checkAlternateNode({ seat, report });
	report(
		!!service?.isFile() &&
			service.uid === 0 &&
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
	const sudoers = seat.sudoers ? await info(seat.sudoers) : undefined;
	report(
		!!sudoers?.isFile() && sudoers.uid === 0 && (sudoers.mode & 0o777) === 0o440,
		"root-owned narrow sudo policy file",
		`as root run ${SETUP}, which writes the sudo policy and validates it with visudo -cf`,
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
 * absence; any other failure to read the file's entry is named (T-01).
 */
export async function checkPollerSettings(
	{ seat, report, gid }: SettingsDoctor,
	worker: string,
	rootUid = settingsOwner(),
): Promise<void> {
	let entry: Stats | undefined;
	let unread: string | undefined;
	try {
		entry = await lstat(seat.settings);
	} catch (error) {
		if (!hasCode(error, "ENOENT")) {
			unread = `cannot read ${seat.settings}: ${error instanceof Error ? error.message : String(error)}`;
		}
	}
	let unusable: string | undefined;
	try {
		await readGithubSettings(seat.settings, rootUid);
	} catch (error) {
		if (!(error instanceof LimenError) || error.code !== "GITHUB_SETTINGS") {
			throw error;
		}
		unusable = error.message;
	}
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
	const keyLink = await lstat(seat.key).catch(() => undefined);
	const keySafe =
		key?.isFile() &&
		keyLink?.isFile() &&
		key.uid === pollerUid &&
		pollerUid > 0 &&
		(key.mode & 0o077) === 0 &&
		(await safeParents(seat.key, [0, pollerUid])) &&
		aclAllows(dirname(seat.key), seat.poller, "x", pollerUid, gid);
	const workerCannotRead = await access(seat.key, constants.R_OK).then(
		() => false,
		() => true,
	);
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
 * worker writes; the limen-github group traverses it to its project's folder and lists no project (R-057 Decision 3).
 */
export async function checkPollerState({ seat, report, pollerUid }: Omit<StateDoctor, "gid">): Promise<void> {
	const state = await info(seat.state);
	const mode = (state?.mode ?? 0) & 0o777;
	report(
		!!state?.isDirectory() &&
			state.uid === pollerUid &&
			pollerUid > 0 &&
			(mode === 0o710 || mode === 0o700) &&
			(await safeParents(seat.state, [0, pollerUid])),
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
	let pin: string | undefined;
	let unread: string | undefined;
	try {
		pin = await readPin(state);
	} catch (error) {
		unread = `cannot read ${pinPath(state)}: ${error instanceof Error ? error.message : String(error)}`;
	}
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
	let holder: LockHolder;
	try {
		holder = await readHolder(pollLock(projectState(project, seat.state)));
	} catch (error) {
		report(false, `${label} poll lock`, `cannot read it: ${error instanceof Error ? error.message : String(error)}`);
		return;
	}
	report(true, `${label} poll lock: ${holderText(holder)}`, "");
}

/** The poller can read the seat's project registry, and this project is in it. Returns the registered projects. */
async function checkSeatRegistry({ root, seat, report, pollerUid, gid }: Doctor): Promise<string[]> {
	const registry = await readFile(seat.registry, "utf8").catch(() => undefined);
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
	let origin: string | undefined;
	try {
		origin = originRepository(project);
	} catch {
		/* an absent/invalid origin is reported below */
	}
	report(
		!!binding?.user && !!origin && binding.repo.toLowerCase() === origin.toLowerCase() && binding.user === worker,
		`${label} coordinator binding`,
		"from the project's registered coordinator run limen github connect (or disconnect before changing origin)",
	);
	await checkRegisteredCoordinator(doctor, project, label);
}

/**
 * The project's registered coordinator is live and runs in a Herdr pane, which its registration names and where the
 * doorbell prompts (R-131): the registration decides, no longer Herdr's agent status of a pane the binding held. A
 * registration that does not read is a repair that names its typed error.
 */
export async function checkRegisteredCoordinator(
	{ report }: Pick<Doctor, "report">,
	project: string,
	label: string,
): Promise<void> {
	let registration: Registration | undefined;
	let damaged: string | undefined;
	try {
		registration = await liveRegistration(project);
	} catch (error) {
		if (!(error instanceof LimenError)) {
			throw error;
		}
		damaged = `${error.message}; move it aside, then start the coordinator again`;
	}
	report(
		registration?.pane !== undefined,
		`${label} live registered coordinator in a Herdr pane`,
		damaged ??
			`in a Herdr pane of this seat run ${COORDINATOR_START} ${project}; the doorbell prompts the pane its registration names`,
	);
}
