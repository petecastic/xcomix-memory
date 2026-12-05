// Injected-wallet connect only. The page never sees, asks for, or stores a private key or seed phrase.
// Signing happens inside the player's own wallet. No product name is shown on play-screen buttons.
// Same shape as the Coin Jar wallet helper.

import { encode as b58encode } from "bs58";

let address = null;
let provider = null;

export function currentAddress() {
  return address;
}

export function getProvider() {
  if (typeof window === "undefined") return null;
  return window.solana || window.phantom?.solana || window.solflare || null;
}

export async function connect() {
  const p = getProvider();
  if (!p) {
    const err = new Error("NO_PROVIDER");
    err.code = "NO_PROVIDER";
    throw err;
  }
  const res = await p.connect();
  const key = res?.publicKey?.toString?.() || res?.publicKey?.toBase58?.() || null;
  if (!key) {
    const err = new Error("NO_ADDRESS");
    err.code = "NO_ADDRESS";
    throw err;
  }
  address = key;
  provider = p;
  return address;
}

export async function disconnect() {
  try { await provider?.disconnect?.(); } catch {}
  address = null;
  provider = null;
}

function asSig(out) {
  const sig = out && typeof out === "object" && "signature" in out ? out.signature : out;
  if (typeof sig === "string" && sig.length > 20) return sig;
  if (sig instanceof Uint8Array) return b58encode(sig);
  return null;
}

function cancelled(e) {
  return e?.code === 4001 || /reject|cancel|denied|user rejected/i.test(String(e?.message || e));
}

export async function signAndSend(tx, { sendRaw } = {}) {
  if (!address) {
    const err = new Error("NOT_CONNECTED");
    err.code = "NOT_CONNECTED";
    throw err;
  }
  const p = provider || getProvider();
  if (!p) {
    const err = new Error("NO_PROVIDER");
    err.code = "NO_PROVIDER";
    throw err;
  }
  // One prompt per feed. If the wallet can sign and send, that is the only ask.
  // A failure there must not open a second signTransaction prompt.
  if (typeof p.signAndSendTransaction === "function") {
    try {
      const out = await p.signAndSendTransaction(tx);
      const sig = asSig(out);
      if (!sig) throw new Error("NO_SIG");
      return sig;
    } catch (e) {
      if (cancelled(e)) {
        const err = new Error("CANCELLED");
        err.code = "CANCELLED";
        throw err;
      }
      throw e;
    }
  }
  let signed;
  try {
    signed = await p.signTransaction(tx);
  } catch (e) {
    if (cancelled(e)) {
      const err = new Error("CANCELLED");
      err.code = "CANCELLED";
      throw err;
    }
    throw e;
  }
  if (!sendRaw) {
    const err = new Error("NO_SEND");
    err.code = "NO_SEND";
    throw err;
  }
  const sig = await sendRaw(signed);
  return asSig(sig) || String(sig);
}
