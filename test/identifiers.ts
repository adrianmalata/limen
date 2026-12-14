// The one rule that resolves a rebuild identifier in its index file (T-30 (2)), which every scan of identifiers reads.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** The index files of the rebuild where an identifier resolves (T-30 (2)): its audit, its taste and its plan. */
export type Indexes = { readonly audit: string; readonly taste: string; readonly plan: string };

/** The index files of the repository at `repo`, from its rebuild folder. */
export async function readIndexes(repo: string): Promise<Indexes> {
	const index = (name: string) => readFile(join(repo, "adrian-rebuild", name), "utf8");
	const [audit, taste, plan] = await Promise.all([index("audit.md"), index("taste.md"), index("plan.md")]);
	return { audit, taste, plan };
}

/** A kind of identifier: its form as a regular expression's source, and whether an identifier of that form resolves. */
type Kind = { readonly form: string; readonly resolves: (indexes: Indexes, id: string) => boolean };

/**
 * Every kind of identifier, by the prefix it is written with: a finding of audit.md by its heading (A-NNN) and a gate 2
 * feature by its row there (G1.N), a rule of taste.md by its heading (T-NN) and an author's practice item of its Part A
 * (AU-NNN), a decision of plan.md by its dated entry (D-NNN) and a ticket by its row in the plan's table (R-NNN).
 */
const KINDS = {
	A: { form: String.raw`A-\d{3}`, resolves: (indexes, id) => indexes.audit.includes(`\n### ${id} `) },
	G1: { form: String.raw`G1\.\d+`, resolves: (indexes, id) => indexes.audit.includes(`\n| ${id} |`) },
	T: { form: String.raw`T-\d{2}`, resolves: (indexes, id) => indexes.taste.includes(`\n### ${id} `) },
	AU: { form: String.raw`AU-\d{3}`, resolves: (indexes, id) => indexes.taste.includes(`- **${id} `) },
	D: {
		form: String.raw`D-\d{3}`,
		resolves: (indexes, id) => new RegExp(`^- \\d{4}-\\d{2}-\\d{2} ${id} `, "m").test(indexes.plan),
	},
	R: { form: String.raw`R-\d{3}`, resolves: (indexes, id) => indexes.plan.includes(`\n| ${id} |`) },
} satisfies Record<string, Kind>;

/** The prefix of a kind of identifier, by which a scan names the kinds it counts. */
export type KindName = keyof typeof KINDS;

/** A global pattern of every identifier of `kinds` as a whole word, for a scan that counts only those kinds. */
export function identifierPattern(kinds: readonly KindName[]): RegExp {
	return new RegExp(String.raw`\b(?:${kinds.map((kind) => KINDS[kind].form).join("|")})\b`, "g");
}

/** Whether `id` is an identifier of one of `kinds` and resolves in its index of `indexes`. */
export function resolves(indexes: Indexes, id: string, kinds: readonly KindName[]): boolean {
	return kinds.some((kind) => new RegExp(`^${KINDS[kind].form}$`).test(id) && KINDS[kind].resolves(indexes, id));
}
