/**
 * Fetch agent model JSON from 0G storage by root hash (content identifier).
 * Used by the valuation API to load the agent for any horse whose contract
 * has storagePointer set. No wallet or auth required for download.
 */

const fs = require("fs");
const path = require("path");
const os = require("os");

const INDEXER_RPC =
  process.env.OG_INDEXER_RPC || "https://indexer-storage-testnet-turbo.0g.ai";

/**
 * Download file from 0G by root hash and return its contents as a string.
 *
 * @param {string} rootHash - 0G root hash (storage pointer from contract)
 * @param {string} [indexerRpc] - Optional indexer RPC override
 * @returns {Promise<string>} - File contents (e.g. agent model JSON string)
 */
async function fetchFrom0G(rootHash, indexerRpc = INDEXER_RPC) {
  const { Indexer } = require("@0glabs/0g-ts-sdk");
  const indexer = new Indexer(indexerRpc);

  const outputPath = path.join(
    os.tmpdir(),
    `0g-${rootHash.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 32)}.json`
  );

  const err = await indexer.download(rootHash, outputPath, true);
  if (err) {
    throw new Error(`0G download failed for ${rootHash}: ${err}`);
  }

  const content = fs.readFileSync(outputPath, "utf8");
  try {
    fs.unlinkSync(outputPath);
  } catch (_) {}

  return content;
}

module.exports = {
  fetchFrom0G,
  INDEXER_RPC,
};
