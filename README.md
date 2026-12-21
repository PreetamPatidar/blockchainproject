# Campus Loyalty Token (CLT) — Group 10

> **Educational Test-Only Prototype** — Blockchain Centre of Excellence, Bansal Group of Institutes (BGI), Indore  
> **Instructor:** Ravindra Kumar Nayak

A fixed-supply **ERC-20** loyalty token (`Campus Loyalty Token`, ticker `CLT`) with a responsive static web application (modern coral, deep plum, and white theme). It demonstrates shared balance transparency, direct transfers, limited delegated spending (`approve` / `transferFrom` / revoke), and a **3-tier fictional reward catalog (5, 10, and 20 CLT)** with preview/confirm/cancel redemption.

> ⚠️ **Important Disclaimer:** This is strictly a test-only educational prototype running on Hardhat Local (`31337`) or Ethereum Sepolia (`11155111`). Activity and reward labels are **interface-only**; the smart contract only tracks token balances, transfers, and allowances. It does not handle real money, collect personal data, or verify offline identity, attendance, or eligibility.

---

## Table of Contents
1. [Features](#1-features)
2. [Technology Stack & Versions](#2-technology-stack--versions)
3. [Project Structure](#3-project-structure)
4. [Prerequisites (New-PC Setup)](#4-prerequisites-new-pc-setup)
5. [Installation & Safe Configuration](#5-installation--safe-configuration)
6. [Compile, Test, Local Node & Deploy](#6-compile-test-local-node--deploy)
7. [Launch Frontend & Configure MetaMask](#7-launch-frontend--configure-metamask)
8. [Ethereum Sepolia Deployment Steps](#8-ethereum-sepolia-deployment-steps)
9. [Vercel Public Website Hosting](#9-vercel-public-website-hosting)
10. [Usage Walkthrough](#10-usage-walkthrough)
11. [Expected vs. Actual Test Results](#11-expected-vs-actual-test-results)
12. [Known Limitations & Troubleshooting](#12-known-limitations--troubleshooting)
13. [Learning Guide](#13-learning-guide)
14. [Team Members & Contributions](#14-team-members--contributions)

---

## 1. Features

### Smart Contract (`CampusLoyaltyToken.sol`)
- Name: `Campus Loyalty Token` | Symbol: `CLT` | Decimals: `18`
- Fixed supply: **`1,000,000 CLT`** minted once to deployer in constructor
- Built on **OpenZeppelin Contracts `5.2.0`** ERC-20
- **No** external `mint`, `burn`, `payable` checkout, or custom ownership (`Ownable`)

### Web Application (`frontend/`)
- **Navigation:** Reward catalog · Wallet · Redemption preview · Delegated budget
- **Reward Catalog (Group 10 Feature):** Three fictional offers priced at **5**, **10**, and **20 CLT**
- **Redemption Preview:** Displays participant address, designated service test wallet, current vs. projected balance, **Confirm Redemption**, and **Cancel (No Transaction)** (cancelling never opens MetaMask or sends a tx)
- **Wallet Dashboard:** MetaMask connect/disconnect, account & network change listeners, live contract metadata (`name`, `symbol`, `decimals`, `totalSupply`), connected balance, balance lookup by address, and direct `transfer()`
- **Delegated Budget:** `approve()`, `allowance()` lookup, `transferFrom()` delegated transfer, and one-click revoke (`approve(spender, 0)`)
- **Validation & Safety:** Rejects invalid addresses, zero address, non-positive or malformed amounts, insufficient balance/allowance, wrong networks, stale local contract configs (via `getCode` bytecode check), and duplicate clicks while a tx is pending
- **Transaction History:** Session ledger log with pending/confirmed/rejected/cancelled statuses, block numbers, gas used, tx hashes, and automatic Sepolia Etherscan links on chain `11155111`

---

## 2. Technology Stack & Versions

| Layer | Technology / Version |
| :--- | :--- |
| Smart Contract | Solidity `0.8.20` |
| Token Standard Library | `@openzeppelin/contracts` `5.2.0` |
| Dev & Test Framework | Hardhat `2.26.3` (`@nomicfoundation/hardhat-ethers` `3.0.8`, `@nomicfoundation/hardhat-chai-matchers` `2.0.8`) |
| Runtime | Node.js `22.x` (also tested on Node `26.x`) |
| Blockchain Client | `ethers.js` `6.13.5` (vendored locally in `frontend/vendor/ethers.umd.min.js`) |
| Wallet | MetaMask Browser Extension |
| Frontend | Vanilla HTML5, CSS3, JavaScript (no backend or database required) |
| Hosting / VCS | GitHub + Vercel (`vercel.json` serves `frontend/`) |

---

## 3. Project Structure

```text
├── contracts/
│   └── CampusLoyaltyToken.sol      # Fixed-supply OpenZeppelin ERC-20 contract
├── scripts/
│   ├── deploy.js                   # Deploys CLT & exports public ABI/config to frontend/config/
│   ├── demo-local.js               # Runs A/B/C + 10 CLT redemption acceptance sequence
│   └── sync-vendor.js              # Copies pinned ethers v6.13.5 UMD bundle into frontend/vendor/
├── test/
│   └── CampusLoyaltyToken.test.js  # 10 automated Hardhat tests
├── frontend/
│   ├── index.html                  # Responsive UI (Reward catalog, Wallet, Redemption, Delegated budget)
│   ├── styles.css                  # Coral, deep plum & white stylesheet
│   ├── app.js                      # MetaMask + ethers v6 integration & validation
│   ├── config/
│   │   ├── contract-config.js      # Public ABI & addresses per chainId (no secrets!)
│   │   └── deployment.json         # Machine-readable public deployment metadata
│   └── vendor/
│       └── ethers.umd.min.js       # Exact ethers v6.13.5 browser build
├── docs/
│   ├── LEARNING_GUIDE.md           # Beginner-friendly breakdown of every concept used
│   └── EVIDENCE_LOG.md             # Authentic test & demo receipts + validation table
├── hardhat.config.js               # Hardhat local (31337) & Sepolia (11155111) config
├── vercel.json                     # Static Vercel deployment config serving frontend/
├── .env.example                    # Safe environment variable template
├── .gitignore                      # Excludes node_modules, .env, artifacts, cache
├── package.json & package-lock.json
└── README.md
```

---

## 4. Prerequisites (New-PC Setup)

1. **Node.js `22.x` LTS** (https://nodejs.org/) — includes `npm`
2. **Git** (https://git-scm.com/)
3. **MetaMask browser extension** (https://metamask.io/) in Chrome, Edge, Firefox, or Brave
4. *(For Sepolia deployment only)* A dedicated **test-only** MetaMask wallet with free Sepolia test ETH and a Sepolia RPC URL (e.g., Alchemy or Infura)

---

## 5. Installation & Safe Configuration

Clone the repository and restore exact pinned dependencies using the lockfile:

```bash
git clone https://github.com/PreetamPatidar/Blockchain_Project.git
cd Blockchain_Project
npm ci
```
*(If `npm ci` is unavailable or you modified `package.json`, run `npm install`.)*

### Environment Variables (Only Needed for Sepolia)
Copy the template file to `.env`:

```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Variables in `.env` (**never commit `.env` to GitHub!**):
- `SEPOLIA_RPC_URL` — Public testnet RPC endpoint (Alchemy/Infura/etc.)
- `DEPLOYER_PRIVATE_KEY` — Private key of a **dedicated test-only wallet** (never a real-money wallet, never a Hardhat local key)
- `SERVICE_WALLET_ADDRESS` — *(Optional)* Public address for reward redemptions. On Hardhat Local (`31337`), omitting this automatically uses Hardhat Account `#3`.

> **Security Rule:** Local commands (`compile`, `test`, `node`, `deploy:local`, `demo:local`) work **without** creating a `.env` file.

---

## 6. Compile, Test, Local Node & Deploy

```bash
# 1. Sync exact ethers v6.13.5 browser bundle (already committed, safe to re-run)
npm run sync:vendor

# 2. Compile CampusLoyaltyToken.sol with Solidity 0.8.20
npm run compile

# 3. Run the 10 automated Hardhat tests
npm test

# 4. Run the full A/B/C + 10 CLT redemption acceptance demo with gas/fee receipts
npm run demo:local
```

### Live Persistent Local Blockchain (for MetaMask Testing)
**Terminal 1** — Start the local Hardhat node (keep this running):
```bash
npm run node
```

**Terminal 2** — Deploy `CampusLoyaltyToken` to `http://127.0.0.1:8545` and regenerate public frontend config:
```bash
npm run deploy:local
```
This automatically updates:
- `frontend/config/deployment.json`
- `frontend/config/contract-config.js`

---

## 7. Launch Frontend & Configure MetaMask

**Terminal 3** — Serve the static frontend locally (never open `index.html` directly via `file://`, because MetaMask requires `http://` or `https://`):
```bash
npm run serve
```
Open: **http://127.0.0.1:5173**

*(Alternatively use Python: `python -m http.server 5173 --directory frontend` or VS Code Live Server.)*

### Add Hardhat Local Network in MetaMask
1. Open MetaMask → Networks → **Add a network manually**
2. Fill in:
   - **Network name:** `Hardhat Local`
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency symbol:** `ETH`
3. Import local test accounts printed by `npm run node` (for **local testing only** — never send real funds or use these keys on Sepolia/Mainnet):
   - Account `#0` → Treasury (**A**) — starts with `1,000,000 CLT`
   - Account `#1` → Delegate / Participant (**B**)
   - Account `#2` → Second Recipient (**C**)
   - Account `#3` → Default Service Test Wallet

---

## 8. Ethereum Sepolia Deployment Steps

1. Fund a **dedicated test-only** wallet with Sepolia ETH from a public faucet.
2. Create `.env` from `.env.example` and enter `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`, and optionally `SERVICE_WALLET_ADDRESS` (a second public test wallet address).
3. Deploy to Sepolia:
   ```bash
   npm run deploy:sepolia
   ```
4. `scripts/deploy.js` prints the contract address, transaction hash, block number, gas used, actual ETH fee, and Etherscan links, and **adds** chain `11155111` to `frontend/config/contract-config.js` while keeping chain `31337` intact.
5. Commit and push the updated **public** `frontend/config/` files (never `.env`!).

### Current Deployment Links
- **Local Contract (`31337`):** `0x5FbDB2315678afecb367f032d93F642f64180aa3`
- **Sepolia Contract (`11155111`):** `0xAB89C419f5493CB077acf4B1c5D4bcaa7F99D5DD`
- **Sepolia Etherscan Contract:** https://sepolia.etherscan.io/address/0xAB89C419f5493CB077acf4B1c5D4bcaa7F99D5DD
- **Sepolia Deploy Tx:** https://sepolia.etherscan.io/tx/0x22a49ef2b56108b9a2714326f5e0ef23259db9aa5087c9e12a653280a90d5c81
- **Live Vercel URL:** _Pending Vercel import_
- **GitHub Repository URL:** https://github.com/PreetamPatidar/Blockchain_Project.git

---

## 9. Vercel Public Website Hosting

1. Push this repository to GitHub (verify `.env` and `node_modules/` are NOT tracked using `git status`).
2. Log in to [Vercel](https://vercel.com/) → **Add New → Project** → import your GitHub repository.
3. Configuration (auto-detected from `vercel.json`):
   - **Framework Preset:** `Other`
   - **Build Command:** *(leave empty — static HTML/CSS/JS)*
   - **Output Directory:** `frontend`
4. Click **Deploy**. Your public URL will serve the CLT web app with `Cache-Control: no-store` on `/config/*` so contract config updates are never stale.

---

## 10. Usage Walkthrough

1. **Connect MetaMask** on Hardhat Local (`31337`) or Sepolia (`11155111`).
2. **Wallet Dashboard:** Inspect live `name`, `symbol`, `decimals`, `totalSupply` (`1,000,000 CLT`), and connected balance. Look up any address using **Balance Lookup**.
3. **Transfer (`A → B`):** As Treasury **A**, transfer `100 CLT` to Delegate **B**. Confirm A = `999,900`, B = `100`.
4. **Approve (`A → B`):** Approve **B** for `50 CLT`. Verify allowance = `50` and balances remain unchanged.
5. **Delegated Transfer (`B` moves `A → C`):** Switch MetaMask to **B**. Execute `transferFrom(A, C, 30)`. Verify A = `999,870`, B = `100`, C = `30`, allowance = `20`.
6. **Rejected Attempts:** Try sending `21 CLT` as **B** (`transferFrom`) and `31 CLT` as **C** (`transfer`). Both revert with OpenZeppelin custom errors and leave balances unchanged.
7. **Revoke Allowance (`A`):** Switch back to **A** and click **Revoke Allowance (Set to 0)**. Verify allowance = `0` and supply = `1,000,000 CLT`.
8. **Reward Redemption (Group 10 Feature):** Switch to participant **B** (100 CLT), select the **10 CLT** offer in **Reward catalog**, review the preview summary, test **Cancel (No Transaction)** first (confirm 0 MetaMask prompts), then re-select and click **Confirm Redemption**. Verify **B = 90 CLT** and **Service Wallet = 10 CLT**.

---

## 11. Expected vs. Actual Test Results

- **Automated Hardhat suite (`npm test`):** **10 passing** (metadata/supply, transfer, approve, `transferFrom`, insufficient balance, exceeded allowance, revocation/zero-address, full A/B/C sequence, 10 CLT reward redemption, no external mint/burn/owner check).
- **Authentic receipts & validation table:** See [`docs/EVIDENCE_LOG.md`](./docs/EVIDENCE_LOG.md) for every transaction hash, block number, gas estimate, gas used, actual ETH fee, and revert reason.

---

## 12. Known Limitations & Troubleshooting

### Known Limitations
- Reward catalog names/icons are interface-only; on-chain redemptions are standard ERC-20 `transfer()` calls.
- Transaction history is stored per chain in browser `localStorage` (not indexed across devices by a backend).
- No real-money settlement, KYC, attendance proof, or physical delivery is implemented.

### Troubleshooting
- **MetaMask not detected:** Install MetaMask and access the app via `http://127.0.0.1:5173` (or HTTPS Vercel URL), not `file://`.
- **Stale Contract Configuration warning:** You restarted `npm run node` (which wipes local state). Re-run `npm run deploy:local` and refresh the page.
- **Nonce too high in MetaMask (after restarting Hardhat):** MetaMask → Settings → Advanced → **Clear activity tab data** (resets cached nonce for `31337`).
- **Missing ethers bundle warning:** Run `npm run sync:vendor`.

---

## 13. Learning Guide

Read [`docs/LEARNING_GUIDE.md`](./docs/LEARNING_GUIDE.md) for beginner-friendly explanations of ERC-20, 18-decimal math, allowances, Hardhat, ethers.js v6, MetaMask events, Sepolia deployment, and security best practices.

---

## 14. Team Members & Contributions (Group 10)

| Name | Enrollment No. | Section | Primary Contribution |
| :--- | :--- | :--- | :--- |
| _Add member 1_ | _Enrollment #_ | _Section_ | Smart contract & OpenZeppelin ERC-20 setup |
| _Add member 2_ | _Enrollment #_ | _Section_ | Hardhat tests, deploy scripts & evidence log |
| _Add member 3_ | _Enrollment #_ | _Section_ | Coral/plum UI, reward catalog & redemption flow |
| _Add member 4_ | _Enrollment #_ | _Section_ | Sepolia/Vercel deployment, README & presentation |

