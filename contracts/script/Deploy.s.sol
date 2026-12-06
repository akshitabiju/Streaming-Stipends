// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {StipendStream} from "../src/StipendStream.sol";
import {MockUSDC} from "../src/MockUSDC.sol";

/// Deploys StipendStream.
///
///   Base Sepolia (chain 84532): uses Circle's testnet USDC.
///   Local anvil  (chain 31337): deploys a MockUSDC first and mints test money
///                                to the first three anvil accounts.
///
/// The signer comes from the command line (--account <keystore> or, for a
/// local chain only, --private-key). No key is ever read from a file here.
contract Deploy is Script {
    /// Circle testnet USDC on Base Sepolia.
    /// Source: https://developers.circle.com/stablecoins/usdc-contract-addresses
    address internal constant BASE_SEPOLIA_USDC = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;

    function run() external returns (StipendStream stream, address token) {
        vm.startBroadcast();
        if (block.chainid == 84532) {
            token = BASE_SEPOLIA_USDC;
        } else if (block.chainid == 31337) {
            MockUSDC mock = new MockUSDC();
            token = address(mock);
            // anvil's well-known default accounts (public test keys, local only)
            mock.mint(0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, 100_000e6);
            mock.mint(0x70997970C51812dc3A010C7d01b50e0d17dc79C8, 1_000e6);
            mock.mint(0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC, 1_000e6);
        } else {
            revert("Deploy: unsupported chain (expected Base Sepolia 84532 or local 31337)");
        }
        stream = new StipendStream(IERC20(token));
        vm.stopBroadcast();

        console2.log("chain id      ", block.chainid);
        console2.log("USDC          ", token);
        console2.log("StipendStream ", address(stream));
    }
}
