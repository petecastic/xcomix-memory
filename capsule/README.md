# Family Capsule

A self-serve page on the X-COMIX arcade. It runs in the browser. Phantom signs. The page never asks for a seed or a private key, and it never sends one anywhere.

Two things live here:

- **Family wallet.** A Squads v4 multisig (`SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf`, `@sqds/multisig` `multisigCreateV2`). The address to keep is the **vault PDA at index 0**.
- **Capsule.** A Jupiter Lock V2 escrow (`LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn`, `create_vesting_escrow_v2`) for $DKORN (`A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk`, Token-2022, 6 decimals). One cliff, the whole amount, `cancel_mode = 0`, `update_recipient_mode = 0`.

A birthdate typed for “their 18th birthday” stays in the form. It is not saved and it is not sent. Only the unlock time goes on chain.

## Screens

![Family wallet form](shots/family-form.png)

![Seal form](shots/seal-form.png)

![Confirm screen before any signature](shots/confirm.png)

![My capsules](shots/capsules.png)

![Phone width](shots/mobile.png)

## Before anything is signed

Review opens a confirm screen with the amount, the unlock time, the recipient, a plain warning that a seal cannot be undone, and the SOL the signature will spend:

- Capsule: network fee from `getFeeForMessage`, plus rent for the escrow (296 bytes), the token account (170 bytes on this mint), and the title plate.
- Family wallet: the Squads program-config creation fee (read live; it was 0 lamports on 5 Dec 2026) plus rent from `Multisig.byteSize` for that member list.

Practice mode builds the same confirm, then simulates with `sigVerify: false`. Phantom is not asked to sign.

## How the owner can test with a tiny amount

This seal cannot be taken back. Use a tiny amount and a short unlock.

1. Open the page over https (GitHub Pages, or `npx serve` locally). Phantom will not inject on a bare `file://` page.
2. Turn on **Practice mode** first. Connect Phantom on **mainnet**. Review a capsule of `0.001` $DKORN unlocking in 10 minutes, to your own wallet. Run **Practice run**. The log should name `CreateVestingEscrowV2` and `CreateVestingEscrowMetadata`.
3. Turn practice mode off. Review again. Read the confirm. Sign only if the amount, the day, and the recipient are right.
4. When the clock says Open, **My capsules** shows Claim. Claim sends the unlocked tokens back to that Phantom.
5. A family wallet costs a little SOL for rent even when the Squads creation fee is 0. The confirm shows the figure before you sign. The vault address may look empty on Solscan until something is sent there. That address is still the family wallet.

Devnet has both programs, but the $DKORN mint is on mainnet. A devnet RPC is only a wiring check. Put Phantom on the same network as the RPC.

Rebuild and unit test from this folder:

```bash
npm install
npm test
npm run build
HOLDER=<pubkey with a little $DKORN and SOL> npm run simulate
```

`npm run simulate` is read-only. It does not send. `npm test` does not touch the network.

The shipped `app.js` is the esbuild bundle. GitHub Pages serves that file. Source lives in `src/`.

## Instruction encoding

Jupiter Lock, checked against `idl/locker-fragment.json` (the locker IDL from `jup-ag/jup-lock-starter`, program `LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn`). `github.com/jup-ag/jup-lock` itself returned 404 on 5 Dec 2026, so the fragment is the IDL the starter ships, and the bytes were also simulated on the live program.

`create_vesting_escrow_v2` accounts, in order: base (signer), escrow, token mint, escrow token account, sender (signer), sender token account, recipient, token program, system program, event authority, program.

Args, Borsh, no padding: discriminator, `vesting_start_time` u64, `cliff_time` u64, `frequency` u64, `cliff_unlock_amount` u64, `amount_per_period` u64, `number_of_period` u64, `update_recipient_mode` u8, `cancel_mode` u8, then `remaining_accounts_info` as 0 (none). Data length 59.

A single cliff is `frequency = 1`, `cliff_unlock_amount = amount`, `amount_per_period = 0`, `number_of_period = 0`. Frequency 0 is error 6001. This mint has no transfer fee and no transfer hook, so no remaining accounts. The same shape is already on chain for this mint. `claim_v2` matches the IDL account order. Escrow accounts are 296 bytes, discriminator at 0, mint at offset 40, recipient at 8, creator at 72.

Squads: `multisigCreateV2` from `@sqds/multisig` 2.1.4, not the deprecated `multisigCreate`. Discriminator `[50, 221, 199, 93, 40, 245, 139, 233]`. Accounts: program config, treasury, multisig, create key (signer), creator (signer, writable), system program. Vault index 0 is `getVaultPda`.

On 5 Dec 2026 a mainnet simulation (not a send) of both instructions returned success, including a capsule whose recipient was an off-curve address, which is what a family vault is.

## Risks

- A sealed capsule with cancel mode 0 cannot be opened early by anyone. A wrong date or a wrong recipient stays wrong.
- Phantom must keep the extra signature (the lock base key, or the Squads create key). The page checks for a dropped signature and refuses to send if one is missing. A wallet that only offers `signAndSendTransaction` may still strip it.
- Public RPCs often refuse `getProgramAccounts`. My capsules then shows what this browser remembers, plus any address you look up. The chain is still the record. Jupiter Lock shows the same escrow at `https://lock.jup.ag/escrow/<escrow>`.
- Claiming from a family vault is a Squads proposal. This page claims only when the connected Phantom is the recipient.
- The Squads creation fee can change. The confirm reads it at review time.
- This is a fan keepsake on a static page. It is not financial advice.
