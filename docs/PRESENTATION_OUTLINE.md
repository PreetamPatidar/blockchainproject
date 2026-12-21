# Group 10 — 15-Slide Presentation Outline (`.pptx`-Ready)

> **Maximum allowed:** 15 slides (exact match!). Copy each slide's bullets into PowerPoint / Google Slides using the project palette: **Deep Plum (`#33172C`)**, **Coral (`#F25F5C`)**, and **White (`#FFFFFF`)**.

---

## Slide 1 — Title & Team Details
- **Title:** Campus Loyalty Token (`CLT`)
- **Subtitle:** Group 10 Major Project — Shared Fixed-Supply ERC-20 Loyalty Prototype
- **Institution:** Blockchain Centre of Excellence, Bansal Group of Institutes (BGI), Indore
- **Instructor:** Ravindra Kumar Nayak
- **Team Members:** Name · Enrollment No. · Section (replace with actual team details)
- **Visual:** Brand badge (`CLT` gradient pill) + dark plum hero background.
- **Speaker Notes:** Welcome the evaluator, introduce all team members, and state that CLT is an educational, test-only blockchain prototype demonstrating shared digital credit accounting.

## Slide 2 — Problem Statement
- Campus services run separate fictional loyalty schemes with fragmented balances.
- Participants cannot independently verify balances or credit usage history.
- Manual point editing lacks transparency and auditability.
- **Goal:** One shared, immutable ERC-20 ledger where transfers and spending limits are enforced by code.
- **Visual:** Contrast icon diagram: "Separate Silos" vs. "One Shared Ledger".
- **Speaker Notes:** Emphasize this is not a real payment or merchant settlement system—it demonstrates transparent token accounting.

## Slide 3 — Intended Users & Scope
- **Loyalty Treasury (A):** Manages initial `1,000,000 CLT` supply, distributes credits, manages allowances.
- **Participant / Delegate (B):** Views holdings, transfers tokens, redeems fictional offers, spends approved allowance.
- **Recipient / Service Wallet (C / Service):** Receives delegated tokens and fictional reward redemptions.
- **Scope Guardrails:** Test-only prototype • No personal data • No real money • Activity labels are interface-only.
- **Visual:** 3 role cards in coral/plum/white.

## Slide 4 — System Architecture
- Zero backend server and zero database.
- Flow: `Users -> Static Web App (Vercel) -> MetaMask -> Hardhat Local (31337) / Sepolia (11155111) -> CampusLoyaltyToken.sol`.
- Read calls are free; write calls require MetaMask signature and test ETH gas.
- **Visual:** Insert **`docs/architecture-diagram.svg`** directly on this slide!

## Slide 5 — Technology Stack & Exact Versions
- **Smart Contract:** Solidity `0.8.20` + OpenZeppelin Contracts `5.2.0`
- **Dev & Testing:** Hardhat `2.26.3`, Chai `4.5.0`, Node.js `22.x`
- **Frontend & Client:** HTML5, CSS3, Vanilla JS, vendored `ethers.js` `6.13.5`
- **Wallet & Networks:** MetaMask · Hardhat Local (`31337`) · Sepolia (`11155111`)
- **Hosting & VCS:** GitHub + Vercel (`vercel.json`)
- **Visual:** Clean 2×3 tech pill grid.

## Slide 6 — Smart Contract (`CampusLoyaltyToken.sol`)
- Name: `Campus Loyalty Token` | Ticker: `CLT` | Decimals: `18`
- Fixed supply: **`1,000,000 CLT`** (`1_000_000 * 10**18` base units) minted **once** in `constructor()` to deployer.
- Strictly **no** external `mint`, `burn`, `payable`, or `Ownable`.
- Inherits OpenZeppelin v5 custom errors (`ERC20InsufficientBalance`, `ERC20InsufficientAllowance`, `ERC20InvalidReceiver`, `ERC20InvalidSpender`).
- **Visual:** Highlight the 10-line Solidity contract snippet right on the slide.

## Slide 7 — Direct Transfer & Delegated Spending Workflow
- `transfer(B, 100)` → A sends directly to B (`A=999,900`, `B=100`).
- `approve(B, 50)` → grants permission without moving tokens (`allowance=50`).
- `transferFrom(A, C, 30)` → signed by **B**; moves from A→C (`A=999,870`, `C=30`, `allowance=20`).
- Invalid attempts rejected automatically (`B` tries `21`; `C` tries `31`).
- `approve(B, 0)` → revokes permission (`allowance=0`, supply stays `1,000,000`).
- **Visual:** Horizontal 5-step sequence diagram with balances under each step.

## Slide 8 — Original UI Design & Wireframe
- Palette: **Modern Coral (`#F25F5C`)**, **Deep Plum (`#33172C`)**, and **White (`#FFFFFF`)**.
- 4-part navigation: `Reward catalog` · `Wallet` · `Redemption preview` · `Delegated budget`.
- Fully responsive (desktop grids → single-column mobile layout at `375px`).
- **Visual:** Insert **`docs/ui-wireframe.svg`** directly on this slide!

## Slide 9 — Actual Interface Screenshots (Dashboard & Delegated Budget)
- Show connected MetaMask badge, live token metadata, connected balance, and `balanceOf` lookup.
- Show Delegated Budget cards (`Approve/Revoke`, `Allowance Lookup`, `Delegated Transfer`).
- **Visual:** Paste **actual** screenshots of the live app (desktop + `375px` mobile view). Never show private keys!

## Slide 10 — Group 10 Feature: Reward Catalog & Redemption Preview
- 3 fictional offers priced at **5 CLT** (Coffee Voucher), **10 CLT** (Library Print Bundle), and **20 CLT** (Tech Workshop Pass).
- Selecting an offer opens **Redemption Preview**: participant wallet, designated service test wallet, current vs. projected balance.
- **Cancel (No Transaction):** Clears preview, opens NO MetaMask popup, logs `Cancelled`.
- **Confirm:** Sends `transfer(serviceWallet, 10 CLT)` → Participant drops `100 → 90 CLT`, Service gains `10 CLT`.
- **Visual:** Actual screenshot of Reward Catalog + Redemption Preview summary.

## Slide 11 — Automated Hardhat Testing (`10 / 10 Passing`)
- Covers metadata & fixed supply, `transfer`, `approve`, `transferFrom`, insufficient balance, exceeded allowance, revocation & zero-address, full A/B/C flow, 10 CLT redemption, and no external mint/burn/owner check.
- Execution time: **`657ms`** with Solidity `0.8.20` (optimizer enabled).
- **Visual:** Screenshot of actual `npm test` terminal output showing `10 passing`.

## Slide 12 — Expected vs. Actual Validation & Gas Evidence
- Highlight key rows from `docs/EVIDENCE_LOG.md`:
  - Deploy: Block `#1`, Gas `559,095`, `A = 1,000,000`
  - Transfer `100`: Block `#2`, Gas `51,632`, `A = 999,900`, `B = 100`
  - `transferFrom` `30`: Block `#4`, Gas `57,665`, `A = 999,870`, `C = 30`, `Allowance = 20`
  - Rejected `21` / `31`: Reverted with custom errors, state unchanged
  - Revoke `0`: Block `#7`, Gas `24,399`, `Allowance = 0`
  - Redeem `10`: Block `#8`, Gas `51,620`, `B = 90`, `Service = 10`
- **Visual:** Clean summary table.

## Slide 13 — Live Demonstration Plan
- **Demo 1 (Successful Transfer):** Account A sends CLT to Account B → show pending → confirmed banner, tx hash, and updated balances.
- **Demo 2 (Rejected Transaction):** Attempt transfer exceeding allowance/balance (or reject in MetaMask) → show clear error message and unchanged balances.
- **Demo 3 (Group Feature):** Select `10 CLT` offer → **Cancel** (no popup) → re-select & **Confirm** → verify `-10 CLT` / `+10 CLT`.
- **Speaker Notes:** Keep MetaMask unlocked with A and B imported; switch accounts live during the presentation.

## Slide 14 — Deployment Links & Security Practices
- **GitHub:** `https://github.com/PreetamPatidar/Blockchain_Project`
- **Live Vercel App:** `[Insert Vercel URL]`
- **Sepolia Contract (`11155111`):** `0xAB89C419f5493CB077acf4B1c5D4bcaa7F99D5DD` (Block `#12382745`, Tx `0x22a49ef2...90d5c81`) + Etherscan link
- **Security Highlights:** `.env` gitignored · No keys/RPC secrets in repo or frontend · Vendored `ethers@6.13.5` · Bytecode staleness check (`getCode`).
- **Visual:** Paste Sepolia Etherscan screenshot (or QR code to the live Vercel URL).

## Slide 15 — Limitations, Team Contributions & Conclusion
- **Limitations:** Client-side `localStorage` history; interface-only offer labels; test-only network.
- **Future Scope:** On-chain event indexer, `OfferRedeemed` catalog contract, CI test workflow, Etherscan verification.
- **Team Contributions:** 1 bullet per member explaining what *they* built & will answer in viva.
- **Conclusion:** Shared, auditable ERC-20 loyalty prototype completed with full testing, reproducible `README.md`, and live UI.

