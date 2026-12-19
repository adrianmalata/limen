// The relative links of Markdown files and the anchors they name, read as GitHub resolves them, for the link check of
// docs/ and the root docs (D-282 (4) item 9): the parts of R-081 move text between the files, so a link that names a
// moved section fails.
import { readFileSync } from "node:fs";
import { join, posix, relative } from "node:path";
import { headingAnchors } from "../src/spec/ticket-rules.ts";
import { knownFiles } from "./known-files.ts";

/** What the check reads of a tree: whether a path from its root names a file or a folder, and a file's text. */
export type Tree = { readonly exists: (path: string) => boolean; readonly text: (path: string) => string };

/** A target that names a resource by its scheme, such as `https:` or `mailto:`, which the check does not follow. */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
/** The parentheses of an inline link or image: its target, the first word inside them, and an optional title after it. */
const TARGET = String.raw`\(\s*<?([^\s()<>]+)>?(?:\s+"[^"]*")?\s*\)`;
/** An inline image: its text and its target. */
const IMAGE = new RegExp(String.raw`!\[[^\]]*\]${TARGET}`, "g");
/**
 * An inline link that is no image, whose text may hold an image, as a linked badge's does: its target, the outer one,
 * which `IMAGE` does not read (R-081 Decision 3).
 */
const LINK = new RegExp(String.raw`(?<!!)\[(?:[^[\]]|!\[[^\]]*\]\([^()]*\))*\]${TARGET}`, "g");
/** A fence line of a code block, three backticks or tildes or more. */
const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
/** An inline code span, whose text is code and no link. */
const CODE_SPAN = /(`+)[^`]*?\1/g;

/** The tree of the files git knows in the repository at `repo`, tracked and untracked but not ignored. */
export async function knownTree(repo: string): Promise<Tree> {
	const files = new Set((await knownFiles(repo)).map((path) => relative(repo, path)));
	return {
		exists: (path) => files.has(path) || [...files].some((file) => file.startsWith(`${path}/`)),
		text: (path) => readFileSync(join(repo, path), "utf8"),
	};
}

/** Each link target of the Markdown `text` with its line number from 1, outside fenced code and inline code. */
export function linkTargets(text: string): { readonly line: number; readonly target: string }[] {
	const found: { line: number; target: string }[] = [];
	let fence: string | undefined;
	text.split("\n").forEach((line, index) => {
		const mark = FENCE.exec(line)?.[1];
		if (fence !== undefined) {
			// A fence closes on a line of its own character alone, at least as long as the one that opened it.
			if (mark?.startsWith(fence) && line.trim() === mark) {
				fence = undefined;
			}
			return;
		}
		if (mark !== undefined) {
			fence = mark;
			return;
		}
		const prose = line.replace(CODE_SPAN, "");
		const matches = [...prose.matchAll(LINK), ...prose.matchAll(IMAGE)].sort((one, other) => one.index - other.index);
		for (const [, target = ""] of matches) {
			found.push({ line: index + 1, target });
		}
	});
	return found;
}

/**
 * Why the relative link `target` of the Markdown file `file`, a path from the root of `tree`, does not resolve, or
 * undefined when it does or names a resource by its scheme. Its path, from the file's folder, must name a file or a
 * folder of the tree, and its anchor a heading of the Markdown file it names, as GitHub writes a heading's anchor
 * (`headingAnchors`); an anchor alone names a heading of the file itself.
 */
export function brokenWhy(tree: Tree, file: string, target: string): string | undefined {
	if (SCHEME.test(target)) {
		return undefined;
	}
	const hash = target.indexOf("#");
	const path = hash === -1 ? target : target.slice(0, hash);
	const anchor = hash === -1 ? undefined : target.slice(hash + 1);
	const joined = path === "" ? file : posix.normalize(posix.join(posix.dirname(file), decodeURIComponent(path)));
	const named = joined.endsWith("/") ? joined.slice(0, -1) : joined;
	if (named === ".." || named.startsWith("../") || posix.isAbsolute(named)) {
		return `${named} is outside the repository`;
	}
	if (!tree.exists(named)) {
		return `${named} does not exist`;
	}
	if (anchor === undefined) {
		return undefined;
	}
	if (!named.endsWith(".md")) {
		return `${named} is no Markdown file, so it has no heading for #${anchor}`;
	}
	return headingAnchors(tree.text(named)).includes(anchor) ? undefined : `#${anchor} is no heading of ${named}`;
}

/** Each link of the Markdown files `files` of `tree` that does not resolve, as `<file>:<line>: <target>: <why>`. */
export function brokenLinks(tree: Tree, files: readonly string[]): string[] {
	return files.flatMap((file) =>
		linkTargets(tree.text(file)).flatMap(({ line, target }) => {
			const why = brokenWhy(tree, file, target);
			return why === undefined ? [] : [`${file}:${line}: ${target}: ${why}`];
		}),
	);
}
