// The file Pi gets for the communication hook (R-194, A-107). Pi runs each extension through a jiti of its own with no
// module cache, so jiti transpiles only this file, and Node's own require loads the hook and its graph of src/ by type
// stripping, once per process for every hook. It needs no cache on disk, so jiti's and Node's stay off in a
// coordinator, whose temporary folder every process of the account shares (E-4).
import { createRequire } from "node:module";

/** Node's own require, named apart from the `require` that jiti's CommonJS form of this file calls for its import. */
const nativeRequire = createRequire(import.meta.url);

export default nativeRequire("../communication.ts").default;
