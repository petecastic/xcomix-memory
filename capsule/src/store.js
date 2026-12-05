// Local notes of addresses this browser already sealed or created.
// Birthdates are never written here. They stay in the form fields only.

import { STORAGE_CAPS, STORAGE_DRY, STORAGE_FAMS, STORAGE_RPC } from "./config.js";

function readJson(key, fallback) {
  if (typeof localStorage === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadRpc() {
  const v = readJson(STORAGE_RPC, "");
  return typeof v === "string" ? v : "";
}

export function saveRpc(url) {
  writeJson(STORAGE_RPC, url || "");
}

export function loadDry() {
  return readJson(STORAGE_DRY, false) === true;
}

export function saveDry(on) {
  writeJson(STORAGE_DRY, Boolean(on));
}

export function loadFamilies() {
  const rows = readJson(STORAGE_FAMS, []);
  return Array.isArray(rows) ? rows : [];
}

export function rememberFamily(row) {
  const all = loadFamilies().filter((f) => f.vault !== row.vault);
  all.unshift({
    vault: row.vault,
    multisig: row.multisig,
    threshold: row.threshold,
    members: row.members,
    createdAt: Date.now(),
  });
  writeJson(STORAGE_FAMS, all.slice(0, 20));
  return all;
}

export function loadCapsules() {
  const rows = readJson(STORAGE_CAPS, []);
  return Array.isArray(rows) ? rows : [];
}

export function rememberCapsule(row) {
  const all = loadCapsules().filter((c) => c.escrow !== row.escrow);
  all.unshift({
    escrow: row.escrow,
    recipient: row.recipient,
    amount: String(row.amount),
    cliff: Number(row.cliff),
    title: row.title,
    creator: row.creator,
    createdAt: Date.now(),
  });
  writeJson(STORAGE_CAPS, all.slice(0, 50));
  return all;
}
