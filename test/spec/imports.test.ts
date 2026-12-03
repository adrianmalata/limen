// A-048: tickets and the board are core without Picture: no core file imports src/picture/, and the core reaches the
// Picture module's map check only through one import call, in the one file of src/spec/ that runs it when it is on.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { importsOf } from "../imports.ts";
import { knownFilesBelow } from "../known-files.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PICTURE = "src/picture/";
/** The files that may import the Picture module: its own, and its command. */
const PICTURE_SIDE = (path: string) => path.startsWith(PICTURE) || path === "src/commands/picture.ts";

/** Each import of a file of src/picture/ by a file of src/ or hook/, as `<file>: <form> <module>`. */
async function pictureImports(): Promise<{ readonly file: string; readonly form: string; readonly module: string }[]> {
	const found: { file: string; form: string; module: string }[] = [];
	for (const path of await knownFilesBelow(root, ["src", "hook"])) {
		const file = relative(root, path);
		if (!file.endsWith(".ts")) {
			continue;
		}
		for (const { form, module } of importsOf(file, await readFile(path, "utf8"))) {
			const target = module?.startsWith(".") ? relative(root, join(dirname(path), module)) : undefined;
			if (target?.startsWith(PICTURE)) {
				found.push({ file, form, module: target });
			}
		}
	}
	return found;
}

test("A-048: no file of src/ outside the Picture module and its command, and no file of hook/, imports src/picture/ statically", async () => {
	const statics = (await pictureImports()).filter(({ file, form }) => form !== "call" && !PICTURE_SIDE(file));
	assert.deepEqual(statics, []);
});

test("A-048: the one import call of a Picture file stands in src/spec/map-check.ts", async () => {
	const calls = (await pictureImports()).filter(({ form }) => form === "call");
	assert.deepEqual(calls, [{ file: "src/spec/map-check.ts", form: "call", module: "src/picture/ticket-map.ts" }]);
});
