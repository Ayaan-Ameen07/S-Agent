## Horse Valuation Agent (iNFT Model)

This repo includes a simple **Horse Valuation Agent** system that can be stored in 0G and executed off-chain when oracle events arrive.

- **Agent logic**: `agent/HorseValuationAgent.js`
- **Agent model (0G JSON wrapper)**: `agent/agentModel.js`
- **Agent runtime/executor**: `agent/AgentRuntime.js`
- **Sample tests & scenarios**: `agent/HorseValuationAgent.test.js`

### How the Agent Works

- **Inputs**: horse data (age, sex, status, traits, racing record, breeding data) and market data (average value, bullish/bearish flag).
- **Core valuation**:
  - **Racing value** = \((totalEarnings * 2) + (winRate * 100000) + (speed * 1000)\)
  - **Breeding value** = \((pedigreeScore * 2000) + offspringSuccessBonus\)
  - **Age modifier**: peak between ages 3–6, declining before/after.
  - **Health modifier**: scales between 0.5 (very poor) and 1.0 (perfect health).
  - **Status modifier**: `active` (racing + breeding), `retired` (breeding only), `deceased` (memorial/legacy).
  - **Market modifier**: light adjustment based on market bullishness.
- **Events** (handled in `adjustForEvent`):
  - **RACE_WIN**: boost value (Grade 1 ≈ +25%), increment wins/earnings.
  - **RACE_LOSS**: small negative adjustment, update record/earnings.
  - **INJURY**: reduce health and value (severity 7 ≈ 30–40% drop).
  - **RETIREMENT**: switch to breeding-dominant valuation.
  - **OFFSPRING_WIN**: boost breeding value via offspring success.
  - **DEATH**: switch to legacy/memorial value.

### Example Usage

```js
const { HorseValuationAgent } = require("./agent/HorseValuationAgent");
const {
  createAgentModel,
  serializeAgentModel,
  reconstructAgentFromJSON,
} = require("./agent/agentModel");
const { AgentRuntime } = require("./agent/AgentRuntime");

// 1. Create a horse and an agent
const horse = {
  horseId: 1,
  name: "Secretariat",
  age: 4,
  sex: "male",
  status: "active",
  speed: 99,
  stamina: 96,
  health: 100,
  pedigreeScore: 98,
  wins: 16,
  places: 3,
  shows: 1,
  totalRaces: 21,
  totalEarnings: 1316808,
  offspringCount: 0,
  offspringWins: 0,
  currentValue: 0,
  aiModelCID: "cid-secretariat-1",
};

const marketData = {
  averageHorseValue: 100000,
  bullish: true,
  trendingBloodlines: [],
};

const agent = new HorseValuationAgent(horse, marketData);
const initialValue = agent.calculateValue();
const explanation = agent.explainValuation();

console.log("Initial value:", initialValue);
console.log("Explanation:", explanation);

// 2. Serialize the agent model for 0G upload
const model = createAgentModel(horse.horseId, {
  trainingData: { marketBaseline: marketData },
});
const modelJson = serializeAgentModel(model); // JSON string to upload to 0G

// 3. Simulate 0G storage + runtime execution on an event
const modelStore = {
  [horse.aiModelCID]: modelJson,
};
const horseStore = {
  [horse.horseId]: { ...horse },
};

const runtime = new AgentRuntime({
  modelStore,
  horseStore,
  marketData,
});

(async () => {
  // Example event: Grade 1 race win
  const result = await runtime.executeAgent(horse.horseId, "RACE_WIN", {
    raceGrade: "Grade 1",
    purse: 1500000,
  });

  console.log("Post-event value:", result.postEventValue);
  console.log("Post-event explanation:", result.explanation);
})();
```

### Running the Sample Tests

From the project root:

```bash
node agent/HorseValuationAgent.test.js
```

# Thoroughbred iNFT Platform | ETH Denver 2026

Decentralized platform for thoroughbred horse racing using **intelligent NFTs (iNFTs)**. Each horse is an iNFT with genetic DNA, bloodline tracking, and AI valuation model references.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React + Wagmi)                  │
│  Connect wallet · Mint horses · View genetic data & valuation    │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│                   HORSE iNFT (Solidity)                          │
│  • GeneticDNA: sire, dam, bloodlineHash, generation, traits      │
│  • AIModelRef: 0G storage pointer, model hash                    │
│  • Valuation: valueInADI, lastRaceResult, injuryFlag             │
└─────────────────────────────────────────────────────────────────┘
                                    │
          ┌─────────────────────────┼─────────────────────────┐
          ▼                         ▼                         ▼
   ┌──────────────┐         ┌──────────────┐         ┌──────────────┐
   │  0G Storage  │         │    Oracle    │         │  $ADI Token  │
   │  (AI models) │         │ (race/price) │         │  (payments)  │
   └──────────────┘         └──────────────┘         └──────────────┘
```

## Project Structure

```
├── packages/
│   ├── contracts/           # Solidity smart contracts
│   │   ├── contracts/
│   │   │   └── HorseINFT.sol
│   │   ├── scripts/deploy.ts
│   │   └── test/
│   └── frontend/            # React + TypeScript + Wagmi
│       └── src/
│           ├── components/  # MintHorse, HorseDashboard, HorseCard
│           ├── abis/
│           └── wagmi.ts
└── README.md
```

## Key Data Structures (Horse iNFT)

| Field | Description |
|-------|-------------|
| **GeneticDNA** | sireTokenId, damTokenId, bloodlineHash, generation, geneticTraits |
| **AIModelRef** | storagePointer (0G), modelHash, lastUpdated |
| **Valuation** | valueInADI, lastRaceResult, lastUpdated, injuryFlag |

## Quick Start

```bash
# Install dependencies
cd packages/contracts && npm install
cd ../frontend && npm install

# Compile contracts
npm run compile

# Run tests
npm run test

# Deploy (local)
npx hardhat node   # Terminal 1
npm run deploy:local  # Terminal 2

# Start frontend
npm run dev
```

## Environment Variables (Frontend)

Create `packages/frontend/.env`:

```
VITE_HORSE_INFT_ADDRESS=0x...   # Deployed contract address
VITE_WALLETCONNECT_ID=...       # WalletConnect Cloud project ID
```

## Integration Roadmap

1. **0G Labs** – Store AI models in 0G, write pointer + hash into `setAIModel()`
2. **ADI Chain / $ADI** – Switch network config, add $ADI payment flows
3. **Oracle** – Call `updateValuation()` from Chainlink / Pyth / custom oracle
4. **Breeding** – Use `mintOffspring(sireId, damId)` with genetic algorithm traits

## Target Bounties

- **0G Labs iNFT ($7k)** – AI models in NFTs, genetic tracking ✅
- **ADI Foundation ($19k)** – RWA tokenization with $ADI payments
- **0G Labs DeFAI ($7k)** – AI + DeFi primitives

---

Built for ETH Denver 2026
