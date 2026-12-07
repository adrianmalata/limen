// The one rule of a change that touches only `spec/` (T-25 (2)), which Limen's criteria runner, land's conditions and a
// review's spawn read alike (R-157, R-071): such a change, as a survey's notes, needs no project gate (D-224 (3)), no
// review and no `met` on its Judgments (A-013 V2, D-224 (2)). The change is the branch's own, from the merge base of its
// tip and `main` to the tip, what land merges, never the commits since a record's base, which for a continuation are
// only its own and would let it land its parent's code unreviewed (R-157 Decision (6), D-230). An empty change is no
// change of `spec/` alone, and neither is a tip with no merge base git gives, so the gate runs and the review is due,
// the side on which no change escapes either (R-157 Decisions (4) and (6)).
import { changedPaths, mergeBase } from "../project/git.ts";
import { GATE_ID } from "../spec/acceptance.ts";
import { resultFailed } from "./criteria-output.ts";
import type { CriteriaRun } from "./record.ts";

/** The folder whose changes alone need no gate and no review. */
const SPEC = "spec/";
/** The branch land merges a job's branch into, whose merge base with a tip starts the change the rule reads. */
const MAIN = "refs/heads/main";
/** Why the gate does not run for such a change, the words after `AC-gate not run: ` in a run's reason. */
export const ONLY_SPEC = "the change touches only spec/";
/**
 * The reason of a run whose one ID with no result is the gate this rule skipped, as the runner joins it; land takes a
 * run `not run` with exactly this reason as passed when its other results passed (D-243 (5)).
 */
export const ONLY_SPEC_RUN = `${GATE_ID} not run: ${ONLY_SPEC}`;

/** Whether the changed paths `paths` name at least one path and every one of them under `spec/`. */
export function onlySpec(paths: readonly string[]): boolean {
	return paths.length > 0 && paths.every((path) => path.startsWith(SPEC));
}

/** The first of the changed paths `paths` outside `spec/`, which a refusal names; undefined when there is none. */
export function outsideSpec(paths: readonly string[]): string | undefined {
	return paths.find((path) => !path.startsWith(SPEC));
}

/**
 * Whether the criteria run `run` counts as passed, for a land of its tip and for a review's start there alike (D-243
 * (5), R-071 review round 1 (2)): it passed, or it is `not run` only because this rule skipped the gate, its reason
 * exactly `ONLY_SPEC_RUN`, with no failed result. The runner's own outcome stays `not run` (D-224 (3)).
 */
export function countsAsPassed(run: CriteriaRun): boolean {
	if (run.outcome === "passed") {
		return true;
	}
	return run.outcome === "not run" && run.reason === ONLY_SPEC_RUN && !run.results.some(resultFailed);
}

/**
 * The change of the branch at the commit `tip` in `repository`: the paths `git diff --name-only <merge base> <tip>`
 * names, from the merge base of the tip and `main`; undefined when git gives no merge base, as in a repository with no
 * `main`, which has no change to read.
 */
export function branchChange(repository: string, tip: string): readonly string[] | undefined {
	const base = mergeBase(repository, tip, MAIN);
	return base === undefined ? undefined : changedPaths(repository, base, tip);
}

/** Whether the change of the branch at `tip` in `repository` (`branchChange`) touches only `spec/` (`onlySpec`). */
export function touchesOnlySpec(repository: string, tip: string): boolean {
	const change = branchChange(repository, tip);
	return change !== undefined && onlySpec(change);
}
