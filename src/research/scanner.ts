// The scanner of a research question (G2 B2c, D-251 (4), (11)): the first rule a question breaks, or none. A question
// sent to the research account must fit the registry's length, carry no credential, and name its sources. `limen
// research submit` runs it before a question is queued, so the coordinator learns of a refusal at once (R-200
// Decision 1); the second scan of every request of the spool by the research account's service, since a job of the
// agents' account can write there, is R-201's (D-251 (7)). A credential is a form of the one list of
// src/integrations/secret-scan.ts, or a word of a random key's form: a digit and a letter, the registry's length and
// its bits a character of Shannon entropy, once the question's URLs and its words of only hexadecimal digits, a
// commit's or a job's id, are taken out (R-200 Decision 9). Pure: it reads and writes nothing, and no refusal holds the
// question's text, only the form or the word's place (A-008), so a refusal can be shown where the secret cannot.
import { secretIn } from "../integrations/secret-scan.ts";
import { limitValue } from "../limit-registry.ts";
import { type Refusal, refused } from "../outcome.ts";
import { width } from "../word-cut.ts";
import { namedSources, withoutUrls } from "./sources.ts";

/** The most characters a question may have (T-10). */
const QUESTION_CHARACTERS = limitValue("research-question-characters");
/** The fewest characters of a word of a random key's form. */
const RANDOM_CHARACTERS = limitValue("research-random-characters");
/** The fewest bits a character of Shannon entropy of a word of a random key's form. */
const RANDOM_BITS = limitValue("research-random-bits");
/** The marks around a word that open or close a sentence, a bracket or a quote, which are no part of a key. */
const AROUND = /^["'`([{<]+|["'`)\]}>.,;:!?]+$/g;
/** A word of only hexadecimal digits, the form of a commit's or a job's id. */
const HEXADECIMAL = /^[0-9a-f]+$/i;

/**
 * The first refusal of `question`, or undefined when it passes, in this order: RESEARCH_TOO_LONG past the registry's
 * length, RESEARCH_SECRET for a credential's form or a word of a random key's form, RESEARCH_NO_SOURCE when it names no
 * source. Each is exit code 1 with a null `next`, since only a question written again passes.
 */
export function scanQuestion(question: string): Refusal | undefined {
	const characters = width(question);
	if (characters > QUESTION_CHARACTERS) {
		return refused(
			"RESEARCH_TOO_LONG",
			`the question has ${count(characters)} characters, more than the ${count(QUESTION_CHARACTERS)} a research question may have; shorten it and submit it again`,
		);
	}
	const form = secretIn(question);
	if (form !== undefined) {
		return refused(
			"RESEARCH_SECRET",
			`the question holds ${form}, which no question sent to the research account may carry; take it out and submit the question again`,
		);
	}
	const place = randomWord(question);
	if (place !== undefined) {
		return refused(
			"RESEARCH_SECRET",
			`word ${place} of the question has the form of a random key: a digit and a letter, ${RANDOM_CHARACTERS} characters or more and ${RANDOM_BITS} bits a character or more; take it out, or write it otherwise, and submit the question again`,
		);
	}
	if (namedSources(question).length === 0) {
		return refused(
			"RESEARCH_NO_SOURCE",
			"the question names no source; name each as a URL, https://<host>/<path>, or as a repository's URL at a revision, https://<host>/<repository>@<7 to 40 hexadecimal digits>",
		);
	}
	return undefined;
}

/**
 * The place, from 1, among the blank-separated words of `question` of the first word of a random key's form, or
 * undefined: without its URLs and the marks around it, a part that is not only hexadecimal digits, holds a digit and a
 * letter, has `RANDOM_CHARACTERS` or more and `RANDOM_BITS` or more of Shannon entropy a character.
 */
function randomWord(question: string): number | undefined {
	const words = question.split(/\s+/).filter((word) => word !== "");
	const found = words.findIndex((word) =>
		withoutUrls(word)
			.split(" ")
			.map((part) => part.replace(AROUND, ""))
			.some((part) => isRandomKey(part)),
	);
	return found < 0 ? undefined : found + 1;
}

/** Whether `part`, one word's text, has a random key's form by R-200 Decision 9. */
function isRandomKey(part: string): boolean {
	return (
		width(part) >= RANDOM_CHARACTERS &&
		!HEXADECIMAL.test(part) &&
		/[0-9]/.test(part) &&
		/\p{L}/u.test(part) &&
		entropyBits(part) >= RANDOM_BITS
	);
}

/** The Shannon entropy of `text` in bits a character: over its characters, each code point one, by how often each occurs. */
function entropyBits(text: string): number {
	const points = [...text];
	const counts = new Map<string, number>();
	for (const point of points) {
		counts.set(point, (counts.get(point) ?? 0) + 1);
	}
	let bits = 0;
	for (const occurrences of counts.values()) {
		const share = occurrences / points.length;
		bits -= share * Math.log2(share);
	}
	return bits;
}

/** A count as a message writes it, with a comma between thousands. */
function count(value: number): string {
	return value.toLocaleString("en-US");
}
