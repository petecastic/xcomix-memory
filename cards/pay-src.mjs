/* Browser bundle for the card sale buttons.
   Google and Apple sign-in use Phantom Connect when cards/phantom.json has an appId.
   The Phantom app and Solana Pay QR work without that id. */
import { BrowserSDK, AddressType } from "@phantom/browser-sdk";
import {
  Connection,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import QRCode from "qrcode";

const SOL_RPCS = [
  "https://api.mainnet-beta.solana.com",
  "https://solana-rpc.publicnode.com",
];

let sdkPromise = null;

function appConfig() {
  return fetch(new URL("../phantom.json", location.href), { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .catch(function () { return {}; });
}

function getSdk() {
  if (!sdkPromise) {
    sdkPromise = appConfig().then(function (cfg) {
      const appId = (cfg.appId || "").trim();
      const providers = appId ? ["google", "apple", "injected"] : ["injected"];
      const opts = {
        providers: providers,
        addressTypes: [AddressType.solana, AddressType.ethereum],
        autoConnect: false,
      };
      if (appId) {
        opts.appId = appId;
        opts.authOptions = { redirectUrl: location.href.split("#")[0] };
      }
      return { sdk: new BrowserSDK(opts), appId: appId };
    });
  }
  return sdkPromise;
}

function solanaPayUrl(card) {
  const params = new URLSearchParams({
    amount: String(card.price_sol),
    reference: card.reference,
    label: "X-COMIX",
    message: card.name || "X-COMIX card",
  });
  return "solana:" + card.recipient + "?" + params.toString();
}

function dogeUrl(card) {
  return "dogecoin:" + card.recipient + "?amount=" + encodeURIComponent(String(card.price_doge));
}

async function drawQR(canvas, text) {
  await QRCode.toCanvas(canvas, text, { width: 240, margin: 1, color: { dark: "#000000", light: "#ffffff" } });
}

async function solanaConnection() {
  let last;
  for (const url of SOL_RPCS) {
    try {
      const connection = new Connection(url, "confirmed");
      await connection.getLatestBlockhash("confirmed");
      return connection;
    } catch (err) {
      last = err;
    }
  }
  throw last || new Error("The Solana network did not answer.");
}

function payerFrom(sdk) {
  const key = sdk.solana && (sdk.solana.publicKey || sdk.solana.address);
  if (key) return String(key);
  const accounts = sdk.accounts || [];
  const hit = accounts.find(function (a) {
    return a && (a.addressType === "Solana" || a.chain === "solana" || a.addressType === AddressType.solana);
  });
  return hit ? hit.address : "";
}

async function buildSolTransfer(from, card) {
  const connection = await solanaConnection();
  const latest = await connection.getLatestBlockhash("confirmed");
  const fromKey = new PublicKey(from);
  const transfer = SystemProgram.transfer({
    fromPubkey: fromKey,
    toPubkey: new PublicKey(card.recipient),
    lamports: Math.round(Number(card.price_sol) * LAMPORTS_PER_SOL),
  });
  transfer.keys.push({
    pubkey: new PublicKey(card.reference),
    isSigner: false,
    isWritable: false,
  });
  const message = new TransactionMessage({
    payerKey: fromKey,
    recentBlockhash: latest.blockhash,
    instructions: [transfer],
  }).compileToV0Message();
  return { tx: new VersionedTransaction(message), connection: connection, latest: latest };
}

function sigOf(result) {
  if (!result) return "";
  if (typeof result === "string") return result;
  return result.signature || result.hash || (result.signature && String(result.signature)) || "";
}

async function sendWithSdk(sdk, card) {
  let from = payerFrom(sdk);
  if (!from) throw new Error("Sign in first. Then try the payment again.");
  const built = await buildSolTransfer(from, card);
  const sent = await sdk.solana.signAndSendTransaction(built.tx);
  return sigOf(sent);
}

async function sendWithInjected(card) {
  const provider = (window.phantom && window.phantom.solana) || window.solana;
  if (!provider) throw new Error("The Phantom app button below works on a phone.");
  if (!provider.isConnected) await provider.connect();
  const from = provider.publicKey.toString();
  const built = await buildSolTransfer(from, card);
  let sent;
  if (provider.signAndSendTransaction) sent = await provider.signAndSendTransaction(built.tx);
  else {
    const signed = await provider.signTransaction(built.tx);
    sent = await built.connection.sendRawTransaction(signed.serialize());
  }
  return sigOf(sent);
}

function ethToWei(amount) {
  const parts = String(amount).split(".");
  const whole = parts[0] || "0";
  const frac = (parts[1] || "").replace(/\D/g, "");
  const fracPadded = (frac + "000000000000000000").slice(0, 18);
  return BigInt(whole) * (10n ** 18n) + BigInt(fracPadded);
}

function evmProvider() {
  return (window.phantom && window.phantom.ethereum) || window.ethereum || null;
}

async function sendBase(card) {
  const eth = evmProvider();
  if (!eth) throw new Error("Open this page in the Phantom app, or in a browser that has a wallet.");
  const chainId = "0x2105";
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chainId }] });
  } catch (err) {
    if (!err || err.code !== 4902) throw err;
    await eth.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: chainId,
        chainName: "Base",
        nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        rpcUrls: ["https://mainnet.base.org", "https://base-rpc.publicnode.com"],
        blockExplorerUrls: ["https://basescan.org"],
      }],
    });
  }
  const accounts = await eth.request({ method: "eth_requestAccounts" });
  const value = ethToWei(card.price_eth).toString(16);
  return eth.request({
    method: "eth_sendTransaction",
    params: [{ from: accounts[0], to: card.recipient, value: "0x" + value }],
  });
}

function say(el, text) {
  if (el) el.textContent = text;
}

async function connectSocial(provider, status) {
  const pack = await getSdk();
  if (!pack.appId) {
    say(status, "Google and Apple sign-in turn on after a Phantom app id is added. Use the Phantom app button. It works on a phone.");
    return null;
  }
  say(status, "Opening sign-in…");
  await pack.sdk.connect({ provider: provider });
  return pack.sdk;
}

window.XCOMIX_PAY = {
  solanaPayUrl: solanaPayUrl,
  dogeUrl: dogeUrl,
  drawQR: drawQR,
  hasSocial: function () {
    return appConfig().then(function (cfg) { return !!(cfg.appId || "").trim(); });
  },
  connectSocial: connectSocial,
  paySol: async function (card, mode, status) {
    if (mode === "injected") {
      say(status, "Your wallet is asking you to approve " + card.price_sol + " SOL.");
      return sendWithInjected(card);
    }
    const pack = await getSdk();
    say(status, "Your wallet is asking you to approve " + card.price_sol + " SOL.");
    return sendWithSdk(pack.sdk, card);
  },
  payBase: async function (card, status) {
    say(status, "Your wallet should show the Base network, then ask you to approve " + card.price_eth + " ETH.");
    return sendBase(card);
  },
};
