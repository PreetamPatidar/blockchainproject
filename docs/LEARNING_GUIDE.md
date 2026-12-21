# Campus Loyalty Token (CLT) — Step-by-Step Learning Guide

Welcome! This guide explains **every technology, smart contract concept, and frontend pattern** used in our Group 10 project so you can understand it deeply and explain it confidently during your viva/presentation.

---

## 1. Big Picture: How This Web3 App Works

In a traditional web app, a company stores your loyalty points in a private database (e.g., MySQL). Only the company can edit or audit it.

In our **CLT prototype**, there is **no backend server and no database**:

```text
[ Browser: HTML / CSS / JS ]
         │
         │  uses ethers.js (v6.13.5)
         ▼
[ MetaMask Wallet Extension ]  ◄── Signs transactions with user's key (key never leaves MetaMask!)
         │
         │  sends JSON-RPC requests
         ▼
[ Ethereum Network ]  (Hardhat Local: 31337  OR  Sepolia Testnet: 11155111)
         │
         ▼
[ CampusLoyaltyToken Smart Contract ]  ◄── Public, immutable ledger of balances & allowances
```

- **Read calls** (`name`, `symbol`, `totalSupply`, `balanceOf`, `allowance`) are **free** and do not open MetaMask.
- **Write calls** (`transfer`, `approve`, `transferFrom`) modify blockchain state, cost **gas** (paid in test ETH), and require a MetaMask signature.

---

## 2. Smart Contract Concepts (`contracts/CampusLoyaltyToken.sol`)

### What is ERC-20?
**ERC-20** is the standard interface for fungible tokens on Ethereum (every 1 CLT is identical to every other 1 CLT). It defines:
- **6 core functions:** `totalSupply()`, `balanceOf(addr)`, `transfer(to, amount)`, `allowance(owner, spender)`, `approve(spender, amount)`, `transferFrom(from, to, amount)`
- **2 core events:** `Transfer(from, to, value)` and `Approval(owner, spender, value)`

### Why OpenZeppelin `5.2.0`?
Instead of writing token math and security checks from scratch, we inherit OpenZeppelin's battle-tested `ERC20` contract:
```solidity
contract CampusLoyaltyToken is ERC20 {
    uint256 public constant INITIAL_SUPPLY = 1_000_000 * 10 ** 18;

    constructor() ERC20("Campus Loyalty Token", "CLT") {
        _mint(msg.sender, INITIAL_SUPPLY);
    }
}
```
- `constructor()` runs **exactly once** when the contract is deployed.
- `msg.sender` inside the constructor is the **deployer wallet (Account A / Treasury)**.
- `_mint` is `internal`, so **nobody can ever create more CLT after deployment**.
- We intentionally omit `mint`, `burn`, `payable`, and `Ownable` as required by the project brief.

### Why `18 decimals`?
Solidity has **no floating-point numbers** (no `0.5` or `12.34`). Instead, tokens store whole integers scaled by $10^{18}$:
- `1 CLT` on screen = `1,000,000,000,000,000,000` base units on-chain.
- `1,000,000 CLT` = `1_000_000 * 10 ** 18` base units.
- In JavaScript (`ethers.js` v6):
  - **Human -> On-chain:** `ethers.parseUnits("100", 18)` → `100000000000000000000n` (a JS `BigInt`!)
  - **On-chain -> Human:** `ethers.formatUnits(rawBigInt, 18)` → `"100.0"`

### Direct Transfer vs. Delegated Spending (`approve` + `transferFrom`)
| Feature | Who signs? | What happens? |
| :--- | :--- | :--- |
| `transfer(B, 100)` | Owner **A** | Moves 100 CLT directly from A → B. |
| `approve(B, 50)` | Owner **A** | Grants B permission to spend up to 50 CLT *from A's balance*. **Balances do not change!** |
| `transferFrom(A, C, 30)` | Delegate **B** | Moves 30 CLT from **A → C**, and reduces A→B allowance from `50` to `20`. |
| `approve(B, 0)` | Owner **A** | **Revokes** B's remaining permission (allowance becomes `0`). |

### Custom Errors in OpenZeppelin v5
Instead of long string messages (which cost extra gas), OpenZeppelin `5.2.0` reverts with compact custom errors:
- `ERC20InsufficientBalance(sender, balance, needed)`
- `ERC20InsufficientAllowance(spender, allowance, needed)`
- `ERC20InvalidReceiver(receiver)` (e.g., `0x0000...0000`)
- `ERC20InvalidSpender(spender)` (e.g., `0x0000...0000`)

---

## 3. Hardhat (`2.26.3`) — Local Blockchain & Testing

Hardhat gives you three superpowers on your laptop:
1. **Compiler (`npm run compile`)**: Compiles `CampusLoyaltyToken.sol` with Solidity `0.8.20` into **bytecode** (deployed on-chain) and **ABI** (JSON description telling JavaScript which functions exist).
2. **Test runner (`npm test`)**: Spins up a temporary in-memory Ethereum chain, runs `test/CampusLoyaltyToken.test.js`, checks assertions with Chai, and tears it down.
3. **Local node (`npm run node`)**: Runs a live local blockchain at `http://127.0.0.1:8545` (Chain ID `31337`) with 20 pre-funded test accounts (10,000 fake ETH each) so you can click around in MetaMask safely for free.

---

## 4. ethers.js (`6.13.5`) & MetaMask

Inside `frontend/app.js`, note the two key objects in ethers v6:
- **`BrowserProvider(window.ethereum)`**: Connects to MetaMask's injected provider to **read** chain data, balances, and contract bytecode (`getCode`).
- **`Signer` (`await provider.getSigner()`)**: Represents the currently connected MetaMask account and can **sign and send write transactions**.
- **`Contract(address, abi, providerOrSigner)`**: Gives you JavaScript methods matching Solidity functions (`contract.balanceOf(addr)`, `contract.transfer(to, amt)`).

### Smart Edge-Case Defenses in Our Frontend
1. **Account & Network Listeners**: `window.ethereum.on("accountsChanged", ...)` and `on("chainChanged", ...)` keep the UI live whenever you switch accounts or networks in MetaMask.
2. **Stale Contract Detection**: Calls `provider.getCode(contractAddress)` and verifies it isn't `"0x"`. If you restart your local Hardhat node without re-deploying, the UI immediately warns you instead of crashing!
3. **Duplicate Submission Lock**: While a transaction is pending, all write buttons are disabled (`setBusy(true)`).
4. **Cancellation Sends Zero Transactions**: Clicking **Cancel (No Transaction)** in Redemption Preview only clears the UI state—it never calls `window.ethereum` or opens MetaMask.
5. **No External CDN Failure**: `scripts/sync-vendor.js` copies the exact `ethers@6.13.5` browser bundle to `frontend/vendor/ethers.umd.min.js`.

---

## 5. Deployment Workflow: Local → Sepolia → Vercel

1. **Local First**: Run `npm run node` + `npm run deploy:local`. `scripts/deploy.js` deploys the contract and writes the **public** ABI and address into `frontend/config/contract-config.js`.
2. **Ethereum Sepolia (Public Testnet, Chain ID `11155111`)**:
   - Create a dedicated **test-only** MetaMask wallet.
   - Get free Sepolia test ETH from a faucet.
   - Put `SEPOLIA_RPC_URL` and `DEPLOYER_PRIVATE_KEY` in a local `.env` file (ignored by `.gitignore` — **never commit it!**).
   - Run `npm run deploy:sepolia`. This *preserves* your `31337` entry and adds `11155111` to `frontend/config/contract-config.js`.
3. **Vercel (Static Frontend Hosting)**:
   - Push the safe repository (no `.env`, no `node_modules`) to GitHub.
   - Import the repo in Vercel. Our `vercel.json` automatically serves `frontend/` as a static site with zero build step needed.

---

## 6. Security Golden Rules (Know These for Viva!)

1. **Never put private keys, recovery phrases, or secret RPC URLs** in source code, frontend files, screenshots, or GitHub commits.
2. **Never reuse Hardhat's public test private keys** on Sepolia or Ethereum Mainnet (bots drain them in seconds).
3. **Everything in `frontend/config/` is public**—only store ABI, contract address, chain ID, tx hash, and public test wallet addresses there.
4. **Educational prototype disclaimer**: The CLT reward catalog labels are **interface-only**; the blockchain ledger itself only tracks token balances, transfers, and allowances.

