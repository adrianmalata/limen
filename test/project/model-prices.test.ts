// src/project/model-prices.ts: the seat's price file through a write and a read, a missing and an unreadable file, the
// write only when the catalog's rates changed, and `costOf` against values computed by pi-ai's rule (R-129).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	catalogRates,
	costOf,
	costOfEntries,
	costText,
	type ModelPrices,
	type ModelRates,
	pricesFile,
	readPriceList,
	readPrices,
	unpricedText,
	updatePrices,
	writePrices,
} from "../../src/project/model-prices.ts";

/** A seat folder in a new folder of the OS temporary folder, removed after the test; not made yet. */
async function seat(t: TestContext): Promise<string> {
	const parent = await mkdtemp(join(tmpdir(), "limen-model-prices-"));
	t.after(() => rm(parent, { recursive: true, force: true }));
	return join(parent, ".limen");
}

/** Rates whose every product below is exact in binary, with one tier above 200,000 input tokens of a call. */
const TIERED: ModelRates = {
	input: 4,
	output: 20,
	cacheRead: 0.5,
	cacheWrite: 5,
	tiers: [{ inputTokensAbove: 200_000, input: 8, output: 40, cacheRead: 1, cacheWrite: 10 }],
};
const PLAIN: ModelRates = { input: 2, output: 10, cacheRead: 0.25, cacheWrite: 2.5 };

const PRICES: ModelPrices = {
	version: 1,
	readAt: "2026-12-01T12:00:00.000Z",
	models: { "claude-opus-5-5": TIERED, "claude-sonnet-5-5": PLAIN },
};

/** Whether two amounts of dollars agree to a millionth of a cent, the precision of a sum of floating products. */
function near(actual: number, expected: number): boolean {
	return Math.abs(actual - expected) < 1e-8;
}

test("prices written to prices.json read back the same, tiers included, and the write made the seat folder", async (t) => {
	const folder = await seat(t);
	writePrices(pricesFile(folder), PRICES);
	assert.deepEqual([pricesFile(folder), readPrices(pricesFile(folder))], [join(folder, "prices.json"), PRICES]);
});

test("a missing prices.json reads as undefined, no prices and no error", async (t) => {
	assert.equal(readPrices(pricesFile(await seat(t))), undefined);
});

test("BAD_DATA: a prices.json of another version reads as the typed error that names the file and the field", async (t) => {
	const folder = await seat(t);
	await mkdir(folder);
	await writeFile(join(folder, "prices.json"), JSON.stringify({ ...PRICES, version: 2 }));
	const read = readPrices(pricesFile(folder));
	assert.ok(read instanceof LimenError);
	assert.deepEqual(
		[read.code, read.message],
		["BAD_DATA", `${join(folder, "prices.json")}: version: expected 1, got 2`],
	);
});

test("PRICES_UNREADABLE: a prices.json that cannot be read, such as a folder, reads as the environment's error", async (t) => {
	const folder = await seat(t);
	await mkdir(join(folder, "prices.json"), { recursive: true });
	const read = readPrices(pricesFile(folder));
	assert.ok(read instanceof LimenError);
	assert.deepEqual([read.code, read.class], ["PRICES_UNREADABLE", "environment"]);
});

test("updatePrices writes the rates when the file holds none, and leaves a file whose rates are the same untouched", async (t) => {
	const path = pricesFile(await seat(t));
	const first = updatePrices(path, PRICES.models, new Date(PRICES.readAt));
	const written = await stat(path);
	const again = updatePrices(path, { ...PRICES.models }, new Date("2026-12-02T08:00:00.000Z"));
	assert.deepEqual(
		[first, again, (await stat(path)).mtimeMs === written.mtimeMs, readPrices(path)],
		[true, false, true, PRICES],
	);
});

test("updatePrices writes the file again, with the time of the read, when one rate of the catalog changed", async (t) => {
	const path = pricesFile(await seat(t));
	updatePrices(path, PRICES.models, new Date(PRICES.readAt));
	const changed = { ...PRICES.models, "claude-sonnet-5-5": { ...PLAIN, output: 12 } };
	const rewritten = updatePrices(path, changed, new Date("2026-12-02T08:00:00.000Z"));
	assert.deepEqual(
		[rewritten, JSON.parse(await readFile(path, "utf8"))],
		[true, { version: 1, readAt: "2026-12-02T08:00:00.000Z", models: changed }],
	);
});

test("catalogRates keeps each model's four rates and its tiers by id, and drops what else its cost holds", () => {
	const models = [
		{ id: "claude-sonnet-5-5", cost: { ...PLAIN, extra: 1 } },
		{ id: "claude-opus-5-5", cost: { ...TIERED } },
		{ id: "claude-haiku-5-5", cost: { ...PLAIN, tiers: undefined } },
	];
	assert.deepEqual(catalogRates(models), {
		"claude-haiku-5-5": PLAIN,
		"claude-opus-5-5": TIERED,
		"claude-sonnet-5-5": PLAIN,
	});
});

// pi-ai 1.11.0's calculateCost (dist/models.js:711-735) at the base rates: input, output and cache read at theirs, and
// every cache write as a 1 h one at twice the input rate (Decision 2).
test("costOf prices a call below every tier at the base rates, each cache write at twice the input rate", () => {
	const tokens = { input: 1_000, output: 500, cacheRead: 100_000, cacheWrite: 10_000 };
	// 4 × 1,000 + 20 × 500 + 0.5 × 100,000 + 2 × 4 × 10,000, per million tokens.
	const cost = costOf(tokens, TIERED);
	assert.ok(near(cost, 0.004 + 0.01 + 0.05 + 0.08), String(cost));
});

test("costOf prices a call whose input, cache read and cache write cross a tier at that tier's rates", () => {
	const tokens = { input: 1_000, output: 500, cacheRead: 300_000, cacheWrite: 10_000 };
	// 311,000 input tokens of the call, above 200,000: 8 × 1,000 + 40 × 500 + 1 × 300,000 + 2 × 8 × 10,000.
	const cost = costOf(tokens, TIERED);
	assert.ok(near(cost, 0.008 + 0.02 + 0.3 + 0.16), String(cost));
});

test("costOf takes the tier with the highest threshold below the call's input tokens, and none at the threshold itself", () => {
	const rates: ModelRates = {
		...PLAIN,
		tiers: [
			{ inputTokensAbove: 500_000, input: 6, output: 30, cacheRead: 0.75, cacheWrite: 7.5 },
			{ inputTokensAbove: 200_000, input: 4, output: 20, cacheRead: 0.5, cacheWrite: 5 },
		],
	};
	const at = (input: number) => costOf({ input, output: 0, cacheRead: 0, cacheWrite: 0 }, rates);
	assert.ok(near(at(200_000), 0.4), "200,000 is not above the tier of 200,000: the base input rate of 2");
	assert.ok(near(at(300_000), 1.2), "300,000 takes the tier of 200,000: 4 per million");
	assert.ok(near(at(600_000), 3.6), "600,000 takes the tier of 500,000: 6 per million");
});

test("costOf prices a cache write at twice the input rate, not at the cache write rate of the catalog", () => {
	assert.ok(near(costOf({ input: 0, output: 0, cacheRead: 0, cacheWrite: 1_000_000 }, PLAIN), 4));
});

/** A price list read from a seat that holds `PRICES`. */
async function listed(t: TestContext) {
	const path = pricesFile(await seat(t));
	writePrices(path, PRICES);
	return { path, list: readPriceList(path) };
}

test("costOfEntries sums each entry with a usage at the rates of its model, and skips an entry with none", async (t) => {
	const { list } = await listed(t);
	const tokens = { input: 1_000, output: 500, cacheRead: 100_000, cacheWrite: 10_000 };
	const cost = costOfEntries(
		[
			{ model: "claude-opus-5-5", usage: tokens },
			{ model: "claude-sonnet-5-5", usage: tokens },
			{ model: undefined, usage: undefined },
		],
		list,
	);
	// The sonnet entry: 2 × 1,000 + 10 × 500 + 0.25 × 100,000 + 2 × 2 × 10,000, per million tokens.
	assert.ok(near(cost.dollars, 0.144 + 0.072), String(cost.dollars));
	assert.deepEqual([cost.unpriced, costText(cost)], [new Map(), "$0.22"]);
});

/** The tokens of an entry whose price a test of a reason leaves unknown. */
const ONE_EACH = { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 };

// T-01, z. 10: a price the file does not give is unknown, with its reason, never a cost of 0.
test("costOfEntries names the entries whose model has no rates in the file, and their cost is unknown", async (t) => {
	const { path, list } = await listed(t);
	const cost = costOfEntries(
		[
			{ model: "claude-opus-5-5", usage: ONE_EACH },
			{ model: "gpt-6-astra", usage: ONE_EACH },
			{ model: "gpt-6-astra", usage: ONE_EACH },
		],
		list,
	);
	assert.deepEqual(
		[costText(cost), unpricedText(cost)],
		["unknown", [`2 entries: no rates for gpt-6-astra in ${path}`]],
	);
});

test("costOfEntries names an entry whose session named no model before it, and its cost is unknown", async (t) => {
	const { list } = await listed(t);
	const cost = costOfEntries([{ model: undefined, usage: ONE_EACH }], list);
	assert.deepEqual([costText(cost), unpricedText(cost)], ["unknown", ["1 entry: the session named no model"]]);
});

test("costOfEntries names a missing price file as the reason of each entry's unknown cost", async (t) => {
	const folder = await seat(t);
	const cost = costOfEntries([{ model: "claude-opus-5-5", usage: ONE_EACH }], readPriceList(pricesFile(folder)));
	assert.deepEqual(unpricedText(cost), [`1 entry: no file ${pricesFile(folder)}`]);
});

test("costOfEntries names a damaged price file's error as the reason of each entry's unknown cost", async (t) => {
	const folder = await seat(t);
	await mkdir(folder);
	await writeFile(pricesFile(folder), "{ half");
	const cost = costOfEntries([{ model: "claude-opus-5-5", usage: ONE_EACH }], readPriceList(pricesFile(folder)));
	assert.deepEqual(unpricedText(cost), [`1 entry: ${pricesFile(folder)}: expected JSON, got "{ half"`]);
});

test("costText writes dollars to the cent, with a thousands separator, and a sum of no entry as $0.00", () => {
	const none = new Map<string, number>();
	assert.deepEqual(
		[
			costText({ dollars: 1_836.125, unpriced: none }),
			costText({ dollars: 0.004, unpriced: none }),
			costText({ dollars: 0, unpriced: none }),
		],
		["$1,836.13", "$0.00", "$0.00"],
	);
});
