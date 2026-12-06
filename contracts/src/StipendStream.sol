// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {StreamMetadata} from "./StreamMetadata.sol";

/// @title StipendStream — pay stipends by the second
/// @notice A payer locks an ERC-20 token (USDC) for a recipient. The deposit
///         unlocks linearly, second by second, between a start and an end time.
///         The recipient can withdraw whatever has unlocked at any moment; the
///         payer can cancel and is refunded the part that has not unlocked yet.
///
///         Each stream is an ERC-721 token. Whoever owns the token is the
///         recipient, so a stream can be transferred or sold.
///
/// @dev    Accounting rules (the whole contract depends on these):
///         - streamed = deposit * elapsed / duration, rounded DOWN, so the
///           contract can never owe more than it holds.
///         - at or after `endTime`, streamed == deposit exactly: no dust is
///           ever left behind.
///         - on cancel, refund = deposit - streamed, so recipient + payer
///           always add up to exactly the original deposit.
contract StipendStream is ERC721, ERC721Enumerable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Stream {
        address sender; //     who funded it (and may cancel it)
        uint40 startTime; //   unix seconds; streaming begins here
        uint40 endTime; //     unix seconds; fully unlocked here (or the cancel time)
        bool canceled;
        uint128 deposit; //    total the recipient can ever receive (reduced on cancel)
        uint128 withdrawn; //  already paid out to the recipient
    }

    /// @notice Input for creating one stream.
    /// @param recipient  receives the stream NFT
    /// @param deposit    token amount in the token's smallest unit (USDC: 6 decimals)
    /// @param startTime  unix seconds; 0 means "now"
    /// @param endTime    unix seconds; must be after start and in the future
    struct CreateParams {
        address recipient;
        uint128 deposit;
        uint40 startTime;
        uint40 endTime;
    }

    /// @notice Everything a dashboard needs about one stream, in one call.
    struct StreamView {
        uint256 id;
        address sender;
        address recipient;
        uint40 startTime;
        uint40 endTime;
        bool canceled;
        uint128 deposit;
        uint128 withdrawn;
        uint128 streamed;
        uint128 withdrawable;
    }

    /// @notice The token being streamed (immutable: one deployment = one token).
    IERC20 public immutable token;

    /// @notice Id the next stream will get. Ids start at 1.
    uint256 public nextStreamId = 1;

    mapping(uint256 id => Stream) private _streams;
    mapping(address sender => uint256[] ids) private _sentBy;

    event StreamCreated(
        uint256 indexed id, address indexed sender, address indexed recipient, uint128 deposit, uint40 startTime, uint40 endTime
    );
    event Withdrawn(uint256 indexed id, address indexed recipient, uint128 amount);
    event StreamCanceled(uint256 indexed id, address indexed sender, uint128 refunded, uint128 keptByRecipient);

    error ZeroAddress();
    error ZeroDeposit();
    error InvalidTimeRange();
    error EmptyBatch();
    error StreamDoesNotExist(uint256 id);
    error NotRecipient(uint256 id, address caller);
    error NotSender(uint256 id, address caller);
    error AlreadyCanceled(uint256 id);
    error AlreadyFullyStreamed(uint256 id);
    error ZeroAmount();
    error AmountExceedsWithdrawable(uint128 requested, uint128 available);

    constructor(IERC20 token_) ERC721("Stipend Stream", "STIPEND") {
        if (address(token_) == address(0)) revert ZeroAddress();
        token = token_;
    }

    // ---------------------------------------------------------------------
    // Create
    // ---------------------------------------------------------------------

    /// @notice Create one stream. Caller must have approved `deposit` tokens.
    function create(CreateParams calldata p) external nonReentrant returns (uint256 id) {
        id = _create(p);
        token.safeTransferFrom(msg.sender, address(this), p.deposit);
    }

    /// @notice Create many streams in one transaction (e.g. from a CSV).
    ///         Pulls the summed deposit with a single token transfer.
    function createBatch(CreateParams[] calldata batch) external nonReentrant returns (uint256 firstId) {
        return _createBatch(batch);
    }

    /// @notice Same as createBatch, but the allowance is granted by an EIP-2612
    ///         signature, so the payer needs one transaction instead of two.
    /// @dev    `permit` is wrapped in try/catch: if someone front-runs and uses
    ///         the signature first, the allowance already exists and the call
    ///         still succeeds.
    function createBatchWithPermit(CreateParams[] calldata batch, uint256 permitValue, uint256 deadline, uint8 v, bytes32 r, bytes32 s)
        external
        nonReentrant
        returns (uint256 firstId)
    {
        try IERC20Permit(address(token)).permit(msg.sender, address(this), permitValue, deadline, v, r, s) {} catch {}
        return _createBatch(batch);
    }

    function _createBatch(CreateParams[] calldata batch) private returns (uint256 firstId) {
        uint256 n = batch.length;
        if (n == 0) revert EmptyBatch();
        firstId = nextStreamId;
        uint256 total;
        for (uint256 i; i < n; ++i) {
            _create(batch[i]);
            total += batch[i].deposit;
        }
        token.safeTransferFrom(msg.sender, address(this), total);
    }

    function _create(CreateParams calldata p) private returns (uint256 id) {
        if (p.recipient == address(0)) revert ZeroAddress();
        if (p.deposit == 0) revert ZeroDeposit();
        uint40 start = p.startTime == 0 ? uint40(block.timestamp) : p.startTime;
        if (p.endTime <= start || p.endTime <= block.timestamp) revert InvalidTimeRange();

        id = nextStreamId++;
        _streams[id] =
            Stream({sender: msg.sender, startTime: start, endTime: p.endTime, canceled: false, deposit: p.deposit, withdrawn: 0});
        _sentBy[msg.sender].push(id);
        // _mint, not _safeMint: no callback into the recipient, so no reentrancy
        // and a contract recipient can never make a whole batch revert.
        _mint(p.recipient, id);
        emit StreamCreated(id, msg.sender, p.recipient, p.deposit, start, p.endTime);
    }

    // ---------------------------------------------------------------------
    // Withdraw
    // ---------------------------------------------------------------------

    /// @notice Withdraw `amount` of the unlocked balance to the stream's owner.
    ///         Callable by the owner of the stream NFT or an address it approved.
    function withdraw(uint256 id, uint128 amount) external nonReentrant {
        _withdraw(id, amount);
    }

    /// @notice Withdraw everything that has unlocked so far.
    function withdrawMax(uint256 id) external nonReentrant returns (uint128 amount) {
        amount = withdrawableOf(id);
        _withdraw(id, amount);
    }

    function _withdraw(uint256 id, uint128 amount) private {
        address recipient = _requireOwned(id); // reverts for unknown ids
        if (!_isAuthorized(recipient, msg.sender, id)) revert NotRecipient(id, msg.sender);
        if (amount == 0) revert ZeroAmount();
        uint128 available = withdrawableOf(id);
        if (amount > available) revert AmountExceedsWithdrawable(amount, available);

        _streams[id].withdrawn += amount; // effects before the external call
        token.safeTransfer(recipient, amount);
        emit Withdrawn(id, recipient, amount);
    }

    // ---------------------------------------------------------------------
    // Cancel
    // ---------------------------------------------------------------------

    /// @notice Stop a stream. The recipient keeps what has unlocked so far (and
    ///         can still withdraw it); the rest is refunded to the payer.
    function cancel(uint256 id) external nonReentrant {
        Stream storage s = _streams[id];
        if (s.sender == address(0)) revert StreamDoesNotExist(id);
        if (msg.sender != s.sender) revert NotSender(id, msg.sender);
        if (s.canceled) revert AlreadyCanceled(id);
        if (block.timestamp >= s.endTime) revert AlreadyFullyStreamed(id);

        uint128 kept = _streamed(s);
        uint128 refund = s.deposit - kept;

        s.canceled = true;
        s.deposit = kept; // from now on the stream is "fully streamed" at `kept`
        if (block.timestamp > s.startTime) s.endTime = uint40(block.timestamp);

        token.safeTransfer(s.sender, refund);
        emit StreamCanceled(id, s.sender, refund, kept);
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    /// @notice Amount unlocked so far (includes what was already withdrawn).
    function streamedOf(uint256 id) public view returns (uint128) {
        Stream storage s = _streams[id];
        if (s.sender == address(0)) revert StreamDoesNotExist(id);
        return _streamed(s);
    }

    /// @notice Amount the recipient can withdraw right now.
    function withdrawableOf(uint256 id) public view returns (uint128) {
        return streamedOf(id) - _streams[id].withdrawn;
    }

    /// @notice Amount the payer would get back by cancelling right now.
    function refundableOf(uint256 id) external view returns (uint128) {
        Stream storage s = _streams[id];
        if (s.sender == address(0)) revert StreamDoesNotExist(id);
        if (s.canceled) return 0;
        return s.deposit - _streamed(s);
    }

    function getStream(uint256 id) public view returns (StreamView memory v) {
        Stream storage s = _streams[id];
        if (s.sender == address(0)) revert StreamDoesNotExist(id);
        uint128 streamed = _streamed(s);
        v = StreamView({
            id: id,
            sender: s.sender,
            recipient: ownerOf(id),
            startTime: s.startTime,
            endTime: s.endTime,
            canceled: s.canceled,
            deposit: s.deposit,
            withdrawn: s.withdrawn,
            streamed: streamed,
            withdrawable: streamed - s.withdrawn
        });
    }

    function getStreams(uint256[] calldata ids) external view returns (StreamView[] memory out) {
        out = new StreamView[](ids.length);
        for (uint256 i; i < ids.length; ++i) {
            out[i] = getStream(ids[i]);
        }
    }

    /// @notice Ids of every stream `sender` has funded.
    function streamsSentBy(address sender) external view returns (uint256[] memory) {
        return _sentBy[sender];
    }

    /// @notice Ids of every stream NFT `owner` currently holds.
    function streamsOwnedBy(address owner) external view returns (uint256[] memory ids) {
        uint256 n = balanceOf(owner);
        ids = new uint256[](n);
        for (uint256 i; i < n; ++i) {
            ids[i] = tokenOfOwnerByIndex(owner, i);
        }
    }

    /// @notice On-chain metadata (JSON + SVG) so the stream shows up in wallets
    ///         and marketplaces without any server.
    function tokenURI(uint256 id) public view override(ERC721) returns (string memory) {
        _requireOwned(id);
        Stream storage s = _streams[id];
        return StreamMetadata.tokenURI(id, s.deposit, s.withdrawn, s.startTime, s.endTime, s.canceled);
    }

    // --- overrides required because ERC721 and ERC721Enumerable are both inherited ---

    function _update(address to, uint256 tokenId, address auth) internal override(ERC721, ERC721Enumerable) returns (address) {
        return super._update(to, tokenId, auth);
    }

    function _increaseBalance(address account, uint128 value) internal override(ERC721, ERC721Enumerable) {
        super._increaseBalance(account, value);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721, ERC721Enumerable) returns (bool) {
        return super.supportsInterface(interfaceId);
    }

    /// @dev The one place where time turns into money.
    function _streamed(Stream storage s) private view returns (uint128) {
        if (s.canceled || block.timestamp >= s.endTime) return s.deposit;
        if (block.timestamp <= s.startTime) return 0;
        // deposit < 2^128 and elapsed < 2^40, so the product fits in uint256.
        // Division rounds down; the result is always < deposit here.
        return uint128((uint256(s.deposit) * (block.timestamp - s.startTime)) / (s.endTime - s.startTime));
    }
}
