import { Keypair } from "@solana/web3.js";
import { formatSol, lockEscrowUrl, shortAddress, solscanAccount, solscanTx } from "./bytes.js";
import { TOKEN_NAME } from "./config.js";
import {
  assembleMembers,
  assertThreshold,
  defaultThreshold,
  deriveFamily,
  parseAddress,
  quoteFamily,
} from "./family.js";
import { buildCapsuleIxs, buildClaimIxs, claimableUnits, compileTx, escrowPda, summarizeInstructions } from "./lock.js";
import {
  currentRpcUrl,
  explainChainError,
  fetchBalances,
  fetchCapsulesFor,
  fetchEscrowsByAddress,
  fetchMetadataNames,
  getCustomRpc,
  isDevnet,
  normalizeRpc,
  quoteCapsuleFees,
  rpcLabel,
  setCustomRpc,
  withConnection,
} from "./rpc.js";
import {
  assertFutureUnlock,
  capsuleConfirmCopy,
  cleanTitle,
  countdown,
  eighteenthBirthdayLocal,
  familyConfirmCopy,
  formatTokenAmount,
  formatWhen,
  fromDatetimeLocal,
  minutesFromNow,
  nextNewYearNoon,
  oneYearFrom,
  parseTokenAmount,
  toDatetimeLocalValue,
} from "./schedule.js";
import {
  loadCapsules,
  loadDry,
  loadFamilies,
  loadRpc,
  rememberCapsule,
  rememberFamily,
  saveDry,
  saveRpc,
} from "./store.js";
import { confirmSignature, connect, currentAddress, disconnect, getProvider, signAndSend, tryAutoConnect } from "./wallet.js";

const $ = (id) => document.getElementById(id);

let extras = [];
let pending = null;
let busy = false;
let mineTimer = 0;
let thresholdTouched = false;

function setStatus(text) {
  $("status").textContent = text || "";
}

function setErr(text) {
  const el = $("err");
  if (!text) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = text;
}

function setBusy(on) {
  busy = on;
  for (const id of ["reviewFamily", "reviewSeal", "confirmGo", "confirmPractice", "connect"]) {
    const el = $(id);
    if (el) el.disabled = on;
  }
}

function who() {
  return document.querySelector('input[name="who"]:checked')?.value || "me";
}

function renderMembers() {
  const list = $("memberList");
  list.replaceChildren();
  const you = document.createElement("li");
  const youAddr = currentAddress();
  you.innerHTML = "";
  const label = document.createElement("span");
  label.className = "addr";
  label.textContent = youAddr ? `You · ${youAddr}` : "You · connect Phantom";
  you.append(label);
  list.append(you);
  extras.forEach((addr, i) => {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.className = "addr";
    span.textContent = addr;
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "mini";
    rm.textContent = "Remove";
    rm.addEventListener("click", () => {
      extras.splice(i, 1);
      renderMembers();
    });
    li.append(span, rm);
    list.append(li);
  });
  const count = extras.length + 1;
  const sel = $("threshold");
  const prev = Number(sel.value);
  sel.replaceChildren();
  for (let n = 1; n <= count; n++) {
    const opt = document.createElement("option");
    opt.value = String(n);
    opt.textContent = `${n} of ${count}`;
    sel.append(opt);
  }
  const pick = thresholdTouched && prev >= 1 && prev <= count ? prev : defaultThreshold(count);
  sel.value = String(pick);
  $("thresholdHint").textContent = count < 2
    ? "A family wallet needs two Phantoms at least."
    : `An action goes through when ${sel.value} of ${count} agree. Every member can suggest, vote, and carry it out.`;
  sel.onchange = () => {
    thresholdTouched = true;
    $("thresholdHint").textContent = `An action goes through when ${sel.value} of ${count} agree. Every member can suggest, vote, and carry it out.`;
  };
}

function renderFamilies() {
  const list = $("savedFamilies");
  const pick = $("familyPick");
  const rows = loadFamilies();
  list.replaceChildren();
  pick.replaceChildren();
  if (!rows.length) {
    const li = document.createElement("li");
    li.textContent = "None yet. A family wallet made here is remembered on this browser only.";
    list.append(li);
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "No family wallet in this browser yet";
    pick.append(opt);
    return;
  }
  for (const row of rows) {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.className = "addr";
    span.textContent = `${row.threshold} of ${row.members.length} · ${row.vault}`;
    const use = document.createElement("button");
    use.type = "button";
    use.className = "mini";
    use.textContent = "Seal to this";
    use.addEventListener("click", () => {
      showTab("seal");
      document.querySelector('input[name="who"][value="family"]').checked = true;
      pick.value = row.vault;
    });
    li.append(span, use);
    list.append(li);
    const opt = document.createElement("option");
    opt.value = row.vault;
    opt.textContent = `${shortAddress(row.vault, 6)} · ${row.threshold} of ${row.members.length}`;
    pick.append(opt);
  }
}

function renderWallet() {
  const addr = currentAddress();
  const line = $("walletLine");
  $("connect").hidden = Boolean(addr);
  $("disconnect").hidden = !addr;
  if (!addr) {
    line.textContent = getProvider()
      ? "Connect the Phantom that will sign. Each family member uses their own."
      : "Phantom is not in this browser. Install it, reload, and connect. Keys stay in the wallet.";
    $("balances").textContent = "";
    renderMembers();
    return;
  }
  line.textContent = addr;
  renderMembers();
}

async function refreshBalances() {
  const addr = currentAddress();
  if (!addr) return;
  try {
    const { value } = await withConnection((connection) => fetchBalances(connection, addr));
    $("balances").textContent = `${formatTokenAmount(value.tokens)} ${TOKEN_NAME} · ${formatSol(value.sol)} SOL`;
  } catch (e) {
    $("balances").textContent = explainChainError(e);
  }
}

function showTab(name) {
  const tabs = [
    ["family", "tabFamily", "panelFamily"],
    ["seal", "tabSeal", "panelSeal"],
    ["mine", "tabMine", "panelMine"],
  ];
  for (const [id, tab, panel] of tabs) {
    const on = id === name;
    $(panel).hidden = !on;
    $(tab).classList.toggle("on", on);
    $(tab).setAttribute("aria-selected", on ? "true" : "false");
  }
  if (name === "mine") refreshMine();
}

function paintBanner() {
  const url = currentRpcUrl();
  $("rpcNow").textContent = `Using ${url}`;
  const banner = $("banner");
  if (isDevnet(url)) {
    banner.hidden = false;
    banner.textContent = "This RPC is devnet. The $DKORN mint lives on mainnet, so a real capsule will not seal here. Phantom must be on devnet too. The Squads and Lock programs exist on devnet, which is only a wiring check.";
  } else if (getCustomRpc()) {
    banner.hidden = false;
    banner.textContent = `Custom RPC: ${rpcLabel(url)}. If this is the wrong network, seals will fail or land somewhere you did not mean.`;
  } else {
    banner.hidden = true;
    banner.textContent = "";
  }
}

function feeList(lines, total) {
  const ul = $("confirmFees");
  ul.replaceChildren();
  for (const [name, value] of lines) {
    const li = document.createElement("li");
    li.textContent = `${name}: ${value}`;
    ul.append(li);
  }
  $("confirmTotal").textContent = `About ${formatSol(total)} SOL, before Phantom asks you to sign.`;
}

function openConfirm({ heading, rows, warning, lines, total, note, goLabel }) {
  $("confirmTitle").textContent = heading;
  const dl = $("confirmRows");
  dl.replaceChildren();
  for (const [name, value] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = name;
    const dd = document.createElement("dd");
    dd.textContent = value;
    dl.append(dt, dd);
  }
  $("confirmWarn").textContent = warning;
  feeList(lines, total);
  $("confirmNote").textContent = note || "";
  $("confirmGo").textContent = goLabel;
  $("confirmGo").disabled = !currentAddress();
  if (!currentAddress()) $("confirmNote").textContent = "Connect Phantom before this can be signed. " + (note || "");
  $("confirm").showModal();
}

function closeConfirm() {
  pending = null;
  if ($("confirm").open) $("confirm").close();
}

function resultBlock(parent, lines, links) {
  parent.replaceChildren();
  const box = document.createElement("div");
  box.className = "cap";
  for (const line of lines) {
    const p = document.createElement("p");
    p.className = "addr";
    p.textContent = line;
    box.append(p);
  }
  const row = document.createElement("div");
  row.className = "links";
  for (const link of links) {
    if (link.copy) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mini";
      b.textContent = "Copy";
      b.addEventListener("click", () => copyText(link.copy, b));
      row.append(b);
    } else {
      const a = document.createElement("a");
      a.href = link.href;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = link.label;
      row.append(a);
    }
  }
  box.append(row);
  parent.append(box);
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    const old = btn.textContent;
    btn.textContent = "Copied";
    setTimeout(() => { btn.textContent = old; }, 1200);
  } catch {
    setErr("Could not copy from this browser. Select the address and copy it yourself.");
  }
}

async function reviewFamily() {
  setErr("");
  setStatus("");
  const me = currentAddress();
  if (!me) {
    setErr("Connect Phantom first. This wallet becomes member one.");
    return;
  }
  let members;
  let threshold;
  try {
    members = assembleMembers(me, extras);
    threshold = assertThreshold(Number($("threshold").value), members.length);
  } catch (e) {
    setErr(e.message);
    return;
  }
  const createKey = Keypair.generate();
  setBusy(true);
  setStatus("Reading the Squads fee and rent…");
  try {
    const { url, value } = await withConnection((connection) =>
      quoteFamily(connection, { creator: me, members, threshold, createKey }),
    );
    const copy = familyConfirmCopy({
      members: members.length,
      threshold,
      vault: value.vaultPda.toBase58(),
    });
    pending = { kind: "family", createKey, members, threshold, quote: value, url };
    openConfirm({
      ...copy,
      lines: [
        ["Squads creation fee", `${formatSol(value.creationFee)} SOL`],
        ["Family account rent", `${formatSol(value.rent)} SOL`],
        ["Network fee", `${formatSol(value.fee)} SOL`],
      ],
      total: value.total,
      note: `Rent is the Squads SDK size for ${members.length} members (${value.byteSize} bytes). The creation fee is the live program config. The vault address does not collect its own rent until someone sends to it. Solscan can show it as empty, and that is the family wallet.`,
      goLabel: $("dry").checked ? "Practice mode is on" : "Sign and create",
    });
    if ($("dry").checked) $("confirmGo").disabled = true;
    setStatus("");
  } catch (e) {
    pending = null;
    setErr(explainChainError(e));
    setStatus("");
  } finally {
    setBusy(false);
  }
}

function selectedRecipient() {
  const mode = who();
  const me = currentAddress();
  if (mode === "me") {
    if (!me) {
      const err = new Error("Connect Phantom to seal a capsule that opens for you.");
      err.code = "NOT_CONNECTED";
      throw err;
    }
    return { address: me, label: `This Phantom · ${me}` };
  }
  if (mode === "family") {
    const vault = $("familyPick").value;
    if (!vault) {
      const err = new Error("Make a family wallet in this browser first, or paste its vault address under Another address.");
      err.code = "NO_FAMILY";
      throw err;
    }
    return { address: parseAddress(vault), label: `Family wallet · ${vault}` };
  }
  const address = parseAddress($("otherAddr").value);
  return { address, label: address };
}

async function reviewSeal() {
  setErr("");
  setStatus("");
  let amount;
  let cliff;
  let title;
  let recipient;
  try {
    amount = parseTokenAmount($("amount").value);
    cliff = assertFutureUnlock(fromDatetimeLocal($("unlock").value));
    title = cleanTitle($("title").value);
    recipient = selectedRecipient();
  } catch (e) {
    setErr(e.message);
    return;
  }
  const base = Keypair.generate();
  const [escrow] = escrowPda(base.publicKey);
  const me = currentAddress();
  setBusy(true);
  setStatus("Reading rent and the network fee…");
  try {
    let fees;
    let balances = null;
    if (me) {
      const quoted = await withConnection(async (connection) => {
        balances = await fetchBalances(connection, me);
        const plan = buildCapsuleIxs({
          payer: me,
          recipient: recipient.address,
          amount,
          cliff,
          title,
          base: base.publicKey,
        });
        const quote = await quoteCapsuleFees(connection, {
          payer: me,
          ixs: plan.ixs,
          title,
          senderAtaExists: balances.senderAtaExists,
        });
        return quote;
      });
      fees = quoted.value;
    } else {
      const quoted = await withConnection(async (connection) => {
        const dummy = Keypair.generate().publicKey;
        const plan = buildCapsuleIxs({
          payer: dummy,
          recipient: recipient.address,
          amount,
          cliff,
          title,
          base: base.publicKey,
        });
        return quoteCapsuleFees(connection, {
          payer: dummy,
          ixs: plan.ixs,
          title,
          senderAtaExists: false,
        });
      });
      fees = quoted.value;
    }
    const copy = capsuleConfirmCopy({
      amountText: `${formatTokenAmount(amount)} ${TOKEN_NAME}`,
      unlockText: formatWhen(cliff),
      recipient: recipient.label,
      title,
    });
    const rows = copy.rows.concat([["Capsule address", escrow.toBase58()]]);
    let note = "Cancel mode is 0 and update-recipient mode is 0. That is what makes the seal permanent. Jupiter Lock holds the tokens. The arcade does not.";
    let goLabel = $("dry").checked ? "Practice mode is on" : "Sign and seal";
    let blocked = !me || $("dry").checked;
    if (me && balances && balances.tokens < amount) {
      note = `This Phantom holds ${formatTokenAmount(balances.tokens)} ${TOKEN_NAME}. The capsule asks for ${formatTokenAmount(amount)}. ` + note;
      blocked = true;
      goLabel = "Not enough $DKORN";
    } else if (me && balances && balances.sol < fees.total) {
      note = `This Phantom holds ${formatSol(balances.sol)} SOL. The new accounts and the network fee need about ${formatSol(fees.total)} SOL. ` + note;
      blocked = true;
      goLabel = "Not enough SOL";
    }
    pending = { kind: "seal", base, amount, cliff, title, recipient, escrow, fees };
    openConfirm({
      heading: copy.heading,
      rows,
      warning: copy.warning,
      lines: fees.lines,
      total: fees.total,
      note,
      goLabel,
    });
    if (blocked) $("confirmGo").disabled = true;
    setStatus("");
  } catch (e) {
    pending = null;
    setErr(explainChainError(e));
    setStatus("");
  } finally {
    setBusy(false);
  }
}

async function practice() {
  if (!pending) return;
  const me = currentAddress();
  if (!me) {
    setErr("Connect Phantom to run the practice simulation against your wallet. Nothing has been signed.");
    return;
  }
  setBusy(true);
  setStatus("Practice run… nothing will be signed.");
  try {
    const { value } = await withConnection(async (connection) => {
      const ixs = pendingInstructions(me);
      const { tx } = await compileTx({ connection, payer: me, ixs });
      return connection.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true });
    });
    const sim = value;
    if (sim.value.err) {
      const logs = (sim.value.logs || []).slice(-6).join(" ");
      setErr(`Practice run did not pass. Nothing was signed. ${logs || "The program rejected the transaction."}`);
    } else {
      setStatus("Practice run passed. Nothing was signed or sent.");
      setErr("");
    }
  } catch (e) {
    setErr(explainChainError(e));
  } finally {
    setBusy(false);
  }
}

function pendingInstructions(me) {
  if (pending.kind === "family") return [pending.quote.ix];
  return buildCapsuleIxs({
    payer: me,
    recipient: pending.recipient.address,
    amount: pending.amount,
    cliff: pending.cliff,
    title: pending.title,
    base: pending.base.publicKey,
  }).ixs;
}

async function signPending() {
  if (!pending) return;
  if ($("dry").checked) {
    setErr("Practice mode is on. Use Practice run, or turn practice mode off to sign.");
    return;
  }
  const me = currentAddress();
  if (!me) {
    setErr("Connect Phantom first.");
    return;
  }
  const job = pending;
  if (job.kind === "family" && job.members[0] !== me) {
    setErr("This review was built for a different Phantom. Go back and review again with the wallet that will sign.");
    return;
  }
  setBusy(true);
  setStatus(job.kind === "family" ? "Phantom is asking you to create the family wallet…" : "Phantom is asking you to seal the capsule…");
  try {
    const { url, value } = await withConnection(async (connection) => {
      const ixs = job.kind === "family"
        ? [job.quote.ix]
        : buildCapsuleIxs({
          payer: me,
          recipient: job.recipient.address,
          amount: job.amount,
          cliff: job.cliff,
          title: job.title,
          base: job.base.publicKey,
        }).ixs;
      const compiled = await compileTx({ connection, payer: me, ixs });
      compiled.tx.sign([job.kind === "family" ? job.createKey : job.base]);
      const signature = await signAndSend(compiled.tx, connection);
      await confirmSignature(connection, signature, compiled.blockhash, compiled.lastValidBlockHeight);
      return { signature };
    });
    const signature = value.signature;
    pending = null;
    if ($("confirm").open) $("confirm").close();
    if (job.kind === "family") {
      const vault = job.quote.vaultPda.toBase58();
      const multisig = job.quote.multisigPda.toBase58();
      rememberFamily({ vault, multisig, threshold: job.threshold, members: job.members });
      renderFamilies();
      resultBlock(
        $("familyResult"),
        [
          "Family wallet (vault index 0)",
          vault,
          `Multisig ${multisig}`,
          `Signature ${signature}`,
        ],
        [
          { copy: vault },
          { href: solscanAccount(vault, url), label: "Vault on Solscan" },
          { href: solscanAccount(multisig, url), label: "Multisig on Solscan" },
          { href: solscanTx(signature, url), label: "Signature" },
        ],
      );
      setStatus("Family wallet created. The vault address above is the one to keep.");
    } else {
      const escrow = job.escrow.toBase58();
      rememberCapsule({
        escrow,
        recipient: job.recipient.address,
        amount: job.amount,
        cliff: job.cliff,
        title: job.title,
        creator: me,
      });
      resultBlock(
        $("sealResult"),
        [`Sealed · ${job.title}`, escrow, `Signature ${signature}`],
        [
          { copy: escrow },
          { href: lockEscrowUrl(escrow), label: "Open on Jupiter Lock" },
          { href: solscanAccount(escrow, url), label: "Escrow on Solscan" },
          { href: solscanTx(signature, url), label: "Signature" },
        ],
      );
      setStatus("Capsule sealed. The unlock day is on chain. This page cannot open it early.");
    }
    refreshBalances();
  } catch (e) {
    setErr(explainChainError(e));
    setStatus("");
  } finally {
    setBusy(false);
  }
}

function capCard(e, title, me) {
  const card = document.createElement("article");
  card.className = "cap";
  const top = document.createElement("div");
  top.className = "toprow";
  const name = document.createElement("b");
  name.textContent = title || "Untitled capsule";
  const clock = document.createElement("span");
  clock.className = "clock";
  clock.dataset.cliff = e.cliffTime.toString();
  const left = countdown(e.cliffTime);
  clock.textContent = left.label;
  clock.classList.toggle("wait", !left.open);
  top.append(name, clock);
  const amount = document.createElement("p");
  const claimable = claimableUnits(e);
  amount.textContent = `${formatTokenAmount(e.cliffUnlockAmount + e.amountPerPeriod * e.numberOfPeriod)} ${TOKEN_NAME} · claimed ${formatTokenAmount(e.totalClaimedAmount)}`;
  const whoLine = document.createElement("p");
  whoLine.className = "hint";
  const role = [];
  if (e.creator === me) role.push("you sealed it");
  if (e.recipient === me) role.push("it opens for you");
  whoLine.textContent = `${role.join(" · ") || "looked up"} · opens for ${shortAddress(e.recipient, 6)} · ${formatWhen(e.cliffTime)}`;
  if (e.cancelMode !== 0 || e.updateRecipientMode !== 0) {
    whoLine.textContent += " · this one can still be changed on chain";
  }
  const links = document.createElement("div");
  links.className = "links";
  const jup = document.createElement("a");
  jup.href = lockEscrowUrl(e.address);
  jup.target = "_blank";
  jup.rel = "noopener";
  jup.textContent = "Jupiter Lock";
  const scan = document.createElement("a");
  scan.href = solscanAccount(e.address, currentRpcUrl());
  scan.target = "_blank";
  scan.rel = "noopener";
  scan.textContent = "Solscan";
  links.append(jup, scan);
  card.append(top, amount, whoLine, links);
  if (me && e.recipient === me && claimable > 0n) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "on";
    btn.textContent = `Claim ${formatTokenAmount(claimable)} ${TOKEN_NAME}`;
    btn.addEventListener("click", () => reviewClaim(e, claimable, title));
    card.append(btn);
  } else if (me && e.recipient !== me) {
    const note = document.createElement("p");
    note.className = "hint";
    const fam = loadFamilies().find((f) => f.vault === e.recipient);
    note.textContent = fam
      ? "This opens for a family wallet. This page can claim only when the connected Phantom is the recipient. The family claims together in Squads, or from the Jupiter Lock page."
      : "The claim button shows up for the Phantom it opens for, once the day has arrived.";
    card.append(note);
  }
  return card;
}

async function reviewClaim(e, amount, title) {
  setErr("");
  const me = currentAddress();
  if (!me || e.recipient !== me) return;
  const lines = [
    ["Amount ready", `${formatTokenAmount(amount)} ${TOKEN_NAME}`],
    ["Capsule", title || e.address],
    ["Unlock", formatWhen(e.cliffTime)],
    ["Opens for", me],
  ];
  setBusy(true);
  try {
    const { value } = await withConnection(async (connection) => {
      const plan = buildClaimIxs({ recipient: me, escrow: e.address, amount });
      return quoteCapsuleFees(connection, {
        payer: me,
        ixs: plan.ixs,
        title: title || "claim",
        senderAtaExists: true,
      });
    });
    pending = { kind: "claim", escrow: e, amount, title };
    openConfirm({
      heading: "Claim this capsule?",
      rows: lines,
      warning: "This moves the unlocked $DKORN into the Phantom that is connected. It does not change the seal on anything still locked.",
      lines: [["Network fee", `${formatSol(value.fee)} SOL`]],
      total: value.fee,
      note: "The token account rent was paid when the capsule was sealed. Claiming spends a network fee.",
      goLabel: $("dry").checked ? "Practice mode is on" : "Sign and claim",
    });
    if ($("dry").checked) $("confirmGo").disabled = true;
  } catch (err) {
    setErr(explainChainError(err));
  } finally {
    setBusy(false);
  }
}

async function signClaim() {
  if ($("dry").checked) {
    setErr("Practice mode is on. Turn it off to sign a claim.");
    return;
  }
  const job = pending;
  const me = currentAddress();
  setBusy(true);
  setStatus("Phantom is asking you to claim…");
  try {
    const { url, value } = await withConnection(async (connection) => {
      const plan = buildClaimIxs({ recipient: me, escrow: job.escrow.address, amount: job.amount });
      const compiled = await compileTx({ connection, payer: me, ixs: plan.ixs });
      const signature = await signAndSend(compiled.tx, connection);
      await confirmSignature(connection, signature, compiled.blockhash, compiled.lastValidBlockHeight);
      return { signature };
    });
    pending = null;
    if ($("confirm").open) $("confirm").close();
    setStatus(`Claimed. ${solscanTx(value.signature, url)}`);
    refreshMine();
    refreshBalances();
  } catch (e) {
    setErr(explainChainError(e));
    setStatus("");
  } finally {
    setBusy(false);
  }
}

async function refreshMine() {
  const box = $("capsuleList");
  const me = currentAddress();
  box.replaceChildren();
  const waiting = document.createElement("p");
  waiting.className = "hint";
  waiting.textContent = "Looking…";
  box.append(waiting);
  const local = loadCapsules();
  if (!me) {
    box.replaceChildren();
    const note = document.createElement("p");
    note.className = "empty";
    note.textContent = local.length
      ? "Connect Phantom to check these on chain. Addresses remembered in this browser:"
      : "Connect Phantom to list capsules you sealed or that open for you.";
    box.append(note);
    for (const row of local) {
      const p = document.createElement("p");
      p.className = "addr";
      p.textContent = `${row.title || "Capsule"} · ${row.escrow}`;
      box.append(p);
    }
    return;
  }
  try {
    const { value } = await withConnection(async (connection) => {
      const scanned = await fetchCapsulesFor(connection, me);
      const have = new Set(scanned.escrows.map((e) => e.address));
      const extra = await fetchEscrowsByAddress(
        connection,
        local.map((c) => c.escrow).filter((a) => !have.has(a)),
      );
      const all = [...scanned.escrows, ...extra];
      let names = new Map();
      try {
        names = await fetchMetadataNames(connection, all);
      } catch {
        /* titles fall back to this browser */
      }
      return { all, names, scanError: scanned.scanError };
    });
    box.replaceChildren();
    if (value.scanError) {
      const note = document.createElement("p");
      note.className = "hint";
      note.textContent = explainChainError(value.scanError);
      box.append(note);
    }
    if (!value.all.length) {
      if (!value.scanError) {
        const note = document.createElement("p");
        note.className = "empty";
        note.textContent = "No capsules for this Phantom yet.";
        box.append(note);
      }
      return;
    }
    const localTitle = new Map(local.map((c) => [c.escrow, c.title]));
    value.all.sort((a, b) => (a.cliffTime < b.cliffTime ? -1 : 1));
    for (const e of value.all) {
      const title = value.names.get(e.address) || localTitle.get(e.address) || "";
      box.append(capCard(e, title, me));
    }
  } catch (e) {
    box.replaceChildren();
    const note = document.createElement("p");
    note.className = "err";
    note.textContent = explainChainError(e);
    box.append(note);
  }
}

async function lookup() {
  setErr("");
  const addr = $("lookup").value.trim();
  if (!addr) return;
  try {
    parseAddress(addr);
  } catch (e) {
    setErr(e.message);
    return;
  }
  setStatus("Looking up that escrow…");
  try {
    const { value } = await withConnection((connection) => fetchEscrowsByAddress(connection, [addr]));
    setStatus("");
    const found = $("lookupResult");
    found.replaceChildren();
    if (!value.length) {
      setErr("No $DKORN capsule at that address.");
      return;
    }
    let title = "";
    try {
      const named = await withConnection((connection) => fetchMetadataNames(connection, value));
      title = named.value.get(value[0].address) || "";
    } catch {
      title = "";
    }
    found.append(capCard(value[0], title, currentAddress()));
  } catch (e) {
    setStatus("");
    setErr(explainChainError(e));
  }
}

function setUnlock(date) {
  $("unlock").value = toDatetimeLocalValue(date);
}

function boot() {
  const params = new URLSearchParams(location.search);
  const fromQuery = params.get("rpc") || "";
  const stored = loadRpc();
  try {
    const initial = normalizeRpc(fromQuery || stored || "");
    if (initial) {
      setCustomRpc(initial);
      saveRpc(initial);
    }
  } catch (e) {
    setErr(e.message);
  }
  $("rpc").value = getCustomRpc();
  const dry = params.get("dry") === "1" || loadDry();
  $("dry").checked = dry;
  saveDry(dry);
  paintBanner();
  renderMembers();
  renderFamilies();
  renderWallet();
  setUnlock(minutesFromNow(10));

  $("dry").addEventListener("change", () => {
    saveDry($("dry").checked);
    setStatus($("dry").checked ? "Practice mode on. Reviews still show the full confirm. Phantom is not asked to sign." : "");
  });
  $("tabFamily").addEventListener("click", () => showTab("family"));
  $("tabSeal").addEventListener("click", () => showTab("seal"));
  $("tabMine").addEventListener("click", () => showTab("mine"));
  $("connect").addEventListener("click", async () => {
    setErr("");
    try {
      await connect();
      renderWallet();
      refreshBalances();
      setStatus("Connected. Reviews show a confirm screen before Phantom signs.");
    } catch (e) {
      if (e?.code === "NO_PROVIDER") {
        setErr("Phantom is not in this browser. Install it from phantom.com, then reload.");
      } else {
        setErr(explainChainError(e));
      }
    }
  });
  $("disconnect").addEventListener("click", async () => {
    await disconnect();
    renderWallet();
    setStatus("");
  });
  $("memberAdd").addEventListener("click", () => {
    setErr("");
    try {
      const addr = parseAddress($("memberIn").value);
      if (addr === currentAddress() || extras.includes(addr)) {
        setErr("That Phantom is already on the list.");
        return;
      }
      extras.push(addr);
      $("memberIn").value = "";
      renderMembers();
    } catch (e) {
      setErr(e.message);
    }
  });
  $("reviewFamily").addEventListener("click", reviewFamily);
  $("reviewSeal").addEventListener("click", reviewSeal);
  $("presetSoon").addEventListener("click", () => setUnlock(minutesFromNow(10)));
  $("presetYear").addEventListener("click", () => setUnlock(oneYearFrom()));
  $("presetYearDay").addEventListener("click", () => setUnlock(nextNewYearNoon()));
  $("preset18").addEventListener("click", () => {
    setErr("");
    try {
      setUnlock(eighteenthBirthdayLocal($("birth").value));
    } catch (e) {
      setErr(e.message);
    }
  });
  $("confirmBack").addEventListener("click", closeConfirm);
  $("confirmGo").addEventListener("click", () => {
    if (!pending || busy) return;
    if (pending.kind === "claim") signClaim();
    else signPending();
  });
  $("confirmPractice").addEventListener("click", () => {
    if (pending?.kind === "claim") {
      setErr("A claim practice run is the same confirm, without the Sign button. Close this and leave it.");
      return;
    }
    practice();
  });
  $("confirm").addEventListener("close", () => {
    if (!busy) pending = null;
  });
  $("lookupGo").addEventListener("click", lookup);
  $("rpcSave").addEventListener("click", () => {
    setErr("");
    try {
      const url = normalizeRpc($("rpc").value);
      setCustomRpc(url);
      saveRpc(url);
      paintBanner();
      setStatus(url ? "RPC updated." : "Using the public default.");
    } catch (e) {
      setErr(e.message);
    }
  });
  $("rpcReset").addEventListener("click", () => {
    $("rpc").value = "";
    setCustomRpc("");
    saveRpc("");
    paintBanner();
    setStatus("Using the public default.");
  });
  mineTimer = window.setInterval(() => {
    document.querySelectorAll("[data-cliff]").forEach((el) => {
      const left = countdown(el.dataset.cliff);
      el.textContent = left.label;
      el.classList.toggle("wait", !left.open);
    });
  }, 1000);

  tryAutoConnect().then((addr) => {
    if (!addr) return;
    renderWallet();
    refreshBalances();
  });
}

if (typeof document !== "undefined") boot();

export { summarizeInstructions };
