/**
 * Campus Loyalty Token (CLT) — Group 10 Frontend Application
 * Uses pinned ethers.js v6.13.5 UMD bundle + window.CLT_CONTRACT_CONFIG.
 *
 * Educational prototype only:
 *  - No backend, no database, no private keys, no personal data collection.
 *  - All writes are authorized explicitly by the user's MetaMask wallet.
 */

(function () {
  "use strict";

  const SUPPORTED_CHAINS = {
    31337: {
      name: "Hardhat Local",
      chainIdHex: "0x7a69",
      rpcUrls: ["http://127.0.0.1:8545"],
      nativeCurrency: { name: "Hardhat ETH", symbol: "ETH", decimals: 18 },
      explorerBaseUrl: ""
    },
    11155111: {
      name: "Ethereum Sepolia",
      chainIdHex: "0xaa36a7",
      rpcUrls: ["https://rpc.sepolia.org"],
      nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
      explorerBaseUrl: "https://sepolia.etherscan.io"
    }
  };

  // Fictional reward catalog required by Group 10 brief (5, 10, and 20 CLT).
  const REWARD_CATALOG = [
    {
      id: "offer-5",
      price: 5,
      category: "Refreshment Perk",
      icon: "☕",
      title: "Campus Coffee Voucher",
      description: "Fictional credit redemption for a café coffee pass. Interface-only label demonstrating a 5 CLT token transfer."
    },
    {
      id: "offer-10",
      price: 10,
      category: "Academic Utility",
      icon: "🖨️",
      title: "Library Print & Study Bundle",
      description: "Fictional credit redemption for a library print pack. Matches the brief's 10 CLT redemption acceptance test."
    },
    {
      id: "offer-20",
      price: 20,
      category: "Event Access",
      icon: "🎟️",
      title: "Tech Club Workshop Pass",
      description: "Fictional credit redemption for a student workshop seat. Demonstrates a higher-value 20 CLT token transfer."
    }
  ];

  const HISTORY_STORAGE_PREFIX = "clt_tx_history_v1_";
  const SERVICE_OVERRIDE_PREFIX = "clt_service_wallet_v1_";

  const state = {
    ethereumProvider: null,
    provider: null,
    signer: null,
    readContract: null,
    writeContract: null,
    account: null,
    chainId: null,
    decimals: 18,
    symbol: "CLT",
    tokenName: "Campus Loyalty Token",
    totalSupplyRaw: 0n,
    connectedBalanceRaw: 0n,
    serviceWallet: "",
    serviceWalletBalanceRaw: null,
    contractAddress: "",
    contractValid: false,
    selectedOfferId: null,
    isBusy: false,
    manuallyDisconnected: false
  };

  // EIP-6963 multi-wallet discovery (ensures we pick MetaMask even if other wallets are installed)
  const discoveredProviders = [];
  window.addEventListener("eip6963:announceProvider", (event) => {
    if (event.detail && event.detail.provider) {
      discoveredProviders.push(event.detail);
    }
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));

  function getEthereumProvider() {
    if (state.ethereumProvider) return state.ethereumProvider;

    // 1. Prefer MetaMask from EIP-6963 discovery
    const eipMetaMask = discoveredProviders.find((d) =>
      /metamask/i.test(d.info?.rdns || "") || /metamask/i.test(d.info?.name || "")
    );
    if (eipMetaMask) {
      state.ethereumProvider = eipMetaMask.provider;
      return state.ethereumProvider;
    }

    // 2. If multiple legacy providers exist, prefer the one flagged isMetaMask (and not Brave/Coinbase hijack)
    if (window.ethereum?.providers && Array.isArray(window.ethereum.providers)) {
      const mm = window.ethereum.providers.find((p) => p.isMetaMask && !p.isBraveWallet && !p.isCoinbaseWallet)
        || window.ethereum.providers.find((p) => p.isMetaMask)
        || window.ethereum.providers[0];
      if (mm) {
        state.ethereumProvider = mm;
        return mm;
      }
    }

    // 3. Fallback to standard injected window.ethereum or first EIP-6963 provider
    if (window.ethereum) {
      state.ethereumProvider = window.ethereum;
      return window.ethereum;
    }
    if (discoveredProviders.length > 0) {
      state.ethereumProvider = discoveredProviders[0].provider;
      return state.ethereumProvider;
    }
    return null;
  }

  const el = {};

  function cacheElements() {
    [
      "networkBadge", "networkLabel", "connectWalletBtn", "disconnectWalletBtn",
      "globalAlert", "globalAlertTitle", "globalAlertMessage", "globalAlertActions",
      "heroContractAddr", "heroChainId", "connectedBalanceDisplay", "connectedAddrShort",
      "tokenNameDisplay", "tokenSymbolDisplay", "totalSupplyDisplay",
      "txStatusCard", "txStateBadge", "txStatusTitle", "txStatusMessage", "txStatusMeta", "closeTxBannerBtn",
      "catalogServiceWallet", "rewardGrid",
      "previewStateTag", "emptyRedemptionState", "activeRedemptionSummary",
      "previewOfferCategory", "previewOfferTitle", "previewOfferNote", "previewOfferPrice",
      "previewFromAddr", "previewToAddr", "previewCurrentBal", "previewProjectedBal",
      "confirmRedemptionBtn", "cancelRedemptionBtn", "refreshBalancesBtn",
      "serviceWalletBalance", "serviceWalletOverride", "applyServiceWalletBtn",
      "transferForm", "transferTo", "transferAmount", "transferSubmitBtn",
      "lookupBalanceForm", "lookupAddress", "lookupBalanceBtn",
      "lookupBalanceResult", "lookupBalanceValue", "lookupBalanceAddr",
      "metaName", "metaSymbol", "metaDecimals", "metaSupply",
      "approveForm", "approveSpender", "approveAmount", "approveSubmitBtn", "revokeBtn",
      "allowanceLookupForm", "allowOwner", "allowSpender", "allowanceLookupBtn",
      "allowanceResult", "allowanceResultValue", "allowanceResultPair",
      "transferFromForm", "tfOwner", "tfRecipient", "tfAmount", "transferFromSubmitBtn",
      "historyTableBody", "clearHistoryBtn"
    ].forEach((id) => {
      el[id] = document.getElementById(id);
    });
  }

  // ---------- Helpers ----------
  function shortAddr(addr) {
    if (!addr || addr.length < 12) return addr || "—";
    return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
  }

  function formatClt(rawValue, decimals = state.decimals) {
    if (rawValue === null || rawValue === undefined) return "—";
    const formatted = ethers.formatUnits(rawValue, decimals);
    const [intPart, fracPart = ""] = formatted.split(".");
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const trimmedFrac = fracPart.replace(/0+$/, "").slice(0, 4);
    return `${trimmedFrac ? `${grouped}.${trimmedFrac}` : grouped} ${state.symbol}`;
  }

  function parseCltAmount(inputStr, { allowZero = false } = {}) {
    const raw = (inputStr ?? "").toString().trim();
    if (!raw) throw new Error("Please enter a CLT amount.");
    if (!/^\d+(\.\d+)?$/.test(raw)) {
      throw new Error("Amount must be a positive number without symbols or negative signs.");
    }
    const [, frac = ""] = raw.split(".");
    if (frac.length > state.decimals) {
      throw new Error(`Amount cannot have more than ${state.decimals} decimal places.`);
    }
    const parsed = ethers.parseUnits(raw, state.decimals);
    if (!allowZero && parsed <= 0n) {
      throw new Error("Amount must be greater than 0 CLT.");
    }
    return parsed;
  }

  function validateAddress(addrStr, label = "address") {
    const raw = (addrStr ?? "").toString().trim();
    if (!raw) throw new Error(`Please enter a ${label}.`);
    if (!ethers.isAddress(raw)) {
      throw new Error(`Invalid Ethereum ${label}: "${raw}".`);
    }
    const checksummed = ethers.getAddress(raw);
    if (checksummed === ethers.ZeroAddress) {
      throw new Error(`Zero address (0x000…000) is not allowed for ${label}.`);
    }
    return checksummed;
  }

  function getConfig() {
    return window.CLT_CONTRACT_CONFIG || { abi: [], networks: {} };
  }

  function getNetworkConfig(chainId) {
    const cfg = getConfig();
    if (!chainId) return null;
    return (cfg.networks && cfg.networks[String(chainId)]) || null;
  }

  function getExplorerUrl(chainId, kind, value) {
    const supported = SUPPORTED_CHAINS[chainId];
    if (!supported || !supported.explorerBaseUrl || !value) return "";
    return `${supported.explorerBaseUrl}/${kind}/${value}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // ---------- UI Alerts & Transaction Feedback ----------
  function showAlert(type, title, message, actions = []) {
    el.globalAlert.className = `alert alert-${type}`;
    el.globalAlertTitle.textContent = title;
    el.globalAlertMessage.textContent = message;
    el.globalAlertActions.innerHTML = "";
    actions.forEach(({ label, onClick, variant = "btn-secondary" }) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `btn btn-sm ${variant}`;
      btn.textContent = label;
      btn.addEventListener("click", onClick);
      el.globalAlertActions.appendChild(btn);
    });
  }

  function hideAlert() {
    el.globalAlert.className = "alert hidden";
  }

  function showTxStatus(kind, title, message, metaHtml = "") {
    el.txStatusCard.className = `tx-banner state-${kind}`;
    el.txStateBadge.className = `tx-pill tx-${kind}`;
    el.txStateBadge.textContent =
      kind === "pending" ? "Pending" : kind === "confirmed" ? "Confirmed" : "Rejected / Error";
    el.txStatusTitle.textContent = title;
    el.txStatusMessage.textContent = message;
    if (metaHtml) {
      el.txStatusMeta.innerHTML = metaHtml;
      el.txStatusMeta.classList.remove("hidden");
    } else {
      el.txStatusMeta.classList.add("hidden");
      el.txStatusMeta.innerHTML = "";
    }
  }

  function setBusy(busy) {
    state.isBusy = busy;
    [
      "confirmRedemptionBtn",
      "transferSubmitBtn",
      "approveSubmitBtn",
      "revokeBtn",
      "transferFromSubmitBtn",
      "connectWalletBtn"
    ].forEach((id) => {
      if (el[id]) el[id].disabled = busy;
    });
  }

  function parseWalletError(err) {
    if (!err) return "Unknown transaction error.";
    if (err.code === "ACTION_REJECTED" || err.code === 4001) {
      return "Transaction was rejected in MetaMask. No funds or allowances were changed.";
    }
    if (err.code === "INSUFFICIENT_FUNDS") {
      return "Insufficient ETH for gas fee in the connected wallet.";
    }
    // Attempt decoding OpenZeppelin ERC-20 custom errors
    const errorData = err.data || err.info?.error?.data;
    if (errorData && state.readContract) {
      try {
        const decoded = state.readContract.interface.parseError(errorData);
        if (decoded) {
          if (decoded.name === "ERC20InsufficientBalance") {
            const [, bal, needed] = decoded.args;
            return `Insufficient CLT balance: wallet has ${formatClt(bal)}, but ${formatClt(needed)} is required.`;
          }
          if (decoded.name === "ERC20InsufficientAllowance") {
            const [, allow, needed] = decoded.args;
            return `Insufficient allowance: remaining approved limit is ${formatClt(allow)}, but ${formatClt(needed)} was requested.`;
          }
          if (decoded.name === "ERC20InvalidReceiver") {
            return "Invalid receiver address (zero address is rejected by ERC-20).";
          }
          if (decoded.name === "ERC20InvalidSpender") {
            return "Invalid spender address (zero address is rejected by ERC-20).";
          }
          return `Contract reverted with ${decoded.name}.`;
        }
      } catch {
        // Fall through to generic message
      }
    }
    const raw = (err.shortMessage || err.reason || err.message || "").toString();
    if (/ERC20InsufficientBalance/i.test(raw)) {
      return "Insufficient CLT balance for this transfer.";
    }
    if (/ERC20InsufficientAllowance/i.test(raw)) {
      return "Insufficient allowance for this delegated transfer.";
    }
    if (/user rejected/i.test(raw)) {
      return "Request rejected by user in MetaMask.";
    }
    return raw || "Transaction failed.";
  }

  // ---------- History Persistence ----------
  function historyKey() {
    return `${HISTORY_STORAGE_PREFIX}${state.chainId || "disconnected"}`;
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(historyKey());
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveHistory(items) {
    try {
      localStorage.setItem(historyKey(), JSON.stringify(items.slice(0, 40)));
    } catch {
      // Ignore storage quota issues
    }
  }

  function recordHistory(entry) {
    const items = loadHistory();
    const record = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      ...entry
    };
    items.unshift(record);
    saveHistory(items);
    renderHistory();
    return record.id;
  }

  function updateHistory(id, patch) {
    const items = loadHistory();
    const idx = items.findIndex((x) => x.id === id);
    if (idx >= 0) {
      items[idx] = { ...items[idx], ...patch };
      saveHistory(items);
      renderHistory();
    }
  }

  function renderHistory() {
    const items = loadHistory();
    if (!items.length) {
      el.historyTableBody.innerHTML =
        '<tr><td colspan="6" class="empty-table-cell">No transactions recorded yet in this session.</td></tr>';
      return;
    }

    el.historyTableBody.innerHTML = items
      .map((item) => {
        const statusClass =
          item.status === "Confirmed"
            ? "tx-confirmed"
            : item.status === "Pending"
            ? "tx-pending"
            : item.status === "Cancelled"
            ? "tag-neutral"
            : "tx-rejected";

        const explorer = item.txHash ? getExplorerUrl(state.chainId, "tx", item.txHash) : "";
        const hashCell = item.txHash
          ? explorer
            ? `<a class="hash-link" href="${escapeHtml(explorer)}" target="_blank" rel="noopener noreferrer">${escapeHtml(shortAddr(item.txHash))} ↗</a>`
            : `<code>${escapeHtml(shortAddr(item.txHash))}</code>`
          : `<span class="muted">—</span>`;

        const gasBlock =
          item.blockNumber !== undefined
            ? `Block #${escapeHtml(item.blockNumber)}<br><span class="muted small-text">Gas: ${escapeHtml(item.gasUsed || "—")}</span>`
            : `<span class="muted">—</span>`;

        return `
          <tr>
            <td>${escapeHtml(item.timestamp)}</td>
            <td><strong>${escapeHtml(item.action)}</strong></td>
            <td>${escapeHtml(item.details)}</td>
            <td><span class="tx-pill ${statusClass}">${escapeHtml(item.status)}</span></td>
            <td>${gasBlock}</td>
            <td>${hashCell}</td>
          </tr>
        `;
      })
      .join("");
  }

  // ---------- Reward Catalog & Redemption Preview ----------
  function renderRewardCatalog() {
    el.rewardGrid.innerHTML = REWARD_CATALOG.map((offer) => {
      const isSelected = state.selectedOfferId === offer.id;
      return `
        <article class="reward-tile ${isSelected ? "selected" : ""}">
          <div class="reward-top">
            <div class="reward-icon" aria-hidden="true">${offer.icon}</div>
            <span class="reward-price-pill">${offer.price} CLT</span>
          </div>
          <div>
            <span class="reward-category">${escapeHtml(offer.category)}</span>
            <h3>${escapeHtml(offer.title)}</h3>
          </div>
          <p>${escapeHtml(offer.description)}</p>
          <div class="reward-foot">
            <button type="button" class="btn ${isSelected ? "btn-secondary" : "btn-primary"} btn-block" data-offer-id="${offer.id}">
              ${isSelected ? "Selected — View Preview" : "Select & Preview"}
            </button>
            <span class="fictional-label">Fictional demo offer • no real delivery</span>
          </div>
        </article>
      `;
    }).join("");

    el.rewardGrid.querySelectorAll("[data-offer-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedOfferId = btn.getAttribute("data-offer-id");
        renderRewardCatalog();
        renderRedemptionPreview();
        document.getElementById("redemption").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  function renderRedemptionPreview() {
    const offer = REWARD_CATALOG.find((o) => o.id === state.selectedOfferId);
    el.catalogServiceWallet.textContent = state.serviceWallet ? shortAddr(state.serviceWallet) : "Not configured";
    el.catalogServiceWallet.title = state.serviceWallet || "";

    if (!offer) {
      el.previewStateTag.textContent = "No offer selected";
      el.previewStateTag.className = "tag tag-neutral";
      el.emptyRedemptionState.classList.remove("hidden");
      el.activeRedemptionSummary.classList.add("hidden");
      return;
    }

    el.previewStateTag.textContent = "Awaiting Confirmation";
    el.previewStateTag.className = "tag tag-coral";
    el.emptyRedemptionState.classList.add("hidden");
    el.activeRedemptionSummary.classList.remove("hidden");

    el.previewOfferCategory.textContent = offer.category;
    el.previewOfferTitle.textContent = offer.title;
    el.previewOfferNote.textContent = offer.description;
    el.previewOfferPrice.textContent = offer.price;
    el.previewFromAddr.textContent = state.account ? state.account : "Connect wallet first";
    el.previewToAddr.textContent = state.serviceWallet || "Not configured";

    const offerRaw = ethers.parseUnits(String(offer.price), state.decimals);
    if (state.account && state.contractValid) {
      el.previewCurrentBal.textContent = formatClt(state.connectedBalanceRaw);
      const after = state.connectedBalanceRaw - offerRaw;
      if (after < 0n) {
        el.previewProjectedBal.textContent = `Insufficient balance (need ${offer.price} ${state.symbol})`;
        el.previewProjectedBal.style.color = "#b4232c";
      } else {
        el.previewProjectedBal.textContent = formatClt(after);
        el.previewProjectedBal.style.color = "#12704a";
      }
    } else {
      el.previewCurrentBal.textContent = "Connect wallet to calculate";
      el.previewProjectedBal.textContent = "—";
      el.previewProjectedBal.style.color = "";
    }
  }

  // ---------- Wallet & Contract Connection ----------
  function ensureMetaMask({ userInitiated = false } = {}) {
    const eth = getEthereumProvider();
    if (!eth) {
      const isFileProtocol = window.location.protocol === "file:";
      const msg = isFileProtocol
        ? "MetaMask does not inject on file:// pages. Open http://127.0.0.1:5173 (local server) or your deployed Vercel HTTPS URL in Chrome/Edge."
        : "Install or enable the MetaMask browser extension in this browser profile, refresh the page, and click Connect Wallet. (Incognito and editor preview panes block extensions by default.)";
      showAlert("danger", "MetaMask Not Detected", msg);
      if (userInitiated) {
        showTxStatus("rejected", "Cannot Connect — MetaMask Not Detected", msg);
      }
      return null;
    }
    return eth;
  }

  function updateNetworkBadge() {
    if (!state.account && !state.chainId) {
      el.networkBadge.className = "badge badge-neutral";
      el.networkLabel.textContent = "Not connected";
      return;
    }
    const supported = SUPPORTED_CHAINS[state.chainId];
    if (supported && state.contractValid) {
      el.networkBadge.className = "badge badge-ok";
      el.networkLabel.textContent = `${supported.name} (${state.chainId})`;
    } else if (supported) {
      el.networkBadge.className = "badge badge-warn";
      el.networkLabel.textContent = `${supported.name} — No Contract`;
    } else {
      el.networkBadge.className = "badge badge-warn";
      el.networkLabel.textContent = `Unsupported (${state.chainId})`;
    }
  }

  async function switchNetwork(targetChainId) {
    const eth = ensureMetaMask({ userInitiated: true });
    if (!eth) return;
    const cfg = SUPPORTED_CHAINS[targetChainId];
    if (!cfg) return;
    try {
      await eth.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: cfg.chainIdHex }]
      });
    } catch (err) {
      if (err.code === 4902) {
        try {
          await eth.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: cfg.chainIdHex,
                chainName: cfg.name,
                rpcUrls: cfg.rpcUrls,
                nativeCurrency: cfg.nativeCurrency,
                blockExplorerUrls: cfg.explorerBaseUrl ? [cfg.explorerBaseUrl] : []
              }
            ]
          });
        } catch (addErr) {
          showTxStatus("rejected", "Network Switch Rejected", parseWalletError(addErr));
        }
      } else {
        showTxStatus("rejected", "Network Switch Failed", parseWalletError(err));
      }
    }
  }

  function loadServiceWalletForChain(chainId, netCfg) {
    try {
      const saved = localStorage.getItem(`${SERVICE_OVERRIDE_PREFIX}${chainId}`);
      if (saved && ethers.isAddress(saved)) {
        state.serviceWallet = ethers.getAddress(saved);
        el.serviceWalletOverride.value = state.serviceWallet;
        return;
      }
    } catch {
      // ignore
    }
    state.serviceWallet = (netCfg && netCfg.serviceWallet) || "";
    el.serviceWalletOverride.value = state.serviceWallet;
  }

  function resetTokenUI() {
    el.connectedBalanceDisplay.textContent = "—";
    el.connectedAddrShort.textContent = state.account ? shortAddr(state.account) : "Connect MetaMask to view";
    el.totalSupplyDisplay.textContent = "—";
    el.heroContractAddr.textContent = "Not deployed on active network";
    el.heroChainId.textContent = state.chainId ? String(state.chainId) : "—";
    el.metaName.textContent = "—";
    el.metaSymbol.textContent = "—";
    el.metaDecimals.textContent = "—";
    el.metaSupply.textContent = "—";
    el.serviceWalletBalance.textContent = "—";
    renderRedemptionPreview();
  }

  async function syncConnectionState({ requestAccounts = false } = {}) {
    const eth = ensureMetaMask({ userInitiated: requestAccounts });
    if (!eth) {
      resetTokenUI();
      return;
    }

    if (requestAccounts) {
      el.connectWalletBtn.disabled = true;
      el.connectWalletBtn.textContent = "Connecting…";
      showTxStatus(
        "pending",
        "Waiting for MetaMask Connection",
        "If no popup appears, click the MetaMask fox icon in your browser toolbar and unlock/approve this site."
      );
    }

    try {
      attachProviderListeners(eth);
      state.provider = new ethers.BrowserProvider(eth);
      const accounts = requestAccounts
        ? await eth.request({ method: "eth_requestAccounts" })
        : await eth.request({ method: "eth_accounts" });

      if (!accounts || accounts.length === 0 || state.manuallyDisconnected) {
        state.account = null;
        state.signer = null;
        state.writeContract = null;
        state.contractValid = false;
        el.connectWalletBtn.textContent = "Connect Wallet";
        el.connectWalletBtn.disabled = false;
        el.disconnectWalletBtn.classList.add("hidden");
        updateNetworkBadge();
        resetTokenUI();
        renderHistory();
        return;
      }

      if (requestAccounts) {
        el.txStatusCard.classList.add("hidden");
      }

      state.account = ethers.getAddress(accounts[0]);
      state.signer = await state.provider.getSigner();
      const network = await state.provider.getNetwork();
      state.chainId = Number(network.chainId);

      el.connectWalletBtn.textContent = shortAddr(state.account);
      el.connectWalletBtn.disabled = false;
      el.disconnectWalletBtn.classList.remove("hidden");
      el.heroChainId.textContent = String(state.chainId);
      el.connectedAddrShort.textContent = state.account;

      // Pre-fill owner helper fields smoothly when empty
      if (!el.allowOwner.value) el.allowOwner.value = state.account;

      const supported = SUPPORTED_CHAINS[state.chainId];
      if (!supported) {
        state.contractValid = false;
        updateNetworkBadge();
        resetTokenUI();
        showAlert(
          "warn",
          "Unsupported Network Detected",
          `Your wallet is connected to Chain ID ${state.chainId}. Switch to Hardhat Local (31337) or Ethereum Sepolia (11155111).`,
          [
            { label: "Switch to Hardhat Local", onClick: () => switchNetwork(31337), variant: "btn-secondary" },
            { label: "Switch to Sepolia", onClick: () => switchNetwork(11155111), variant: "btn-primary" }
          ]
        );
        renderHistory();
        return;
      }

      const cfg = getConfig();
      const netCfg = getNetworkConfig(state.chainId);
      loadServiceWalletForChain(state.chainId, netCfg);

      if (!netCfg || !netCfg.contractAddress || !cfg.abi || cfg.abi.length === 0) {
        state.contractValid = false;
        state.contractAddress = "";
        updateNetworkBadge();
        resetTokenUI();
        showAlert(
          "warn",
          `No CLT Deployment Configured for ${supported.name}`,
          `Deploy CampusLoyaltyToken to chain ${state.chainId} using 'scripts/deploy.js' to regenerate frontend/config/contract-config.js.`
        );
        renderHistory();
        return;
      }

      // Guard against stale contract configuration (e.g. restarted local Hardhat node)
      const bytecode = await state.provider.getCode(netCfg.contractAddress);
      if (!bytecode || bytecode === "0x") {
        state.contractValid = false;
        state.contractAddress = netCfg.contractAddress;
        updateNetworkBadge();
        resetTokenUI();
        showAlert(
          "danger",
          "Stale Contract Configuration Detected",
          `No contract bytecode exists at ${netCfg.contractAddress} on ${supported.name} (${state.chainId}). If you restarted your local Hardhat node, re-run 'npm run deploy:local' and refresh this page.`
        );
        renderHistory();
        return;
      }

      state.contractAddress = netCfg.contractAddress;
      state.readContract = new ethers.Contract(netCfg.contractAddress, cfg.abi, state.provider);
      state.writeContract = new ethers.Contract(netCfg.contractAddress, cfg.abi, state.signer);
      state.contractValid = true;

      hideAlert();
      updateNetworkBadge();
      await refreshAllOnChainState();
      renderHistory();
    } catch (err) {
      el.connectWalletBtn.textContent = state.account ? shortAddr(state.account) : "Connect Wallet";
      el.connectWalletBtn.disabled = false;
      if (err.code === 4001) {
        showTxStatus("rejected", "Connection Rejected", "MetaMask connection request was declined.");
      } else if (err.code === -32002) {
        const msg = "A MetaMask connection request is already waiting. Click the MetaMask fox icon in your browser toolbar to approve or dismiss it.";
        showAlert("warn", "Pending MetaMask Request", msg);
        showTxStatus("pending", "Pending MetaMask Request", msg);
      } else {
        const msg = parseWalletError(err);
        showAlert("danger", "Connection Error", msg);
        showTxStatus("rejected", "Connection Error", msg);
      }
    }
  }

  async function refreshAllOnChainState() {
    if (!state.contractValid || !state.readContract) return;

    const [name, symbol, decimals, supply, acctBal] = await Promise.all([
      state.readContract.name(),
      state.readContract.symbol(),
      state.readContract.decimals(),
      state.readContract.totalSupply(),
      state.account ? state.readContract.balanceOf(state.account) : Promise.resolve(0n)
    ]);

    state.tokenName = name;
    state.symbol = symbol;
    state.decimals = Number(decimals);
    state.totalSupplyRaw = supply;
    state.connectedBalanceRaw = acctBal;

    el.tokenNameDisplay.textContent = name;
    el.tokenSymbolDisplay.textContent = `Symbol: ${symbol} • ${decimals} decimals`;
    el.totalSupplyDisplay.textContent = formatClt(supply, state.decimals);
    el.connectedBalanceDisplay.textContent = state.account ? formatClt(acctBal, state.decimals) : "—";
    el.heroContractAddr.textContent = shortAddr(state.contractAddress);
    el.heroContractAddr.title = state.contractAddress;

    el.metaName.textContent = name;
    el.metaSymbol.textContent = symbol;
    el.metaDecimals.textContent = String(decimals);
    el.metaSupply.textContent = formatClt(supply, state.decimals);

    if (state.serviceWallet && ethers.isAddress(state.serviceWallet)) {
      const sBal = await state.readContract.balanceOf(state.serviceWallet);
      state.serviceWalletBalanceRaw = sBal;
      el.serviceWalletBalance.textContent = formatClt(sBal, state.decimals);
    } else {
      el.serviceWalletBalance.textContent = "Not set";
    }

    renderRedemptionPreview();
  }

  function ensureReadyForWrite() {
    if (!getEthereumProvider()) {
      throw new Error("MetaMask is required to sign transactions.");
    }
    if (!state.account || !state.signer) {
      throw new Error("Connect your MetaMask wallet first.");
    }
    if (!SUPPORTED_CHAINS[state.chainId]) {
      throw new Error("Switch to Hardhat Local (31337) or Ethereum Sepolia (11155111) before submitting.");
    }
    if (!state.contractValid || !state.writeContract) {
      throw new Error("Contract is not deployed or configuration is stale on the active network.");
    }
    if (state.isBusy) {
      throw new Error("A transaction is already in progress. Please wait for it to finish.");
    }
  }

  function ensureReadyForRead() {
    if (!state.contractValid || !state.readContract) {
      throw new Error("Connect MetaMask on a supported network with a deployed CLT contract first.");
    }
  }

  // ---------- Generic Write Runner with Full Feedback ----------
  async function runContractWrite({ actionLabel, details, txPromiseFactory, onConfirmed }) {
    let historyId = null;
    try {
      ensureReadyForWrite();
      setBusy(true);

      showTxStatus("pending", `${actionLabel} — Confirm in MetaMask`, "Please review and confirm the transaction in your wallet.");
      const tx = await txPromiseFactory();

      historyId = recordHistory({
        action: actionLabel,
        details,
        status: "Pending",
        txHash: tx.hash
      });

      const pendingLink = getExplorerUrl(state.chainId, "tx", tx.hash);
      showTxStatus(
        "pending",
        `${actionLabel} — Waiting for Block Confirmation`,
        "Transaction broadcast to the network. Waiting for receipt…",
        `<span><strong>Tx:</strong> <code>${escapeHtml(tx.hash)}</code></span>` +
          (pendingLink ? `<a href="${escapeHtml(pendingLink)}" target="_blank" rel="noopener noreferrer">View on Sepolia Etherscan ↗</a>` : "")
      );

      const receipt = await tx.wait();
      const effectiveGasPrice = receipt.gasPrice ?? 0n;
      const feeEth = ethers.formatEther(receipt.gasUsed * effectiveGasPrice);
      const confirmedLink = getExplorerUrl(state.chainId, "tx", receipt.hash);

      updateHistory(historyId, {
        status: "Confirmed",
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString()
      });

      showTxStatus(
        "confirmed",
        `${actionLabel} Confirmed`,
        details,
        `<span><strong>Tx:</strong> <code>${escapeHtml(receipt.hash)}</code></span>` +
          `<span><strong>Block:</strong> #${escapeHtml(receipt.blockNumber)}</span>` +
          `<span><strong>Gas Used:</strong> ${escapeHtml(receipt.gasUsed.toString())}</span>` +
          `<span><strong>Fee:</strong> ${escapeHtml(feeEth)} ETH</span>` +
          (confirmedLink ? `<a href="${escapeHtml(confirmedLink)}" target="_blank" rel="noopener noreferrer">Sepolia Etherscan ↗</a>` : "")
      );

      await refreshAllOnChainState();
      if (onConfirmed) await onConfirmed(receipt);
    } catch (err) {
      const msg = parseWalletError(err);
      if (historyId) {
        updateHistory(historyId, { status: "Rejected" });
      } else {
        recordHistory({ action: actionLabel, details: `${details} — ${msg}`, status: "Rejected" });
      }
      showTxStatus("rejected", `${actionLabel} Failed`, msg);
    } finally {
      setBusy(false);
    }
  }

  // ---------- Event Binding ----------
  function bindEvents() {
    // Active nav highlight on scroll/click
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.addEventListener("click", () => {
        document.querySelectorAll(".nav-link").forEach((n) => n.classList.remove("active"));
        link.classList.add("active");
      });
    });

    el.connectWalletBtn.addEventListener("click", async () => {
      state.manuallyDisconnected = false;
      await syncConnectionState({ requestAccounts: true });
    });

    el.disconnectWalletBtn.addEventListener("click", () => {
      state.manuallyDisconnected = true;
      state.account = null;
      state.signer = null;
      state.writeContract = null;
      state.contractValid = false;
      el.connectWalletBtn.textContent = "Connect Wallet";
      el.disconnectWalletBtn.classList.add("hidden");
      hideAlert();
      updateNetworkBadge();
      resetTokenUI();
      showTxStatus(
        "pending",
        "Wallet Disconnected",
        "Disconnected from this interface. To revoke site permissions completely, disconnect inside MetaMask Connected Sites."
      );
    });

    el.closeTxBannerBtn.addEventListener("click", () => {
      el.txStatusCard.classList.add("hidden");
    });

    el.refreshBalancesBtn.addEventListener("click", async () => {
      try {
        ensureReadyForRead();
        await refreshAllOnChainState();
      } catch (err) {
        showTxStatus("rejected", "Refresh Failed", parseWalletError(err));
      }
    });

    el.applyServiceWalletBtn.addEventListener("click", async () => {
      try {
        const addr = validateAddress(el.serviceWalletOverride.value, "service test wallet address");
        state.serviceWallet = addr;
        el.serviceWalletOverride.value = addr;
        if (state.chainId) {
          localStorage.setItem(`${SERVICE_OVERRIDE_PREFIX}${state.chainId}`, addr);
        }
        await refreshAllOnChainState();
        showTxStatus("confirmed", "Service Wallet Updated", `Reward redemptions will preview transfers to ${shortAddr(addr)}.`);
      } catch (err) {
        showTxStatus("rejected", "Invalid Service Wallet", err.message);
      }
    });

    // Redemption Confirm
    el.confirmRedemptionBtn.addEventListener("click", async () => {
      const offer = REWARD_CATALOG.find((o) => o.id === state.selectedOfferId);
      if (!offer) {
        showTxStatus("rejected", "No Offer Selected", "Choose an offer from the Reward catalog first.");
        return;
      }
      let target;
      let amountRaw;
      try {
        ensureReadyForWrite();
        target = validateAddress(state.serviceWallet, "service test wallet address");
        amountRaw = ethers.parseUnits(String(offer.price), state.decimals);
        if (state.connectedBalanceRaw < amountRaw) {
          throw new Error(
            `Insufficient balance to redeem "${offer.title}". You hold ${formatClt(state.connectedBalanceRaw)} and need ${offer.price} ${state.symbol}.`
          );
        }
      } catch (err) {
        recordHistory({
          action: "Redemption Blocked",
          details: `${offer.title} (${offer.price} CLT) — ${err.message}`,
          status: "Rejected"
        });
        showTxStatus("rejected", "Cannot Redeem Offer", err.message);
        return;
      }

      await runContractWrite({
        actionLabel: `Redeem ${offer.price} CLT`,
        details: `${offer.title} (${offer.price} CLT) -> ${shortAddr(target)}`,
        txPromiseFactory: () => state.writeContract.transfer(target, amountRaw),
        onConfirmed: () => {
          state.selectedOfferId = null;
          renderRewardCatalog();
          renderRedemptionPreview();
        }
      });
    });

    // Redemption Cancel (NO transaction sent!)
    el.cancelRedemptionBtn.addEventListener("click", () => {
      const offer = REWARD_CATALOG.find((o) => o.id === state.selectedOfferId);
      state.selectedOfferId = null;
      renderRewardCatalog();
      renderRedemptionPreview();
      if (offer) {
        recordHistory({
          action: "Redemption Cancelled",
          details: `${offer.title} (${offer.price} CLT) — cancelled before signing (0 tx sent)`,
          status: "Cancelled"
        });
      }
      showTxStatus(
        "pending",
        "Redemption Cancelled",
        "Selection cleared. No MetaMask prompt was opened and no blockchain transaction was sent."
      );
    });

    // Direct Transfer
    el.transferForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        ensureReadyForWrite();
        const to = validateAddress(el.transferTo.value, "recipient address");
        const amount = parseCltAmount(el.transferAmount.value);
        if (state.connectedBalanceRaw < amount) {
          throw new Error(
            `Insufficient CLT balance: wallet holds ${formatClt(state.connectedBalanceRaw)}, tried to send ${formatClt(amount)}.`
          );
        }
        await runContractWrite({
          actionLabel: "Direct Transfer",
          details: `${formatClt(amount)} from ${shortAddr(state.account)} -> ${shortAddr(to)}`,
          txPromiseFactory: () => state.writeContract.transfer(to, amount),
          onConfirmed: () => {
            el.transferAmount.value = "";
          }
        });
      } catch (err) {
        showTxStatus("rejected", "Transfer Validation Error", parseWalletError(err));
      }
    });

    // Balance Lookup
    el.lookupBalanceForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        ensureReadyForRead();
        const addr = validateAddress(el.lookupAddress.value, "wallet address");
        const bal = await state.readContract.balanceOf(addr);
        el.lookupBalanceValue.textContent = formatClt(bal);
        el.lookupBalanceAddr.textContent = addr;
        el.lookupBalanceResult.classList.remove("hidden");
      } catch (err) {
        el.lookupBalanceResult.classList.add("hidden");
        showTxStatus("rejected", "Balance Lookup Error", parseWalletError(err));
      }
    });

    // Approve Allowance
    el.approveForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        ensureReadyForWrite();
        const spender = validateAddress(el.approveSpender.value, "spender address");
        const amount = parseCltAmount(el.approveAmount.value, { allowZero: true });
        await runContractWrite({
          actionLabel: amount === 0n ? "Revoke Allowance" : "Approve Allowance",
          details: `${shortAddr(state.account)} sets allowance for ${shortAddr(spender)} to ${formatClt(amount)}`,
          txPromiseFactory: () => state.writeContract.approve(spender, amount),
          onConfirmed: async () => {
            el.allowOwner.value = state.account;
            el.allowSpender.value = spender;
            const latest = await state.readContract.allowance(state.account, spender);
            el.allowanceResultValue.textContent = formatClt(latest);
            el.allowanceResultPair.textContent = `Owner ${shortAddr(state.account)} -> Spender ${shortAddr(spender)}`;
            el.allowanceResult.classList.remove("hidden");
          }
        });
      } catch (err) {
        showTxStatus("rejected", "Approval Validation Error", parseWalletError(err));
      }
    });

    // Quick Revoke Button
    el.revokeBtn.addEventListener("click", async () => {
      try {
        ensureReadyForWrite();
        const spender = validateAddress(el.approveSpender.value, "spender address");
        await runContractWrite({
          actionLabel: "Revoke Allowance",
          details: `${shortAddr(state.account)} revokes allowance for ${shortAddr(spender)} (0 CLT)`,
          txPromiseFactory: () => state.writeContract.approve(spender, 0n),
          onConfirmed: async () => {
            el.approveAmount.value = "0";
            el.allowOwner.value = state.account;
            el.allowSpender.value = spender;
            el.allowanceResultValue.textContent = `0 ${state.symbol}`;
            el.allowanceResultPair.textContent = `Owner ${shortAddr(state.account)} -> Spender ${shortAddr(spender)}`;
            el.allowanceResult.classList.remove("hidden");
          }
        });
      } catch (err) {
        showTxStatus("rejected", "Revoke Validation Error", parseWalletError(err));
      }
    });

    // Allowance Lookup
    el.allowanceLookupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        ensureReadyForRead();
        const owner = validateAddress(el.allowOwner.value, "owner address");
        const spender = validateAddress(el.allowSpender.value, "spender address");
        const allowanceRaw = await state.readContract.allowance(owner, spender);
        el.allowanceResultValue.textContent = formatClt(allowanceRaw);
        el.allowanceResultPair.textContent = `Owner ${shortAddr(owner)} -> Spender ${shortAddr(spender)}`;
        el.allowanceResult.classList.remove("hidden");
      } catch (err) {
        el.allowanceResult.classList.add("hidden");
        showTxStatus("rejected", "Allowance Lookup Error", parseWalletError(err));
      }
    });

    // Delegated Transfer (transferFrom)
    el.transferFromForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        ensureReadyForWrite();
        const owner = validateAddress(el.tfOwner.value, "owner address (A)");
        const recipient = validateAddress(el.tfRecipient.value, "recipient address (C)");
        const amount = parseCltAmount(el.tfAmount.value);

        await runContractWrite({
          actionLabel: "Delegated Transfer",
          details: `${shortAddr(state.account)} moves ${formatClt(amount)} from ${shortAddr(owner)} -> ${shortAddr(recipient)}`,
          txPromiseFactory: () => state.writeContract.transferFrom(owner, recipient, amount),
          onConfirmed: async () => {
            el.tfAmount.value = "";
            const remaining = await state.readContract.allowance(owner, state.account);
            el.allowOwner.value = owner;
            el.allowSpender.value = state.account;
            el.allowanceResultValue.textContent = formatClt(remaining);
            el.allowanceResultPair.textContent = `Owner ${shortAddr(owner)} -> Spender ${shortAddr(state.account)}`;
            el.allowanceResult.classList.remove("hidden");
          }
        });
      } catch (err) {
        showTxStatus("rejected", "Delegated Transfer Error", parseWalletError(err));
      }
    });

    el.clearHistoryBtn.addEventListener("click", () => {
      saveHistory([]);
      renderHistory();
    });
  }

  let providerListenersAttached = false;
  function attachProviderListeners(eth) {
    if (providerListenersAttached || !eth || !eth.on) return;
    providerListenersAttached = true;

    eth.on("accountsChanged", async (accounts) => {
      state.manuallyDisconnected = !accounts || accounts.length === 0;
      await syncConnectionState({ requestAccounts: false });
    });

    eth.on("chainChanged", async () => {
      await syncConnectionState({ requestAccounts: false });
    });
  }

  // ---------- Init ----------
  async function init() {
    cacheElements();
    renderRewardCatalog();
    renderRedemptionPreview();
    bindEvents();

    if (typeof window.ethers === "undefined") {
      showAlert(
        "danger",
        "Missing ethers.js Bundle",
        "Could not load frontend/vendor/ethers.umd.min.js. Run 'npm run sync:vendor' to copy ethers v6.13.5."
      );
      return;
    }

    await syncConnectionState({ requestAccounts: false });
    renderHistory();
  }

  document.addEventListener("DOMContentLoaded", init);
})();

