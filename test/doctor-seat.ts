// The seat of `limen github doctor` as root's setup and deploy leave it, for the tests that run the doctor (R-253): built
// of the test's account below a test project's folder, with the stubs of a healthy seat. It lives apart from
// test/test-project.ts, so the test project that every test loads imports nothing of seat/ (R-253 Decision 1).
import { createHash } from "node:crypto";
import { chmod, mkdir, symlink, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { githubUnitFiles } from "../seat/units.ts";
import { POLLER, RELEASE_CLI } from "../src/integrations/github-settings.ts";
import { ROOT_NODE } from "../src/platform/engine-install.ts";
import { git, LIMEN, limen, registerThisProcess, type TestProject } from "./test-project.ts";

/** The Herdr pane of the coordinator that `doctorSeat` registers, as the start tool records it. */
const DOCTOR_PANE = "coord:p1";
/** The seat's fixed paths below the folder that stands for `/` (LIMEN_GITHUB_SEAT, src/integrations/github-doctor.ts). */
const SEAT_RELEASE = "opt/limen";
const SEAT_CLI = "usr/local/bin/limen";
const SEAT_HERDR = "usr/local/bin/herdr";
const SEAT_SERVICE = "etc/systemd/system/limen-github.service";
export const SEAT_SUDOERS = "etc/sudoers.d/limen-github";

/** Makes each folder of `folders` below `top`, in order, with mode `mode`, as root's install leaves them. */
async function seatFolders(top: string, folders: readonly string[], mode = 0o755): Promise<void> {
	for (const folder of folders) {
		await mkdir(join(top, folder), { recursive: true });
		await chmod(join(top, folder), mode);
	}
}

/** Writes `text` to the file `path` with the mode `mode` whatever the umask. */
async function seatFile(path: string, text: string, mode: number): Promise<void> {
	await writeFile(path, text);
	await chmod(path, mode);
}

/**
 * Root's install below `seat`, the folder that stands for `/`: the release at the CLI's revision `revision`, its own
 * Git checkout holding only that HEAD, which is what the doctor compares; its CLI link; root's Node, which prints the
 * version of the Node that runs the tests; Herdr; the poller's unit as the setup renders it, with these paths; and the
 * sudo policy at 0440. No other Node lies on the poller's PATH, which the doctor accepts.
 */
async function seatInstall(seat: string, revision: string): Promise<void> {
	const release = join(seat, SEAT_RELEASE);
	const node = join(seat, ROOT_NODE);
	await seatFolders(seat, ["", "opt", SEAT_RELEASE, `${SEAT_RELEASE}/bin`, `${SEAT_RELEASE}/.git`]);
	await seatFolders(seat, [`${SEAT_RELEASE}/.git/objects`, `${SEAT_RELEASE}/.git/refs`, "usr", "usr/bin", "usr/local"]);
	await seatFolders(seat, ["usr/local/bin", "etc", "etc/systemd", "etc/systemd/system", "etc/sudoers.d"]);
	await seatFile(join(release, "bin/limen"), "#!/bin/sh\n", 0o755);
	await seatFile(join(release, ".git/HEAD"), `${revision}\n`, 0o644);
	await symlink(join(release, "bin/limen"), join(seat, SEAT_CLI));
	await seatFile(node, `#!/bin/sh\necho ${process.versions.node}\n`, 0o755);
	await seatFile(join(seat, SEAT_HERDR), "#!/bin/sh\n", 0o755);
	const unit = githubUnitFiles().find(({ file }) => file === basename(SEAT_SERVICE))?.text ?? "";
	const run = (cli: string, interpreter: string) => `ExecStart=${interpreter} ${cli} github poll`;
	const text = unit.replace(run(RELEASE_CLI, ROOT_NODE), run(join(release, "bin/limen"), node));
	await seatFile(join(seat, SEAT_SERVICE), text, 0o644);
	await seatFile(join(seat, SEAT_SUDOERS), `# The sudo policy of ${POLLER}\n`, 0o440);
}

/** The App key, root's settings file and the poller's state below `seat`, as the setup writes them; their knobs. */
type PollerFiles = {
	readonly LIMEN_GITHUB_KEY_FILE: string;
	readonly LIMEN_GITHUB_SETTINGS: string;
	readonly LIMEN_GITHUB_STATE_DIR: string;
};

/**
 * The poller's files of the project `p` below `seat`, of the tests' account, which stands for the poller: the App key
 * at 0000, so the worker, the same account, cannot read it; root's settings file at 0640 naming the worker's uid
 * `worker` and the project's registry; the root of the poller's state at 0710, with the project's folder at 0750 and
 * root's pin of `repo` in it (D-170).
 */
async function pollerFiles(p: TestProject, seat: string, repo: string, worker: number): Promise<PollerFiles> {
	await seatFolders(seat, ["etc/limen-github"], 0o750);
	await seatFolders(seat, ["var", "var/lib", "var/lib/limen-github"]);
	const key = join(seat, "etc/limen-github/app.pem");
	await seatFile(key, "-----BEGIN PRIVATE KEY-----\n-----END PRIVATE KEY-----\n", 0o000);
	const settings = join(seat, "etc/limen-github/poller.json");
	const fields = { version: 1, appId: 1, workerUid: worker, projectsFile: join(p.parent, ".limen", "projects") };
	await seatFile(settings, JSON.stringify(fields), 0o640);
	const state = join(seat, "var/lib/limen-github/state");
	await seatFolders(seat, ["var/lib/limen-github/state"], 0o710);
	const project = join(state, createHash("sha256").update(p.root).digest("hex"));
	await seatFolders(project, [""], 0o750);
	await seatFile(join(project, "repo"), `${repo}\n`, 0o640);
	return { LIMEN_GITHUB_KEY_FILE: key, LIMEN_GITHUB_SETTINGS: settings, LIMEN_GITHUB_STATE_DIR: state };
}

/**
 * Stubs in the folder `bin` of the system programs the doctor runs, which answer as a healthy seat (R-247 Decision 1):
 * `id` names the tests' uid as the poller's and no sudo group, `getent` the tests' group as limen-github, sudo
 * refuses, getfacl gives the poller read and traverse by its named entry, as the setup grants them, and systemctl
 * names the poller's unit `service` running root's Node `node` on the release `release`, with no drop-in, on the
 * poller's account, and its timer enabled and active.
 */
async function seatStubs(bin: string, seat: { service: string; node: string; release: string }): Promise<void> {
	const command = `${seat.node} ${seat.release}/bin/limen github poll`;
	const unit = `${POLLER}.service`;
	const answers = [
		[`show -P FragmentPath ${unit}`, seat.service],
		[`show -P DropInPaths ${unit}`, ""],
		[`show -P User ${unit}`, POLLER],
		[`show -P ExecStart ${unit}`, `{ path=${seat.node} ; argv[]=${command} ; ignore_errors=no }`],
		[`is-enabled ${POLLER}.timer`, "enabled"],
		[`is-active ${POLLER}.timer`, "active"],
	];
	const systemctl = [
		"#!/bin/sh",
		'case "$*" in',
		...answers.map(([words, answer]) => `${JSON.stringify(words)}) echo ${JSON.stringify(answer)} ;;`),
		'*) echo "systemctl (tests): only the GitHub poller\'s units of a healthy seat are emulated" >&2; exit 1 ;;',
		"esac",
	];
	const acl = ["user::rwx", `user:${POLLER}:r-x`, "group::r-x", "mask::r-x", "other::---"];
	const tools = {
		id: `#!/bin/sh\n[ "$1" = -u ] && echo ${process.getuid?.() ?? 0} && exit 0\necho staff\n`,
		getent: `#!/bin/sh\necho '${POLLER}:x:${process.getgid?.() ?? 0}:'\n`,
		sudo: "#!/bin/sh\nexit 1\n",
		getfacl: `#!/bin/sh\nprintf '%s\\n' ${acl.join(" ")}\n`,
		systemctl: `${systemctl.join("\n")}\n`,
	};
	await mkdir(bin);
	for (const [name, script] of Object.entries(tools)) {
		await writeFile(join(bin, name), script, { mode: 0o755 });
	}
}

/**
 * The seat of `limen github doctor` around the project `p`, whose github module is on, as root's setup and deploy leave
 * it, so every line of the doctor is OK (R-247 Decision 1, R-253): below `<parent>/seat`, the folder that stands for
 * `/` (LIMEN_GITHUB_SEAT), root's install (`seatInstall`) and the poller's files (`pollerFiles`); the project's
 * origin `repo`, its coordinator this process in a Herdr pane (`registerThisProcess`), and its binding, which `limen
 * github connect` writes. The tests' account owns every file, so it stands for root (LIMEN_ROOT_UID, as in every test
 * project) and for the poller, and the worker is another uid (LIMEN_WORKER_UID); the walks of root ownership stop at
 * the project's folder, the Node's included (LIMEN_NODE_TOP). Its env: every knob the doctor reads in test mode, the
 * project's among them, and a PATH with the stubs first (`seatStubs`), then the CLI link's folder.
 */
export async function doctorSeat(p: TestProject, repo: string): Promise<Record<string, string>> {
	const seat = join(p.parent, "seat");
	const uid = process.getuid?.() ?? 0;
	await seatInstall(seat, git(dirname(dirname(LIMEN)), "rev-parse", "HEAD"));
	const files = await pollerFiles(p, seat, repo, uid + 1);
	git(p.root, "remote", "add", "origin", `https://github.com/${repo}.git`);
	await registerThisProcess(p.root, DOCTOR_PANE);
	const stubs = join(p.parent, "seat-bin");
	const release = join(seat, SEAT_RELEASE);
	await seatStubs(stubs, { service: join(seat, SEAT_SERVICE), node: join(seat, ROOT_NODE), release });
	const env = {
		...files,
		PATH: `${stubs}:${join(seat, dirname(SEAT_CLI))}:${p.env.PATH ?? ""}`,
		HOME: p.env.HOME ?? "",
		LIMEN_HOME: p.parent,
		LIMEN_ROOT_UID: String(uid),
		LIMEN_ROOT_TOP: p.parent,
		LIMEN_NODE_TOP: p.parent,
		LIMEN_GITHUB_SEAT: seat,
		LIMEN_WORKER_UID: String(uid + 1),
	};
	const connect = limen(p, ["github", "connect"], { env });
	if (connect.status !== 0) {
		throw new Error(`github connect failed (${connect.status}): ${connect.stdout}${connect.stderr}`);
	}
	return env;
}
