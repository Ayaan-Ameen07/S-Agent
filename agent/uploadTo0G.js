/**
 * Upload the Horse Valuation Agent model to 0G Labs storage.
 *
 * Prerequisites:
 * 1. npm install @0glabs/0g-ts-sdk ethers dotenv (from project root)
 * 2. .env in project root with:
 *    OG_PRIVATE_KEY=0x...   (wallet with 0G testnet balance from https://faucet.0g.ai)
 *    Optional: OG_EVM_RPC, OG_INDEXER_RPC (defaults: testnet)
 * 3. Run: node agent/uploadTo0G.js [horseId]
 *
 * Prints the root hash (use this as aiModelCID / storage pointer) and tx hash.
 */

const path = require("path");
const fs = require("fs");
const os = require("os");

// Load .env from project root
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { createAgentModel, serializeAgentModel } = require("./agentModel");

const EVM_RPC = process.env.OG_EVM_RPC || "https://evmrpc-testnet.0g.ai";
const INDEXER_RPC =
  process.env.OG_INDEXER_RPC || "https://indexer-storage-testnet-turbo.0g.ai";
const PRIVATE_KEY = process.env.OG_PRIVATE_KEY;

async function uploadAgentTo0G(horseId = 1) {
  if (!PRIVATE_KEY) {
    console.error(
      "Missing OG_PRIVATE_KEY in .env. Add a wallet private key with 0G testnet balance (get tokens at https://faucet.0g.ai)."
    );
    process.exit(1);
  }

  const model = createAgentModel(horseId, {
    trainingData: {
      marketBaseline: {
        averageHorseValue: 50000,
        bullish: false,
        trendingBloodlines: [],
      },
    },
  });
  const json = serializeAgentModel(model);
  const tempPath = path.join(os.tmpdir(), `horse-agent-${horseId}.json`);
  fs.writeFileSync(tempPath, json, "utf8");

  try {
    const { Indexer, ZgFile } = require("@0glabs/0g-ts-sdk");
    const { ethers } = require("ethers");

    const provider = new ethers.JsonRpcProvider(EVM_RPC);
    const signer = new ethers.Wallet(PRIVATE_KEY, provider);
    const indexer = new Indexer(INDEXER_RPC);

    const file = await ZgFile.fromFilePath(tempPath);
    const [tx, err] = await indexer.upload(file, EVM_RPC, signer);
    await file.close();

    if (err) {
      console.error("Upload error:", err);
      process.exit(1);
    }

    console.log("Upload successful.");
    console.log("Root hash (use as aiModelCID / storage pointer):", tx.rootHash);
    console.log("Transaction hash:", tx.txHash);
    return { rootHash: tx.rootHash, txHash: tx.txHash };
  } finally {
    try {
      fs.unlinkSync(tempPath);
    } catch (_) {}
  }
}

const horseId = parseInt(process.argv[2], 10) || 1;
uploadAgentTo0G(horseId).catch((e) => {
  console.error(e);
  process.exit(1);
});
