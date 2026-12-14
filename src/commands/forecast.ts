import { projectForecast } from "../job/forecasting.ts";
import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen forecast`: how long the tickets it names take, or with `--milestone` the planned and active tickets of that
 * milestone, or with neither the project's, computed from this project's lands (D-204 (2), R-146).
 */
export async function forecastCommand(values: Parsed, cwd: string): Promise<Success> {
	const text = await projectForecast(cwd, { tickets: values.list("tickets"), milestone: values.get("milestone") });
	return { next: null, text };
}
