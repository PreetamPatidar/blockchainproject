# Sepolia Testnet & Vercel Deployment Guide — Group 10 (CLT)

> **Security First:** Never share or commit your private key, recovery phrase (seed phrase), or secret RPC API key. Never reuse a Hardhat local private key on Sepolia or Mainnet. Use a **dedicated test-only MetaMask wallet** and **test ETH only**.

---

## Part A: Deploy `CampusLoyaltyToken` to Ethereum Sepolia (`11155111`)

### Step 1 — Create Two Dedicated Test Accounts in MetaMask
1. Open MetaMask → click the account selector → **Add account or hardware wallet → Add a new account**.
   - **Test Account 1 (`CLT-Deployer-Test`)**: Treasury (**A**), pays gas for deployment and receives all `1,000,000 CLT`.
   - **Test Account 2 (`CLT-Service-Test`)**: Designated public **Service Test Wallet** for reward redemptions.
   - *(Optional)* **Test Account 3 (`CLT-Participant-Test`)**: Participant / Delegate (**B**) for live Sepolia demos.
2. In MetaMask, enable test networks: **Settings → Advanced → Show test networks** → switch to **Sepolia**.

### Step 2 — Get Free Sepolia Test ETH
1. Copy the **public address** of `CLT-Deployer-Test`.
2. Request a small amount of free Sepolia ETH (e.g., `0.05`–`0.2` Sepolia ETH is plenty; deploying CLT uses ~`559,095` gas) from any working public faucet:
   - Google Cloud Web3 Sepolia Faucet: https://cloud.google.com/application/web3/faucet/ethereum/sepolia
   - Alchemy Sepolia Faucet: https://www.alchemy.com/faucets/ethereum-sepolia
   - Infura / MetaMask Sepolia Faucet: https://www.infura.io/faucet/sepolia
3. Wait until your balance appears in MetaMask on **Sepolia**.

### Step 3 — Create a Sepolia RPC URL
1. Sign up for a free account on [Alchemy](https://www.alchemy.com/) or [Infura](https://www.infura.io/).
2. Create an app/project on **Ethereum Sepolia**.
3. Copy the **HTTPS RPC URL** (looks like `https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY`).

### Step 4 — Create Your Local `.env` File (Never Committed!)
In the project root (`e:\blockchain_Project`):

```powershell
Copy-Item .env.example .env
```

Open `.env` and fill in your values (no quotes needed, no spaces around `=`):

```env
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_ACTUAL_KEY
DEPLOYER_PRIVATE_KEY=YOUR_TEST_DEPLOYER_PRIVATE_KEY
SERVICE_WALLET_ADDRESS=0xYOUR_PUBLIC_SERVICE_TEST_WALLET_ADDRESS
```

> To export the private key for `CLT-Deployer-Test`: MetaMask → Account details → Show private key. Confirm `.gitignore` already excludes `.env` before running any git commands!

### Step 5 — Deploy to Sepolia
Run:

```bash
npm run deploy:sepolia
```

What this script does automatically:
- Compiles (if needed) and deploys `CampusLoyaltyToken` to Sepolia (`chainId: 11155111`).
- Prints your **Contract Address**, **Deploy Tx Hash**, **Block Number**, **Gas Used**, **Actual Fee (ETH)**, and **Sepolia Etherscan URLs**.
- **Preserves** the local `31337` config and **adds** `11155111` to:
  - `frontend/config/deployment.json`
  - `frontend/config/contract-config.js`

*(Zero private keys or RPC URLs are written to `frontend/config/`!)*

### Step 6 — Record Evidence & Push Public Config
1. Paste the printed Sepolia address, tx hash, block, gas/fee, and Etherscan link into:
   - `docs/EVIDENCE_LOG.md`
   - `README.md`
   - `docs/PROJECT_REPORT.md`
2. Verify `.env` is NOT tracked, then commit & push:

```bash
git status
git add frontend/config/deployment.json frontend/config/contract-config.js README.md docs/
git commit -m "Add Sepolia deployment public config and evidence"
git push
```

*(Whenever you push to `main`, Vercel automatically redeploys with the new Sepolia config!)*

---

## Part B: Host the Frontend Publicly on Vercel

1. Go to [https://vercel.com/](https://vercel.com/) and sign in with GitHub.
2. Click **Add New… → Project**.
3. Import **`PreetamPatidar/Blockchain_Project`**.
4. Confirm settings (already handled automatically by `vercel.json`):
   - **Framework Preset:** `Other`
   - **Root Directory:** `./`
   - **Build Command:** *(empty)*
   - **Output Directory:** `frontend`
5. Click **Deploy** (takes ~15–30 seconds).
6. Open the generated `https://*.vercel.app` URL:
   - Connect MetaMask on **Sepolia**.
   - Confirm `name`, `symbol`, `totalSupply` (`1,000,000 CLT`), and deployer balance load live.
   - Run **one successful transfer** + **one reward redemption** + **one cancelled redemption** + **one rejected transaction** for screenshots and live demo!
7. Add your live Vercel URL to `README.md`, `docs/EVIDENCE_LOG.md`, and `docs/PROJECT_REPORT.md`.

---

## Part C: If Sepolia Is Blocked (Brief Section 8 Allowance)

If a faucet rate-limit, RPC outage, or test-ETH shortage blocks Sepolia deployment:
1. Take a screenshot or copy the exact error text (hide any API keys or URLs containing secrets!).
2. Document in `docs/EVIDENCE_LOG.md` and `docs/PROJECT_REPORT.md`:
   - The genuine error message and date/time
   - Which faucets/RPC providers you tried
   - Your working Hardhat Local (`31337`) deployment & full test evidence
   - Resolution steps attempted
