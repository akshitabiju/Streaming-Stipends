// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @notice Stand-in for USDC, used ONLY in tests and on a local chain.
///         On Base Sepolia the app uses Circle's real testnet USDC instead.
///         6 decimals and EIP-2612 permit, like USDC; anyone can mint.
contract MockUSDC is ERC20, ERC20Permit {
    constructor() ERC20("USDC", "USDC") ERC20Permit("USDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /// @dev Matches Circle USDC, which exposes the EIP-712 version this way.
    function version() external pure returns (string memory) {
        return "1";
    }

    /// @notice Free test money.
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
