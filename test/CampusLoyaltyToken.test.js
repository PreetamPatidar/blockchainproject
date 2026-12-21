const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CampusLoyaltyToken (CLT)", function () {
  const TOTAL_SUPPLY = ethers.parseUnits("1000000", 18);
  const toWei = (whole) => ethers.parseUnits(whole.toString(), 18);

  async function deployFixture() {
    const [treasury, delegate, recipient, serviceWallet] = await ethers.getSigners();
    const Token = await ethers.getContractFactory("CampusLoyaltyToken");
    const token = await Token.deploy();
    await token.waitForDeployment();
    return { token, treasury, delegate, recipient, serviceWallet };
  }

  // Test 1: Metadata & initial fixed supply minted once to deployer
  it("1. Sets correct metadata and mints 1,000,000 CLT (18 decimals) to deployer", async function () {
    const { token, treasury, delegate, recipient } = await deployFixture();

    expect(await token.name()).to.equal("Campus Loyalty Token");
    expect(await token.symbol()).to.equal("CLT");
    expect(await token.decimals()).to.equal(18);
    expect(await token.totalSupply()).to.equal(TOTAL_SUPPLY);
    expect(await token.INITIAL_SUPPLY()).to.equal(TOTAL_SUPPLY);

    expect(await token.balanceOf(treasury.address)).to.equal(TOTAL_SUPPLY);
    expect(await token.balanceOf(delegate.address)).to.equal(0n);
    expect(await token.balanceOf(recipient.address)).to.equal(0n);
  });

  // Test 2: Standard transfer
  it("2. Transfers tokens cleanly between accounts and emits Transfer event", async function () {
    const { token, treasury, delegate } = await deployFixture();

    await expect(token.connect(treasury).transfer(delegate.address, toWei(100)))
      .to.emit(token, "Transfer")
      .withArgs(treasury.address, delegate.address, toWei(100));

    expect(await token.balanceOf(treasury.address)).to.equal(toWei(999900));
    expect(await token.balanceOf(delegate.address)).to.equal(toWei(100));
    expect(await token.totalSupply()).to.equal(TOTAL_SUPPLY);
  });

  // Test 3: Approval & allowance lookup
  it("3. Grants allowance without moving balances and emits Approval event", async function () {
    const { token, treasury, delegate } = await deployFixture();

    await expect(token.connect(treasury).approve(delegate.address, toWei(50)))
      .to.emit(token, "Approval")
      .withArgs(treasury.address, delegate.address, toWei(50));

    expect(await token.allowance(treasury.address, delegate.address)).to.equal(toWei(50));
    expect(await token.balanceOf(treasury.address)).to.equal(TOTAL_SUPPLY);
    expect(await token.balanceOf(delegate.address)).to.equal(0n);
  });

  // Test 4: Delegated transfer (transferFrom) updates balances and decrements allowance
  it("4. Executes delegated transferFrom and reduces remaining allowance", async function () {
    const { token, treasury, delegate, recipient } = await deployFixture();

    await token.connect(treasury).transfer(delegate.address, toWei(100));
    await token.connect(treasury).approve(delegate.address, toWei(50));

    await expect(
      token.connect(delegate).transferFrom(treasury.address, recipient.address, toWei(30))
    )
      .to.emit(token, "Transfer")
      .withArgs(treasury.address, recipient.address, toWei(30));

    expect(await token.balanceOf(treasury.address)).to.equal(toWei(999870));
    expect(await token.balanceOf(delegate.address)).to.equal(toWei(100));
    expect(await token.balanceOf(recipient.address)).to.equal(toWei(30));
    expect(await token.allowance(treasury.address, delegate.address)).to.equal(toWei(20));
  });

  // Test 5: Insufficient balance rejection
  it("5. Rejects transfer when sender has insufficient balance", async function () {
    const { token, treasury, delegate, recipient } = await deployFixture();

    await token.connect(treasury).transfer(recipient.address, toWei(30));

    await expect(
      token.connect(recipient).transfer(delegate.address, toWei(31))
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
      .withArgs(recipient.address, toWei(30), toWei(31));

    expect(await token.balanceOf(recipient.address)).to.equal(toWei(30));
    expect(await token.balanceOf(delegate.address)).to.equal(0n);
  });

  // Test 6: Exceeded allowance rejection (including unauthorized third party)
  it("6. Rejects transferFrom exceeding remaining allowance or without approval", async function () {
    const { token, treasury, delegate, recipient } = await deployFixture();

    await token.connect(treasury).approve(delegate.address, toWei(50));
    await token.connect(delegate).transferFrom(treasury.address, recipient.address, toWei(30));

    // Delegate tries 21 when only 20 remains
    await expect(
      token.connect(delegate).transferFrom(treasury.address, recipient.address, toWei(21))
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(delegate.address, toWei(20), toWei(21));

    // Recipient has 0 allowance and tries 31 from treasury
    await expect(
      token.connect(recipient).transferFrom(treasury.address, delegate.address, toWei(31))
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(recipient.address, 0n, toWei(31));

    expect(await token.allowance(treasury.address, delegate.address)).to.equal(toWei(20));
    expect(await token.balanceOf(treasury.address)).to.equal(toWei(999970));
  });

  // Test 7: Revocation & invalid receiver (zero address)
  it("7. Revokes remaining allowance cleanly and rejects zero-address receiver/spender", async function () {
    const { token, treasury, delegate } = await deployFixture();

    await token.connect(treasury).approve(delegate.address, toWei(50));
    await token.connect(treasury).approve(delegate.address, 0n);

    expect(await token.allowance(treasury.address, delegate.address)).to.equal(0n);
    expect(await token.totalSupply()).to.equal(TOTAL_SUPPLY);

    await expect(
      token.connect(delegate).transferFrom(treasury.address, delegate.address, toWei(1))
    ).to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");

    await expect(
      token.connect(treasury).transfer(ethers.ZeroAddress, toWei(10))
    )
      .to.be.revertedWithCustomError(token, "ERC20InvalidReceiver")
      .withArgs(ethers.ZeroAddress);

    await expect(
      token.connect(treasury).approve(ethers.ZeroAddress, toWei(10))
    )
      .to.be.revertedWithCustomError(token, "ERC20InvalidSpender")
      .withArgs(ethers.ZeroAddress);
  });

  // Test 8: Full brief acceptance sequence (A, B, C) end-to-end
  it("8. Passes the exact A/B/C acceptance sequence and preserves fixed supply", async function () {
    const { token, treasury: A, delegate: B, recipient: C } = await deployFixture();

    // Initial
    expect(await token.balanceOf(A.address)).to.equal(toWei(1000000));
    expect(await token.balanceOf(B.address)).to.equal(0n);
    expect(await token.balanceOf(C.address)).to.equal(0n);

    // A -> B: 100
    await token.connect(A).transfer(B.address, toWei(100));
    expect(await token.balanceOf(A.address)).to.equal(toWei(999900));
    expect(await token.balanceOf(B.address)).to.equal(toWei(100));

    // A approves B: 50
    await token.connect(A).approve(B.address, toWei(50));
    expect(await token.allowance(A.address, B.address)).to.equal(toWei(50));

    // B transferFrom A -> C: 30
    await token.connect(B).transferFrom(A.address, C.address, toWei(30));
    expect(await token.balanceOf(A.address)).to.equal(toWei(999870));
    expect(await token.balanceOf(B.address)).to.equal(toWei(100));
    expect(await token.balanceOf(C.address)).to.equal(toWei(30));
    expect(await token.allowance(A.address, B.address)).to.equal(toWei(20));

    // B tries 21; C tries 31 (both rejected)
    await expect(token.connect(B).transferFrom(A.address, C.address, toWei(21))).to.be.reverted;
    await expect(token.connect(C).transfer(A.address, toWei(31))).to.be.reverted;

    // A revokes remaining allowance
    await token.connect(A).approve(B.address, 0n);
    expect(await token.allowance(A.address, B.address)).to.equal(0n);
    expect(await token.totalSupply()).to.equal(TOTAL_SUPPLY);
  });

  // Test 9: Group-specific feature — Reward catalog redemption (5, 10, 20 CLT)
  it("9. Supports group-specific reward redemption (100 CLT -> redeem 10 CLT offer)", async function () {
    const { token, treasury, delegate: participant, serviceWallet } = await deployFixture();

    await token.connect(treasury).transfer(participant.address, toWei(100));
    expect(await token.balanceOf(participant.address)).to.equal(toWei(100));

    await token.connect(participant).transfer(serviceWallet.address, toWei(10));
    expect(await token.balanceOf(participant.address)).to.equal(toWei(90));
    expect(await token.balanceOf(serviceWallet.address)).to.equal(toWei(10));
    expect(await token.totalSupply()).to.equal(TOTAL_SUPPLY);
  });

  // Test 10: Security check — no external mint, burn, or owner functions exposed
  it("10. Exposes no external mint, burn, or ownership functions in ABI", async function () {
    const { token } = await deployFixture();
    const fnNames = token.interface.fragments
      .filter((f) => f.type === "function")
      .map((f) => f.name.toLowerCase());

    expect(fnNames).to.not.include("mint");
    expect(fnNames).to.not.include("burn");
    expect(fnNames).to.not.include("burnfrom");
    expect(fnNames).to.not.include("owner");
    expect(fnNames).to.not.include("transferownership");
    expect(fnNames).to.not.include("renounceownership");
  });
});

