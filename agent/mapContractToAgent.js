/**
 * Map on-chain HorseRecord (from HorseINFT.getHorse) to the horseData shape
 * expected by HorseValuationAgent. Fills in defaults for fields not on-chain.
 */

/**
 * Decode geneticTraits bytes to a record of numeric traits (e.g. { speed, stamina, pedigreeScore }).
 *
 * @param {string} hex - 0x-prefixed hex or bytes
 * @returns {Record<string, number>}
 */
function decodeTraits(hex) {
  try {
    if (!hex || hex === "0x" || (typeof hex === "string" && hex.length < 4))
      return {};
    const str = typeof hex === "string" ? hex : hex.toString();
    const stripped = str.startsWith("0x") ? str.slice(2) : str;
    const bytes = new Uint8Array(
      stripped.match(/.{1,2}/g).map((b) => parseInt(b, 16))
    );
    return JSON.parse(new TextDecoder().decode(bytes)) || {};
  } catch {
    return {};
  }
}

/**
 * Derive age in years from birthDate (Unix timestamp).
 *
 * @param {bigint|number} birthDate
 * @returns {number}
 */
function ageFromBirthDate(birthDate) {
  if (birthDate == null) return 3;
  const sec = Number(birthDate);
  const years = (Date.now() / 1000 - sec) / (365.25 * 24 * 3600);
  return Math.max(0, Math.floor(years));
}

/**
 * Map contract HorseRecord + tokenId to agent horseData.
 *
 * @param {Object} record - Raw getHorse result (dna, aiModel, valuation, name, registryId, birthDate, mintedAt)
 * @param {string|number} tokenId - Horse token ID
 * @returns {Object} - horseData for HorseValuationAgent
 */
function mapContractToAgentHorseData(record, tokenId) {
  const traits = decodeTraits(record.dna?.geneticTraits ?? "0x");
  const age = ageFromBirthDate(record.birthDate);
  const injuryFlag = record.valuation?.injuryFlag ?? false;

  return {
    horseId: Number(tokenId),
    name: record.name || `Horse #${tokenId}`,
    age,
    sex: traits.sex === 0 ? "female" : "male",
    status: injuryFlag ? "active" : "active",
    speed: Math.min(100, Math.max(0, traits.speed ?? 70)),
    stamina: Math.min(100, Math.max(0, traits.stamina ?? 70)),
    health: injuryFlag ? 70 : 100,
    pedigreeScore: Math.min(100, Math.max(0, traits.pedigreeScore ?? 50)),
    wins: traits.wins ?? 0,
    places: traits.places ?? 0,
    shows: traits.shows ?? 0,
    totalRaces: traits.totalRaces ?? 0,
    totalEarnings: Number(record.valuation?.valueInADI ?? 0) / 1e18 || 0,
    offspringCount: traits.offspringCount ?? 0,
    offspringWins: traits.offspringWins ?? 0,
    currentValue: Number(record.valuation?.valueInADI ?? 0) / 1e18 || 0,
    aiModelCID: record.aiModel?.storagePointer ?? "",
  };
}

module.exports = {
  decodeTraits,
  ageFromBirthDate,
  mapContractToAgentHorseData,
};
