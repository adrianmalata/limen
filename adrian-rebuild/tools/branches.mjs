/* PL: Jedyna definicja gałęzi, na których powstają commity tego procesu (D-282 (3), D-300): przebudowa szła na
   `adrian-rebuild` do R-273, a prace po niej idą na nowych gałęziach, od R-274 na `limen-a1.1.0`. Z tego modułu biorą
   gałąź changes-entries.mjs (commit i Rollback wpisu) i handover.mjs (bezpieczny punkt). Hook pre-push, jako skrypt sh,
   ma własną stałą. Stan: działa; sprawdzają go test-changes-entries.mjs i test-handover.mjs. */

/** The branches in their order, each with the number of the first ticket whose commit it holds. */
const BRANCHES = [
	{ from: 1, name: "adrian-rebuild" },
	{ from: 274, name: "limen-a1.1.0" },
];

/** The branch of the work now. */
export const WORK_BRANCH = BRANCHES[BRANCHES.length - 1].name;

/** The branch that holds the commit of the ticket `id`, `R-NNN`. */
export function branchOf(id) {
	const number = Number(id.slice("R-".length));
	return BRANCHES.findLast(({ from }) => number >= from).name;
}
