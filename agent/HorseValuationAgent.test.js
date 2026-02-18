// Simple manual tests for HorseValuationAgent and AgentRuntime.
// Run with:
//   node agent/HorseValuationAgent.test.js

const { HorseValuationAgent } = require("./HorseValuationAgent");
const {
  createAgentModel,
  serializeAgentModel,
} = require("./agentModel");
const { AgentRuntime } = require("./AgentRuntime");

function approxEqual(a, b, tolerance = 0.01) {
  if (b === 0) return Math.abs(a) < tolerance;
  const diff = Math.abs(a - b) / Math.abs(b);
  return diff <= tolerance;
}

function runTest(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
  } catch (err) {
    console.error(`❌ ${name} FAILED:`, err.message);
  }
}

// Shared market data
const marketData = {
  averageHorseValue: 100000,
  bullish: true,
  trendingBloodlines: [],
};

// Test 1: Champion horse valuation (Secretariat-like)
runTest("Champion horse valuation", () => {
  const secretariat = {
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

  const agent = new HorseValuationAgent(secretariat, marketData);
  const value = agent.calculateValue();
  const explanation = agent.explainValuation();

  console.log("Champion value:", value);
  console.log("Champion explanation summary:", explanation.summary);

  if (!(value > 5_000_000)) {
    throw new Error("Expected champion horse valuation to be very high.");
  }
});

// Test 2: After winning Grade 1 race (e.g., Kentucky Derby)
runTest("Adjust after Grade 1 win", () => {
  const horse = {
    horseId: 2,
    name: "Derby Star",
    age: 3,
    sex: "male",
    status: "active",
    speed: 95,
    stamina: 93,
    health: 100,
    pedigreeScore: 92,
    wins: 5,
    places: 1,
    shows: 0,
    totalRaces: 7,
    totalEarnings: 500000,
    offspringCount: 0,
    offspringWins: 0,
    currentValue: 0,
    aiModelCID: "cid-derby-star-1",
  };

  const agent = new HorseValuationAgent(horse, marketData);
  const before = agent.calculateValue();
  const after = agent.adjustForEvent("RACE_WIN", {
    raceGrade: "Grade 1",
    purse: 1500000,
  });

  console.log("Before Grade 1 win:", before);
  console.log("After Grade 1 win:", after);

  const ratio = after / before;
  console.log("Value multiplier:", ratio);

  if (!(ratio >= 1.2 && ratio <= 1.3)) {
    throw new Error(
      `Expected Grade 1 win to increase value by ~20–30%, got multiplier=${ratio}`
    );
  }
});

// Test 3: After significant injury
runTest("Adjust after injury severity 7", () => {
  const horse = {
    horseId: 3,
    name: "Injury Prone",
    age: 4,
    sex: "female",
    status: "active",
    speed: 90,
    stamina: 88,
    health: 100,
    pedigreeScore: 85,
    wins: 8,
    places: 2,
    shows: 1,
    totalRaces: 15,
    totalEarnings: 400000,
    offspringCount: 0,
    offspringWins: 0,
    currentValue: 0,
    aiModelCID: "cid-injury-1",
  };

  const agent = new HorseValuationAgent(horse, marketData);
  const before = agent.calculateValue();
  const after = agent.adjustForEvent("INJURY", { severity: 7 });

  console.log("Before injury:", before);
  console.log("After injury:", after);

  const ratio = after / before;
  console.log("Injury value multiplier:", ratio);

  if (!(ratio >= 0.6 && ratio <= 0.7)) {
    throw new Error(
      `Expected injury severity 7 to reduce value by ~30–40%, got multiplier=${ratio}`
    );
  }

  if (!(horse.health < 100)) {
    throw new Error("Expected health to be reduced after injury event.");
  }
});

// Test 4: Active vs retired valuation comparison
runTest("Active vs retired valuation comparison", () => {
  const baseHorse = {
    horseId: 4,
    name: "Dual Career",
    age: 6,
    sex: "male",
    status: "active",
    speed: 92,
    stamina: 90,
    health: 95,
    pedigreeScore: 90,
    wins: 10,
    places: 3,
    shows: 2,
    totalRaces: 20,
    totalEarnings: 800000,
    offspringCount: 2,
    offspringWins: 1,
    currentValue: 0,
    aiModelCID: "cid-dual-1",
  };

  const activeAgent = new HorseValuationAgent(
    { ...baseHorse, status: "active" },
    marketData
  );
  const activeValue = activeAgent.calculateValue();

  const retiredAgent = new HorseValuationAgent(
    { ...baseHorse, status: "retired" },
    marketData
  );
  const retiredValue = retiredAgent.calculateValue();

  console.log("Active valuation:", activeValue);
  console.log("Retired valuation:", retiredValue);

  if (!(activeValue >= retiredValue)) {
    throw new Error(
      "Expected active horse value to be at least as high as retired (racing + breeding vs breeding only)."
    );
  }
});

// Test 5: AgentRuntime end-to-end execution with model store / horse store
runTest("AgentRuntime end-to-end with Grade 1 win", () => {
  const horseId = 5;
  const horse = {
    horseId,
    name: "Runtime Runner",
    age: 3,
    sex: "male",
    status: "active",
    speed: 94,
    stamina: 92,
    health: 100,
    pedigreeScore: 90,
    wins: 3,
    places: 1,
    shows: 0,
    totalRaces: 5,
    totalEarnings: 250000,
    offspringCount: 0,
    offspringWins: 0,
    currentValue: 0,
    aiModelCID: "cid-runtime-1",
  };

  const model = createAgentModel(horseId, {
    trainingData: { marketBaseline: marketData },
  });
  const modelJson = serializeAgentModel(model);

  const modelStore = {
    [horse.aiModelCID]: modelJson,
  };
  const horseStore = {
    [horseId]: { ...horse },
  };

  const runtime = new AgentRuntime({
    modelStore,
    horseStore,
    marketData,
  });

  runtime
    .executeAgent(horseId, "RACE_WIN", {
      raceGrade: "Grade 1",
      purse: 1000000,
    })
    .then((result) => {
      console.log("Runtime result:", result.postEventValue);
      if (!(result.postEventValue > result.preEventValue)) {
        throw new Error("Expected post-event valuation to exceed pre-event.");
      }
    })
    .catch((err) => {
      console.error("Runtime test failed:", err.message);
    });
});

