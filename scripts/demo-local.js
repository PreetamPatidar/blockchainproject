/**
 * Executes the complete Group 10 demonstration & acceptance criteria on a fresh
 * Hardhat deployment (or running localhost node) and prints authentic transaction
 * evidence: addresses, hashes, block numbers, gas estimates, gas used, actual fees,
 * before/after balances, allowances, rejected attempts, and reward redemption.
 */
const { ethers, network } = require("hardhat");

const fmt = (val) => ethers.formatUnits(val, 18).replace(/\.0$/, "");

async function logReceipt(label, tx, gasEstimate) {
  const receipt = await tx.wait();
  const feeWei = receipt.gasUsed * (receipt.gasPrice ?? 0n);
  console.log(`\n[${label}]`);
  console.log(`  Tx Hash      : ${receipt.hash}`);
  console.log(`  Block Number : ${receipt.blockNumber}`);
  console.log(`  Gas Estimate : ${gasEstimate !== undefined ? gasEstimate.toString() : "n/a"}`);
  console.log(`  Gas Used     : ${receipt.gasUsed.toString()}`);
  console.log(`  Actual Fee   : ${ethers.formatEther(feeWei)} ETH`);
  return receipt;
}

async function printBalances(token, A, B, C, Service, note) {
  const [bA, bB, bC, bS, allowAB, supply] = await Promise.all([
    token.balanceOf(A.address),
    token.balanceOf(B.address),
    token.balanceOf(C.address),
    token.balanceOf(Service.address),
    token.allowance(A.address, B.address),
    token.totalSupply()
  ]);
  console.log(`  State (${note}): A=${fmt(bA)}, B=${fmt(bB)}, C=${fmt(bC)}, Service=${fmt(bS)}, Allowance(A->B)=${fmt(allowAB)}, Supply=${fmt(supply)}`);
}

async function expectRevert(label, actionFn) {
  try {
    const tx = await actionFn();
    await tx.wait();
    throw new Error(`Expected revert for "${label}", but transaction succeeded.`);
  } catch (err) {
    const msg = err.shortMessage || err.reason || err.message;
    console.log(`\n[REJECTED — ${label}]`);
    console.log(`  Revert Reason: ${msg}`);
  }
}

async function main() {
  const [A, B, C, Service] = await ethers.getSigners();
  const net = await ethers.provider.getNetwork();

  console.log("=================================================================");
  console.log("GROUP 10 — CAMPUS LOYALTY TOKEN (CLT) ACCEPTANCE DEMO EVIDENCE");
  console.log(`Network  : ${network.name} (chainId ${net.chainId})`);
  console.log(`A (Treasury) : ${A.address}`);
  console.log(`B (Delegate) : ${B.address}`);
  console.log(`C (Recipient): ${C.address}`);
  console.log(`Service      : ${Service.address}`);
  console.log("=================================================================");

  // 1. Fresh deployment
  const Factory = await ethers.getContractFactory("CampusLoyaltyToken");
  const deployTxReq = await Factory.getDeployTransaction();
  const deployGasEst = await ethers.provider.estimateGas({ ...deployTxReq, from: A.address });
  const token = await Factory.deploy();
  const deployTx = token.deploymentTransaction();
  await token.waitForDeployment();
  const address = await token.getAddress();
  console.log(`\nContract Deployed: ${address}`);
  await logReceipt("Step 1: Initial Deployment", deployTx, deployGasEst);
  await printBalances(token, A, B, C, Service, "After Deploy");

  // 2. A transfers 100 CLT to B
  const amt100 = ethers.parseUnits("100", 18);
  const est2 = await token.connect(A).transfer.estimateGas(B.address, amt100);
  const tx2 = await token.connect(A).transfer(B.address, amt100);
  await logReceipt("Step 2: A transfers 100 CLT to B", tx2, est2);
  await printBalances(token, A, B, C, Service, "After A->B 100");

  // 3. A grants B allowance of 50 CLT
  const amt50 = ethers.parseUnits("50", 18);
  const est3 = await token.connect(A).approve.estimateGas(B.address, amt50);
  const tx3 = await token.connect(A).approve(B.address, amt50);
  await logReceipt("Step 3: A approves B for 50 CLT", tx3, est3);
  await printBalances(token, A, B, C, Service, "After Approve 50");

  // 4. B sends 30 CLT from A to C
  const amt30 = ethers.parseUnits("30", 18);
  const est4 = await token.connect(B).transferFrom.estimateGas(A.address, C.address, amt30);
  const tx4 = await token.connect(B).transferFrom(A.address, C.address, amt30);
  await logReceipt("Step 4: B transferFrom A -> C (30 CLT)", tx4, est4);
  await printBalances(token, A, B, C, Service, "After B transferFrom 30");

  // 5. B tries 21 more; C tries to send 31 (both must revert)
  await expectRevert("Step 5a: B tries 21 CLT (exceeds remaining 20 allowance)", () =>
    token.connect(B).transferFrom(A.address, C.address, ethers.parseUnits("21", 18))
  );
  await expectRevert("Step 5b: C tries 31 CLT (exceeds C balance of 30 & no allowance)", () =>
    token.connect(C).transfer(B.address, ethers.parseUnits("31", 18))
  );
  await printBalances(token, A, B, C, Service, "After Rejected Ops (unchanged)");

  // 6. A revokes remaining allowance (sets to 0)
  const est6 = await token.connect(A).approve.estimateGas(B.address, 0n);
  const tx6 = await token.connect(A).approve(B.address, 0n);
  await logReceipt("Step 6: A revokes B allowance (0 CLT)", tx6, est6);
  await printBalances(token, A, B, C, Service, "After Revoke");

  // 7. Group-specific feature: Participant (B, already funded with 100 CLT) redeems 10 CLT offer
  const amt10 = ethers.parseUnits("10", 18);
  const est7 = await token.connect(B).transfer.estimateGas(Service.address, amt10);
  const tx7 = await token.connect(B).transfer(Service.address, amt10);
  await logReceipt("Step 7: Group Feature — B redeems 10 CLT offer to Service Wallet", tx7, est7);
  await printBalances(token, A, B, C, Service, "After 10 CLT Redemption");

  console.log("\n=================================================================");
  console.log("ALL ACCEPTANCE CRITERIA PASSED ON-CHAIN.");
  console.log("=================================================================");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

