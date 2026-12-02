// The forms of the credentials the seat holds or a job could print, which no text Limen posts outside the seat may
// carry (A-026): one list, so every caller scans for the same forms (T-25 (1)). A match anywhere in a text is a hit,
// and the scan names the form it found, never the text that matched, so its answer can be shown where the secret
// cannot. The research queue's scanner of B2c is another thing and comes with that module (R-058 Decision 1).

/** A form of a credential the scan looks for: its name, as a hit reports it, and its pattern. */
type SecretForm = { readonly name: string; readonly pattern: RegExp };

/**
 * The forms, each loose enough to find a credential that a cut left short: GitHub's tokens of every prefix and its
 * fine-grained ones, Anthropic's keys and Claude's tokens, the first line of a PEM private key, AWS's access key ids,
 * and a path into a home folder, which names an account of the seat.
 */
const SECRET_FORMS: readonly SecretForm[] = [
	{ name: "a GitHub token", pattern: /gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/ },
	{ name: "an Anthropic key or Claude token", pattern: /sk-ant-[A-Za-z0-9_-]{8,}/ },
	{ name: "a PEM private key block", pattern: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/ },
	{ name: "an AWS access key id", pattern: /(?:AKIA|ASIA|ABIA|ACCA|A3T[A-Z0-9])[A-Z0-9]{16}/ },
	{ name: "a home path", pattern: /\/home\/[^/\s]+\/|\/root\// },
];

/** The name of the first form of a credential that `text` holds anywhere, or undefined when it holds none. */
export function secretIn(text: string): string | undefined {
	return SECRET_FORMS.find(({ pattern }) => pattern.test(text))?.name;
}
