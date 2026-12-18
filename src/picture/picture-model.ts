export interface PictureFile {
	source: string;
	text: string;
}
type Report = (
	level: Diagnostic["level"],
	code: string,
	message: string,
	source?: string | null,
	id?: string | null,
	line?: number | null,
) => void;
interface RecordNode {
	id: string;
	kind: string;
	project: string;
	title: string;
	status: string;
	sources: string[];
	source: string;
	lines: Record<string, number>;
	meta: Record<string, unknown>;
	body: string;
	summary: string;
	parent: string | null;
	revision: string | null;
	from: string;
	to: string;
	relation: string;
	touches: string[];
	steps: string[];
	complete: boolean;
	children: string[];
	depth: number;
}
interface PictureNode {
	id: string;
	title: string;
	kind: string;
	parent: string | null;
	status: string;
	summary: string;
	sources: string[];
	body: string;
	source: string;
	children: string[];
	depth: number;
	meta: Record<string, unknown>;
}
interface PictureEdge {
	id: string;
	from: string;
	to: string;
	kind: string;
	title: string;
	status: string;
	summary: string;
	body: string;
	sources: string[];
	source: string;
	meta: Record<string, unknown>;
}
interface PictureFeature {
	id: string;
	title: string;
	kind: "feature";
	status: string;
	summary: string;
	sources: string[];
	body: string;
	source: string;
	meta: Record<string, unknown>;
	touches: string[];
}
interface PictureJourney {
	id: string;
	title: string;
	kind: "journey";
	status: string;
	summary: string;
	sources: string[];
	body: string;
	source: string;
	meta: Record<string, unknown>;
	steps: string[];
}

export interface PictureWork {
	id: string;
	code: string;
	slug: string;
	title: string;
	lane: string;
	board: BoardEntry | null;
	purpose: string;
	outcome: string;
	touches: string[];
	touchSource: "ticket" | "map" | "none";
	opened: string | null;
	landed: string | null;
	wrong: { problem: string; on: string } | null;
	path: string;
	mapFeature: string | null;
}

export interface PicturePin {
	work: string;
	date: string;
	text: string;
	scope: string;
}

/**
 * An open question of kind `request` to the owner as the model pins it (R-080 Decision 3): the number of the ticket it
 * is about, when it was asked, and its text.
 */
export interface PictureRequest {
	readonly ticket: string;
	readonly asked: string;
	readonly question: string;
}

export interface PictureDay {
	date: string;
	items: { work: string; kind: "opened" | "landed" | "wrong" | "requested"; text: string }[];
}
export interface PictureModel {
	schema: string;
	generatedAt: string;
	project: {
		id: string;
		rootId: string | null;
		revision: string | null;
		title: string;
		status: string;
		sources: string[];
		summary: string;
		description: string;
		meta: Record<string, unknown>;
	};
	nodes: PictureNode[];
	edges: PictureEdge[];
	features: PictureFeature[];
	journeys: PictureJourney[];
	work: PictureWork[];
	pins: { changed: PicturePin[]; wrong: PicturePin[]; requests: PicturePin[] };
	days: PictureDay[];
	diagnostics: Diagnostic[];
}

// The model of an architecture-map/1 dataset with its tickets, its board and the owner's open requests: record data
// only, each body as Markdown and nothing rendered, for a reader of `limen picture build --json` (G1.4, R-080).
// Pure and total: takes file texts, returns the model, never throws on bad data.
// Every defect becomes a diagnostic and the model stays usable: unknown parents
// become top-level, parent cycles break at the smallest id, bad edges drop.
// A missing child file is a gap; nothing is invented.

import { basename } from "node:path";
import { SHA1_ID } from "../git-names.ts";
import { limitValue } from "../limit-registry.ts";
import type { BoardEntry } from "../spec/board.ts";
import { sectionNamed } from "../spec/sections.ts";
import { type Diagnostic, ID_PATTERN, type TicketRecord } from "../spec/tickets.ts";
import { parseFrontmatter } from "./frontmatter.ts";
import { inlineText, proseBlocks } from "./markdown.ts";

/** The diagnostic of the core's ticket reader (src/spec/tickets.ts), which the map's checks report too. */
export type { Diagnostic };

export const INPUT_SCHEMA = "architecture-map/1";
/**
 * The model's shape: `/4` holds each body as Markdown and the pins of the owner's open requests (R-080); `/5` holds a
 * work item's board entry as its section and line alone, since the generated board holds no status mark (R-167).
 */
export const MODEL_SCHEMA = "architecture-map-model/5";
/** The kind of a map's root node, the project the map describes; exactly one node has it. */
export const PROJECT_KIND = "project";
/**
 * The kind an older Limen's model job gave the root node, before T-18 named it `project`: the reader takes such a node
 * as the root with an error that names `limen migrate`, which rewrites the kind once (R-260 Decision 1).
 */
export const OLDER_PROJECT_KIND = "plant";
export const KINDS = [PROJECT_KIND, "module", "edge", "feature", "journey"];
/** Whether `kind`, a map file's `kind` field, names the project's root node, as Limen or an older Limen wrote it. */
export function namesRoot(kind: unknown): boolean {
	return kind === PROJECT_KIND || kind === OLDER_PROJECT_KIND;
}
export const RELATIONS = ["depends-on", "hosts", "calls", "implements", "generates", "reads", "writes", "composes"];
export const STATUSES = ["ready", "partial", "stub"];

const COMMON_KEYS: Record<string, true> = {
	schema: true,
	kind: true,
	id: true,
	project: true,
	title: true,
	status: true,
	sources: true,
};
const NODE_KEYS: Record<string, true> = { ...COMMON_KEYS, parent: true, revision: true };
const EDGE_KEYS: Record<string, true> = { ...COMMON_KEYS, from: true, to: true, relation: true };
const FEATURE_KEYS: Record<string, true> = { ...COMMON_KEYS, touches: true };
const JOURNEY_KEYS: Record<string, true> = { ...COMMON_KEYS, steps: true };
/** Record kinds with their own directory and field set; every other kind is a node in nodes/. */
const KIND_DIRECTORIES = [
	{ kind: "edge", directory: "edges", keys: EDGE_KEYS },
	{ kind: "feature", directory: "features", keys: FEATURE_KEYS },
	{ kind: "journey", directory: "journeys", keys: JOURNEY_KEYS },
] as const;
/** The path of a file the model reads: a Markdown file directly inside one of the graph directories. */
const GRAPH_FILE = /^(nodes|edges|features|journeys)\/[^/]+\.md$/;
const OWNER_LINE = /^owner:[ \t]*(\S.*?)[ \t]*$/;
/** The most characters of a place's summary, the first sentence of its body (T-10). */
const SUMMARY_MAX = limitValue("picture-summary-characters");
const LEVEL_RANK = { error: 0, warn: 1, info: 2 };
const KIND_RANK: Record<string, number> = { module: 0 };

/**
 * A ticket as the model's work items show it: the core's record (src/spec/tickets.ts) with what Picture computes from
 * its `## Outcome` section itself, its first prose block as `outcome` and that block's first sentence as `purpose`
 * (R-061 Decision 11), so the core reader parses no Markdown beyond its headings.
 */
export type PictureTicket = TicketRecord & { readonly outcome: string; readonly purpose: string };

/** `ticket` with the `outcome` and `purpose` of its `## Outcome` section; both empty without one. */
export function withOutcome(ticket: TicketRecord): PictureTicket {
	const lines = ticket.body.split("\n");
	const section = sectionNamed(lines, "Outcome");
	const text = section === undefined ? "" : lines.slice(section.start + 1, section.end).join("\n");
	const outcome = inlineText(proseBlocks(text)[0]?.text ?? "")
		.replace(/\s+/g, " ")
		.trim();
	const purpose = /^(.+?[.!?])(?:\s|$)/.exec(outcome)?.[1] ?? outcome;
	return { ...ticket, outcome, purpose };
}

/**
 * The map's check of tickets (R-061 Decision 2): each place of a ticket's `touches:` that `placeIds` lacks is an error at
 * its list item, never a silent link, and an active ticket that names no place warns at its `touches:` key or line 1.
 * `touches:` is optional and only Picture maintains it, so the core reader gives neither (A-048, R-080 Decision 5).
 */
export function checkTickets(tickets: readonly TicketRecord[], placeIds: ReadonlySet<string>): Diagnostic[] {
	const diagnostics: Diagnostic[] = [];
	for (const ticket of tickets) {
		if (ticket.lane === "active" && ticket.touches.length === 0) {
			diagnostics.push({
				level: "warn",
				code: "ticket.no-touches",
				message: 'active ticket has no touches; fix: add a "touches:" block with verified map place ids when known',
				source: ticket.path,
				id: ticket.id,
				line: ticket.touchesLine ?? 1,
			});
		}
		for (const place of ticket.touches) {
			if (!placeIds.has(place)) {
				diagnostics.push({
					level: "error",
					code: "ticket.unknown-touch",
					message:
						`unknown place id "${place}"; fix: replace it with the id: of a module or project file` +
						" in the map's nodes/ folder",
					source: ticket.path,
					id: ticket.id,
					line: ticket.touchLines[place] ?? 1,
				});
			}
		}
	}
	return diagnostics;
}

/**
 * The model of the map `files` with `tickets`, `board` and the owner's open `requests`, each fault among its
 * diagnostics after `diagnostics`; `now` sets its time, else the newest day of its work does.
 */
export function buildModel({
	files,
	diagnostics = [],
	now,
	exists,
	tickets = [],
	board,
	requests = [],
}: {
	files: readonly PictureFile[];
	diagnostics?: readonly Diagnostic[];
	now?: Date;
	tickets?: readonly PictureTicket[];
	board?: ReadonlyMap<string, BoardEntry>;
	/** The owner's open requests; each one whose ticket is a work item's gives that item a pin and a day item. */
	requests?: readonly PictureRequest[];
	/** Answers whether a cited path exists under the project root; when omitted, sources are not checked. */
	exists?: ((path: string) => boolean) | undefined;
}): PictureModel {
	const diags = [...diagnostics];
	const diag: Report = (level, code, message, source = null, id = null, line = null) => {
		diags.push({ level, code, message, source, id, line });
	};
	const records = readRecords(files, diag);
	if (exists) {
		checkSources(records, exists, diag);
	}
	const roots = records.filter((r) => r.kind === PROJECT_KIND);
	const root = rootRecord(roots, diag);
	const rootIds = new Set(roots.map((r) => r.id));
	const projectId = root ? root.project : (records.find((r) => r.project)?.project ?? "");
	checkProjects(records, projectId, diag);
	const nodes = new Map(
		records.filter((r) => ![PROJECT_KIND, "edge", "feature", "journey"].includes(r.kind)).map((r) => [r.id, r]),
	);
	resolveParents(nodes, rootIds, diag);
	const ordered = orderNodes(nodes);
	const features = records.filter((r) => r.kind === "feature");
	const journeys = records.filter((r) => r.kind === "journey");
	const edges = buildEdges(
		records.filter((r) => r.kind === "edge"),
		nodes,
		rootIds,
		new Set(features.map((r) => r.id)),
		new Set(journeys.map((r) => r.id)),
		diag,
	);
	const modules = new Set(records.filter((r) => r.kind === "module").map((r) => r.id));
	const places = new Set([...modules, ...rootIds]);
	if (tickets.length) {
		diags.push(...checkTickets(tickets, places));
	}
	const featureModels = features.map((r) => featureModel(r, resolveOverlayList(r, "touches", modules, diag)));
	const journeyModels = journeys.map((r) => journeyModel(r, resolveOverlayList(r, "steps", places, diag)));
	const work = workItems(tickets, places, new Map(featureModels.map((feature) => [feature.id, feature])), board);
	const { pins, days } = datedItems(work, requests, pinScope(ordered, root?.title));
	diags.sort(diagCmp);
	return {
		schema: MODEL_SCHEMA,
		generatedAt: now ? now.toISOString().replace(/\.\d{3}Z$/, "Z") : `${days[0]?.date ?? "1970-01-01"}T00:00:00Z`,
		project: projectModel(root, projectId),
		nodes: ordered.map(nodeModel),
		edges,
		features: featureModels,
		journeys: journeyModels,
		work,
		pins,
		days,
		diagnostics: diags,
	};
}

/** The records of `files` in the order of their paths; a file that cannot be used is left out with its diagnostic. */
function readRecords(files: readonly PictureFile[], diag: Report): RecordNode[] {
	const byId = new Map<string, RecordNode>();
	for (const file of [...files].sort((a, b) => cmp(a.source, b.source))) {
		const rec = readRecord(file, diag, byId);
		if (rec) {
			byId.set(rec.id, rec);
		}
	}
	return [...byId.values()];
}

/** A warning for each cited source of `records` that does not exist in the project root. */
function checkSources(records: readonly RecordNode[], exists: (path: string) => boolean, diag: Report): void {
	for (const r of records) {
		for (const path of r.sources) {
			if (!exists(path)) {
				diag(
					"warn",
					"source.missing",
					`source "${path}" does not exist in the project root`,
					r.source,
					r.id,
					r.lines.sources ?? null,
				);
			}
		}
	}
}

/** The first of `roots`, the project's root; an error when there is none, and one for each further one, ignored. */
function rootRecord(roots: readonly RecordNode[], diag: Report): RecordNode | null {
	const [root] = roots;
	if (root === undefined) {
		diag("error", "project.missing", `no file has "kind: ${PROJECT_KIND}"; the project has no root node`);
		return null;
	}
	for (const extra of roots.slice(1)) {
		diag(
			"error",
			"project.multiple",
			`a second project node; "${root.id}" (${root.source}) is the project root; this file is ignored`,
			extra.source,
			extra.id,
			extra.lines.kind ?? null,
		);
	}
	return root;
}

/** An error for each record whose project is not `projectId`, when there is one. */
function checkProjects(records: readonly RecordNode[], projectId: string, diag: Report): void {
	if (!projectId) {
		return;
	}
	for (const r of records) {
		if (r.project && r.project !== projectId) {
			diag(
				"error",
				"node.project-mismatch",
				`project "${r.project}" is not "${projectId}"`,
				r.source,
				r.id,
				r.lines.project ?? null,
			);
		}
	}
}

/** The project of the model: its root node's fields, or a stub named after `projectId` when it has no root node. */
function projectModel(root: RecordNode | null, projectId: string): PictureModel["project"] {
	if (!root) {
		return {
			id: projectId,
			rootId: null,
			revision: null,
			title: projectId,
			status: "stub",
			sources: [],
			summary: "",
			description: "",
			meta: {},
		};
	}
	return {
		id: projectId,
		rootId: root.id,
		revision: root.revision,
		title: root.title,
		status: root.status,
		sources: root.sources,
		summary: root.summary,
		description: root.body,
		meta: root.meta,
	};
}

function nodeModel(n: RecordNode): PictureNode {
	return {
		id: n.id,
		title: n.title,
		kind: n.kind,
		parent: n.parent,
		status: n.status,
		summary: n.summary,
		sources: n.sources,
		body: n.body,
		source: n.source,
		children: n.children,
		depth: n.depth,
		meta: n.meta,
	};
}

function featureModel(r: RecordNode, touches: string[]): PictureFeature {
	const { id, title, status, summary, sources, body, source, meta } = r;
	return { id, title, kind: "feature", status, summary, sources, body, source, meta, touches };
}

function journeyModel(r: RecordNode, steps: string[]): PictureJourney {
	const { id, title, status, summary, sources, body, source, meta } = r;
	return { id, title, kind: "journey", status, summary, sources, body, source, meta, steps };
}

/**
 * The work items of `tickets`, by number and path: each one's places are those of its `touches:` that the map holds, or
 * when it names none, those of the map's feature for its number.
 */
function workItems(
	tickets: readonly PictureTicket[],
	places: ReadonlySet<string>,
	features: ReadonlyMap<string, PictureFeature>,
	board: ReadonlyMap<string, BoardEntry> | undefined,
): PictureWork[] {
	return [...tickets]
		.sort((a, b) => cmp(a.id, b.id) || cmp(a.path, b.path))
		.map((ticket) => {
			const feature = features.get(`limen.feature.${ticket.id}`);
			const touches = ticket.touches.length ? ticket.touches.filter((id) => places.has(id)) : (feature?.touches ?? []);
			return {
				id: ticket.id,
				code: ticket.code,
				slug: ticket.slug,
				title: ticket.title,
				lane: ticket.lane,
				board: board?.get(ticket.id) ?? null,
				purpose: ticket.purpose,
				outcome: ticket.outcome,
				touches,
				touchSource: ticket.touches.length ? "ticket" : feature?.touches.length ? "map" : "none",
				opened: ticket.opened,
				landed: ticket.landed,
				wrong: ticket.wrong,
				path: ticket.path,
				mapFeature: feature?.id ?? null,
			};
		});
}

/**
 * The scope of a pin of a work item that touches `touches`: the title of its one place, the root node's for the root
 * node; the title of the one top-level module its places share; or how many places in how many modules; none without a
 * place.
 */
function pinScope(
	ordered: readonly RecordNode[],
	rootTitle: string | undefined,
): (touches: readonly string[]) => string {
	const titles = new Map(ordered.map((node) => [node.id, node.title]));
	const topModule = new Map<string, string>();
	for (const node of ordered) {
		topModule.set(node.id, node.parent ? (topModule.get(node.parent) ?? node.parent) : node.id);
	}
	return (touches) => {
		const [first] = touches;
		if (first !== undefined && touches.length === 1) {
			return titles.get(first) ?? rootTitle ?? "";
		}
		if (touches.length <= 1) {
			return "";
		}
		const modules = new Set(touches.map((id) => topModule.get(id) ?? id));
		const [module] = modules;
		return module !== undefined && modules.size === 1
			? (titles.get(module) ?? "")
			: `${touches.length} places in ${modules.size} modules`;
	};
}

/**
 * The pins and the days of `work`, each newest first: a landed item is a changed pin, a known problem a wrong one, and
 * an open request whose ticket is an item's code a requests pin dated by the day it was asked (R-080 Decision 3); each
 * of them, and an item's opening, is an item of its day. A request that names no ticket of `work` gives nothing.
 */
function datedItems(
	work: readonly PictureWork[],
	requests: readonly PictureRequest[],
	scopeOf: (touches: readonly string[]) => string,
): { pins: PictureModel["pins"]; days: PictureDay[] } {
	const pins: PictureModel["pins"] = { changed: [], wrong: [], requests: [] };
	const dayItems = new Map<string, PictureDay["items"]>();
	const addDay = (date: string, item: PictureDay["items"][number]): void => {
		const items = dayItems.get(date) ?? [];
		items.push(item);
		dayItems.set(date, items);
	};
	for (const item of work) {
		const scope = scopeOf(item.touches);
		if (item.opened) {
			addDay(item.opened, { work: item.id, kind: "opened", text: item.title });
		}
		if (item.landed) {
			pins.changed.push({ work: item.id, date: item.landed, text: item.title, scope });
			addDay(item.landed, { work: item.id, kind: "landed", text: item.title });
		}
		if (item.wrong) {
			pins.wrong.push({ work: item.id, date: item.wrong.on, text: item.wrong.problem, scope });
			addDay(item.wrong.on, { work: item.id, kind: "wrong", text: item.wrong.problem });
		}
	}
	const byCode = new Map(work.map((item) => [item.code, item]));
	for (const request of requests) {
		const item = byCode.get(request.ticket);
		if (item !== undefined) {
			const date = request.asked.slice(0, 10);
			pins.requests.push({ work: item.id, date, text: request.question, scope: scopeOf(item.touches) });
			addDay(date, { work: item.id, kind: "requested", text: request.question });
		}
	}
	const newest = (a: PicturePin, b: PicturePin): number => cmp(b.date, a.date) || cmp(a.work, b.work);
	pins.changed.sort(newest);
	pins.wrong.sort(newest);
	pins.requests.sort(newest);
	const days: PictureDay[] = [...dayItems]
		.sort(([a], [b]) => cmp(b, a))
		.map(([date, items]) => ({
			date,
			items: items.sort((a, b) => cmp(a.work, b.work) || cmp(a.kind, b.kind)),
		}));
	return { pins, days };
}

/**
 * What the readers of one map file share: its path, its front matter's fields and their lines, the report, and the id
 * its front matter names as text, which a diagnostic of a field carries.
 */
interface FileReading {
	readonly source: string;
	readonly data: Record<string, unknown>;
	readonly lines: Record<string, number>;
	readonly diag: Report;
	readonly guessId: string | null;
}

/** One file → record, or null when the file cannot be used (unparseable, no id, duplicate id). */
function readRecord(file: PictureFile, diag: Report, byId: ReadonlyMap<string, RecordNode>): RecordNode | null {
	const { source } = file;
	if (!GRAPH_FILE.test(source)) {
		return null;
	}
	const fm = parseFrontmatter(file.text);
	const guessId = typeof fm.data.id === "string" ? fm.data.id : null;
	for (const error of fm.errors) {
		diag("error", "parse.frontmatter", error.message + (fm.ok ? "" : "; file skipped"), source, guessId, error.line);
	}
	if (!fm.ok) {
		return null;
	}
	const reading: FileReading = { source, data: fm.data, lines: fm.lines, diag, guessId };
	const kind = readKind(reading);
	const kindDirectory = KIND_DIRECTORIES.find((entry) => entry.kind === kind);
	if (!inKindDirectory(reading, kind, kindDirectory?.directory ?? "nodes")) {
		return null;
	}
	const prefix = kind === "edge" || kind === "feature" || kind === "journey" ? kind : "node";
	const id = readId(reading, prefix, byId);
	if (id === null) {
		return null;
	}
	const rec = commonRecord(reading, id, kind, prefix);
	readBody(rec, fm.data, kindDirectory?.keys ?? NODE_KEYS, fm.body);
	readKindFields(rec, reading, prefix);
	return rec;
}

/** The line of `key` in the file's front matter, or null. */
function lineOf(file: FileReading, key: string): number | null {
	return file.lines[key] ?? null;
}

/**
 * The file's kind; the older kind of the root node reads as `project`, with an error that names `limen migrate`, the
 * step that rewrites it (R-260 Decision 1), so the map stays usable, as with every other defect, and the error is its
 * one diagnostic.
 */
function readKind(file: FileReading): string {
	const kind = textField(file, "kind");
	if (kind !== OLDER_PROJECT_KIND) {
		return kind;
	}
	file.diag(
		"error",
		"node.older-kind",
		`kind "${kind}" is the kind an older Limen gave the project's root node;` +
			` fix: run limen migrate, which rewrites it to "${PROJECT_KIND}"`,
		file.source,
		file.guessId,
		lineOf(file, "kind"),
	);
	return PROJECT_KIND;
}

/** The single value of `key` as text; "" with an error when it is a list or a map. */
function textField(file: FileReading, key: string): string {
	const v = file.data[key];
	if (v !== null && typeof v === "object") {
		file.diag(
			"error",
			"node.bad-field",
			`"${key}" must be a single value`,
			file.source,
			file.guessId,
			lineOf(file, key),
		);
		return "";
	}
	return scalar(v);
}

/** An error that the required field `key` is missing, `tail` after it, with the code of the file's kind `prefix`. */
function missingField(file: FileReading, prefix: string, key: string, tail = ""): void {
	const message = `missing required field "${key}"${tail}`;
	file.diag("error", `${prefix}.missing-field`, message, file.source, file.guessId, lineOf(file, key));
}

/** Whether the file sits in `directory`, its kind's; an error when it does not, and the file is skipped. */
function inKindDirectory(file: FileReading, kind: string, directory: string): boolean {
	const { source } = file;
	if (source.startsWith(`${directory}/`)) {
		return true;
	}
	const graph = source.slice(0, source.indexOf("/"));
	const prefix = KIND_DIRECTORIES.find((entry) => entry.directory === graph)?.kind ?? "node";
	file.diag(
		"error",
		kind ? "node.kind-directory" : `${prefix}.missing-field`,
		kind ? `kind "${kind}" does not belong in ${graph}; file skipped` : 'missing required field "kind"; file skipped',
		source,
		file.guessId,
		lineOf(file, "kind"),
	);
	return false;
}

/**
 * The file's id, with an error for its form and for a file name that is not it; null, and the file skipped, when it has
 * none or `byId` holds it already.
 */
function readId(file: FileReading, prefix: string, byId: ReadonlyMap<string, RecordNode>): string | null {
	const { source } = file;
	const id = textField(file, "id");
	if (!id) {
		missingField(file, prefix, "id", "; file skipped");
		return null;
	}
	const at = lineOf(file, "id");
	const first = byId.get(id);
	if (first) {
		file.diag(
			"error",
			"node.duplicate-id",
			`id "${id}" is already defined in ${first.source}; file skipped`,
			source,
			id,
			at,
		);
		return null;
	}
	if (!ID_PATTERN.test(id)) {
		file.diag(
			"error",
			"node.bad-id",
			`id "${id}" must start with a lowercase letter and use dot-separated letters, digits or hyphens without a leading hyphen`,
			source,
			id,
			at,
		);
	}
	if (basename(source) !== `${id}.md`) {
		file.diag("error", "node.file-name", `file name must be "${id}.md"`, source, id, at);
	}
	return id;
}

/**
 * The record of the file `id` of `kind` with its common fields, each missing one an error and a missing title or status
 * defaulted, and a warning for a schema, a status or a kind the model does not know.
 */
function commonRecord(file: FileReading, id: string, kind: string, prefix: string): RecordNode {
	const { source, diag } = file;
	const schema = textField(file, "schema");
	if (schema !== INPUT_SCHEMA) {
		const message = schema
			? `schema "${schema}" is not "${INPUT_SCHEMA}"; read as ${INPUT_SCHEMA}`
			: `missing "schema: ${INPUT_SCHEMA}"`;
		diag("warn", "schema.version", message, source, id, lineOf(file, "schema"));
	}
	const rec: RecordNode = {
		id,
		kind,
		project: textField(file, "project"),
		title: textField(file, "title"),
		status: textField(file, "status"),
		sources: readSources(file.data.sources, (msg) =>
			diag("warn", "node.bad-field", msg, source, id, lineOf(file, "sources")),
		),
		source,
		lines: file.lines,
		meta: emptyMeta(),
		body: "",
		summary: "",
		parent: null,
		revision: null,
		from: "",
		to: "",
		relation: "",
		touches: [],
		steps: [],
		complete: false,
		children: [],
		depth: 0,
	};
	for (const key of ["kind", "project", "title", "status"] as const) {
		if (!rec[key]) {
			missingField(file, prefix, key);
		}
	}
	rec.title ||= id;
	if (!rec.status) {
		rec.status = "stub";
	} else if (!STATUSES.includes(rec.status)) {
		const message = `status "${rec.status}" is not one of ${STATUSES.join(", ")}; kept`;
		diag("warn", "node.bad-status", message, source, id, lineOf(file, "status"));
	}
	if (rec.kind && !KINDS.includes(rec.kind)) {
		const message = `kind "${rec.kind}" is not one of ${KINDS.join(", ")}; kept as a node`;
		diag("warn", "node.unknown-kind", message, source, id, lineOf(file, "kind"));
	}
	return rec;
}

/**
 * A record's metadata with no prototype, so a field of a map file named `__proto__` or `constructor` is a field like
 * any other. `Object.create` gives no type of its own, and this return type is the one it takes.
 */
function emptyMeta(): Record<string, unknown> {
	return Object.create(null);
}

/**
 * Keeps each field of `data` outside `known` as metadata, a trailing `owner:` line of `markdown` as `meta.owner`, and
 * the rest of `markdown` as the record's body, with its first sentence as the summary.
 */
function readBody(rec: RecordNode, data: Record<string, unknown>, known: Record<string, true>, markdown: string): void {
	for (const [k, v] of Object.entries(data)) {
		if (!Object.hasOwn(known, k)) {
			rec.meta[k] = v;
		}
	}
	const body = splitOwner(markdown);
	if (body.owner !== null) {
		rec.meta.owner = body.owner;
	}
	rec.body = body.markdown;
	rec.summary = firstSentence(body.markdown);
}

/** Reads the fields of the record's kind: an edge's ends, an overlay's list, a root's parent and revision, a parent. */
function readKindFields(rec: RecordNode, file: FileReading, prefix: string): void {
	if (rec.kind === "edge") {
		readEdge(rec, file, prefix);
	} else if (rec.kind === "feature" || rec.kind === "journey") {
		readOverlay(rec, file, prefix);
	} else if (rec.kind === PROJECT_KIND) {
		readRoot(rec, file, prefix);
	} else {
		rec.parent = textField(file, "parent") || null;
		if (!Object.hasOwn(file.data, "parent")) {
			missingField(file, prefix, "parent");
		}
	}
}

/** Sets an edge's `from`, `to` and `relation`; a missing one is an error, and the edge is dropped. */
function readEdge(rec: RecordNode, file: FileReading, prefix: string): void {
	for (const key of ["from", "to", "relation"] as const) {
		rec[key] = textField(file, key);
	}
	const absent = (["from", "to", "relation"] as const).filter((k) => !rec[k]);
	for (const key of absent) {
		missingField(file, prefix, key, "; edge dropped");
	}
	rec.complete = absent.length === 0;
}

/** Sets a feature's `touches` or a journey's `steps`; a missing or malformed list is an error. */
function readOverlay(rec: RecordNode, file: FileReading, prefix: string): void {
	const feature = rec.kind === "feature";
	const key = feature ? "touches" : "steps";
	if (!Object.hasOwn(file.data, key)) {
		missingField(file, prefix, key);
		return;
	}
	rec[key] = readOverlayList(file.data[key], feature ? 1 : 2, (message) =>
		file.diag("error", `${rec.kind}.bad-field`, `"${key}" ${message}`, file.source, rec.id, lineOf(file, key)),
	);
}

/** The project's root node has no parent, which it says with `parent: null`, and may name the commit it describes. */
function readRoot(rec: RecordNode, file: FileReading, prefix: string): void {
	const { data, source } = file;
	rec.parent = null;
	if (!Object.hasOwn(data, "parent")) {
		missingField(file, prefix, "parent");
	} else if (data.parent !== null) {
		const message = '"parent" of the project node must be null';
		file.diag("error", "node.bad-field", message, source, rec.id, lineOf(file, "parent"));
	}
	if (!Object.hasOwn(data, "revision")) {
		return;
	}
	// The revision is taken in either case, so it is lower-cased before the check of a SHA-1 id (src/git-names.ts).
	const revision = typeof data.revision === "string" ? data.revision.toLowerCase() : undefined;
	if (revision !== undefined && SHA1_ID.test(revision)) {
		rec.revision = revision;
		return;
	}
	file.diag(
		"error",
		"project.bad-revision",
		'"revision" must be a full 40-character hexadecimal commit SHA; ignored',
		source,
		rec.id,
		lineOf(file, "revision"),
	);
}

/** Strips a trailing `owner: <x>` line (alone on its line) from the body. */
function splitOwner(markdown: string): { markdown: string; owner: string | null } {
	const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
	const last = lines.findLastIndex((line) => line.trim() !== "");
	const line = lines[last];
	const owner = line === undefined ? undefined : OWNER_LINE.exec(line.trim())?.[1];
	if (owner === undefined) {
		return { markdown, owner: null };
	}
	return { markdown: lines.slice(0, last).join("\n"), owner };
}

/** First sentence of the first paragraph or list item, as plain text, at most SUMMARY_MAX chars. */
function firstSentence(markdown: string): string {
	const block = proseBlocks(markdown)[0];
	if (!block) {
		return "";
	}
	const plain = inlineText(block.text).replace(/\s+/g, " ").trim();
	const sentence = /^(.+?[.!?])(?:\s|$)/.exec(plain)?.[1] ?? plain;
	if (sentence.length <= SUMMARY_MAX) {
		return sentence;
	}
	const cut = sentence.slice(0, SUMMARY_MAX - 1);
	const space = cut.lastIndexOf(" ");
	return `${(space > SUMMARY_MAX / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function readSources(v: unknown, warn: (message: string) => void): string[] {
	return sourceItems(v, warn).map(({ path }) => path);
}

/**
 * Each source of the map file `text`, with its line in the file: a block list's item at its own line, an inline list's
 * and a single value's at the line of the `sources` key. They are the sources the model reads (`sourceItems`), which
 * the Picture module's rewrite and check of the sources that name a ticket's folder take (src/picture/ticket-map.ts,
 * R-167).
 */
export function fileSources(text: string): { readonly path: string; readonly line: number }[] {
	const front = parseFrontmatter(text);
	const key = front.lines.sources ?? 1;
	return sourceItems(front.data.sources, () => undefined).map(({ path, index }) => ({
		path,
		line: (index === null ? undefined : front.lines[`sources.${index}`]) ?? key,
	}));
}

/**
 * The sources of the `sources` value `v` with each one's index in its list, null for a single value, and a warning
 * through `warn` for a map and for each item that is a list or a map, which are none; an empty list item is none either.
 */
function sourceItems(
	v: unknown,
	warn: (message: string) => void,
): { readonly path: string; readonly index: number | null }[] {
	if (v === undefined || v === null) {
		return [];
	}
	if (!Array.isArray(v)) {
		if (typeof v === "object") {
			warn('"sources" must be a list of paths; ignored');
			return [];
		}
		return [{ path: scalar(v), index: null }];
	}
	const out: { path: string; index: number }[] = [];
	for (const [index, p] of v.entries()) {
		if (p !== null && typeof p === "object") {
			warn('"sources" items must be single values; item ignored');
		} else if (scalar(p)) {
			out.push({ path: scalar(p), index });
		}
	}
	return out;
}

function readOverlayList(value: unknown, minimum: number, error: (message: string) => void): string[] {
	if (!Array.isArray(value)) {
		error("must be a list of ids");
		return [];
	}
	const ids: string[] = [];
	for (const item of value) {
		if (typeof item !== "string" || !ID_PATTERN.test(item)) {
			error("items must be valid ids; item ignored");
		} else {
			ids.push(item);
		}
	}
	if (ids.length < minimum) {
		error(`must contain at least ${minimum} ${minimum === 1 ? "id" : "ids"}`);
	}
	return ids;
}

function resolveOverlayList(
	record: RecordNode,
	key: "touches" | "steps",
	allowed: Set<string>,
	diag: Report,
): string[] {
	return record[key].filter((id) => {
		if (allowed.has(id)) {
			return true;
		}
		const code = key === "touches" ? "feature.unknown-touch" : "journey.unknown-step";
		diag(
			"warn",
			code,
			`"${id}" is not a ${key === "touches" ? "module" : "place"}; entry ignored`,
			record.source,
			record.id,
			record.lines[key] ?? null,
		);
		return false;
	});
}

function resolveParents(nodes: Map<string, RecordNode>, rootIds: Set<string>, diag: Report): void {
	const sorted = [...nodes.values()].sort((a, b) => cmp(a.id, b.id));
	for (const n of sorted) {
		if (n.parent === null) {
			continue;
		}
		if (rootIds.has(n.parent)) {
			n.parent = null;
		} else if (!nodes.has(n.parent)) {
			diag(
				"error",
				"node.unknown-parent",
				`parent "${n.parent}" is not a node; shown as a top-level block`,
				n.source,
				n.id,
				n.lines.parent ?? null,
			);
			n.parent = null;
		}
	}
	// Break every parent cycle at its smallest id so the result does not depend on file order.
	const settled = new Set<string>();
	for (const start of sorted) {
		const path: RecordNode[] = [];
		const onPath = new Map<string, number>();
		let cur: RecordNode | undefined = start;
		while (cur && !settled.has(cur.id) && !onPath.has(cur.id)) {
			onPath.set(cur.id, path.length);
			path.push(cur);
			cur = cur.parent === null ? undefined : nodes.get(cur.parent);
		}
		const from = cur === undefined ? undefined : onPath.get(cur.id);
		if (from !== undefined) {
			const members = path.slice(from);
			const cut = members.reduce((min, n) => (cmp(n.id, min.id) < 0 ? n : min));
			const cycle = members.map((n) => n.id);
			const k = cycle.indexOf(cut.id);
			const loop = [...cycle.slice(k), ...cycle.slice(0, k), cut.id].join(" -> ");
			cut.parent = null;
			diag(
				"error",
				"node.parent-cycle",
				`parent chain forms a cycle (${loop}); "${cut.id}" is shown as a top-level block`,
				cut.source,
				cut.id,
				cut.lines.parent ?? null,
			);
		}
		for (const p of path) {
			settled.add(p.id);
		}
	}
}

function orderNodes(nodes: Map<string, RecordNode>): RecordNode[] {
	const roots: RecordNode[] = [];
	const kids = new Map<string, RecordNode[]>();
	for (const n of nodes.values()) {
		if (n.parent === null) {
			roots.push(n);
		} else {
			const siblings = kids.get(n.parent) ?? [];
			siblings.push(n);
			kids.set(n.parent, siblings);
		}
	}
	const ordered: RecordNode[] = [];
	const visit = (list: RecordNode[], depth: number): void => {
		list.sort(siblingCmp);
		for (const n of list) {
			const children = (kids.get(n.id) ?? []).sort(siblingCmp);
			n.depth = depth;
			n.children = children.map((c) => c.id);
			ordered.push(n);
			visit(children, depth + 1);
		}
	};
	visit(roots, 0);
	return ordered;
}

function buildEdges(
	records: RecordNode[],
	nodes: Map<string, RecordNode>,
	rootIds: Set<string>,
	featureIds: Set<string>,
	journeyIds: Set<string>,
	diag: Report,
): PictureEdge[] {
	const edges: PictureEdge[] = [];
	for (const edge of records) {
		if (!edge.complete) {
			continue;
		}
		const at = (key: string) => edge.lines[key] ?? null;
		const overlayEnd = (["from", "to"] as const).find((key) => featureIds.has(edge[key]) || journeyIds.has(edge[key]));
		if (overlayEnd) {
			const kind = featureIds.has(edge[overlayEnd]) ? "feature" : "journey";
			diag(
				"warn",
				`edge.${kind}`,
				`edge touches the ${kind} "${edge[overlayEnd]}"; edge dropped`,
				edge.source,
				edge.id,
				at(overlayEnd),
			);
			continue;
		}
		if (edge.relation === "contains") {
			diag(
				"warn",
				"edge.contains",
				'containment comes from "parent", not from edges; edge dropped',
				edge.source,
				edge.id,
				at("relation"),
			);
			continue;
		}
		const rootEnd = [edge.from, edge.to].find((x) => rootIds.has(x));
		if (rootEnd) {
			diag(
				"info",
				"edge.project",
				`edge touches the project node "${rootEnd}"; edge dropped`,
				edge.source,
				edge.id,
				at(rootEnd === edge.from ? "from" : "to"),
			);
			continue;
		}
		const dangling = (["from", "to"] as const).filter((k) => !nodes.has(edge[k]));
		const [missing] = dangling;
		if (missing !== undefined) {
			const what = dangling.map((k) => `${k} "${edge[k]}"`).join(" and ");
			diag("error", "edge.dangling", `${what} is not a node; edge dropped`, edge.source, edge.id, at(missing));
			continue;
		}
		if (edge.from === edge.to) {
			diag("warn", "edge.self", "from and to are the same node; edge dropped", edge.source, edge.id, at("to"));
			continue;
		}
		if (!RELATIONS.includes(edge.relation)) {
			diag(
				"warn",
				"edge.unknown-relation",
				`relation "${edge.relation}" is not one of ${RELATIONS.join(", ")}; kept`,
				edge.source,
				edge.id,
				at("relation"),
			);
		}
		edges.push({
			id: edge.id,
			from: edge.from,
			to: edge.to,
			kind: edge.relation,
			title: edge.title,
			status: edge.status,
			summary: edge.summary,
			body: edge.body,
			sources: edge.sources,
			source: edge.source,
			meta: edge.meta,
		});
	}
	return edges;
}

function siblingCmp(a: RecordNode, b: RecordNode): number {
	return (
		(KIND_RANK[a.kind] ?? 2) - (KIND_RANK[b.kind] ?? 2) ||
		cmp(a.title.toLowerCase(), b.title.toLowerCase()) ||
		cmp(a.title, b.title) ||
		cmp(a.id, b.id)
	);
}

function diagCmp(a: Diagnostic, b: Diagnostic): number {
	return (
		cmp(a.source ?? "", b.source ?? "") ||
		(a.line ?? 0) - (b.line ?? 0) ||
		LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
		cmp(a.code, b.code) ||
		cmp(a.message, b.message)
	);
}

function scalar(v: unknown): string {
	if (v === undefined || v === null) {
		return "";
	}
	return String(v).trim();
}

function cmp(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}
