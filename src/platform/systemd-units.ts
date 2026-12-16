// Systemd units as typed data, the one renderer of the text systemd reads (D-010), and the install of the seat sweep's
// user units on the agents' account (A-024, R-032) with the usage poll's (R-059). A unit is its header line and a list
// of sections, each a list of directives; a value that would start a line of its own is refused. The placement of unit
// files is one policy here (T-25 (1)): read every file, write atomically only what differs, verify, and put the old
// files back on a failure, so a second placement changes nothing that is in place. The seat's tools render and place
// their system units through it (`placeSystemUnits`, seat/units.ts); the sweep's install places its user units and the
// usage poll's in the folder the user manager reads, then reloads the manager and enables both timers, so the install
// the seat already runs also starts the one poller of the usage endpoint (D-165). The sweep's service carries the
// declared PATH of root's folders, where a job the sweep resumes after the subscription limit finds its tools, never
// the PATH of the shell that ran the install, which the agents' account sets (R-128), and both services carry that
// shell's proxy names, through which alone the agents' account reaches the network once the seat's egress rule is in
// place (R-056). The calls to systemd are the platform adapter's.
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import type { ProxyValues } from "../config.ts";
import { limitValue } from "../limit-registry.ts";
import { environmentError, LimenError } from "../outcome.ts";
import { bestEffort, type SideError } from "../side.ts";
import { hasCode } from "../system-error.ts";
import { ROOT_NODE } from "./engine-install.ts";
import { type ManagerCall, platform } from "./platform.ts";

/** One `Key=value` line of a section. */
export type Directive = readonly [key: string, value: string];
export type UnitSection = {
	readonly name: "Unit" | "Service" | "Timer" | "Install";
	readonly directives: readonly Directive[];
};
/** A unit file: its name under the unit folder, the comment that is its first line, and its sections in order. */
export type UnitDefinition = {
	readonly file: string;
	readonly header: string;
	readonly sections: readonly UnitSection[];
};

export const SWEEP_SERVICE = "limen-sweep.service";
export const SWEEP_TIMER = "limen-sweep.timer";
export const USAGE_SERVICE = "limen-usage.service";
export const USAGE_TIMER = "limen-usage.timer";
/**
 * The first line of each unit the sweep's install writes, the usage poll's too: who writes it, and that a second write
 * of the same text changes nothing.
 */
const SWEEP_HEADER = "# Written by limen seat sweep --install, which writes it again only when its text changes.";
/**
 * The sweep's PATH, declared (T-12 (2), R-128 Decision 2): Ubuntu's default list of system folders, each root's on the
 * seat, where a job the sweep resumes finds `node`, `herdr`, git and a project's toolchain; Pi starts by its absolute
 * path (R-127). The installing shell's PATH may put folders of the agents' account first, where a job would find a
 * program that account can replace (A-025), so the service never takes it.
 */
export const SWEEP_PATH = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin";
/**
 * The longest run of the sweep before systemd stops it (D-056 (4)): above a lock's 60 s wait (src/lock.ts), the 10 s
 * confirmation of a dead job and the 11 s and 10 s bounds of each of several jobs it cannot end, one after another.
 */
const SWEEP_TIMEOUT_SEC = "300";
/** The longest run of the usage poll: its one request has 10 s, and the write of one small file follows it. */
const USAGE_TIMEOUT_SEC = "60";
const KEY = /^[A-Z][A-Za-z]*$/;
/** A package root that `ExecStart` holds as one word: an absolute path with no space, quote or backslash. */
const ONE_WORD_PATH = /^\/[^\s"'\\]*$/;
/** The width of every line Limen generates (T-10). */
const LINE_LIMIT = limitValue("line-width");

/**
 * The sweep's service and timer (A-024, R-032): a oneshot run of `limen seat sweep` by absolute paths (T-26 (4)), the
 * package's own `bin/limen` under root's Node, with `SWEEP_PATH` and `proxy`, the installing shell's proxy names,
 * which a job the sweep resumes takes through its allow-list (R-056), every minute from boot, stopped after
 * `SWEEP_TIMEOUT_SEC`.
 */
export function sweepUnits(packageRoot: string, proxy: ProxyValues): readonly UnitDefinition[] {
	const root = unitRoot(packageRoot);
	return [
		{
			file: SWEEP_SERVICE,
			header: SWEEP_HEADER,
			sections: [
				{
					name: "Unit",
					directives: [["Description", "Limen seat sweep: end the dead jobs of every registered project"]],
				},
				{
					name: "Service",
					directives: [
						["Type", "oneshot"],
						["ExecStart", `${ROOT_NODE} ${root}/bin/limen seat sweep`],
						["Environment", environmentLine("PATH", SWEEP_PATH)],
						...proxyDirectives(proxy),
						["TimeoutStartSec", SWEEP_TIMEOUT_SEC],
					],
				},
			],
		},
		{
			file: SWEEP_TIMER,
			header: SWEEP_HEADER,
			sections: [
				{ name: "Unit", directives: [["Description", "Run the Limen seat sweep every minute"]] },
				{
					name: "Timer",
					directives: [
						["OnBootSec", "1min"],
						["OnUnitActiveSec", "1min"],
						["AccuracySec", "1s"],
						["Unit", SWEEP_SERVICE],
					],
				},
				{ name: "Install", directives: [["WantedBy", "timers.target"]] },
			],
		},
	];
}

/**
 * The usage poll's service and timer (D-165, A-047): a oneshot run of the package's `seat/usage-poll.ts run` under
 * root's Node, every 2 minutes from boot, the usage endpoint's budget of one request per 2 minutes per account. The
 * timer is Limen's one caller of the endpoint: the coordinator's Polish status line only reads `usage.json` (D-174).
 * The poll needs no tool from PATH, so its service sets none; it sets `proxy`, the installing shell's proxy names,
 * since its fetch reaches the endpoint only through the egress proxy once the seat's rule is in place (R-056).
 */
export function usageUnits(packageRoot: string, proxy: ProxyValues): readonly UnitDefinition[] {
	const root = unitRoot(packageRoot);
	return [
		{
			file: USAGE_SERVICE,
			header: SWEEP_HEADER,
			sections: [
				{
					name: "Unit",
					directives: [["Description", "Limen usage poll: write the subscription's usage reading to usage.json"]],
				},
				{
					name: "Service",
					directives: [
						["Type", "oneshot"],
						["ExecStart", `${ROOT_NODE} ${root}/seat/usage-poll.ts run`],
						...proxyDirectives(proxy),
						["TimeoutStartSec", USAGE_TIMEOUT_SEC],
					],
				},
			],
		},
		{
			file: USAGE_TIMER,
			header: SWEEP_HEADER,
			sections: [
				{ name: "Unit", directives: [["Description", "Run the Limen usage poll every 2 minutes"]] },
				{
					name: "Timer",
					directives: [
						["OnBootSec", "1min"],
						["OnUnitActiveSec", "2min"],
						["AccuracySec", "1s"],
						["Unit", USAGE_SERVICE],
					],
				},
				{ name: "Install", directives: [["WantedBy", "timers.target"]] },
			],
		},
	];
}

/**
 * `packageRoot` without a trailing slash; refused unless it is an absolute path that `ExecStart` holds as one word.
 * The root is where the install put Limen, so a root of another form is the environment's (T-02, exit 4).
 */
function unitRoot(packageRoot: string): string {
	const root = packageRoot.replace(/\/+$/, "");
	if (!ONE_WORD_PATH.test(root)) {
		throw environmentError(
			"PACKAGE_ROOT_INVALID",
			`the package root ${JSON.stringify(packageRoot)} is no absolute path ExecStart holds as one word`,
		);
	}
	return root;
}

/** The unit files `names` in one phrase: `a`, `a and b`, `a, b and c`. */
export function unitNames(names: readonly string[]): string {
	return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join("");
}

/**
 * One `Environment=` value of a service, `name=value`: the declared `SWEEP_PATH` (R-128), or a proxy name of the shell
 * that ran the install (R-056); the user manager's own environment lacks them. Quoted whole, since systemd splits an
 * unquoted value at white space, with each backslash and quote escaped as inside quotes and `%` doubled, since systemd
 * reads specifiers there.
 */
function environmentLine(name: string, value: string): string {
	return `"${name}=${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replaceAll("%", "%%")}"`;
}

/** One `Environment=` directive for each of the installing shell's proxy names, in the order `proxy` holds them. */
function proxyDirectives(proxy: ProxyValues): Directive[] {
	return proxy.map(([name, value]) => ["Environment", environmentLine(name, value)]);
}

/**
 * The text of `unit`: its header line, then each section with its directives, sections apart by one empty line. Every
 * header is a constant of Limen's code, so one that is no comment line is an internal error (T-02, exit 5).
 */
export function renderUnit(unit: UnitDefinition): string {
	if (!unit.header.startsWith("# ") || /\p{Cc}/u.test(unit.header) || [...unit.header].length > LINE_LIMIT) {
		throw new LimenError({
			class: "internal",
			code: "UNIT_HEADER_INVALID",
			message: `${unit.file}: the header ${JSON.stringify(unit.header)} is not one comment line of ${LINE_LIMIT} characters`,
			next: null,
		});
	}
	const sections = unit.sections.map(({ name, directives }) =>
		[`[${name}]`, ...directives.map((directive) => directiveLine(unit.file, directive))].join("\n"),
	);
	return `${unit.header}\n${sections.join("\n\n")}\n`;
}

/**
 * The keys whose empty assignment systemd reads as the empty set, which a unit means: `CapabilityBoundingSet=` leaves
 * a service no capability (the research runner's unit, R-210 Decision 10 (1)). For any other key an empty value resets
 * what an earlier line set, which no unit here means.
 */
const EMPTY_SETS: ReadonlySet<string> = new Set(["CapabilityBoundingSet"]);

/**
 * `Key=value`; a key of another form, an empty value but of a key of `EMPTY_SETS`, or a control character in it would
 * change what systemd reads. A value comes from the installing shell (its proxy names) or the seat, so one that systemd
 * cannot read is the environment's (T-02, exit 4).
 */
function directiveLine(file: string, [key, value]: Directive): string {
	if (!KEY.test(key) || (value === "" && !EMPTY_SETS.has(key)) || /\p{Cc}/u.test(value)) {
		throw environmentError(
			"UNIT_DIRECTIVE_INVALID",
			`${file}: the directive ${JSON.stringify(key)}=${JSON.stringify(value)} cannot be written`,
		);
	}
	return `${key}=${value}`;
}

/** A unit file to place: where it goes and its text. */
export type UnitFile = { readonly path: string; readonly text: string };
/** The verification of unit files by the manager that loads them, and its name in the message of a failure. */
export type UnitVerifier = { readonly name: string; readonly verify: (paths: readonly string[]) => ManagerCall };
/** A unit file a placement wrote, with its text before, or undefined when it was not there. */
type Placed = { readonly path: string; readonly earlier: string | undefined };

/**
 * The one policy that places unit files (T-25 (1), D-010), for the sweep's user units and the seat's system units
 * (`placeSystemUnits`, seat/units.ts): it reads the text of every file first, writes each one whose text differs,
 * atomically, and when it wrote one verifies them all with `verifier`; a failed write or a failed verification puts
 * each file it wrote back as it was. Returns the paths it wrote, none when every text was in place. Each failure is an
 * environment failure (exit 4) with `again` as its next: UNIT_FILE_UNREADABLE before any write, UNIT_FILE_UNWRITTEN and
 * UNITS_INVALID after one.
 */
export async function placeUnitFiles(
	files: readonly UnitFile[],
	verifier: UnitVerifier,
	again: string | null,
): Promise<readonly string[]> {
	const before: (string | undefined)[] = [];
	for (const file of files) {
		before.push(await currentText(file.path, again));
	}
	const changed: Placed[] = [];
	for (const [index, file] of files.entries()) {
		const earlier = before[index];
		if (earlier !== file.text) {
			changed.push({ path: file.path, earlier });
			await writeUnit(file, changed, again);
		}
	}
	if (changed.length > 0) {
		const verified = verifier.verify(files.map((file) => file.path));
		if (verified.kind === "failed") {
			const back = await putBack(changed);
			const names = unitNames(files.map((file) => basename(file.path)));
			throw environmentError(
				"UNITS_INVALID",
				`${verifier.name} failed for ${names}: ${verified.detail}; ${back}`,
				again,
			);
		}
	}
	return changed.map((unit) => unit.path);
}

/** The commands that run the install and the removal again, the `next` of each of their failures. */
const INSTALL_AGAIN = "limen seat sweep --install";
const UNINSTALL_AGAIN = "limen seat sweep --uninstall";

/** The unit files the sweep's install writes and its removal removes, in that order: both pairs (R-059). */
const INSTALLED = [SWEEP_SERVICE, SWEEP_TIMER, USAGE_SERVICE, USAGE_TIMER] as const;
/** The timers the install enables and the removal disables, each with what it runs, for the install's lines. */
const TIMERS = [
	{ timer: SWEEP_TIMER, runs: "the sweep runs every minute" },
	{ timer: USAGE_TIMER, runs: "the usage endpoint is read every 2 minutes" },
] as const;

/**
 * Places the sweep's units of this version, with the installing shell's `proxy` names, and the usage poll's, with
 * those names, in the user manager's unit folder (`placeUnitFiles`, the four verified together as that manager loads
 * them), reloads the manager and enables both timers at once; the lines that say what it did. An install from the same
 * proxy names changes no unit, whatever PATH it runs with, and one from others rewrites the services. The reload runs
 * also when no unit changed: one that failed before left the written units unloaded, and this run finds them unchanged.
 */
export async function installSweepUnits(packageRoot: string, proxy: ProxyValues): Promise<string[]> {
	const folder = platform.userUnitFolder();
	const units = [...sweepUnits(packageRoot, proxy), ...usageUnits(packageRoot, proxy)].map((unit) => ({
		path: join(folder, unit.file),
		text: renderUnit(unit),
	}));
	await makeDurableFolder(folder);
	const verifier = { name: "systemd-analyze --user verify", verify: platform.verifyUserUnits };
	const written = await placeUnitFiles(units, verifier, INSTALL_AGAIN);
	managerStep(platform.reloadUserManager(), "reloading the user manager", INSTALL_AGAIN);
	for (const { timer } of TIMERS) {
		managerStep(platform.enableUserTimer(timer), `enabling ${timer}`, INSTALL_AGAIN);
	}
	const state = written.length === 0 ? `unchanged in ${folder}` : `written in ${folder} and verified`;
	return [
		`${unitNames(INSTALLED)} ${state}; reloaded`,
		...TIMERS.map(({ timer, runs }) => `${timer} enabled: ${runs}`),
	];
}

/**
 * Disables both timers at once, removes the four units and reloads the user manager; the lines that say what it did.
 * Every step runs again on a rerun, so a run after one that stopped half-way finishes it (T-38 (3), review round 2,
 * note 11): with the files gone the disables and the reload still run. A disable that fails once its timer's file is
 * gone and the timer is not active had nothing left to do, as systemd refuses to disable a unit with no file, so a
 * seat installed before the usage units came is removed too; while the file is there or the timer runs, its failure
 * ends the removal.
 */
export async function uninstallSweepUnits(): Promise<string[]> {
	const folder = platform.userUnitFolder();
	const present = INSTALLED.filter((file) => existsSync(join(folder, file)));
	for (const { timer } of TIMERS) {
		const disabled = platform.disableUserTimer(timer);
		const disableLeft = present.includes(timer) || platform.userUnitState(timer, "is-active") === "active";
		if (disableLeft) {
			managerStep(disabled, `disabling ${timer}`, UNINSTALL_AGAIN);
		}
	}
	for (const file of present) {
		await rm(join(folder, file), { force: true });
	}
	managerStep(platform.reloadUserManager(), "reloading the user manager", UNINSTALL_AGAIN);
	const removed =
		present.length === 0
			? `none of ${unitNames(INSTALLED)} was in ${folder}`
			: `removed ${unitNames(present)} from ${folder}`;
	return [`${removed}; ${unitNames(TIMERS.map(({ timer }) => timer))} are not active; reloaded`];
}

/** The text of a unit file, or undefined when there is none; any other failure to read it ends the placement (T-01). */
async function currentText(path: string, again: string | null): Promise<string | undefined> {
	try {
		return await readFile(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw environmentError("UNIT_FILE_UNREADABLE", `cannot read ${path}: ${reasonOf(error)}`, again);
	}
}

/** Writes one unit; when that fails, the units written before it go back as they were, and the failure goes on. */
async function writeUnit(file: UnitFile, changed: readonly Placed[], again: string | null): Promise<void> {
	try {
		await atomicWrite(file.path, file.text, { mode: 0o644 });
	} catch (error) {
		const back = await putBack(changed.filter((unit) => unit.path !== file.path));
		throw environmentError("UNIT_FILE_UNWRITTEN", `cannot write ${file.path}: ${reasonOf(error)}; ${back}`, again);
	}
}

/**
 * Puts each unit back as it was, or removes one that was not there; the words that say how that went. A unit's put
 * back is a side channel of the failure that called it (T-01): its own failure is kept, with the unit's path, for the
 * words, which join that failure's message, and the next unit is put back.
 */
async function putBack(units: readonly Placed[]): Promise<string> {
	const left: string[] = [];
	const kept = {
		add: ({ channel, error }: SideError) => {
			left.push(`${channel} (${reasonOf(error)})`);
		},
	};
	for (const { path, earlier } of units) {
		await bestEffort(kept, path, () =>
			earlier === undefined ? rm(path, { force: true }) : atomicWrite(path, earlier, { mode: 0o644 }),
		);
	}
	return left.length === 0
		? "the units are back as they were"
		: `these units could not be put back: ${left.join(", ")}`;
}

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** A call to the user manager that failed ends the install or the removal with exit 4, naming the step (T-02). */
function managerStep(call: ManagerCall, doing: string, again: string): void {
	if (call.kind === "failed") {
		throw environmentError("USER_MANAGER_FAILED", `${doing} failed: ${call.detail}`, again);
	}
}
