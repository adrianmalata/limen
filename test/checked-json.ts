// A test's read of JSON through a validator of src/boundary.ts, so no type rests on what JSON.parse gives (T-27 (2)).
import { at, object, parseJson, string, type Validator } from "../src/boundary.ts";
import { LimenError } from "../src/outcome.ts";

/**
 * The JSON `text` of `file` as `validator` reads it: a module's validator for Limen's own type, or one a test builds of
 * the validators of src/boundary.ts for the fields it reads. A text that is no JSON, or that the validator refuses,
 * throws the typed error, which names the file, the field and the expectation, so the test fails on it.
 */
export function checkedJson<T>(file: string, text: string, validator: Validator<T>): T {
	const read = parseJson(file, text, validator);
	if (read instanceof LimenError) {
		throw read;
	}
	return read;
}

/**
 * An object whose every field holds a string, as its strings by name, such as a package's dependencies or a request's
 * headers; a field of another kind is refused by its name.
 */
export function stringsByName(value: unknown, field: string): Record<string, string> {
	return Object.fromEntries([...object()(value, field)].map(([name, item]) => [name, string(item, at(field, name))]));
}
