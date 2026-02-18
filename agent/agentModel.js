// agentModel.js
// -------------
// JSON-serializable wrapper for the HorseValuationAgent.
// This represents the “iNFT agent model” that can be stored on 0G.

const { HorseValuationAgent } = require("./HorseValuationAgent");

/**
 * Create an agent model object that can be serialized and uploaded to 0G.
 *
 * @param {number} horseId
 * @param {Object} options
 * @param {Object} options.config
 * @param {Object} options.trainingData
 * @param {Object} options.state
 */
function createAgentModel(horseId, options = {}) {
  const {
    config = {},
    trainingData = {},
    state = {},
    version = "1.0.0",
  } = options;

  // Store the agent class as a string.
  // NOTE: this keeps the logic close to the on-chain reference
  // and makes it easy to swap in new versions.
  const code = HorseValuationAgent.toString();

  const model = {
    horseId,
    version,
    code,
    config: {
      updateFrequency: "on-event", // or "daily", "hourly", etc.
      eventTriggers: [
        "RACE_WIN",
        "RACE_LOSS",
        "INJURY",
        "RETIREMENT",
        "OFFSPRING_WIN",
        "DEATH",
      ],
      autoExecute: true,
      ...config,
    },
    trainingData: {
      marketBaseline: trainingData.marketBaseline || {
        averageHorseValue: 50000,
        bullish: false,
        trendingBloodlines: [],
      },
      historicalAdjustments: trainingData.historicalAdjustments || [],
    },
    state: {
      lastValuation: state.lastValuation || 0,
      lastUpdate: state.lastUpdate || null,
      confidenceScore: state.confidenceScore || 0.8,
      recentDecisions: state.recentDecisions || [],
    },
  };

  return model;
}

/**
 * Convert an agent model into a JSON string.
 * This is what will be uploaded to 0G.
 */
function serializeAgentModel(model) {
  return JSON.stringify(model, null, 2);
}

/**
 * Prepare agent model bytes for 0G upload.
 * (In practice 0G SDK would take this string or Buffer.)
 */
function prepareFor0GUpload(model) {
  const json = serializeAgentModel(model);
  // For Node.js environment we can return a Buffer;
  // callers can also just use the JSON string if preferred.
  return Buffer.from(json, "utf8");
}

/**
 * Reconstruct a runnable agent from JSON (as returned from 0G).
 *
 * @param {string|Object} jsonOrObject - JSON string or parsed object
 * @returns {{ model: Object, AgentClass: Function, instantiate: Function }}
 */
function reconstructAgentFromJSON(jsonOrObject) {
  const model =
    typeof jsonOrObject === "string"
      ? JSON.parse(jsonOrObject)
      : { ...jsonOrObject };

  // The stored code is the class body, so we eval it to get a Class.
  // We wrap in parentheses so that eval returns the class itself.
  // IMPORTANT: In production, eval should only be used against trusted,
  // audited code – here we assume it is coming from our own 0G storage.
  const AgentClass = eval(`(${model.code})`); // eslint-disable-line no-eval

  const instantiate = (horseData, marketData) =>
    new AgentClass(horseData, marketData);

  return {
    model,
    AgentClass,
    instantiate,
  };
}

module.exports = {
  createAgentModel,
  serializeAgentModel,
  prepareFor0GUpload,
  reconstructAgentFromJSON,
};

