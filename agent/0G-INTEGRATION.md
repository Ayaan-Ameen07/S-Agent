# Putting the Horse Valuation Agent on 0G Labs Network

This guide lists **what you need to provide** and **what to do** so your agent model is stored on 0G and your runtime can fetch it by the returned identifier (root hash / CID).

---

## 1. What we need from you

### A. Wallet and private key (for paying gas)

- **An EVM wallet** (e.g. MetaMask) whose **private key** you can use in a backend or script.
- **Testnet tokens (0G testnet)** so that wallet can pay for uploads:
  - Faucet: **https://faucet.0g.ai** or **https://hub.0g.ai/faucet**
  - You can get up to **0.1 OG** per day; that’s enough for many test uploads.
  - Need more? Ask in [0G Discord](https://discord.com/invite/0glabs).

You will put the **private key** (and optionally RPC URLs) in environment variables—**never commit them**. Example env:

```bash
# .env (do not commit)
OG_PRIVATE_KEY=0x...   # Wallet with testnet balance
# Optional overrides (defaults below work for testnet)
# OG_EVM_RPC=https://evmrpc-testnet.0g.ai
# OG_INDEXER_RPC=https://indexer-storage-testnet-turbo.0g.ai
```

### B. Network choice

- **Testnet (recommended first):**
  - EVM RPC: `https://evmrpc-testnet.0g.ai`
  - Indexer RPC: `https://indexer-storage-testnet-turbo.0g.ai`
- **Mainnet (when ready):**
  - EVM RPC: `https://evmrpc.0g.ai`
  - Indexer RPC: `https://indexer-storage.0g.ai`

---

## 2. What the codebase already has

- **Agent model as JSON:** `agentModel.js` has:
  - `createAgentModel(horseId, options)` → model object
  - `serializeAgentModel(model)` → JSON string
  - `prepareFor0GUpload(model)` → `Buffer` (UTF-8 bytes of that JSON)
- **Identifier after upload:** 0G’s SDK returns a **root hash** (and tx hash). That root hash is what you store as the **storage pointer** (e.g. `aiModelCID` or your contract’s `AIModelRef`). The runtime then uses this same identifier to **download** the model JSON and run the agent.

So: you already have the **payload** (agent JSON). What’s missing is **upload** and **download** using the 0G SDK.

---

## 3. What to install and use (0G SDK)

0G provides a **TypeScript/JavaScript SDK**: `@0glabs/0g-ts-sdk`. It needs **ethers** for the signer.

From your project root (or the package where you want 0G logic):

```bash
npm install @0glabs/0g-ts-sdk ethers
```

- **Upload:** The SDK’s `Indexer` + `ZgFile` work with **file paths** in Node. So the flow is:
  1. Build the agent model with `createAgentModel(horseId, options)`.
  2. Serialize with `serializeAgentModel(model)` and write to a **temporary file** (e.g. `agent-model-{horseId}.json`).
  3. Create `ZgFile` with `ZgFile.fromFilePath(tempPath)`.
  4. Call `indexer.upload(zgFile, evmRpc, signer)`.
  5. **Save the returned root hash** (and optionally tx hash)—this is your **0G storage pointer** (e.g. `aiModelCID`).
  6. Delete the temp file if you want.
- **Download:** When the runtime needs to run the agent:
  1. Use the stored **root hash** (the 0G pointer).
  2. Call `indexer.download(rootHash, outputPath, withProof)` to get the JSON file back (or download to a temp path and read as string).
  3. Parse JSON and use existing `reconstructAgentFromJSON(jsonString)` to get the agent instance.

So: **we need from you** the **private key** (in env) and **network choice** (testnet vs mainnet). The rest is wiring the above into a small upload script and into `AgentRuntime`’s fetch step.

---

## 4. End-to-end flow (once wired)

1. **You:** Create wallet, fund it on 0G testnet via faucet, add `OG_PRIVATE_KEY` (and optional RPC URLs) to `.env`.
2. **Upload script (to be added):** For each horse (or when minting an iNFT):
   - Call `createAgentModel(horseId, options)` and write JSON to a temp file.
   - Upload via 0G SDK; get back **rootHash** (and txHash).
   - Store **rootHash** as the horse’s `aiModelCID` (and in your contract’s `AIModelRef` if applicable).
3. **Runtime:** When an event arrives:
   - Load horse (from chain or DB); read `aiModelCID` (the root hash).
   - **Download** from 0G using that root hash (e.g. to temp file, then read string).
   - `reconstructAgentFromJSON(jsonString)` → run agent → update valuation.

---

## 5. Summary checklist

| Item | What you provide / do |
|------|------------------------|
| **Wallet** | EVM wallet (e.g. MetaMask). |
| **Private key** | In `.env` as `OG_PRIVATE_KEY` (or similar); never commit. |
| **Testnet tokens** | Get 0G testnet tokens from https://faucet.0g.ai (or hub.0g.ai/faucet). |
| **Network** | Use testnet RPCs first; switch to mainnet when ready. |
| **Code** | Add a small upload script (Node) that uses `@0glabs/0g-ts-sdk` + `prepareFor0GUpload` + temp file + `indexer.upload`, and store the returned root hash. Optionally add a download helper and plug it into `AgentRuntime._fetchAgentModel()` so it fetches from 0G by root hash instead of an in-memory map. |

Once you have the **private key** and **testnet tokens**, run:

```bash
npm install
npm run agent:upload-0g
# Or for a specific horse: node agent/uploadTo0G.js 5
```

The script `agent/uploadTo0G.js` builds one agent model, uploads it to 0G testnet, and prints the **root hash** to use as `aiModelCID` / storage pointer. Add a `.env` at the project root with `OG_PRIVATE_KEY=0x...` (and optional `OG_EVM_RPC`, `OG_INDEXER_RPC`).
