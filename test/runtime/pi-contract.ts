// The type contract of the Pi adapter (T-32 (2), D-055 (1)): a file that assigns Pi's own types to the declarations of
// src/runtime/pi-api.ts, and the adapter's tool_result patch and agent_before_settle result (R-207) to Pi's handler
// results, compiled with the repository's TypeScript against Pi's type packages at a path the caller gives, so no seat
// path is in the repository. Pi's types
// import packages that are not vendored (provider SDKs, the TUI, typebox), so the contract compiles with skipLibCheck,
// under which a type from an unresolved package becomes `any` and passes every assignment; the contract therefore also
// proves that each type it compares checks something. A field of a union, such as Pi 1.11.0's tool_call payload, whose
// built-in members take their input from typebox, checks something when one member declares it with a type that is
// neither `any` nor `never`; the assignments still compare every member with the adapter (R-047 Decision 11). A
// catalog model's cost is typed through @earendil-works/pi-schema, which the vendor copy does not hold either, so there
// it is `any`: the contract requires the field, and checks its fields wherever its type resolves (R-129), while the
// adapter's guard `piModels` checks them at run time. The terminal UI that the status line's factory gets (`PiTui`
// against `TUI`) and the component it returns (`PiFooter` against `Component`) are typed through @earendil-works/pi-tui,
// which the vendor copy does not hold, so there both are `any` and neither is checked, the `readonly string[]` that a
// component's render gives from Pi 1.6.0 included, to which the adapter's `string[]` fits: seat step 5.18, which shows
// the status line drawn, is their check (R-125). So is the component an entry renderer returns (`PiComponent`), whose
// check is seat step 7.2, a footer and a question's block drawn in the chat (R-073). The theme and the status line's
// data, Pi's own types, and the custom entry a renderer gets are always checked.
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

/** The three packages of Pi whose types the contract reads, each as `<root>/<name>/package`. */
export const PI_PACKAGES = ["pi-coding-agent", "pi-ai", "pi-agent-core"] as const;

const ADAPTER = fileURLToPath(new URL("../../src/runtime/pi-api.ts", import.meta.url));
const REPO_CONFIG = fileURLToPath(new URL("../../tsconfig.json", import.meta.url));
const TYPE_ROOTS = fileURLToPath(new URL("../../node_modules/@types", import.meta.url));

/** The contract file. Its diagnostics name the line, so each check is one statement. */
const CONTRACT = `import type { BoundaryResult, CustomMessageEntryDraft, ExtensionAPI, ExtensionCommandContext, ExtensionContext, ExtensionEvent, ToolResultEventResult } from "@earendil-works/pi-coding-agent";
import type { PiApi, PiBoundaryResult, PiBranchEntry, PiCommandContext, PiContext, PiContextEntry, PiContextUsage, PiCostTier, PiCurrentModel, PiCustomEntry, PiCustomMessageDraft, PiEvents, PiFooterData, PiFooterUi, PiMessage, PiMessagePart, PiModel, PiModelCost, PiModelRegistry, PiNewSession, PiNewSessionResult, PiReplacedContext, PiSessionBranch, PiSessionEntry, PiSessionFile, PiSlashCommand, PiTheme, PiToolResultPatch, PiTui } from "ADAPTER";

declare const unrelated: unique symbol;
/** True when T checks nothing: any (also a type whose package did not resolve) or never. */
type Vacuous<T> = [T] extends [typeof unrelated] ? true : false;
/** The payload Pi passes to the handlers of event K. */
type Payload<K> = Extract<ExtensionEvent, { type: K }>;
/** The type of field F in any member of the union T, or never when no member has it. */
type Field<T, F> = T extends unknown ? (F extends keyof T ? T[F] : never) : never;
/** The element type of an array, or the type itself. */
type Element<T> = T extends readonly (infer E)[] ? E : T;
/** true for each member of T that declares field F with a type that checks something, itself and as its element. */
type Checks<T, F> = T extends unknown
	? F extends keyof T
		? Vacuous<T[F]> extends true
			? never
			: Vacuous<Element<T[F]>> extends true
				? never
				: true
		: never
	: never;
/** Each field of Ours that no member of Theirs declares with a type that checks something, named with Prefix. */
type Unchecked<Ours, Theirs, Prefix extends string> = {
	[F in keyof Ours & string]-?: [Checks<Theirs, F>] extends [never] ? \`\${Prefix}\${F}\` : never;
}[keyof Ours & string];
/** "none" when Names is never; otherwise a sentence that names each of them. */
type None<Names> = [Names] extends [never] ? "none" : \`\${Names & string} checks nothing: it is any, never or not in Pi\`;

declare const api: ExtensionAPI;
declare const context: ExtensionContext;
declare const payloads: { readonly [K in keyof PiEvents]: Payload<K> };
declare const message: Field<Payload<"message_end">, "message">;
/** Each kind of part of a message's content, a string content left out. */
declare const part: Exclude<Element<Field<typeof message, "content">>, string>;
/** The custom message entry among the entries of the context's compaction-aware session (R-039). */
declare const customEntry: Extract<
	Element<ReturnType<Field<Field<ExtensionContext, "sessionManager">, "buildContextEntries">>>,
	{ type: "custom_message" }
>;
declare const patch: PiToolResultPatch;
/** What the hold of a team job's run returns at the run's end (R-207). */
declare const boundary: PiBoundaryResult;
/** The context's model registry, and a model of the catalog it gives (R-129). */
type Registry = Field<ExtensionContext, "modelRegistry">;
type CatalogModel = Element<ReturnType<Field<Registry, "getAll">>>;
/** A model's cost, and a tier of it; \`any\` where the schema package that types them is missing. */
type Cost = Field<CatalogModel, "cost">;
type Tier = Element<Exclude<Field<Cost, "tiers">, undefined>>;
/** The parameters of a function type, or never. */
type Args<T> = T extends (...args: infer A) => unknown ? A : never;
/** The context's UI, and the terminal UI, the theme and the footer's data that a footer's factory gets (R-125). */
type Ui = Field<ExtensionContext, "ui">;
type FooterArgs = Args<NonNullable<Args<Field<Ui, "setFooter">>[0]>>;
declare const footerArgs: FooterArgs;
/** The session's model, its context usage, and an entry of its branch (R-125). */
type CurrentModel = Exclude<Field<ExtensionContext, "model">, undefined>;
type Usage = Exclude<ReturnType<Field<ExtensionContext, "getContextUsage">>, undefined>;
type Manager = Field<ExtensionContext, "sessionManager">;
type BranchEntry = Element<ReturnType<Field<Manager, "getBranch">>>;
/**
 * What the handoff's command reads (R-052): a command's context, the options and the result of its new session, the
 * new session's context that \`withSession\` gets, which Pi's index does not export, and a slash command of the list.
 */
declare const commandContext: ExtensionCommandContext;
type NewSessionOptions = NonNullable<Args<Field<ExtensionCommandContext, "newSession">>[0]>;
type NewSessionResult = Awaited<ReturnType<Field<ExtensionCommandContext, "newSession">>>;
type Replaced = Args<NonNullable<Field<NewSessionOptions, "withSession">>>[0];
type SlashCommand = Element<ReturnType<Field<ExtensionAPI, "getCommands">>>;
declare const newSessionResult: NewSessionResult;
declare const replaced: Replaced;
declare const slashCommand: SlashCommand;
/**
 * What the footer and the question blocks read (R-073): the entry an entry renderer gets, which Pi's generic renderer
 * types for the entry's data of \`unknown\`, and an entry of the session's branch, every one of whose kinds the hook takes.
 */
type RendererEntry = Args<Args<Field<ExtensionAPI, "registerEntryRenderer">>[1]>[0];
declare const rendererEntry: RendererEntry;
declare const branchEntry: BranchEntry;

// Each type the contract compares checks something: Pi's API and context, each event the adapter reads, each field
// of them that the adapter declares, the fields of a message and of its parts (D-146 (1): the bridge view reads a tool
// call's id and name), those of a custom message entry, those of a tool_result handler's result (R-043: Pi drops a
// result's structured content that a handler does not return), and those of an agent_before_settle handler's result and
// of the custom message it gives (R-207). Of the model registry, its getAll and a model's
// provider and id; a model's cost is required, and its fields and those of its tiers are checked where it resolves.
export const piTypes: None<(Vacuous<ExtensionAPI> extends true ? "ExtensionAPI" : never) | (Vacuous<ExtensionContext> extends true ? "ExtensionContext" : never)> = "none";
export const apiMembers: None<Unchecked<PiApi, ExtensionAPI, "ExtensionAPI.">> = "none";
export const contextFields: None<Unchecked<PiContext, ExtensionContext, "ExtensionContext.">> = "none";
export const events: None<{ [K in keyof PiEvents & string]: Vacuous<Payload<K>> extends true ? K : never }[keyof PiEvents & string]> = "none";
export const eventFields: None<{ [K in keyof PiEvents & string]: Unchecked<PiEvents[K], Payload<K>, \`\${K}.\`> }[keyof PiEvents & string]> = "none";
export const messageFields: None<Unchecked<PiMessage, typeof message, "message.">> = "none";
export const partFields: None<Unchecked<PiMessagePart, typeof part, "message.content.">> = "none";
export const entryFields: None<Unchecked<PiContextEntry, typeof customEntry, "custom_message.">> = "none";
export const patchFields: None<Unchecked<PiToolResultPatch, ToolResultEventResult, "ToolResultEventResult.">> = "none";
export const boundaryFields: None<Unchecked<PiBoundaryResult, BoundaryResult, "BoundaryResult.">> = "none";
export const draftFields: None<Unchecked<PiCustomMessageDraft, CustomMessageEntryDraft, "CustomMessageEntryDraft.">> = "none";
export const registryFields: None<Unchecked<PiModelRegistry, Registry, "modelRegistry.">> = "none";
export const modelFields: None<Unchecked<Omit<PiModel, "cost">, CatalogModel, "model.">> = "none";
export const modelCost: None<"cost" extends keyof CatalogModel ? never : "model.cost"> = "none";
export const costFields: None<Vacuous<Cost> extends true ? never : Unchecked<PiModelCost, Cost, "model.cost.">> = "none";
export const tierFields: None<Vacuous<Cost> extends true ? never : Unchecked<PiCostTier, Tier, "model.cost.tiers.">> = "none";
// What the status line's footer reads (R-125): the UI's setFooter, the theme and the footer's data its factory gets,
// and the terminal UI where its type resolves; the session's model, its context usage, and the time of a branch entry.
export const footerUiFields: None<Unchecked<PiFooterUi, Ui, "ExtensionUIContext.">> = "none";
export const footerParts: None<(Vacuous<FooterArgs[1]> extends true ? "setFooter's theme" : never) | (Vacuous<FooterArgs[2]> extends true ? "setFooter's footerData" : never)> = "none";
export const themeFields: None<Unchecked<PiTheme, FooterArgs[1], "Theme.">> = "none";
export const footerDataFields: None<Unchecked<PiFooterData, FooterArgs[2], "ReadonlyFooterDataProvider.">> = "none";
export const tuiFields: None<Vacuous<FooterArgs[0]> extends true ? never : Unchecked<PiTui, FooterArgs[0], "TUI.">> = "none";
export const currentModelFields: None<Unchecked<PiCurrentModel, CurrentModel, "ExtensionContext.model.">> = "none";
export const usageFields: None<Unchecked<PiContextUsage, Usage, "ContextUsage.">> = "none";
export const branchFields: None<Unchecked<PiSessionBranch, Manager, "sessionManager.">> = "none";
export const branchEntryFields: None<Unchecked<PiBranchEntry, BranchEntry, "getBranch().">> = "none";
// What the handoff's command reads (R-052): the session's file, the command context's wait and new session, the new
// session's options, result and context, and a slash command's name and source.
export const sessionFileFields: None<Unchecked<PiSessionFile, Manager, "sessionManager.">> = "none";
export const commandContextFields: None<Unchecked<PiCommandContext, ExtensionCommandContext, "ExtensionCommandContext.">> = "none";
export const newSessionFields: None<Unchecked<PiNewSession, NewSessionOptions, "newSession.">> = "none";
export const newSessionResultFields: None<Unchecked<PiNewSessionResult, NewSessionResult, "newSession().">> = "none";
export const replacedFields: None<Unchecked<PiReplacedContext, Replaced, "ReplacedSessionContext.">> = "none";
export const slashCommandFields: None<Unchecked<PiSlashCommand, SlashCommand, "SlashCommandInfo.">> = "none";
// What the footer and the question blocks read (R-073): a custom entry's type and data, in the renderer's argument and
// in the session's branch, and every field of an entry of the branch.
export const rendererEntryFields: None<Unchecked<PiCustomEntry, RendererEntry, "EntryRenderer's entry.">> = "none";
export const sessionEntryFields: None<Unchecked<PiSessionEntry, BranchEntry, "getBranch().">> = "none";

// Pi's own values fit the adapter's declarations, and the result a hook returns fits Pi's.
export const apiFits: PiApi = api;
export const contextFits: PiContext = context;
export const eventsFit: PiEvents = payloads;
export const patchFits: ToolResultEventResult = patch;
export const boundaryFits: BoundaryResult = boundary;
export const footerUiFits: PiFooterUi = context.ui;
export const tuiFits: PiTui = footerArgs[0];
export const themeFits: PiTheme = footerArgs[1];
export const footerDataFits: PiFooterData = footerArgs[2];
export const branchFits: PiSessionBranch = context.sessionManager;
export const sessionFileFits: PiSessionFile = context.sessionManager;
export const commandContextFits: PiCommandContext = commandContext;
export const newSessionResultFits: PiNewSessionResult = newSessionResult;
export const replacedFits: PiReplacedContext = replaced;
export const slashCommandFits: PiSlashCommand = slashCommand;
export const rendererEntryFits: PiCustomEntry = rendererEntry;
export const sessionEntryFits: PiSessionEntry = branchEntry;
`;

/**
 * The declaration file of the package `name` below `types`: the `types` field of its manifest, or `index.d.ts`. In ES
 * module resolution a path that names a folder does not resolve, so the contract maps each package to this file; a
 * package that is missing maps to a file that does not exist, and its types become `any`.
 */
async function declarations(types: string, name: string): Promise<string> {
	const folder = join(types, name, "package");
	const manifest = join(folder, "package.json");
	const fields: unknown = existsSync(manifest) ? JSON.parse(await readFile(manifest, "utf8")) : {};
	const entry = typeof fields === "object" && fields !== null ? Reflect.get(fields, "types") : undefined;
	return join(folder, typeof entry === "string" ? entry : "index.d.ts");
}

/** The contract's compiler settings: the repository's, with Pi's three packages at `types` and Node's own types. */
async function contractConfig(types: string): Promise<object> {
	const entries = await Promise.all(
		PI_PACKAGES.map(async (name) => [`@earendil-works/${name}`, [await declarations(types, name)]] as const),
	);
	const paths = Object.fromEntries(entries);
	return {
		extends: REPO_CONFIG,
		compilerOptions: { skipLibCheck: true, types: ["node"], typeRoots: [TYPE_ROOTS], paths },
		files: ["contract.mts"],
		include: [],
	};
}

/** A name as TypeScript writes an identifier. */
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/**
 * One diagnostic as `<file>:<line>: <name>: TS<code>: <message>`, the message's chain joined by line breaks. The name is
 * the identifier the diagnostic marks, in the contract the check that failed, such as `eventsFit`, whose message names
 * only the types it compares (R-047 Open point 3); a diagnostic that marks no single identifier has none.
 */
function described(diagnostic: ts.Diagnostic): string {
	const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
	const { file, start } = diagnostic;
	if (file === undefined || start === undefined) {
		return `TS${diagnostic.code}: ${message}`;
	}
	const { line } = file.getLineAndCharacterOfPosition(start);
	const marked = file.text.slice(start, start + (diagnostic.length ?? 0));
	const name = IDENTIFIER.test(marked) ? `${marked}: ` : "";
	return `${basename(file.fileName)}:${line + 1}: ${name}TS${diagnostic.code}: ${message}`;
}

/** The diagnostics of the project whose `tsconfig.json` is `config`. */
function compiled(config: string): string[] {
	const read = ts.readConfigFile(config, ts.sys.readFile);
	const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, dirname(config));
	const program = ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options });
	const diagnostics = [...(read.error ? [read.error] : []), ...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
	return diagnostics.map(described);
}

/**
 * The diagnostics of the contract against the Pi type packages below `types`, a folder that holds
 * `pi-coding-agent/package`, `pi-ai/package` and `pi-agent-core/package`: empty when Pi's types fit the adapter.
 */
export async function piContract(types: string): Promise<readonly string[]> {
	const work = await mkdtemp(join(tmpdir(), "limen-pi-contract-"));
	try {
		await writeFile(
			join(work, "contract.mts"),
			CONTRACT.replace('"ADAPTER"', () => JSON.stringify(ADAPTER)),
		);
		await writeFile(join(work, "tsconfig.json"), `${JSON.stringify(await contractConfig(types), null, "\t")}\n`);
		return compiled(join(work, "tsconfig.json"));
	} finally {
		await rm(work, { recursive: true, force: true });
	}
}
