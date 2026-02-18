# Architecture: Public Agent Access (Connect Wallet → View Valuation)

## Flow overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. SETUP (you, once per horse)                                           │
│    Upload agent → 0G → get rootHash → setAIModel(tokenId, rootHash)      │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 2. ANY USER                                                              │
│    Visit site → Connect wallet → See their horses (from contract)        │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 3. VALUATION (per horse that has storagePointer set)                     │
│    Frontend → POST /api/valuate { tokenId }                               │
│    API → read contract getHorse(tokenId)                                 │
│        → download agent JSON from 0G by storagePointer (root hash)       │
│        → map HorseRecord → agent horseData                               │
│        → run HorseValuationAgent.calculateValue() + explainValuation()   │
│        → return { valueUsd, explanation }                                │
│    Frontend → show value + summary                                        │
└─────────────────────────────────────────────────────────────────────────┘
```

## Components

| Piece | Role |
|-------|------|
| **Contract** | Stores per-horse `aiModel.storagePointer` (0G root hash). Frontend/API read via `getHorse(tokenId)`. |
| **0G** | Stores agent JSON. Anyone with root hash can download (no wallet). |
| **Valuation API** | Node server: receives tokenId, reads contract, fetches from 0G, runs agent, returns value + explanation. |
| **Frontend** | Connect wallet → list horses → for each horse with storagePointer, call API → display valuation. |

## What you need to provide

- **Contract**: Deployed HorseINFT; after uploading an agent to 0G, call `setAIModel(tokenId, rootHash, modelHash)` (owner only) so the pointer is on-chain.
- **Env for API**: `RPC_URL`, `HORSE_INFT_ADDRESS`, `OG_INDEXER_RPC` (for 0G download). No private key needed for read-only valuation.
- **Env for upload** (your script): `OG_PRIVATE_KEY` + testnet tokens to upload and (separately) to call `setAIModel` if you automate it.

## How to run

1. **Install dependencies**
   - Root: `npm install`
   - API: `cd packages/api && npm install`

2. **Start the valuation API** (so anyone can get AI valuation when viewing a horse)
   - From root: `npm run api`
   - Or: `cd packages/api && npm run start`
   - Uses `.env` in repo root (or `packages/api/.env`): `RPC_URL`, `HORSE_INFT_ADDRESS`, `OG_INDEXER_RPC`, `PORT` (default 3001).

3. **Start the frontend**
   - From root: `npm run dev`
   - Set `VITE_API_URL=http://localhost:3001` in `packages/frontend/.env` if the API runs on another port/host.

4. **After uploading an agent to 0G**: call `setAIModel(tokenId, rootHash, modelHash)` on the contract (owner only). Use `node agent/setAIModelOnContract.js <tokenId> <rootHash>` (with `RPC_URL`, `HORSE_INFT_ADDRESS`, `OWNER_PRIVATE_KEY` in env) to do it from the repo.
