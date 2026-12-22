// The one module of the seat's price file, `~/.limen/prices.json` (T-25 (1), R-129, D-178 (5)): its path, its format,
// its writer, its reader, and the cost of a session's entries at its rates. Limen keeps no price of its own: the
// communication hook copies the rates of Pi's catalog for Anthropic's models into the file at each session start,
// through the extension API (src/runtime/pi-api.ts), and `limen show` and `limen stats`, which run outside Pi and load
// no Pi package, read it. The bridge writes every answer's cost as 0 and gives no split of its cache writes between
// 5 minutes and 1 hour, so a cost here is the API-equivalent one, each cache write priced as a 1 h one (R-129
// Decision 2). A price the file does not give is unknown, with its reason, never a cost of 0 (T-01, z. 10).
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { atomicWriteSync } from "../atomic-write.ts";
import { arrayOf, at, isoTime, numberIn, object, oneOf, optional, parseJson, shownField } from "../boundary.ts";
import { environmentError, LimenError } from "../outcome.ts";
import type { PiModel } from "../runtime/pi-api.ts";
import { hasCode } from "../system-error.ts";
import { seatDir } from "./seat.ts";

export const PRICES_FILE = "prices.json";

/** A model's rates in dollars per million tokens, as Pi's catalog gives them (pi-ai `ModelCostRates`). */
export type Rates = {
	readonly input: number;
	readonly output: number;
	readonly cacheRead: number;
	readonly cacheWrite: number;
};
/** Rates that replace the base ones for a call of more than `inputTokensAbove` input tokens (pi-ai `ModelCostTier`). */
export type Tier = Rates & { readonly inputTokensAbove: number };
/** A model's base rates and its tiers, when it has any (pi-ai `ModelCost`). */
export type ModelRates = Rates & { readonly tiers?: readonly Tier[] };
/** `prices.json`, version 1: when the rates were read from Pi's catalog, and each model's rates by its id. */
export type ModelPrices = {
	readonly version: 1;
	readonly readAt: string;
	readonly models: Readonly<Record<string, ModelRates>>;
};

/** The price file in the seat folder `folder`, the agents' `~/.limen` by default. */
export const pricesFile = (folder: string = seatDir()): string => join(folder, PRICES_FILE);

/**
 * Writes `prices` to `path` in one atomic write (A-022), making its folder first when the seat has none yet. It is
 * synchronous, since the hook that calls it runs inside Pi's session start.
 */
export function writePrices(path: string, prices: ModelPrices): void {
	mkdirSync(dirname(path), { recursive: true });
	atomicWriteSync(path, `${JSON.stringify(prices, null, "\t")}\n`);
}

/**
 * The prices at `path`: undefined when no file is there (ENOENT), the one expected absence (T-01); the typed BAD_DATA
 * when its text is not version 1 of the format (T-27 (2)); PRICES_UNREADABLE, the environment's, for any other failure
 * to read it. A reader names either error as the reason of each cost it leaves unknown.
 */
export function readPrices(path: string = pricesFile()): ModelPrices | LimenError | undefined {
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		const reason = error instanceof Error ? error.message : String(error);
		return environmentError("PRICES_UNREADABLE", `cannot read ${path}: ${reason}`);
	}
	return parseJson(path, text, pricesOf);
}

/**
 * Writes `models`, read from Pi's catalog at `now`, to the price file at `path` when its models or rates differ from
 * those the file holds, or the file holds none that read; true when it wrote. A file whose rates are the same is left
 * as it is, its time of the read included, so a session start that finds nothing new writes nothing.
 */
export function updatePrices(path: string, models: Readonly<Record<string, ModelRates>>, now: Date): boolean {
	const held = readPrices(path);
	if (held !== undefined && !(held instanceof LimenError) && isDeepStrictEqual(held.models, models)) {
		return false;
	}
	writePrices(path, { version: 1, readAt: now.toISOString(), models });
	return true;
}

/**
 * The rates of `models`, models of Pi's catalog as the adapter declares them (T-32 (1)), by id, sorted, each with its
 * four rates and its tiers when it has some, and nothing else its cost holds; the first model of an id that comes
 * twice. The file then holds exactly what a cost reads.
 */
export function catalogRates(models: Iterable<Pick<PiModel, "id" | "cost">>): Readonly<Record<string, ModelRates>> {
	const rates = new Map<string, ModelRates>();
	for (const { id, cost } of models) {
		if (!rates.has(id)) {
			rates.set(id, { ...ratesOf(cost), ...(cost.tiers === undefined ? {} : { tiers: cost.tiers.map(tierOf) }) });
		}
	}
	return Object.fromEntries([...rates].sort(([a], [b]) => (a < b ? -1 : Number(a > b))));
}

function ratesOf({ input, output, cacheRead, cacheWrite }: Rates): Rates {
	return { input, output, cacheRead, cacheWrite };
}
function tierOf(tier: Tier): Tier {
	return { inputTokensAbove: tier.inputTokensAbove, ...ratesOf(tier) };
}

/** The tokens of one call by class, as a session entry's usage holds them. */
export type CallTokens = {
	readonly input: number;
	readonly output: number;
	readonly cacheRead: number;
	readonly cacheWrite: number;
};
/** Tokens per million, the unit of a rate. */
const MILLION = 1_000_000;

/**
 * The cost in dollars of one call of `tokens` at `rates`, by pi-ai 1.11.0's rule (`calculateCost`,
 * `dist/models.js:711-735`): the tier with the highest threshold below the call's input tokens (input, cache read and
 * cache write) replaces the base rates, and the four parts add up; its rate of image output is an image model's alone,
 * which no route runs. Every cache write is priced as a 1 h one, at twice the input rate, since the
 * bridge gives no split between 5 minutes and 1 hour, and the seat's Claude Code writes 1 h ones (E-2, R-129
 * Decision 2).
 */
export function costOf(tokens: CallTokens, rates: ModelRates): number {
	const inputTokens = tokens.input + tokens.cacheRead + tokens.cacheWrite;
	let applied: Rates = rates;
	let threshold = -1;
	for (const tier of rates.tiers ?? []) {
		if (inputTokens > tier.inputTokensAbove && tier.inputTokensAbove > threshold) {
			applied = tier;
			threshold = tier.inputTokensAbove;
		}
	}
	return (
		(applied.input / MILLION) * tokens.input +
		(applied.output / MILLION) * tokens.output +
		(applied.cacheRead / MILLION) * tokens.cacheRead +
		(applied.input * 2 * tokens.cacheWrite) / MILLION
	);
}

/** The price file as a reader took it: its path, and its prices, the error of its read, or undefined for no file. */
export type PriceList = { readonly path: string; readonly prices: ModelPrices | LimenError | undefined };

/** The price file at `path` as one read for a whole report. */
export function readPriceList(path: string = pricesFile()): PriceList {
	return { path, prices: readPrices(path) };
}

/**
 * What entries cost: the dollars of those with a price, and for the others, each reason with its number of entries.
 * A cost with an unpriced entry is unknown as a whole (z. 10).
 */
export type Cost = { readonly dollars: number; readonly unpriced: ReadonlyMap<string, number> };
/** An entry a cost reads: the model that served it, and its tokens when it carries a usage. */
export type PricedEntry = { readonly model: string | undefined; readonly usage: CallTokens | undefined };

/**
 * The cost of each of `entries` that carries a usage, one call each, so a tier applies to the call that crossed it
 * (R-129 Decision 3), at the rates `list` gives for its model, the model's id without its provider; an entry with no
 * usage costs nothing. An entry whose price `list` cannot give is counted with its reason.
 */
export function costOfEntries(entries: Iterable<PricedEntry>, list: PriceList): Cost {
	let dollars = 0;
	const unpriced = new Map<string, number>();
	for (const { model, usage } of entries) {
		if (usage === undefined) {
			continue;
		}
		const rates = ratesFor(model, list);
		if (typeof rates === "string") {
			unpriced.set(rates, (unpriced.get(rates) ?? 0) + 1);
		} else {
			dollars += costOf(usage, rates);
		}
	}
	return { dollars, unpriced };
}

/**
 * The rates `list` gives for `model`, or why it gives none. The model comes from a session file, which a job can
 * write, so a reason names it escaped (`shownField`): one with a newline cannot add a line to what the coordinator
 * reads (z. 16, R-129 Decision 5).
 */
function ratesFor(model: string | undefined, { path, prices }: PriceList): ModelRates | string {
	if (prices === undefined) {
		return `no file ${path}`;
	}
	if (prices instanceof LimenError) {
		return prices.message;
	}
	if (model === undefined) {
		return "the session named no model";
	}
	const rates = Object.hasOwn(prices.models, model) ? prices.models[model] : undefined;
	return rates ?? `no rates for ${shownField(model)} in ${path}`;
}

/** The sum of `costs`: their dollars, and the entries each reason leaves unpriced. */
export function sumCosts(costs: Iterable<Cost>): Cost {
	let dollars = 0;
	const unpriced = new Map<string, number>();
	for (const cost of costs) {
		dollars += cost.dollars;
		for (const [reason, count] of cost.unpriced) {
			unpriced.set(reason, (unpriced.get(reason) ?? 0) + count);
		}
	}
	return { dollars, unpriced };
}

/** A cost as `$1,234.56`, rounded half up to the cent, or `unknown` when an entry has no price. */
export function costText(cost: Cost): string {
	if (cost.unpriced.size > 0) {
		return "unknown";
	}
	const cents = Math.round(cost.dollars * 100);
	return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Each reason of a cost's unpriced entries, as `2 entries: <reason>`, in the order the entries came. */
export function unpricedText(cost: Cost): string[] {
	return [...cost.unpriced].map(([reason, count]) => `${count} ${count === 1 ? "entry" : "entries"}: ${reason}`);
}

// The validators of the format (src/boundary.ts). They are functions, not values built when the module loads, so that
// the order in which src/boundary.ts and this module load does not matter.

function pricesOf(value: unknown, field: string): ModelPrices {
	const fields = object(["version", "readAt", "models"])(value, field);
	const models = object()(fields.get("models"), at(field, "models"));
	return {
		version: oneOf([1])(fields.get("version"), at(field, "version")),
		readAt: isoTime(fields.get("readAt"), at(field, "readAt")),
		models: Object.fromEntries(
			[...models].map(([id, rates]) => [id, modelRatesOf(rates, at(at(field, "models"), id))]),
		),
	};
}

const RATES = ["input", "output", "cacheRead", "cacheWrite"] as const;

/** A rate: dollars per million tokens, a number of at least 0. */
function rate(fields: ReadonlyMap<string, unknown>, key: string, field: string): number {
	return numberIn({ min: 0 })(fields.get(key), at(field, key));
}

function modelRatesOf(value: unknown, field: string): ModelRates {
	const fields = object([...RATES, "tiers"])(value, field);
	const tiers = optional(arrayOf(tierRatesOf))(fields.get("tiers"), at(field, "tiers"));
	return {
		input: rate(fields, "input", field),
		output: rate(fields, "output", field),
		cacheRead: rate(fields, "cacheRead", field),
		cacheWrite: rate(fields, "cacheWrite", field),
		...(tiers === undefined ? {} : { tiers }),
	};
}

function tierRatesOf(value: unknown, field: string): Tier {
	const fields = object(["inputTokensAbove", ...RATES])(value, field);
	return {
		inputTokensAbove: rate(fields, "inputTokensAbove", field),
		input: rate(fields, "input", field),
		output: rate(fields, "output", field),
		cacheRead: rate(fields, "cacheRead", field),
		cacheWrite: rate(fields, "cacheWrite", field),
	};
}
