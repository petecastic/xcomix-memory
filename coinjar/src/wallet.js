// Injected-wallet connect only. The page never sees, asks for, or stores a private key or seed phrase.
// Signing happens inside the player's own wallet. No product name is shown on play-screen buttons.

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

function asPublicKey(tx) {
  // already a Transaction or VersionedTransaction
  return tx;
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
  try {
    if (typeof p.signAndSendTransaction === "function") {
      const out = await p.signAndSendTransaction(tx);
      const sig = out?.signature || out;
      if (!sig) throw new Error("NO_SIG");
      return String(sig);
    }
  } catch (e) {
    if (e?.code === 4001 || /reject|cancel|denied|user rejected/i.test(String(e?.message || e))) {
      const err = new Error("CANCELLED");
      err.code = "CANCELLED";
      throw err;
    }
    // fall through to sign + send
    if (!sendRaw) throw e;
  }
  let signed;
  try {
    signed = await p.signTransaction(tx);
  } catch (e) {
    if (e?.code === 4001 || /reject|cancel|denied|user rejected/i.test(String(e?.message || e))) {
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
  return sendRaw(signed);
}

export { asPublicKey };
