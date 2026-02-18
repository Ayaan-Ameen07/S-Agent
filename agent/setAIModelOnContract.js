/**
 * Call setAIModel(tokenId, storagePointer, modelHash) on HorseINFT (owner only).
 * Run after uploading the agent to 0G so the contract points to the new model.
 *
 * Env: RPC_URL, HORSE_INFT_ADDRESS, OWNER_PRIVATE_KEY
 * Usage: node agent/setAIModelOnContract.js <tokenId> <rootHash>
 */

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const RPC_URL = process.env.RPC_URL || "http://127.0.0.1:8545";
const HORSE_INFT_ADDRESS =
  process.env.HORSE_INFT_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const OWNER_PRIVATE_KEY = process.env.OWNER_PRIVATE_KEY;

async function main() {
  const tokenId = process.argv[2];
  const rootHash = process.argv[3];

  if (!tokenId || !rootHash) {
    console.error("Usage: node agent/setAIModelOnContract.js <tokenId> <rootHash>");
    process.exit(1);
  }

  if (!OWNER_PRIVATE_KEY) {
    console.error("Set OWNER_PRIVATE_KEY in .env (contract owner wallet).");
    process.exit(1);
  }

  const { ethers } = require("ethers");
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const signer = new ethers.Wallet(OWNER_PRIVATE_KEY, provider);

  const abi = [
    "function setAIModel(uint256 tokenId, string calldata storagePointer, bytes32 modelHash) external",
  ];
  const contract = new ethers.Contract(HORSE_INFT_ADDRESS, abi, signer);

  const modelHash = "0x" + "00".repeat(32);
  const tx = await contract.setAIModel(tokenId, rootHash, modelHash);
  console.log("Tx hash:", tx.hash);
  await tx.wait();
  console.log("setAIModel done for tokenId", tokenId, "→", rootHash);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
