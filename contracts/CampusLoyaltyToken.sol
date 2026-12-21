// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title CampusLoyaltyToken (CLT)
 * @author Group 10 — Blockchain Centre of Excellence, BGI Indore
 * @notice Fixed-supply educational ERC-20 token representing shared campus loyalty credits.
 * @dev Strictly follows the Group 10 project brief:
 *      - Name: "Campus Loyalty Token"
 *      - Symbol: "CLT"
 *      - Decimals: 18 (OpenZeppelin ERC-20 default)
 *      - Fixed Supply: 1,000,000 CLT minted once to the deployer at deployment
 *      - No external mint, burn, payable checkout, or custom ownership functions
 */
contract CampusLoyaltyToken is ERC20 {
    /// @notice Fixed total supply: 1,000,000 CLT in smallest base units (18 decimals).
    uint256 public constant INITIAL_SUPPLY = 1_000_000 * 10 ** 18;

    /**
     * @notice Mints the entire fixed supply of 1,000,000 CLT to the deployer wallet.
     * @dev `_mint` is internal to OpenZeppelin ERC20 and cannot be called externally
     *      after deployment, guaranteeing supply immutability.
     */
    constructor() ERC20("Campus Loyalty Token", "CLT") {
        _mint(msg.sender, INITIAL_SUPPLY);
    }
}

