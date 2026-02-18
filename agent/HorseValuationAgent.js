// HorseValuationAgent
// --------------------
// Core valuation logic for a thoroughbred horse iNFT.
// Keeps formulas simple and explainable so we can later
// swap in more sophisticated models without changing the API.

class HorseValuationAgent {
  /**
   * @param {Object} horseData - Snapshot of on-chain/off-chain horse data
   * @param {Object} marketData - Current market conditions
   */
  constructor(horseData, marketData = {}) {
    this.horseData = { ...horseData };
    this.marketData = {
      averageHorseValue: 50000,
      bullish: false,
      trendingBloodlines: [],
      ...marketData,
    };

    this._lastValuation = null;
    this._lastBreakdown = null;
  }

  /**
   * Main entry point – calculate the current value in USD.
   * Uses simple, transparent formulas with clear components.
   */
  calculateValue() {
    const horse = this.horseData;

    const winRate =
      horse.totalRaces && horse.totalRaces > 0
        ? horse.wins / horse.totalRaces
        : 0;

    // Racing value:
    // - Reward total earnings
    // - Reward win rate
    // - Reward raw speed
    const racingValue =
      (horse.totalEarnings || 0) * 2 +
      winRate * 100000 +
      (horse.speed || 0) * 1000;

    // Breeding value:
    // - Pedigree score is main driver
    // - Offspring wins add a success bonus
    const offspringSuccessBonus = (horse.offspringWins || 0) * 5000;
    let breedingValue =
      (horse.pedigreeScore || 0) * 2000 + offspringSuccessBonus;

    // Sex-based adjustment (stallions can cover more mares)
    if (horse.sex === "male") {
      breedingValue *= 1.2;
    } else if (horse.sex === "female") {
      breedingValue *= 1.0;
    }

    const ageModifier = this._getAgeModifier(horse.age, horse.status);
    const healthModifier = this._getHealthModifier(horse.health);
    const statusModifier = this._getStatusModifier(horse.status);
    const marketModifier = this._getMarketModifier();

    let baseValue;

    if (horse.status === "active") {
      // Active horses have both racing and breeding value
      baseValue = (racingValue + breedingValue) * ageModifier * healthModifier;
    } else if (horse.status === "retired") {
      // Retired horses mainly hold breeding value
      baseValue = breedingValue * ageModifier * healthModifier * statusModifier;
    } else if (horse.status === "deceased") {
      // Deceased – memorial / legacy value, based mostly on breeding value
      baseValue = breedingValue * 0.2 * statusModifier;
    } else {
      baseValue = (racingValue + breedingValue) * ageModifier * healthModifier;
    }

    const finalValue = baseValue * marketModifier;

    this._lastValuation = finalValue;
    this._lastBreakdown = {
      racingValue,
      breedingValue,
      offspringSuccessBonus,
      ageModifier,
      healthModifier,
      statusModifier,
      marketModifier,
      baseValue,
      finalValue,
      winRate,
    };

    console.log("[HorseValuationAgent] calculateValue breakdown:", this._lastBreakdown);

    return finalValue;
  }

  /**
   * Adjust value in response to a new event.
   * Mutates internal horseData, recalculates value, and returns the new value.
   *
   * @param {string} eventType
   * @param {Object} eventData
   * @returns {number} new value in USD
   */
  adjustForEvent(eventType, eventData = {}) {
    console.log("[HorseValuationAgent] adjustForEvent called:", {
      eventType,
      eventData,
    });

    const horse = this.horseData;
    let eventMultiplier = 1.0;

    switch (eventType) {
      case "RACE_WIN": {
        const { raceGrade = "ungraded", purse = 0 } = eventData;

        horse.wins = (horse.wins || 0) + 1;
        horse.totalRaces = (horse.totalRaces || 0) + 1;
        horse.totalEarnings = (horse.totalEarnings || 0) + purse;

        // Grade 1 wins materially boost value, Grade 2 slightly less, ungraded modest.
        if (raceGrade === "Grade 1") {
          eventMultiplier = 1.25; // +25%
          horse.pedigreeScore = (horse.pedigreeScore || 0) + 2;
        } else if (raceGrade === "Grade 2") {
          eventMultiplier = 1.15; // +15%
          horse.pedigreeScore = (horse.pedigreeScore || 0) + 1;
        } else {
          eventMultiplier = 1.05; // +5%
        }
        break;
      }
      case "RACE_LOSS": {
        const { placement = null, purse = 0 } = eventData;
        horse.totalRaces = (horse.totalRaces || 0) + 1;
        horse.totalEarnings = (horse.totalEarnings || 0) + purse;

        if (placement === 2) {
          horse.places = (horse.places || 0) + 1;
          eventMultiplier = 0.98;
        } else if (placement === 3) {
          horse.shows = (horse.shows || 0) + 1;
          eventMultiplier = 0.96;
        } else {
          // Out of the money
          eventMultiplier = 0.95;
        }
        break;
      }
      case "INJURY": {
        const { severity = 5 } = eventData; // 0-10
        const clampedSeverity = Math.max(0, Math.min(10, severity));

        // Reduce health
        const healthReduction = clampedSeverity * 5; // up to -50
        horse.health = Math.max(
          0,
          (horse.health || 100) - healthReduction
        );

        // Injuries have a multiplicative negative impact
        // Severity 7 → about -35% (0.65x) which meets spec.
        eventMultiplier = 1 - clampedSeverity * 0.05;
        eventMultiplier = Math.max(eventMultiplier, 0.2); // never drop below 80% loss
        break;
      }
      case "RETIREMENT": {
        horse.status = "retired";
        eventMultiplier = 1.0; // let formula handle shift from racing+breeding to breeding only
        break;
      }
      case "OFFSPRING_WIN": {
        horse.offspringWins = (horse.offspringWins || 0) + 1;
        horse.offspringCount = (horse.offspringCount || 0) + 1;
        eventMultiplier = 1.10; // +10% for successful offspring
        break;
      }
      case "DEATH": {
        horse.status = "deceased";
        horse.health = 0;
        eventMultiplier = 1.0; // memorial logic handled in core formula
        break;
      }
      default: {
        console.warn(
          "[HorseValuationAgent] Unknown eventType, no adjustments applied:",
          eventType
        );
        eventMultiplier = 1.0;
      }
    }

    const baseValue = this.calculateValue();
    const newValue = baseValue * eventMultiplier;

    // Persist currentValue back into horseData snapshot
    horse.currentValue = newValue;
    this._lastValuation = newValue;

    console.log("[HorseValuationAgent] New value after event:", {
      baseValue,
      eventMultiplier,
      newValue,
    });

    return newValue;
  }

  /**
   * Return a human-readable explanation of the latest valuation.
   * Recalculates if needed to ensure explanation is fresh.
   */
  explainValuation() {
    if (this._lastBreakdown == null) {
      this.calculateValue();
    }

    const horse = this.horseData;
    const b = this._lastBreakdown;

    const summary =
      horse.status === "deceased"
        ? "Horse is deceased – value reflects historical legacy and bloodline impact."
        : horse.status === "retired"
        ? "Horse is retired – value dominated by breeding potential and pedigree."
        : "Active racehorse – value driven by racing performance and breeding upside.";

    const explanation = {
      summary,
      inputs: {
        name: horse.name,
        age: horse.age,
        sex: horse.sex,
        status: horse.status,
        speed: horse.speed,
        stamina: horse.stamina,
        health: horse.health,
        pedigreeScore: horse.pedigreeScore,
        wins: horse.wins,
        totalRaces: horse.totalRaces,
        totalEarnings: horse.totalEarnings,
        offspringCount: horse.offspringCount,
        offspringWins: horse.offspringWins,
        marketData: this.marketData,
      },
      components: {
        racingValue: b.racingValue,
        breedingValue: b.breedingValue,
        offspringSuccessBonus: b.offspringSuccessBonus,
      },
      modifiers: {
        ageModifier: b.ageModifier,
        healthModifier: b.healthModifier,
        statusModifier: b.statusModifier,
        marketModifier: b.marketModifier,
      },
      derived: {
        winRate: b.winRate,
        baseValue: b.baseValue,
        finalValue: b.finalValue,
      },
    };

    console.log("[HorseValuationAgent] explainValuation:", explanation);
    return explanation;
  }

  // --------------- Internal helpers --------------- //

  _getAgeModifier(age, status) {
    if (age == null) return 1.0;

    // Peak 3–6; softer for retired/deceased
    if (status === "deceased") {
      return 1.0;
    }

    if (age < 2) return 0.6;
    if (age === 2) return 0.9;
    if (age >= 3 && age <= 6) return 1.2;
    if (age === 7) return 1.0;
    if (age === 8) return 0.8;
    if (age === 9) return 0.6;
    return 0.5;
  }

  _getHealthModifier(health) {
    const h = health == null ? 80 : Math.max(0, Math.min(100, health));
    // 50% at 0 health → 100% at full health
    return 0.5 + 0.5 * (h / 100);
  }

  _getStatusModifier(status) {
    if (status === "retired") return 0.9;
    if (status === "deceased") return 0.7;
    return 1.0;
  }

  _getMarketModifier() {
    const { averageHorseValue, bullish } = this.marketData;
    let modifier = 1.0;

    if (bullish) {
      modifier += 0.1; // +10% in bullish markets
    }

    // Light normalization vs average market value (if present)
    if (averageHorseValue && averageHorseValue > 0 && this._lastValuation) {
      const relative = this._lastValuation / averageHorseValue;
      if (relative > 5) {
        modifier *= 1.05;
      } else if (relative < 0.5) {
        modifier *= 0.95;
      }
    }

    return modifier;
  }
}

module.exports = {
  HorseValuationAgent,
};

