// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {StipendStream} from "../src/StipendStream.sol";
import {MockUSDC} from "../src/MockUSDC.sol";

contract StipendStreamTest is Test {
    StipendStream internal stream;
    MockUSDC internal usdc;

    uint256 internal constant PAYER_KEY = 0xA11CE;
    address internal payer = vm.addr(PAYER_KEY);
    address internal intern = makeAddr("intern");
    address internal ta = makeAddr("ta");
    address internal buyer = makeAddr("buyer");
    address internal stranger = makeAddr("stranger");

    uint128 internal constant USDC = 1e6; // one whole USDC
    uint40 internal constant T0 = 1_800_000_000;

    function setUp() public {
        vm.warp(T0);
        usdc = new MockUSDC();
        stream = new StipendStream(IERC20(address(usdc)));
        usdc.mint(payer, 1_000_000 * USDC);
        vm.prank(payer);
        usdc.approve(address(stream), type(uint256).max);
    }

    function _create(address to, uint128 amount, uint40 duration) internal returns (uint256 id) {
        vm.prank(payer);
        id = stream.create(StipendStream.CreateParams(to, amount, 0, uint40(block.timestamp) + duration));
    }

    // ------------------------------------------------------------- create

    function test_create_locksFundsAndMintsNft() public {
        uint256 id = _create(intern, 180 * USDC, 1 hours);
        assertEq(id, 1);
        assertEq(stream.ownerOf(id), intern);
        assertEq(usdc.balanceOf(address(stream)), 180 * USDC);
        assertEq(usdc.balanceOf(payer), (1_000_000 - 180) * USDC);

        StipendStream.StreamView memory v = stream.getStream(id);
        assertEq(v.sender, payer);
        assertEq(v.recipient, intern);
        assertEq(v.startTime, T0);
        assertEq(v.endTime, T0 + 1 hours);
        assertEq(v.deposit, 180 * USDC);
        assertEq(v.streamed, 0);
        assertFalse(v.canceled);
    }

    function test_create_revertsOnBadInput() public {
        vm.startPrank(payer);
        vm.expectRevert(StipendStream.ZeroAddress.selector);
        stream.create(StipendStream.CreateParams(address(0), USDC, 0, T0 + 1));
        vm.expectRevert(StipendStream.ZeroDeposit.selector);
        stream.create(StipendStream.CreateParams(intern, 0, 0, T0 + 1));
        vm.expectRevert(StipendStream.InvalidTimeRange.selector);
        stream.create(StipendStream.CreateParams(intern, USDC, 0, T0)); // ends now
        vm.expectRevert(StipendStream.InvalidTimeRange.selector);
        stream.create(StipendStream.CreateParams(intern, USDC, T0 + 100, T0 + 50)); // end before start
        vm.expectRevert(StipendStream.InvalidTimeRange.selector);
        stream.create(StipendStream.CreateParams(intern, USDC, T0 - 100, T0 - 1)); // entirely in the past
        vm.stopPrank();
    }

    function test_create_revertsWithoutAllowance() public {
        usdc.mint(stranger, 10 * USDC);
        vm.prank(stranger);
        vm.expectRevert();
        stream.create(StipendStream.CreateParams(intern, 10 * USDC, 0, T0 + 1 hours));
    }

    // -------------------------------------------------- per-second maths

    /// 0.05 USDC per second for an hour = 180 USDC, and every second is exact.
    function test_streamsExactlyPerSecond() public {
        uint256 id = _create(intern, 180 * USDC, 1 hours);
        for (uint256 t = 1; t <= 10; ++t) {
            vm.warp(T0 + t);
            assertEq(stream.streamedOf(id), t * 50_000); // 0.05 USDC = 50,000 units
        }
        vm.warp(T0 + 30 minutes);
        assertEq(stream.streamedOf(id), 90 * USDC);
        vm.warp(T0 + 1 hours);
        assertEq(stream.streamedOf(id), 180 * USDC);
        vm.warp(T0 + 30 days);
        assertEq(stream.streamedOf(id), 180 * USDC, "never more than the deposit");
    }

    function test_roundsDownAndLeavesNoDust() public {
        // 1 USDC over 3 seconds does not divide evenly: 333333, 666666, then exactly 1000000
        uint256 id = _create(intern, 1 * USDC, 3);
        vm.warp(T0 + 1);
        assertEq(stream.streamedOf(id), 333_333);
        vm.warp(T0 + 2);
        assertEq(stream.streamedOf(id), 666_666);
        vm.warp(T0 + 3);
        assertEq(stream.streamedOf(id), 1_000_000);

        vm.prank(intern);
        stream.withdrawMax(id);
        assertEq(usdc.balanceOf(intern), 1 * USDC);
        assertEq(usdc.balanceOf(address(stream)), 0, "no dust left in the contract");
    }

    function test_futureStartStreamsNothingUntilStart() public {
        vm.prank(payer);
        uint256 id = stream.create(StipendStream.CreateParams(intern, 100 * USDC, T0 + 1 days, T0 + 2 days));
        vm.warp(T0 + 12 hours);
        assertEq(stream.streamedOf(id), 0);
        vm.warp(T0 + 1 days + 6 hours);
        assertEq(stream.streamedOf(id), 25 * USDC);
    }

    // ------------------------------------------------------------ withdraw

    function test_withdraw_anyTimePartialAndMax() public {
        uint256 id = _create(intern, 180 * USDC, 1 hours);
        vm.warp(T0 + 10 minutes); // 30 USDC unlocked

        vm.prank(intern);
        stream.withdraw(id, 10 * USDC);
        assertEq(usdc.balanceOf(intern), 10 * USDC);
        assertEq(stream.withdrawableOf(id), 20 * USDC);

        vm.warp(T0 + 20 minutes); // 60 unlocked, 10 taken
        vm.prank(intern);
        uint128 got = stream.withdrawMax(id);
        assertEq(got, 50 * USDC);
        assertEq(usdc.balanceOf(intern), 60 * USDC);
        assertEq(stream.withdrawableOf(id), 0);
    }

    function test_withdraw_reverts() public {
        uint256 id = _create(intern, 180 * USDC, 1 hours);
        vm.warp(T0 + 10 minutes);

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(StipendStream.NotRecipient.selector, id, stranger));
        stream.withdraw(id, USDC);

        vm.prank(payer); // the payer cannot pull the recipient's money either
        vm.expectRevert(abi.encodeWithSelector(StipendStream.NotRecipient.selector, id, payer));
        stream.withdrawMax(id);

        vm.startPrank(intern);
        vm.expectRevert(abi.encodeWithSelector(StipendStream.AmountExceedsWithdrawable.selector, 31 * USDC, 30 * USDC));
        stream.withdraw(id, 31 * USDC);
        vm.expectRevert(StipendStream.ZeroAmount.selector);
        stream.withdraw(id, 0);
        vm.stopPrank();

        vm.expectRevert();
        stream.withdrawableOf(999);
    }

    function test_withdrawMax_revertsWhenNothingUnlocked() public {
        uint256 id = _create(intern, 180 * USDC, 1 hours);
        vm.prank(intern);
        vm.expectRevert(StipendStream.ZeroAmount.selector);
        stream.withdrawMax(id);
    }

    // -------------------------------------------------------------- cancel

    function test_cancel_refundsUnstreamedAndRecipientKeepsTheRest() public {
        uint256 id = _create(intern, 300 * USDC, 30 days);
        vm.warp(T0 + 10 days); // 100 unlocked

        uint256 payerBefore = usdc.balanceOf(payer);
        assertEq(stream.refundableOf(id), 200 * USDC);
        vm.prank(payer);
        stream.cancel(id);
        assertEq(usdc.balanceOf(payer) - payerBefore, 200 * USDC);

        // time passing no longer changes anything
        vm.warp(T0 + 30 days);
        assertEq(stream.streamedOf(id), 100 * USDC);
        assertEq(stream.refundableOf(id), 0);
        StipendStream.StreamView memory v = stream.getStream(id);
        assertTrue(v.canceled);
        assertEq(v.endTime, T0 + 10 days);

        vm.prank(intern);
        stream.withdrawMax(id);
        assertEq(usdc.balanceOf(intern), 100 * USDC);
        assertEq(usdc.balanceOf(address(stream)), 0);
    }

    function test_cancel_afterPartialWithdraw() public {
        uint256 id = _create(intern, 300 * USDC, 30 days);
        vm.warp(T0 + 10 days);
        vm.prank(intern);
        stream.withdraw(id, 40 * USDC);

        vm.prank(payer);
        stream.cancel(id);
        assertEq(stream.withdrawableOf(id), 60 * USDC);
        vm.prank(intern);
        stream.withdrawMax(id);
        assertEq(usdc.balanceOf(intern), 100 * USDC);
        assertEq(usdc.balanceOf(address(stream)), 0);
    }

    function test_cancel_beforeStartRefundsEverything() public {
        vm.prank(payer);
        uint256 id = stream.create(StipendStream.CreateParams(intern, 100 * USDC, T0 + 1 days, T0 + 2 days));
        uint256 before = usdc.balanceOf(payer);
        vm.prank(payer);
        stream.cancel(id);
        assertEq(usdc.balanceOf(payer) - before, 100 * USDC);
        assertEq(stream.streamedOf(id), 0);
    }

    function test_cancel_reverts() public {
        uint256 id = _create(intern, 300 * USDC, 30 days);

        vm.prank(intern);
        vm.expectRevert(abi.encodeWithSelector(StipendStream.NotSender.selector, id, intern));
        stream.cancel(id);

        vm.expectRevert(abi.encodeWithSelector(StipendStream.StreamDoesNotExist.selector, 999));
        stream.cancel(999);

        vm.prank(payer);
        stream.cancel(id);
        vm.prank(payer);
        vm.expectRevert(abi.encodeWithSelector(StipendStream.AlreadyCanceled.selector, id));
        stream.cancel(id);

        uint256 done = _create(intern, 10 * USDC, 1 hours);
        vm.warp(block.timestamp + 1 hours);
        vm.prank(payer);
        vm.expectRevert(abi.encodeWithSelector(StipendStream.AlreadyFullyStreamed.selector, done));
        stream.cancel(done);
    }

    // --------------------------------------------------------------- batch

    function _batch() internal view returns (StipendStream.CreateParams[] memory b) {
        b = new StipendStream.CreateParams[](3);
        b[0] = StipendStream.CreateParams(intern, 100 * USDC, 0, T0 + 10 days);
        b[1] = StipendStream.CreateParams(ta, 250 * USDC, 0, T0 + 30 days);
        b[2] = StipendStream.CreateParams(intern, 50 * USDC, T0 + 1 days, T0 + 6 days);
    }

    function test_createBatch_oneTransferManyStreams() public {
        uint256 before = usdc.balanceOf(payer);
        vm.prank(payer);
        uint256 firstId = stream.createBatch(_batch());

        assertEq(firstId, 1);
        assertEq(stream.nextStreamId(), 4);
        assertEq(before - usdc.balanceOf(payer), 400 * USDC);
        assertEq(usdc.balanceOf(address(stream)), 400 * USDC);

        uint256[] memory sent = stream.streamsSentBy(payer);
        assertEq(sent.length, 3);
        uint256[] memory mine = stream.streamsOwnedBy(intern);
        assertEq(mine.length, 2);
        assertEq(stream.streamsOwnedBy(ta).length, 1);

        StipendStream.StreamView[] memory views = stream.getStreams(sent);
        assertEq(views[1].recipient, ta);
        assertEq(views[1].deposit, 250 * USDC);
        assertEq(views[2].startTime, T0 + 1 days);
    }

    function test_createBatch_isAllOrNothing() public {
        StipendStream.CreateParams[] memory b = _batch();
        b[2].deposit = 0; // one bad row
        vm.prank(payer);
        vm.expectRevert(StipendStream.ZeroDeposit.selector);
        stream.createBatch(b);
        assertEq(stream.nextStreamId(), 1, "nothing was created");
        assertEq(usdc.balanceOf(address(stream)), 0);

        vm.prank(payer);
        vm.expectRevert(StipendStream.EmptyBatch.selector);
        stream.createBatch(new StipendStream.CreateParams[](0));
    }

    // -------------------------------------------------------------- permit

    function _signPermit(uint256 value, uint256 deadline) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"),
                payer,
                address(stream),
                value,
                usdc.nonces(payer),
                deadline
            )
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", usdc.DOMAIN_SEPARATOR(), structHash));
        (v, r, s) = vm.sign(PAYER_KEY, digest);
    }

    function test_createBatchWithPermit_noPriorApproval() public {
        vm.prank(payer);
        usdc.approve(address(stream), 0); // start with no allowance at all
        (uint8 v, bytes32 r, bytes32 s) = _signPermit(400 * USDC, T0 + 1 hours);

        vm.prank(payer);
        stream.createBatchWithPermit(_batch(), 400 * USDC, T0 + 1 hours, v, r, s);
        assertEq(usdc.balanceOf(address(stream)), 400 * USDC);
        assertEq(usdc.allowance(payer, address(stream)), 0, "allowance was used up exactly");
    }

    function test_createBatchWithPermit_survivesFrontRunPermit() public {
        vm.prank(payer);
        usdc.approve(address(stream), 0);
        (uint8 v, bytes32 r, bytes32 s) = _signPermit(400 * USDC, T0 + 1 hours);

        // someone copies the signature from the mempool and submits the permit first
        vm.prank(stranger);
        usdc.permit(payer, address(stream), 400 * USDC, T0 + 1 hours, v, r, s);

        vm.prank(payer);
        stream.createBatchWithPermit(_batch(), 400 * USDC, T0 + 1 hours, v, r, s);
        assertEq(usdc.balanceOf(address(stream)), 400 * USDC);
    }

    function test_createBatchWithPermit_badSignatureReverts() public {
        vm.prank(payer);
        usdc.approve(address(stream), 0);
        (uint8 v, bytes32 r, bytes32 s) = _signPermit(1 * USDC, T0 + 1 hours); // signed for too little
        vm.prank(payer);
        vm.expectRevert();
        stream.createBatchWithPermit(_batch(), 1 * USDC, T0 + 1 hours, v, r, s);
    }

    // ----------------------------------------------------------------- NFT

    function test_nft_transferMovesTheRightToWithdraw() public {
        uint256 id = _create(intern, 300 * USDC, 30 days);
        vm.warp(T0 + 10 days);

        vm.prank(intern);
        stream.transferFrom(intern, buyer, id);
        assertEq(stream.ownerOf(id), buyer);
        assertEq(stream.streamsOwnedBy(intern).length, 0);
        assertEq(stream.streamsOwnedBy(buyer)[0], id);

        vm.prank(intern);
        vm.expectRevert(abi.encodeWithSelector(StipendStream.NotRecipient.selector, id, intern));
        stream.withdrawMax(id);

        vm.prank(buyer);
        stream.withdrawMax(id);
        assertEq(usdc.balanceOf(buyer), 100 * USDC);
        assertEq(usdc.balanceOf(intern), 0);

        // the payer can still cancel, and the refund still goes to the payer
        uint256 before = usdc.balanceOf(payer);
        vm.prank(payer);
        stream.cancel(id);
        assertEq(usdc.balanceOf(payer) - before, 200 * USDC);
    }

    function test_nft_approvedOperatorCanWithdrawForOwner() public {
        uint256 id = _create(intern, 300 * USDC, 30 days);
        vm.warp(T0 + 10 days);
        vm.prank(intern);
        stream.approve(stranger, id);
        vm.prank(stranger);
        stream.withdrawMax(id);
        assertEq(usdc.balanceOf(intern), 100 * USDC, "funds always go to the owner");
        assertEq(usdc.balanceOf(stranger), 0);
    }

    function test_nft_tokenUriIsOnChainJson() public {
        uint256 id = _create(intern, 1234500, 1 hours);
        string memory uri = stream.tokenURI(id);
        assertEq(_prefix(uri, 29), "data:application/json;base64,");
        assertEq(stream.name(), "Stipend Stream");
        assertTrue(stream.supportsInterface(0x80ac58cd)); // ERC-721
        vm.expectRevert();
        stream.tokenURI(999);
    }

    function _prefix(string memory s, uint256 n) internal pure returns (string memory) {
        bytes memory b = bytes(s);
        bytes memory out = new bytes(n);
        for (uint256 i; i < n; ++i) {
            out[i] = b[i];
        }
        return string(out);
    }

    // ---------------------------------------------------------------- fuzz

    /// Whatever the amount, duration and timing: the recipient plus the payer
    /// always receive exactly the deposit, and the contract ends up empty.
    function testFuzz_conservation(uint128 deposit, uint40 duration, uint40 withdrawAt, uint40 cancelAt) public {
        deposit = uint128(bound(deposit, 1, 1_000_000 * USDC));
        duration = uint40(bound(duration, 1, 3650 days));
        withdrawAt = uint40(bound(withdrawAt, 0, duration));
        cancelAt = uint40(bound(cancelAt, withdrawAt, uint256(duration) * 2));

        uint256 payerStart = usdc.balanceOf(payer);
        uint256 id = _create(intern, deposit, duration);

        vm.warp(T0 + withdrawAt);
        uint128 available = stream.withdrawableOf(id);
        assertLe(available, deposit);
        if (available > 0) {
            vm.prank(intern);
            stream.withdrawMax(id);
        }

        vm.warp(T0 + cancelAt);
        if (cancelAt < duration) {
            vm.prank(payer);
            stream.cancel(id);
        }
        if (stream.withdrawableOf(id) > 0) {
            vm.prank(intern);
            stream.withdrawMax(id);
        }

        uint256 toIntern = usdc.balanceOf(intern);
        uint256 payerSpent = payerStart - usdc.balanceOf(payer);
        assertEq(toIntern, payerSpent, "what the payer lost is exactly what the intern got");
        assertLe(toIntern, deposit);
        assertEq(usdc.balanceOf(address(stream)), 0, "contract holds nothing afterwards");
        if (cancelAt >= duration) assertEq(toIntern, deposit);
    }

    /// The unlocked amount never decreases and never exceeds the deposit.
    function testFuzz_streamedIsMonotonic(uint128 deposit, uint40 duration, uint40 t1, uint40 t2) public {
        deposit = uint128(bound(deposit, 1, 1_000_000 * USDC));
        duration = uint40(bound(duration, 1, 3650 days));
        t1 = uint40(bound(t1, 0, uint256(duration) * 2));
        t2 = uint40(bound(t2, t1, uint256(duration) * 2));
        uint256 id = _create(intern, deposit, duration);

        vm.warp(T0 + t1);
        uint128 a = stream.streamedOf(id);
        vm.warp(T0 + t2);
        uint128 b = stream.streamedOf(id);
        assertLe(a, b);
        assertLe(b, deposit);
    }

    /// Many streams share one pool of tokens: the contract always holds enough
    /// to pay every recipient and refund every payer.
    function test_solvencyAcrossManyStreams() public {
        vm.prank(payer);
        stream.createBatch(_batch());
        vm.warp(T0 + 3 days);
        vm.prank(payer);
        stream.cancel(2);
        vm.prank(intern);
        stream.withdrawMax(1);
        vm.warp(T0 + 40 days);

        uint256 owed;
        for (uint256 id = 1; id <= 3; ++id) {
            owed += stream.withdrawableOf(id);
        }
        assertEq(usdc.balanceOf(address(stream)), owed, "balance equals exactly what is still owed");
    }
}
