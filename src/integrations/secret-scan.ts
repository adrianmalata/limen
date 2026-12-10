// The forms of the credentials the seat holds or a job could print, which no text Limen posts outside the seat may
// carry (A-026), nor a research question sent to the research account (G2 B2c, D-251 (11)): one list, so the GitHub
// module's outbound scan and the research scanner (src/research/scanner.ts) scan for the same forms (T-25 (1)). A match
// anywhere in a text is a hit, and the scan names the form it found, never the text that matched, so its answer can be
// shown where the secret cannot. The research scanner's rule for a word of a random key's form is its own.

/** A form of a credential the scan looks for: its name, as a hit reports it, and its pattern. */
type SecretForm = { readonly name: string; readonly pattern: RegExp };

/**
 * The forms, each loose enough to find a credential that a cut left short: GitHub's tokens of every prefix and its
 * fine-grained ones, Anthropic's keys and Claude's tokens, the first line of a PEM private key, AWS's access key ids,
 * a path into a home folder, which names an account of the seat, and the OAuth forms of R-200 Decision 4: a JSON Web
 * Token, three dot-separated parts of which the first opens a JSON object, Google's access and refresh tokens, Slack's
 * tokens, and a bearer value, a token of 16 characters or more with a digit after the word, so prose about bearer
 * authentication is no hit.
 */
const SECRET_FORMS: readonly SecretForm[] = [
	{ name: "a GitHub token", pattern: /gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/ },
	{ name: "an Anthropic key or Claude token", pattern: /sk-ant-[A-Za-z0-9_-]{8,}/ },
	{ name: "a PEM private key block", pattern: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/ },
	{ name: "an AWS access key id", pattern: /(?:AKIA|ASIA|ABIA|ACCA|A3T[A-Z0-9])[A-Z0-9]{16}/ },
	{ name: "a home path", pattern: /\/home\/[^/\s]+\/|\/root\// },
	{ name: "a JSON Web Token", pattern: /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/ },
	{ name: "a Google OAuth token", pattern: /ya29\.[A-Za-z0-9_-]{10,}|1\/\/0[A-Za-z0-9_-]{10,}/ },
	{ name: "a Slack token", pattern: /xox[a-z]-[A-Za-z0-9-]{10,}/ },
	{ name: "a bearer value", pattern: /[Bb]earer\s+(?=[A-Za-z0-9._~+/-]*[0-9])[A-Za-z0-9._~+/-]{16,}/ },
];

/** The name of the first form of a credential that `text` holds anywhere, or undefined when it holds none. */
export function secretIn(text: string): string | undefined {
	return SECRET_FORMS.find(({ pattern }) => pattern.test(text))?.name;
}
