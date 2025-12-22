# ShadowExecution FHE Quiz

ShadowExecution is a privacy-first, four-question on-chain quiz. Players answer four multiple-choice questions (four options each). After submitting, answers are encrypted with Zama FHEVM, verified on-chain against the encrypted pattern (3, 2, 1, 1), and correct players receive 100 encrypted points. The game flow is short and clear, while the data remains encrypted end-to-end.

## Project Introduction

This repository ships a complete, working example of a small consumer game that proves a real point: user choices and rewards can stay private on a public chain. It includes everything needed to build, test, deploy, and run the quiz UI, plus the Zama FHEVM integration required to encrypt inputs and compute correctness without revealing the answers.

The project is intentionally compact so the encryption flow is easy to follow, yet realistic enough to serve as a reference for production-style dApps that need privacy for user input and scoring.

## Core Goals

- **Protect answer privacy** while still enforcing correctness on-chain.
- **Reward players fairly** without exposing the correct answers.
- **Keep the UX simple** so users can finish the quiz in one pass.
- **Show a full stack flow** from encrypted client input to encrypted on-chain state.

## Game Rules and Flow

1. Player joins the game.
2. UI renders four questions, each with four options.
3. Player selects one option per question and submits.
4. Selected answers are encrypted client-side with Zama tooling.
5. Encrypted answers are sent on-chain.
6. Contract compares encrypted answers to the encrypted correct pattern (3, 2, 1, 1).
7. If correct, the contract awards 100 encrypted points.

## Advantages

- **Privacy by design**: Answers and scores never appear on-chain in plaintext.
- **On-chain verification**: Correctness is checked on-chain without revealing the answers.
- **Fair reward logic**: Rewards are deterministic and verifiable without leaking the correct pattern.
- **Front-running resistance**: Encrypted payloads reduce the value of mempool snooping.
- **Simple UX**: Four questions, one submit action, clear win/loss outcome.
- **Composable stack**: Hardhat contracts, isolated deployment scripts, and a standalone UI.

## Problems Solved

- **Answer privacy**: Prevents public disclosure of player choices in a blockchain context.
- **Rule secrecy**: The correct answers do not need to be published in plaintext.
- **Trustless scoring**: Rewards are issued by contract logic, not a centralized backend.
- **Observable fairness**: Users can verify the protocol logic without seeing private data.
- **Replay and leakage risks**: Encrypted answers are handled without exposing values.

## Technology Stack

- **Smart contracts**: Solidity + Hardhat
- **Encrypted computation**: Zama FHEVM (contracts + client encryption)
- **Frontend**: React + Vite
- **Chain interaction**: `ethers` for contract writes, `viem` for reads
- **Wallet UX**: RainbowKit + EVM wallet support
- **Networks**: Sepolia testnet (primary target)
- **Package manager**: npm

## Architecture and Data Flow

- **Contract layer**: Receives encrypted answers, compares to an encrypted correct pattern, and updates encrypted points.
- **Client layer**: Collects answers, performs encryption, submits encrypted data, and reads encrypted point totals.
- **Relayer flow**: Uses Zama client integration to handle encryption inputs and FHEVM transaction formats.
- **ABI source of truth**: Frontend ABI is copied from `deployments/sepolia` after deployment.

## Repository Layout

```
/
├── contracts/            # Smart contract source files
├── deploy/               # Deployment scripts
├── deployments/          # Network deployments and ABIs
├── docs/                 # Zama references (relayer + FHEVM notes)
├── tasks/                # Hardhat custom tasks
├── test/                 # Contract tests
├── ui/                   # Vite + React frontend
├── hardhat.config.ts     # Hardhat configuration
└── README.md             # Project documentation
```

## Setup and Usage

### Prerequisites

- **Node.js**: Version 20 or higher
- **npm**: Package manager

### Install Dependencies

```bash
npm install
```

### Environment Configuration (Hardhat Only)

Create `.env` in the project root (required for Sepolia deployment):

```
PRIVATE_KEY=<your_sepolia_private_key_without_0x>
INFURA_API_KEY=<your_infura_key>
ETHERSCAN_API_KEY=<optional_for_verification>
```

Notes:
- Deployment uses `PRIVATE_KEY`. Do not use a mnemonic phrase.
- Frontend does not use environment variables.

### Compile and Test

```bash
npm run compile
npm run test
```

### Local Hardhat Node (Contract Testing Only)

```bash
npx hardhat node
npx hardhat deploy --network localhost
```

Notes:
- The UI is not designed to run against localhost.
- Use this only for contract debugging and local tests.

### Deploy to Sepolia

```bash
npx hardhat deploy --network sepolia
npx hardhat verify --network sepolia <CONTRACT_ADDRESS>
```

### Run Tests Against Sepolia

```bash
npx hardhat test --network sepolia
```

## Frontend Setup

The frontend is in `ui/` and is designed to work against Sepolia only.

1. Install dependencies:

   ```bash
   cd ui
   npm install
   ```

2. Update the contract address in the UI source.
3. Copy the contract ABI from `deployments/sepolia` into the UI (the ABI generated by deployment is the only valid source).
4. Start the development server:

   ```bash
   npm run dev
   ```

Frontend constraints (by design):
- No Tailwind CSS.
- No frontend environment variables.
- No local storage usage.
- No localhost network support.
- Contract writes use `ethers`, reads use `viem`.
- Do not import files from the project root into the UI.

## Operational Notes

- **ABI handling**: After every deployment, refresh the UI ABI from `deployments/sepolia`.
- **Wallet readiness**: Ensure your wallet is on Sepolia with test ETH.
- **Encrypted points**: The points balance remains encrypted and is only read through the Zama client flow.

## Security and Privacy Considerations

- Encrypted data is never stored or transmitted in plaintext.
- Contract logic verifies correctness without learning user answers.
- Client-side encryption must run before any transaction submission.
- All security properties depend on the FHEVM assumptions and integration correctness.

## Known Limitations and Non-Goals

- This is a focused quiz flow, not a full quiz platform.
- No public leaderboards or social features in the current scope.
- No plaintext answer reveal or admin override paths.
- The UI intentionally avoids local storage and localhost network usage.

## Future Roadmap

- **Dynamic question sets**: Add multiple games and rotating question pools.
- **Encrypted leaderboards**: Aggregate scores without revealing individual points.
- **Session management**: Time-boxed rounds and replay protection.
- **Gas optimization**: Reduce encrypted comparison costs and calldata size.
- **Expanded rewards**: Multiple reward tiers, streak bonuses, or achievement tokens.
- **Contract hardening**: Additional test vectors and edge-case coverage.
- **Multi-network support**: Expand beyond Sepolia once production readiness is confirmed.
- **UX enhancements**: Clearer error states and transaction progress feedback.

## License

This project is licensed under the BSD-3-Clause-Clear License. See `LICENSE` for details.
