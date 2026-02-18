// AgentRuntime.js
// ----------------
// Simple runtime/executor that simulates:
// - Fetching an agent model from 0G storage
// - Instantiating the agent
// - Executing valuation logic on incoming events

const {
  reconstructAgentFromJSON,
  serializeAgentModel,
} = require("./agentModel");

class AgentRuntime {
  /**
   * @param {Object} options
   * @param {Object} options.modelStore - key-value store of agent JSON (simulates 0G)
   * @param {Object} options.horseStore - key-value store of horse data by horseId
   * @param {Object} options.marketData - shared market data used by agents
   */
  constructor({ modelStore = {}, horseStore = {}, marketData = {} } = {}) {
    // Simulated 0G storage (by aiModelCID or horseId)
    this.modelStore = modelStore;
    // In-memory horse data store, keyed by horseId
    this.horseStore = horseStore;
    // Shared market data
    this.marketData = marketData;
  }

  /**
   * Simulate fetching the agent model JSON from 0G using a CID or horseId.
   */
  _fetchAgentModel(horse) {
    if (!horse) {
      throw new Error("Horse not found for agent fetch.");
    }

    const cidKey = horse.aiModelCID || String(horse.horseId);
    const modelJson = this.modelStore[cidKey];
    if (!modelJson) {
      throw new Error(
        `No agent model found in 0G store for key: ${cidKey}`
      );
    }

    console.log("[AgentRuntime] Fetched agent model for key:", cidKey);
    return modelJson;
  }

  /**
   * Execute the agent logic for a given horse and event.
   *
   * @param {number} horseId
   * @param {string} eventType
   * @param {Object} eventData
   * @returns {Promise<Object>} result
   */
  async executeAgent(horseId, eventType, eventData = {}) {
    console.log("[AgentRuntime] executeAgent called:", {
      horseId,
      eventType,
      eventData,
    });

    // 1. Get horse data
    const horse = this.horseStore[horseId];
    if (!horse) {
      throw new Error(`Horse with id=${horseId} not found in horseStore.`);
    }

    // 2. Fetch agent from "0G" (simulated with local JSON)
    const modelJson = this._fetchAgentModel(horse);

    // 3. Reconstruct agent
    const { model, instantiate } = reconstructAgentFromJSON(modelJson);
    const agent = instantiate(horse, this.marketData);

    // 4. Calculate value (before and after event)
    const preEventValue = agent.calculateValue();
    const preEventExplanation = agent.explainValuation();

    let postEventValue = preEventValue;
    let postEventExplanation = preEventExplanation;

    if (eventType) {
      postEventValue = agent.adjustForEvent(eventType, eventData);
      postEventExplanation = agent.explainValuation();
    }

    // 5. Update model state
    const timestamp = new Date().toISOString();
    model.state.lastValuation = postEventValue;
    model.state.lastUpdate = timestamp;
    model.state.recentDecisions = model.state.recentDecisions || [];
    model.state.recentDecisions.push({
      timestamp,
      eventType,
      eventData,
      preEventValue,
      postEventValue,
    });

    // 6. Persist updated model back into simulated 0G store
    const cidKey = horse.aiModelCID || String(horse.horseId);
    this.modelStore[cidKey] = serializeAgentModel(model);

    // 7. Persist updated horse value into store
    horse.currentValue = postEventValue;
    this.horseStore[horseId] = horse;

    console.log("[AgentRuntime] Execution complete:", {
      horseId,
      eventType,
      preEventValue,
      postEventValue,
    });

    return {
      horseId,
      eventType,
      eventData,
      preEventValue,
      postEventValue,
      explanation: postEventExplanation,
      modelState: model.state,
      horseSnapshot: { ...horse },
    };
  }
}

module.exports = {
  AgentRuntime,
};

