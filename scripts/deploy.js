/**
 * Deploys CampusLoyaltyToken (CLT) to the active Hardhat network and regenerates
 * the safe public frontend configuration:
 *   - frontend/config/deployment.json
 *   - frontend/config/contract-config.js
 *
 * Security: Only PUBLIC information (ABI, contract address, chainId, block number,
 * tx hash, and public service wallet address) is ever written to frontend/config/.
 * No private keys, mnemonics, or secret RPC credentials are exported.
 */
const fs = require("fs");
const path = require("path");
const { ethers, network, artifacts } = require("hardhat");

function loadExistingDeployment(filePath) {
  if (!fs.existsSync(filePath)) {
    return {
      contractName: "CampusLoyaltyToken",
      tokenName: "Campus Loyalty Token",
      tokenSymbol: "CLT",
      decimals: 18,
      totalSupplyWhole: "1000000",
      abi: [],
      networks: {}
    };
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return {
      contractName: "CampusLoyaltyToken",
      tokenName: "Campus Loyalty Token",
      tokenSymbol: "CLT",
      decimals: 18,
      totalSupplyWhole: "1000000",
      abi: [],
      networks: {}
    };
  }
}

async function main() {
  const signers = await ethers.getSigners();
  if (signers.length === 0) {
    throw new Error(
      `No deployer account configured for network "${network.name}". ` +
        "Set DEPLOYER_PRIVATE_KEY in your .env file for public testnets."
    );
  }

  const deployer = signers[0];
  const netInfo = await ethers.provider.getNetwork();
  const chainId = netInfo.chainId.toString();

  console.log("=========================================================");
  console.log("Deploying CampusLoyaltyToken (CLT)");
  console.log(`Network Name : ${network.name}`);
  console.log(`Chain ID     : ${chainId}`);
  console.log(`Deployer (A) : ${deployer.address}`);

  const deployerEthBefore = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer ETH : ${ethers.formatEther(deployerEthBefore)} ETH`);

  // Determine the designated public Service Test Wallet for reward redemptions.
  let serviceWallet = (process.env.SERVICE_WALLET_ADDRESS || "").trim();
  if (serviceWallet && !ethers.isAddress(serviceWallet)) {
    throw new Error(`Invalid SERVICE_WALLET_ADDRESS in environment: "${serviceWallet}"`);
  }
  if (!serviceWallet) {
    if (chainId === "31337" && signers.length >= 4) {
      // Account #3 on Hardhat local, keeping A(#0), B(#1), C(#2) clean for core demo.
      serviceWallet = signers[3].address;
    } else {
      serviceWallet = deployer.address;
      console.warn(
        "WARNING: SERVICE_WALLET_ADDRESS not set; defaulting service wallet to deployer address. " +
          "Set SERVICE_WALLET_ADDRESS to a separate test wallet for clean redemption demos."
      );
    }
  }

  const TokenFactory = await ethers.getContractFactory("CampusLoyaltyToken");
  const token = await TokenFactory.deploy();
  const deployTx = token.deploymentTransaction();
  await token.waitForDeployment();

  const contractAddress = await token.getAddress();
  const receipt = await deployTx.wait();
  const effectiveGasPrice = receipt.gasPrice ?? 0n;
  const actualFeeWei = receipt.gasUsed * effectiveGasPrice;

  const [name, symbol, decimals, totalSupply, deployerTokenBal] = await Promise.all([
    token.name(),
    token.symbol(),
    token.decimals(),
    token.totalSupply(),
    token.balanceOf(deployer.address)
  ]);

  console.log("---------------------------------------------------------");
  console.log(`Contract Address : ${contractAddress}`);
  console.log(`Deploy Tx Hash   : ${receipt.hash}`);
  console.log(`Block Number     : ${receipt.blockNumber}`);
  console.log(`Gas Used         : ${receipt.gasUsed.toString()}`);
  console.log(`Gas Price (wei)  : ${effectiveGasPrice.toString()}`);
  console.log(`Actual Fee (ETH) : ${ethers.formatEther(actualFeeWei)} ETH`);
  console.log(`Token Metadata   : ${name} (${symbol}), ${decimals} decimals`);
  console.log(`Total Supply     : ${ethers.formatUnits(totalSupply, decimals)} ${symbol}`);
  console.log(`Deployer Balance : ${ethers.formatUnits(deployerTokenBal, decimals)} ${symbol}`);
  console.log(`Service Wallet   : ${serviceWallet}`);

  if (chainId === "11155111") {
    console.log(`Etherscan Contract : https://sepolia.etherscan.io/address/${contractAddress}`);
    console.log(`Etherscan Tx       : https://sepolia.etherscan.io/tx/${receipt.hash}`);
  }
  console.log("=========================================================");

  // Persist public ABI & network metadata into frontend/config/
  const configDir = path.resolve(__dirname, "..", "frontend", "config");
  fs.mkdirSync(configDir, { recursive: true });

  const jsonPath = path.join(configDir, "deployment.json");
  const jsPath = path.join(configDir, "contract-config.js");

  const artifact = await artifacts.readArtifact("CampusLoyaltyToken");
  const deployment = loadExistingDeployment(jsonPath);

  deployment.contractName = "CampusLoyaltyToken";
  deployment.tokenName = name;
  deployment.tokenSymbol = symbol;
  deployment.decimals = Number(decimals);
  deployment.totalSupplyWhole = ethers.formatUnits(totalSupply, decimals).replace(/\.0$/, "");
  deployment.abi = artifact.abi;
  deployment.updatedAt = new Date().toISOString();

  deployment.networks[chainId] = {
    name: chainId === "31337" ? "Hardhat Local" : chainId === "11155111" ? "Ethereum Sepolia" : network.name,
    chainId: Number(chainId),
    contractAddress,
    serviceWallet,
    deployer: deployer.address,
    deployTxHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
    effectiveGasPriceWei: effectiveGasPrice.toString(),
    actualFeeEth: ethers.formatEther(actualFeeWei),
    explorerBaseUrl: chainId === "11155111" ? "https://sepolia.etherscan.io" : "",
    deployedAt: new Date().toISOString()
  };

  fs.writeFileSync(jsonPath, JSON.stringify(deployment, null, 2) + "\n", "utf8");

  const jsContent = `/**
 * AUTO-GENERATED PUBLIC CONTRACT CONFIGURATION
 * Generated by: scripts/deploy.js on ${deployment.updatedAt}
 *
 * Contains ONLY public ABI, contract addresses, chain IDs, and service test wallets.
 * Safe to commit to GitHub and serve publicly on Vercel.
 * Do NOT add private keys, recovery phrases, or secret RPC URLs here.
 */
window.CLT_CONTRACT_CONFIG = ${JSON.stringify(deployment, null, 2)};
`;
  fs.writeFileSync(jsPath, jsContent, "utf8");

  console.log(`Updated public config: ${path.relative(process.cwd(), jsonPath)}`);
  console.log(`Updated public config: ${path.relative(process.cwd(), jsPath)}`);
}

main().catch((error) => {
  console.error("Deployment failed:", error);
  process.exitCode = 1;
});

