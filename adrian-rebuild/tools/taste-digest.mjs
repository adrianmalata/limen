/* PL: Generator skrótu części B taste.md dla rebuild-implementer (D-220 (3)): każda reguła T-NN z tytułem i każdym
   polem poza `Why` i `Source`, czyli z `Rule`, jej datowanymi uzupełnieniami i kształtami oraz `Check`. Polecenie
   `--out <plik>` zapisuje skrót atomowo; check.mjs porównuje `adrian-rebuild/taste-digest.md` z wynikiem `digest()`
   i kończy się błędem, gdy się różnią. Stan: działa; test w tools/test-taste-digest.mjs. */
// Usage: node adrian-rebuild/tools/taste-digest.mjs --out adrian-rebuild/taste-digest.md
// Exit 0 written, 2 usage, 4 a read or write failure.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { takeOut, writeAtomic } from "./atomic-write.mjs";
import { section } from "./ticket-rules.mjs";

export const DIGEST = "adrian-rebuild/taste-digest.md";
const USAGE = "usage: node adrian-rebuild/tools/taste-digest.mjs --out <file>";
// The fields a rule states its reason and origin in; every other field binds, dated additions among them.
const DROPPED = /^- (Why|Source):/;
const HEAD = `<!-- PL: Skrót części B taste.md dla rebuild-implementer (D-220 (3)): reguły T-NN z tytułem i każdym polem
poza \`Why\` i \`Source\`. Plik jest generowany przez \`node adrian-rebuild/tools/taste-digest.mjs --out ${DIGEST}\`,
a check.mjs kończy się błędem, gdy różni się od taste.md. Stan: generowany; nie edytuje się go ręcznie. -->

# Taste digest

Generated from \`adrian-rebuild/taste.md\` → \`## Part B: Adrian's taste\` by \`node
adrian-rebuild/tools/taste-digest.mjs --out ${DIGEST}\`; \`check.mjs\` fails when it differs. Each rule T-NN without its
\`Why\` and \`Source\` (D-220 (3)); \`taste.md\` holds them, and the reviewer reads it whole.
`;

/** The digest of `tasteText`: every rule of Part B with every line but those of its `Why` and `Source` fields. */
export function digest(tasteText) {
	const rules = section(tasteText, "Part B: Adrian's taste")
		.split(/^### /m)
		.filter((block) => /^T-\d{2}\b/.test(block))
		.map((block) => {
			let dropping = false;
			const kept = block
				.trimEnd()
				.split("\n")
				.filter((line) => {
					// A field runs on over its indented lines; any other line ends it.
					if (DROPPED.test(line)) {
						dropping = true;
					} else if (!/^\s+\S/.test(line)) {
						dropping = false;
					}
					return !dropping;
				});
			return `### ${kept.join("\n")}`;
		});
	return `${HEAD}\n${rules.join("\n\n")}\n`;
}

if (import.meta.main) {
	let out;
	try {
		const { file, rest } = takeOut(process.argv.slice(2));
		out = rest.length === 0 ? file : undefined;
	} catch {
		out = undefined;
	}
	if (out === undefined) {
		console.error(`taste-digest: ${USAGE}`);
		process.exitCode = 2;
	} else {
		try {
			writeAtomic(out, digest(readFileSync(resolve(import.meta.dirname, "../taste.md"), "utf8")));
			console.log(`taste-digest: wrote ${out}`);
		} catch (error) {
			console.error(`taste-digest: ${error.message}`);
			process.exitCode = 4;
		}
	}
}
