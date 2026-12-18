// Builds a role's Limen context message in one place, because under the bridge Pi's system prompt never reaches the
// model, so Limen's standing text rides this message instead (A-086, D-114). Every Limen text comes from the package,
// never from a project copy (A-039, A-042), and a missing one is a broken install, so its read throws (T-01). Each
// section of a package text carries a source comment for its maintainers, which no model gets: the one function that
// strips comments serves this message, the turn cue's anchor, the reminders and a group's packet (T-09, T-25 (1)); a
// project's own files keep their comments (D-142). The message opens with the marker that names the role, then a
// glossary that holds only the terms the rest of it uses, left out when it uses none (T-14), and a job's holds the
// facts every job role shares as one part (A-085). A project file's part is cut at the line bound with a notice, while
// a package part comes whole, because a test bounds each role's whole message by a token budget (T-09, T-10). It
// reads files only and starts no process, so the same files give the same bytes on any host (T-36). A
// module's text for a part is the package file `templates/modules/<module>/<the part's file name>`, a part of its own
// right after that part, only while the module is on in the project (G1.10, A-040): the file's existence is its
// declaration (R-044). The message is frozen for its session, so the same parts, built again, name the files that
// changed since (A-037). A project file's part comes from the project's published copy, never from the checkout that
// every job can write, so an edit reaches it once it is published; the module switches stay the checkout's until
// R-137 (A-011 (a), R-133). The package's reader also gives the synthesis rule, which no message holds, to the research
// judge's task and to a group's final round (D-262 (3)).
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { limitValue } from "../limit-registry.ts";
import { packageRoot, readOptional } from "../project/limen-package.ts";
import { ignoredText, PROJECT_LIMITS, projectLimits } from "../project/limits.ts";
import { MODULES, type Module, modulesOn, moduleTitle } from "../project/modules.ts";
import { promptRoot } from "../project/published-copy.ts";
import { ignoredRoutes, PROJECT_ROUTES } from "../project/routes.ts";
import { sectionNamed } from "../spec/sections.ts";

/** The file of a job's folder that holds the context message its session opens with (A-079). */
export const CONTEXT_FILE = "context.md";
/**
 * The line bound of a project file's part and of the text the communication hook appends, with a notice of how much
 * was left out and where the whole is (T-10). A package part has none: each role's token budget bounds it (T-09).
 */
const MAX_CONTEXT_LINES = limitValue("context-lines");
/** The project's styleguide, which every role gets. */
export const STYLE_FILE = ".agents/limen/styleguide.md";
/** The project's vision, which the coordinator gets whole and a job as `VISION_LINE`, a line that points at it. */
export const VISION_FILE = "spec/vision.md";
/**
 * A job's part in the vision's place while the project holds a vision. The line does not change within a session, so
 * it rides the frozen message, the session's stable prefix, instead of every turn's cue (D-134 (3), z. 3).
 */
const VISION_LINE = "Vision (read-only): `spec/vision.md` — durable intent. Load it before choosing or starting work.";
/**
 * The project's own context, which a job and the coordinator get only while their bridge runs isolated and so forwards
 * none (E-15).
 */
export const AGENTS_FILE = "AGENTS.md";
/**
 * The project's instructions for Claude Code, which the coordinator gets while its bridge runs isolated, as its start
 * tool starts it, since its Claude Code then loads no project file (A-096, D-181 (4)); a coordinator started by hand
 * and a job have a Claude Code that loads it itself, so their message never holds it.
 */
export const CLAUDE_FILE = "CLAUDE.md";
/** The specs register: how tickets are written, for the roles that write them; a reminder appends its section. */
export const SPECS_REGISTER = "templates/registers/specs.md";
const CAPABILITY_FILE = "templates/capability.md";
const MANUAL_FILE = "templates/manual.md";
/** The owner register: how the coordinator speaks to the owner, the one role that does (A-038). */
const OWNER_REGISTER = "templates/registers/owner.md";
/** The agent register: how every role writes for the agent that reads its work next (A-038). */
const AGENT_REGISTER = "templates/registers/agent.md";
/** The facts true for every job role, one part of every job's message instead of a copy in each role (A-085). */
const JOB_REGISTER = "templates/registers/job.md";
/** The glossary: one `- <term>: <definition>` line per term, of which a message holds the terms it uses (T-14). */
const GLOSSARY = "templates/registers/glossary.md";
/**
 * Whose session a message opens: the owner's coordinator's, as `coordinatorAudience`
 * (src/runtime/coordinator-session.ts) builds it, or a job's of `role`, whose preamble is the file `preamble` of the
 * role's template, as `jobAudience` (src/runtime/roles.ts) builds it for spawn, continue and the communication hook;
 * each session's bridge runs isolated when `bridgeIsolated`.
 */
export type ContextAudience =
	| { readonly session: "coordinator"; readonly bridgeIsolated: boolean }
	| { readonly session: "job"; readonly role: string; readonly preamble: string; readonly bridgeIsolated: boolean };
/** Of a session's audience, what decides whether its message holds the specs register: the session alone. */
export type SpecsAudience = { readonly session: "coordinator" | "job" };

/**
 * Whether the context message of `audience` holds the specs register: the coordinator's alone, since R-165 cut the one
 * job role that wrote tickets (A-038). The communication hook appends the register's section after an edit under
 * spec/ only there.
 */
export function holdsSpecs(audience: SpecsAudience): boolean {
	return audience.session === "coordinator";
}

/** The tag that closes every message, after the last part. */
const CLOSING_TAG = "</limen-context>";

/**
 * One part a message can hold: the line that heads it, which this module writes (`## <label> (<path>)`, or a job's
 * vision line, which is a part and its own heading), the path that names its file as the heading does, and its text
 * now, the heading included; "" when the role gets no such part now.
 */
type Part = { readonly heading: string; readonly path: string; readonly text: string };

/**
 * The context message of `audience` in the project `root`: a neutral marker that names the role (D-114 (3)), so it
 * never starts with `/` (E-14), then each part that has text, apart by a blank line, then the closing tag.
 */
export function contextMessage(root: string, audience: ContextAudience): string {
	const texts = messageParts(root, audience).flatMap(({ text }) => (text ? [text] : []));
	return [`<limen-context role="${roleName(audience)}">`, ...texts, CLOSING_TAG].join("\n\n");
}

/**
 * The name the marker and a job's role part give the role of `audience` (T-18): `coordinator` for the owner's
 * coordinator, else the job's role, a group's team's `team` (R-208 Change 4).
 */
function roleName(audience: ContextAudience): string {
	return audience.session === "coordinator" ? "coordinator" : audience.role;
}

/**
 * The paths of the parts of `audience`'s message in the project `root` that changed since `frozen`, a message built for
 * the same audience, was built, in the message's order (A-037, A-079): a part whose text now is not the text `frozen`
 * holds under its heading, a part with text now whose heading `frozen` lacks (a new file, a module switched on), and a
 * part `frozen` holds that has no text now (a removed file, a module switched off). It finds the parts of `frozen` by
 * the headings this module writes, and parses no other text, so an edit outside every part, such as the capability
 * file's `## Cue`, names nothing. It reads files only (T-36).
 */
export function changedSince(frozen: string, root: string, audience: ContextAudience): string[] {
	const parts = messageParts(root, audience);
	const held = heldTexts(frozen, parts);
	return parts.flatMap((part, index) => ((held[index] ?? "") === part.text ? [] : [part.path]));
}

/**
 * Every part a message of `audience` can hold, in its order, each with its text in the project `root` now: the
 * glossary first, with the terms the parts after it use, then the parts of `bodyParts`.
 */
function messageParts(root: string, audience: ContextAudience): Part[] {
	const body = bodyParts(root, audience);
	return [glossaryPart(body), ...body];
}

/**
 * The parts after the glossary, in their order. The parts that never change come first and the project's files last
 * (z. 3): the frame, the manual or the role's preamble with, for a job, the part every job role shares, the registers
 * of the role's audience, then the vision (the coordinator's whole, a job's as one line that points at it), the
 * styleguide, for a session whose bridge forwards none the project's AGENTS.md, and for such a coordinator its
 * CLAUDE.md, each project file from the project's published copy (`projectText`), and last, for the coordinator, the
 * entries of the copy's limits file and routes file that Limen ignores (`ignoredLimitsPart`, `ignoredRoutesPart`).
 * Right after each part come the parts
 * of every module that has a file for it, in the order of the modules (`moduleFiles`), with text only while the module
 * is on and the part they follow has text.
 */
function bodyParts(root: string, audience: ContextAudience): Part[] {
	const coordinator = audience.session === "coordinator";
	const isolated = audience.bridgeIsolated;
	// Each part with the file it comes from, whose name names the module files that follow it.
	const parts: ReadonlyArray<readonly [Part, string]> = [
		[wholePart(capabilitySection("Frame"), packageName(CAPABILITY_FILE), "Capability frame"), CAPABILITY_FILE],
		coordinator
			? [packagePart(MANUAL_FILE, "Coordinator manual"), MANUAL_FILE]
			: [rolePreamble(audience.preamble, roleName(audience)), audience.preamble],
		...(coordinator ? [] : [[packagePart(JOB_REGISTER, "Job"), JOB_REGISTER] as const]),
		[packagePart(AGENT_REGISTER, "Agent register"), AGENT_REGISTER],
		...(holdsSpecs(audience) ? [[packagePart(SPECS_REGISTER, "Specs register"), SPECS_REGISTER] as const] : []),
		...(coordinator ? [[packagePart(OWNER_REGISTER, "Owner register"), OWNER_REGISTER] as const] : []),
		[coordinator ? projectPart(root, VISION_FILE, "Vision") : visionPart(root), VISION_FILE],
		[projectPart(root, STYLE_FILE, "Styleguide"), STYLE_FILE],
		...(isolated ? [[projectPart(root, AGENTS_FILE, "Project context"), AGENTS_FILE] as const] : []),
		...(coordinator && isolated ? [[projectPart(root, CLAUDE_FILE, "Project context"), CLAUDE_FILE] as const] : []),
		...(coordinator ? [[ignoredLimitsPart(root), PROJECT_LIMITS] as const] : []),
		...(coordinator ? [[ignoredRoutesPart(root), PROJECT_ROUTES] as const] : []),
	];
	const on = enabledModules(root);
	return parts.flatMap(([part, file]) => [part, ...moduleParts(basename(file), part, on)]);
}

/** The parts of the modules that have a file named `file`, each with text only while it is on and `after` has text. */
function moduleParts(file: string, after: Part, on: readonly Module[]): Part[] {
	return moduleFiles(file, MODULES).map(({ module, path }) => {
		const name = packageName(path);
		const title = moduleTitle(module);
		const text = after.text && on.includes(module) ? headedText(packageText(path), name, title) : "";
		return { heading: headingOf(title, name), path: name, text };
	});
}

/**
 * The text `frozen` holds for each of `parts`, by index; undefined for a part whose heading it lacks. The parts of a
 * message keep the order of `parts`, so each heading is looked for after the one before it, at the start of a part; a
 * part runs to the next part found or to the closing tag.
 */
function heldTexts(frozen: string, parts: readonly Part[]): (string | undefined)[] {
	const starts: number[] = [];
	let from = 0;
	for (const { heading } of parts) {
		const at = frozen.indexOf(`\n\n${heading}\n`, from);
		starts.push(at < 0 ? -1 : at + 2);
		from = at < 0 ? from : at + 2;
	}
	const closing = frozen.lastIndexOf(`\n\n${CLOSING_TAG}`);
	const end = closing < 0 ? frozen.length : closing;
	return starts.map((start, index) => {
		if (start < 0) {
			return undefined;
		}
		const next = starts.slice(index + 1).find((later) => later > start);
		return frozen.slice(start, next === undefined ? end : next - 2);
	});
}

/** The modules on in the project at `root`, in the order of the modules (src/project/modules.ts). */
export function enabledModules(root: string): readonly Module[] {
	const on = modulesOn(root);
	return MODULES.filter((module) => on.has(module));
}

/**
 * The package files of `modules` that follow a part from a file named `file`: for each module, in its order, the file
 * `templates/modules/<module>/<file>` when it exists, which the message heads "<Title> module" (A-040, R-044). A module
 * with no such file adds nothing to that part. The communication hook's specs reminder appends the same files after
 * the register's section (R-044 Decision 19 F2).
 */
export function moduleFiles(
	file: string,
	modules: readonly Module[],
): ReadonlyArray<{ readonly module: Module; readonly path: string }> {
	return modules.flatMap((module) => {
		const path = `templates/modules/${module}/${file}`;
		return existsSync(join(packageRoot(), path)) ? [{ module, path }] : [];
	});
}

/**
 * The text of the package file at `path` as the package holds it, its source comments included, for a reader that
 * names the file's own lines; a missing one is a broken install, so the read throws (T-01).
 */
export function packageSource(path: string): string {
	return readFileSync(join(packageRoot(), path), "utf8");
}

/** The text of the package file at `path` as a model gets it, without its comments (`withoutComments`). */
function packageText(path: string): string {
	return withoutComments(packageSource(path));
}

/**
 * The synthesis rule (T-35): the one package file that code appends where a synthesis is written, never a part of a
 * context message, since a research run gets none and the agent register gets no section of it (D-262 (3)).
 */
export const SYNTHESIS_RULE = "templates/synthesis.md";

/**
 * The synthesis rule as a model gets it, without its comments and trimmed, for its two readers (D-262 (3)): the
 * research judge's task after its preamble (src/research/engine-run.ts) and a group's final round, in its continuation
 * after the round's instruction (src/job/group-rounds.ts). A missing file is a broken install, so the read throws
 * (T-01).
 */
export function synthesisRule(): string {
	return packageText(SYNTHESIS_RULE).trim();
}

/**
 * `text` without its HTML comments: a source comment under a heading of a package text is for its maintainers, so no
 * model gets it (T-09). A line that holds only a comment goes whole, so no empty line stays in its place. This
 * is the one function that strips them (T-25 (1)), for the context message, the turn cue's anchor, the reminders and
 * a group's packet.
 */
export function withoutComments(text: string): string {
	return text.replace(/^[ \t]*<!--(?:(?!-->)[\s\S])*-->[ \t]*(?:\r?\n|$)/gm, "").replace(/<!--[\s\S]*?-->/g, "");
}

/**
 * The glossary part: the glossary's lines whose term the text of `parts` uses, in the glossary's order, under its
 * heading; with no text when they use none (T-14, D-142). A role so pays for no term it does not use (T-09).
 */
function glossaryPart(parts: readonly Part[]): Part {
	const rest = parts.map(({ text }) => text).join("\n\n");
	const lines = trimmedLines(packageText(GLOSSARY)).filter((line) => {
		const term = /^- ([^:]+): /.exec(line)?.[1];
		return term !== undefined && usesTerm(rest, term);
	});
	return wholePart(lines.join("\n"), packageName(GLOSSARY), "Glossary");
}

/**
 * Whether `text` uses `term`: as a whole word in any case, also with an ending (`lands`, `landed`, `landing`), so
 * neither a longer word that starts with it nor one that ends with it counts.
 */
function usesTerm(text: string, term: string): boolean {
	const word = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(`\\b${word}(?:s|es|d|ed|ing)?\\b`, "i").test(text);
}

/** How a message names the package file at `path`: by its path in the package, so no absolute path enters it. */
export function packageName(path: string): string {
	return `limen/${path}`;
}

/**
 * The text of the project's file at `path` in the published copy of the project at `root` (`promptRoot`), never in its
 * checkout, which every job can write (A-011 (a), A-096); undefined when the copy holds none, which adds no part. With
 * no copy it throws NO_PUBLISHED_COPY (exit code 4), so no part is left out for want of one (D-181 (3)). Every reader of
 * a project file for a prompt reads through it: this message, the notice, the board digest and advisory, the reminders.
 * No setting comes from such a file: the test-line cap is the limits file's (T-11, R-062).
 */
export function projectText(root: string, path: string): string | undefined {
	return readOptional(join(promptRoot(root), path));
}

/**
 * `lines` joined, cut to MAX_CONTEXT_LINES, with a notice of how many there were and that the file `path` holds the
 * rest when the bound cut them (T-10).
 */
export function boundLines(lines: readonly string[], path: string): string {
	const content = lines.slice(0, MAX_CONTEXT_LINES).join("\n");
	return lines.length > MAX_CONTEXT_LINES
		? `${content}\n\n[${path} truncated to ${MAX_CONTEXT_LINES} of ${lines.length} lines; read the file for remaining context.]`
		: content;
}

/** The capability frame's section under `heading`: the frame describes Limen itself, so it is the package's. */
export function capabilitySection(heading: string): string {
	return markdownSection(packageText(CAPABILITY_FILE), heading).split("\n").slice(1).join("\n").trim();
}

/**
 * The section of `text` under the level-two heading `heading`, up to the next heading of level one or two, as the one
 * section reader reads it (src/spec/sections.ts); "" when there is none.
 */
export function markdownSection(text: string, heading: string): string {
	const lines = text.replaceAll("\r\n", "\n").split("\n");
	const section = sectionNamed(lines, heading);
	return section === undefined ? "" : lines.slice(section.start, section.end).join("\n").trim();
}

/** The lines of `text` without the blank lines before the first and after the last. */
export function trimmedLines(text: string): readonly string[] {
	const lines = text.replaceAll("\r\n", "\n").split("\n");
	while (lines[0]?.trim() === "") {
		lines.shift();
	}
	while (lines.at(-1)?.trim() === "") {
		lines.pop();
	}
	return lines;
}

/**
 * `text` under the heading `## <label> (<path>)`, cut to the line bound with its notice (`boundLines`); "" when `text`
 * has no line. A project file's part has this shape, and so has the board digest of the communication hook (A-037).
 */
export function boundText(text: string, path: string, label: string): string {
	const lines = trimmedLines(text);
	if (!lines.length) {
		return "";
	}
	return `${headingOf(label, path)}\n${boundLines(lines, path)}`;
}

/**
 * `text` whole under the heading `## <label> (<path>)`; "" when `text` has no line. A package part has this shape: the
 * token budget of each role bounds the package's texts, so no line bound cuts them (T-09, T-10).
 */
function headedText(text: string, path: string, label: string): string {
	const lines = trimmedLines(text);
	if (!lines.length) {
		return "";
	}
	return `${headingOf(label, path)}\n${lines.join("\n")}`;
}

/** The package file at `path` as a part headed `label`, named by its path in the package. */
function packagePart(path: string, label: string): Part {
	return wholePart(packageText(path), packageName(path), label);
}

/**
 * The job role's preamble, the package's template without its comments, headed `Role: <name>` and named by its path
 * in the package so no absolute path enters the message. The spawn has just resolved the file, so a read that fails is
 * an error.
 */
function rolePreamble(preamble: string, name: string): Part {
	const text = withoutComments(readFileSync(preamble, "utf8"));
	return wholePart(text, packageName(`templates/${basename(preamble)}`), `Role: ${name}`);
}

/**
 * The coordinator's part that names each entry of the published limits file of the project at `root` that Limen
 * ignores (R-062 Change 4): an invalid limit keeps its caller's default, an invalid `maxJobs` makes every start refuse,
 * and an unknown entry sets nothing, which before R-062 only a job's log named, so the coordinator never learnt of it
 * (R-052, open point 1). With no ignored entry the part has no text, so the message is as it was (T-09).
 */
function ignoredLimitsPart(root: string): Part {
	const { ignored } = projectLimits(root);
	const lines = ignored.map((entry) => `- ${ignoredText(entry)}`);
	const text = lines.length === 0 ? "" : [IGNORED_LIMITS, ...lines].join("\n");
	return wholePart(text, PROJECT_LIMITS, "Ignored limits");
}

/** The line that opens the part of the ignored entries of the limits file (`ignoredLimitsPart`). */
const IGNORED_LIMITS =
	"Limen ignores each entry below of the published limits file; the owner fixes the file through the owner channel's land-owner.";

/**
 * The coordinator's part that names each entry of the published routes file of the project at `root` that no start
 * reads (R-152 Change 1): a key that is no role and a field a role does not have (src/project/routes.ts), as the
 * limits file's part names its ignored entries. With none the part has no text, so the message is as it was (T-09).
 */
function ignoredRoutesPart(root: string): Part {
	const lines = ignoredRoutes(root).map((entry) => `- ${entry.message.slice(`${PROJECT_ROUTES}: `.length)}`);
	const text = lines.length === 0 ? "" : [IGNORED_ROUTES, ...lines].join("\n");
	return wholePart(text, PROJECT_ROUTES, "Ignored routes");
}

/** The line that opens the part of the ignored entries of the routes file (`ignoredRoutesPart`). */
const IGNORED_ROUTES =
	"Limen ignores each entry below of the published routes file; the owner fixes the file through the owner channel's land-owner.";

/**
 * A job's vision part, `VISION_LINE`, which is its own heading, with text while the published copy of the project at
 * `root` holds a vision.
 */
function visionPart(root: string): Part {
	const text = projectText(root, VISION_FILE) === undefined ? "" : VISION_LINE;
	return { heading: VISION_LINE, path: VISION_FILE, text };
}

/**
 * The file at `path` of the project at `root`, read from its published copy, as a part headed `label`; with no text
 * while the copy holds none.
 */
function projectPart(root: string, path: string, label: string): Part {
	return boundPart(projectText(root, path) ?? "", path, label);
}

/** `text` as the part of a project file headed `label` that names `path`, cut to the line bound (`boundText`). */
function boundPart(text: string, path: string, label: string): Part {
	return { heading: headingOf(label, path), path, text: boundText(text, path, label) };
}

/** `text` as the part of a package text headed `label` that names `path`, whole (`headedText`). */
function wholePart(text: string, path: string, label: string): Part {
	return { heading: headingOf(label, path), path, text: headedText(text, path, label) };
}

/** The heading of a part: its label, then the path that names its file. */
function headingOf(label: string, path: string): string {
	return `## ${label} (${path})`;
}
