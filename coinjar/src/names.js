// Jar name filter. Run on first name and on every rename. Never printed in full on play screens.

const SLURS = [
  "nigger", "nigga", "faggot", "fag", "retard", "retarded", "kike", "spic", "chink",
  "gook", "wetback", "tranny", "shemale", "dyke", "coon", "jigaboo", "darkie",
  "beaner", "paki", "cracker", "redskin", "towelhead", "raghead", "slant",
  "homo", "sissyboy",
];

const HATE = [
  "kkk", "klan", "klux", "nazi", "hitler", "swastika", "whitepower", "heil",
  "killjews", "gasjews", "racialslur",
];

const BANNED_GAME = [
  "kong", "ape", "apes", "unruggable", "nextbitcoin", "next bitcoin",
];

const IMPERSONATE = [
  "petecastic", "pete castic", "mrpetecastic", "peter bornice", "peter samuel bornice",
  "xcomix", "x-comix", "x comix", "x-comics", "dkorn official",
  "phantom", "solana", "jupiter", "raydium", "starlink", "spacex", "tesla",
  "nintendo", "disney", "google", "apple", "microsoft", "facebook", "instagram",
  "tiktok", "coinbase", "binance", "opensea", "metamask", "solflare",
  "official", "admin", "moderator",
];

const TICKERS = ["dkorn", "tufd", "doged", "bitcoin", "ethereum", "solana"];

const TLD = [
  "com", "io", "org", "net", "xyz", "sol", "app", "dev", "co", "info", "biz",
  "online", "site", "shop", "store", "fun", "gg", "tv", "me", "us", "uk",
];

function fold(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/[0]/g, "o")
    .replace(/[1!]/g, "i")
    .replace(/[3]/g, "e")
    .replace(/[5]/g, "s")
    .replace(/[7]/g, "t")
    .replace(/\$/g, "s");
}

function compact(s) {
  return fold(s).replace(/[^a-z0-9]+/g, "");
}

function words(s) {
  return fold(s).split(/[^a-z0-9]+/).filter(Boolean);
}

export function shortCode(address) {
  const a = String(address || "");
  if (a.length < 8) return "Unnamed jar";
  return a.slice(0, 4) + "…" + a.slice(-4);
}

export function checkName(raw) {
  if (raw == null) return { ok: false, reason: "empty" };
  const trimmed = String(raw).trim();
  if (trimmed.length < 3 || trimmed.length > 16) return { ok: false, reason: "length" };
  if (/^\s|\s$/.test(String(raw)) && String(raw) !== trimmed) {
    // callers should pass the field value; we accept after trim, but reject if they only had pads
  }
  if (/\s{2,}/.test(trimmed)) return { ok: false, reason: "spaces" };
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9 -]*[A-Za-z0-9])?$/.test(trimmed)) {
    return { ok: false, reason: "chars" };
  }

  const f = fold(trimmed);
  const c = compact(trimmed);
  const w = words(trimmed);

  if (/https?|www\./i.test(trimmed) || trimmed.includes("/") || trimmed.includes("\\")) {
    return { ok: false, reason: "url" };
  }
  if (/\bwww\b/i.test(f)) return { ok: false, reason: "url" };
  if (TLD.some((t) => new RegExp("\\." + t + "\\b", "i").test(f) || c.endsWith(t) && f.includes("." + t))) {
    return { ok: false, reason: "url" };
  }

  if (trimmed.includes("$") || /\$[a-z0-9]{2,}/i.test(trimmed)) return { ok: false, reason: "ticker" };
  if (TICKERS.some((t) => w.includes(t) || c === t)) return { ok: false, reason: "ticker" };

  // Triple-K stacking and Klan / hate
  if (/k[\s\-_.]*k[\s\-_.]*k/i.test(trimmed) || /k{3,}/.test(c)) return { ok: false, reason: "hate" };

  const hay = " " + w.join(" ") + " ";
  const lists = [
    [SLURS, "slur"],
    [HATE, "hate"],
    [BANNED_GAME, "banned"],
    [IMPERSONATE, "impersonate"],
  ];
  for (const [list, reason] of lists) {
    for (const term of list) {
      const ct = compact(term);
      if (!ct) continue;
      if (ct.includes(" ")) {
        if (f.includes(term)) return { ok: false, reason };
      } else if (ct.length <= 3) {
        if (w.includes(ct) || c === ct) return { ok: false, reason };
      } else {
        if (w.includes(ct) || c.includes(ct) || f.includes(term)) return { ok: false, reason };
      }
    }
  }

  // "next bitcoin" after compact
  if (c.includes("nextbitcoin")) return { ok: false, reason: "banned" };

  // leftover unused
  void hay;
  return { ok: true, name: trimmed };
}

export const NAME_FAIL_COPY = "That name can’t be used. Try another.";
