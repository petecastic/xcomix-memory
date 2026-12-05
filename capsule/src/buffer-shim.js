// Solana libraries expect Buffer and a tiny process in the browser.
import { Buffer } from "buffer";

if (typeof globalThis.Buffer === "undefined") globalThis.Buffer = Buffer;

const proc = globalThis.process ?? {
  env: {},
  browser: true,
  version: "",
  versions: {},
  nextTick(fn, ...args) {
    queueMicrotask(() => fn(...args));
  },
  cwd() {
    return "/";
  },
  stderr: { write() {} },
  stdout: { write() {} },
};
if (globalThis.process == null) globalThis.process = proc;

export { Buffer, proc as process };
