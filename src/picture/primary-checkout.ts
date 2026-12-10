// The primary checkout of a repository as the Picture module reads it (R-080 Decision 7 (5)): `picture serve` serves the
// jobs of that checkout and `picture build` reads its open requests, so a job worktree reads the same project as the
// checkout it came from. One lookup serves both (T-25 (1)).
import { dirname } from "node:path";
import { gitCommonDir, repoRoot } from "../project/git.ts";

/**
 * The primary checkout of the repository at `folder`: the folder of the Git folder its checkouts share. `repoRoot` gives
 * its own error outside a repository; inside one, Git always names the shared folder.
 */
export function primaryCheckoutOf(folder: string): string {
	const common = gitCommonDir(repoRoot(folder));
	if (common === undefined) {
		throw new Error(`git rev-parse --git-common-dir failed in ${folder}`);
	}
	return dirname(common);
}
