// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @notice Builds the on-chain tokenURI (JSON with an embedded SVG) for a stream NFT.
/// @dev    Presentation only: nothing here affects balances. Amounts are shown
///         with 6 decimals (USDC).
library StreamMetadata {
    using Strings for uint256;

    function tokenURI(uint256 id, uint128 deposit, uint128 withdrawn, uint40 startTime, uint40 endTime, bool canceled)
        internal
        view
        returns (string memory)
    {
        string memory status =
            canceled ? "Canceled" : block.timestamp >= endTime ? "Completed" : block.timestamp < startTime ? "Scheduled" : "Streaming";
        string memory amount = formatUnits6(deposit);

        string memory svg = string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">',
            '<rect width="400" height="400" rx="28" fill="#0a1a13"/>',
            '<circle cx="200" cy="150" r="74" fill="none" stroke="#2fe493" stroke-width="6"/>',
            '<path d="M200 150V98M200 150l36 22" stroke="#eafff5" stroke-width="5" stroke-linecap="round"/>',
            '<text x="200" y="272" text-anchor="middle" fill="#eafff5" font-family="sans-serif" font-size="30" font-weight="700">',
            amount,
            " USDC</text>",
            '<text x="200" y="308" text-anchor="middle" fill="#2fe493" font-family="sans-serif" font-size="18">Stipend Stream #',
            id.toString(),
            "</text>",
            '<text x="200" y="340" text-anchor="middle" fill="#84978d" font-family="sans-serif" font-size="15">',
            status,
            "</text></svg>"
        );

        string memory json = string.concat(
            '{"name":"Stipend Stream #',
            id.toString(),
            '","description":"The right to receive a per-second stipend stream. Whoever owns this token can withdraw the unlocked balance.",',
            '"attributes":[{"trait_type":"Status","value":"',
            status,
            '"},{"trait_type":"Deposit (USDC)","value":"',
            amount,
            '"},{"trait_type":"Withdrawn (USDC)","value":"',
            formatUnits6(withdrawn),
            '"},{"display_type":"date","trait_type":"Start","value":',
            uint256(startTime).toString(),
            '},{"display_type":"date","trait_type":"End","value":',
            uint256(endTime).toString(),
            '}],"image":"data:image/svg+xml;base64,',
            Base64.encode(bytes(svg)),
            '"}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(bytes(json)));
    }

    /// @dev 1234500 -> "1.2345", 5000000 -> "5", 1 -> "0.000001"
    function formatUnits6(uint256 value) internal pure returns (string memory) {
        uint256 whole = value / 1e6;
        uint256 frac = value % 1e6;
        if (frac == 0) return whole.toString();
        bytes memory digits = new bytes(6);
        for (uint256 i = 6; i > 0; --i) {
            digits[i - 1] = bytes1(uint8(48 + (frac % 10)));
            frac /= 10;
        }
        uint256 len = 6;
        while (digits[len - 1] == "0") --len;
        bytes memory trimmed = new bytes(len);
        for (uint256 i; i < len; ++i) {
            trimmed[i] = digits[i];
        }
        return string.concat(whole.toString(), ".", string(trimmed));
    }
}
