# Authentic Test & Validation Evidence — Group 10 (CLT)

All figures below were captured directly from running `npm test`, `npm run deploy:hardhat`, and `npm run demo:local` on this repository.

---

## 1. Environment & Versions

- **Contract:** `CampusLoyaltyToken` (`contracts/CampusLoyaltyToken.sol`)
- **Solidity Compiler:** `0.8.20` (optimizer enabled, `runs: 200`, EVM target `paris`)
- **OpenZeppelin Contracts:** `5.2.0`
- **Hardhat:** `2.26.3`
- **ethers.js:** `6.13.5` (also bundled at `frontend/vendor/ethers.umd.min.js`)
- **Local Network:** Hardhat (`chainId: 31337`)
- **Brief Target Node Version:** `22.x` (verified working locally on Node `v26.15.1` as well)

---

## 2. Automated Hardhat Test Output (`npm test`)

```text
  CampusLoyaltyToken (CLT)
    √ 1. Sets correct metadata and mints 1,000,000 CLT (18 decimals) to deployer (459ms)
    √ 2. Transfers tokens cleanly between accounts and emits Transfer event
    √ 3. Grants allowance without moving balances and emits Approval event
    √ 4. Executes delegated transferFrom and reduces remaining allowance
    √ 5. Rejects transfer when sender has insufficient balance
    √ 6. Rejects transferFrom exceeding remaining allowance or without approval
    √ 7. Revokes remaining allowance cleanly and rejects zero-address receiver/spender
    √ 8. Passes the exact A/B/C acceptance sequence and preserves fixed supply
    √ 9. Supports group-specific reward redemption (100 CLT -> redeem 10 CLT offer)
    √ 10. Exposes no external mint, burn, or ownership functions in ABI

  10 passing (657ms)
```

---

## 3. Local Acceptance Demo Evidence (`npm run demo:local`)

- **Contract Address:** `0x5FbDB2315678afecb367f032d93F642f64180aa3`
- **Chain ID:** `31337`
- **Account A (Treasury / Deployer):** `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`
- **Account B (Delegate / Participant):** `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`
- **Account C (Second Recipient):** `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`
- **Service Test Wallet (Account #3):** `0x90F79bf6EB2c4f870365E785982E1f101E93b906`

> Note: The addresses above are Hardhat's publicly known local-only demo addresses. **Never** use their private keys on Sepolia or Ethereum Mainnet.

### Expected vs. Actual Validation Table

| Step | Operation | Expected Result | Actual Result | Block | Gas Est. / Used | Actual Fee (ETH) | Tx Hash / Revert | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | Initial deployment | A=1,000,000; B=0; C=0 | A=1,000,000; B=0; C=0; Service=0; Supply=1,000,000 | 1 | 559,095 / 559,095 | 0.001048303125 | `0xe49918e9...3b810b` | PASS |
| **2** | A transfers 100 CLT to B | A=999,900; B=100 | A=999,900; B=100; C=0 | 2 | 51,632 / 51,632 | 0.00009137323998152 | `0x6280d586...4417ac` | PASS |
| **3** | A approves B for 50 CLT | Allowance=50; balances unchanged | Allowance=50; A=999,900; B=100; C=0 | 3 | 46,383 / 46,383 | 0.000077636802151068 | `0x1d0d9c14...ee9bff` | PASS |
| **4** | B `transferFrom` A → C (30 CLT) | A=999,870; B=100; C=30; Allowance=20 | A=999,870; B=100; C=30; Allowance=20 | 4 | 57,665 / 57,665 | 0.0000916788801648 | `0x1aa3e35e...18b87` | PASS |
| **5a** | B tries 21 more CLT | Rejected; state unchanged | Reverted: `ERC20InsufficientAllowance(..., 20e18, 21e18)` | — | Reverted | 0 (no state change) | Reverted on-chain | PASS |
| **5b** | C tries to send 31 CLT | Rejected; state unchanged | Reverted: `ERC20InsufficientBalance(..., 30e18, 31e18)` | — | Reverted | 0 (no state change) | Reverted on-chain | PASS |
| **6** | A revokes remaining allowance | Allowance=0; supply=1,000,000 | Allowance=0; A=999,870; B=100; C=30; Supply=1,000,000 | 7 | 29,355 / 24,399 | 0.000034050242796651 | `0x7241b0e6...4f17f8` | PASS |
| **7** | Group Feature: B redeems 10 CLT offer | Participant retains 90; Service gains 10 | B=90; Service=10; Supply=1,000,000 | 8 | 51,620 / 51,620 | 0.00006949056050296 | `0xd4f622f1...73653d` | PASS |

### Full Transaction Hashes (Local Chain ID `31337`)
- Step 1 (Deploy): `0xe49918e956be3a6b6062f04366a8687dd757d5ed0169c63db177fed6ce3b810b`
- Step 2 (Transfer 100): `0x6280d5869657b835c958cd20e292fd40999493b060a14793684a89d5964417ac`
- Step 3 (Approve 50): `0x1d0d9c14601035015321f9886bb383381b7a7adbbf1cf1b12dc281156bee9bff`
- Step 4 (TransferFrom 30): `0x1aa3e35ed19bf089abf2f79440ae0de9f4042a77d3e407a5f6f59db9a0618b87`
- Step 6 (Revoke 0): `0x7241b0e6dcfbd2837a9b44b4bc0e151a04d526f70eb6ee6f8adf7e9f034f17f8`
- Step 7 (Redeem 10): `0xd4f622f10116b07842560dfb8fc6a6d8a124c02673d57524b486c3b68a73653d`

---

## 4. Frontend Manual QA Checklist (Complete with Screenshots for Report)

- [ ] **Reward Cancellation:** Select an offer → click **Cancel (No Transaction)** → confirm MetaMask does NOT open and `Cancelled` appears in history.
- [ ] **Invalid Amount / Address:** Enter `0`, `-5`, or `0x123` → confirm clear error message and no MetaMask popup.
- [ ] **Wallet Rejection:** Confirm action in UI → click **Reject** in MetaMask → verify `Rejected / Error` feedback and unchanged balances.
- [ ] **Wrong Network:** Switch MetaMask to Ethereum Mainnet or another chain → verify warning banner + switch buttons appear.
- [ ] **Stale Contract Config:** Restart `npm run node` without re-running `deploy:local` → verify `Stale Contract Configuration Detected` banner appears.
- [ ] **Account Changes:** Switch from Account A → Account B in MetaMask → verify address and CLT balance update live.
- [ ] **Mobile / Phone-Sized Layout:** Open DevTools responsive view (`375px` width) → capture screenshot confirming single-column cards and scrollable history table.

---

## 5. Sepolia Deployment Evidence (Live Public Testnet)

| Item | Value |
| :--- | :--- |
| Network | Ethereum Sepolia (`chainId: 11155111`) |
| Contract Address | `0xAB89C419f5493CB077acf4B1c5D4bcaa7F99D5DD` |
| Deployer (A) | `0xaBc23D295277849847BbC2924f4890E6a10f5E42` |
| Deploy Tx Hash | `0x22a49ef2b56108b9a2714326f5e0ef23259db9aa5087c9e12a653280a90d5c81` |
| Block Number | `12382745` |
| Gas Used | `3,530,613` |
| Gas Price (wei) | `999,999,998` |
| Actual Fee (ETH) | `0.003530612992938774 ETH` |
| Total Supply | `1,000,000 CLT` (`18` decimals) |
| Service Test Wallet | `0xaBc23D295277849847BbC2924f4890E6a10f5E42` (can override in UI to a separate test address for redemption demos) |
| Etherscan Contract URL | https://sepolia.etherscan.io/address/0xAB89C419f5493CB077acf4B1c5D4bcaa7F99D5DD |
| Etherscan Deploy Tx URL | https://sepolia.etherscan.io/tx/0x22a49ef2b56108b9a2714326f5e0ef23259db9aa5087c9e12a653280a90d5c81 |
| Live Vercel URL | _Pending Vercel import_ |
| GitHub Repository URL | https://github.com/PreetamPatidar/Blockchain_Project.git |

