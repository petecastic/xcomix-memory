// Phantom only. The page asks the extension to sign. Keys never leave the wallet.
// Injected Phantom (window.phantom.solana) does not need a Portal app id.
// Social / embedded Phantom needs an app id this static page does not have.

let address = null;
let provider = null;

export function currentAddress() {
  return address;
}

export function getProvider() {
  if (typeof window === "undefined") return null;
  const phantom = window.phantom?.solana;
  if (phantom?.isPhantom) return phantom;
  const injected = window.solana;
  if (injected?.isPhantom) return injected;
  return null;
}

export function hasProvider() {
  return Boolean(getProvider());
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
  try {
    await provider?.disconnect?.();
  } catch {
    /* the extension may already be closed */
  }
  address = null;
  provider = null;
}

export async function tryAutoConnect() {
  const p = getProvider();
  if (!p?.isConnected && !p?.publicKey) return null;
  try {
    if (p.publicKey) {
      address = p.publicKey.toString();
      provider = p;
      return address;
    }
    return await connect();
  } catch {
    return null;
  }
}

function mapReject(e) {
  const msg = String(e?.message || e || "");
  if (e?.code === 4001 || /reject|declin|denied|cancel/i.test(msg)) {
    const err = new Error("The wallet closed the prompt. Nothing was signed.");
    err.code = "CANCELLED";
    throw err;
  }
  throw e;
}

export async function signAndSend(tx, connection) {
  if (!address) {
    const err = new Error("Connect Phantom first.");
    err.code = "NOT_CONNECTED";
    throw err;
  }
  const p = provider || getProvider();
  if (!p) {
    const err = new Error("Phantom is not in this browser.");
    err.code = "NO_PROVIDER";
    throw err;
  }
  // signTransaction keeps the ephemeral co-signer (the lock base, or the Squads
  // create key) that this page already attached. signAndSendTransaction is the
  // fallback for a Phantom that only offers that method.
  if (typeof p.signTransaction === "function") {
    let signed;
    try {
      signed = await p.signTransaction(tx);
    } catch (e) {
      mapReject(e);
    }
    const missing = (signed.signatures || []).some((sig) => sig.every((b) => b === 0));
    if (missing) {
      const err = new Error("Phantom dropped the extra signature this page needs. Nothing was sent. Update Phantom and try again.");
      err.code = "PARTIAL_SIG";
      throw err;
    }
    const raw = signed.serialize();
    return connection.sendRawTransaction(raw, {
      skipPreflight: false,
      preflightCommitment: "confirmed",
      maxRetries: 3,
    });
  }
  if (typeof p.signAndSendTransaction === "function") {
    try {
      const out = await p.signAndSendTransaction(tx);
      const sig = out?.signature || out;
      if (!sig) throw new Error("The wallet did not return a signature.");
      return String(sig);
    } catch (e) {
      mapReject(e);
    }
  }
  const err = new Error("This Phantom cannot sign a transaction from the page.");
  err.code = "NO_SIGN";
  throw err;
}

export async function confirmSignature(connection, signature, blockhash, lastValidBlockHeight) {
  const latest = blockhash
    ? { blockhash, lastValidBlockHeight }
    : await connection.getLatestBlockhash("confirmed");
  const res = await connection.confirmTransaction(
    {
      signature,
      blockhash: latest.blockhash,
      lastValidBlockHeight: latest.lastValidBlockHeight,
    },
    "confirmed",
  );
  if (res?.value?.err) {
    const err = new Error("The network rejected the transaction.");
    err.code = "TX_ERR";
    err.logs = res.value.err;
    throw err;
  }
  return res;
}
