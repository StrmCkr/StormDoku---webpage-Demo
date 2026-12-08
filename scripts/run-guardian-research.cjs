'use strict';

/*
 * Reproducible witness-first batch runner.
 *
 * Input JSON:
 * {
 *   "candidateGrid": [["123456789", ...], ...],
 *   "trial": {"cell": 67, "digit": 9},
 *   "exchanges": [
 *     {"seats": [..], "a": [..], "b": [..]},
 *     {"seats": [..], "a": [..], "b": [..]}
 *   ],
 *   "samples": 512,
 *   "seed": 946621
 * }
 *
 * The runner deliberately stops at local candidate propagation. It reports
 * full-board solution counts only for givens candidates that survive the
 * local witness screen. This keeps the research result separate from the
 * proof certificate.
 */

const fs = require('node:fs');
const path = require('node:path');
const {
  emptiedSeats,
  ordinarySeatCheck,
  screenExchangePair,
} = require('./search-guardian-shared-seats.cjs');

const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const bit = digit => 1 << digit;
const box = cell => Math.floor(cell / 27) * 3 + Math.floor((cell % 9) / 3);
const peer = (a, b) => a !== b
  && (Math.floor(a / 9) === Math.floor(b / 9)
    || a % 9 === b % 9
    || box(a) === box(b));

function maskFromText(text) {
  if (Array.isArray(text)) return text.reduce((mask, digit) => mask | bit(digit), 0);
  return [...String(text)].reduce((mask, digit) => mask | bit(+digit), 0);
}

function domainsFromGrid(grid) {
  return grid.map((value, cell) => value
    ? maskFromText(value)
    : grid.reduce((mask, peerValue, other) =>
      peer(cell, other) && peerValue ? mask & ~bit(+peerValue) : mask, 1022));
}

function solve(domains, limit = 2, budget = 30000) {
  const values = Array(81).fill(0);
  const used = Array(27).fill(0);
  const solutions = [];
  let nodes = 0;
  const houses = cell => [
    Math.floor(cell / 9),
    9 + cell % 9,
    18 + box(cell),
  ];

  function visit() {
    if (++nodes > budget || solutions.length >= limit) return;
    let cell = -1;
    let options = [];
    for (let candidate = 0; candidate < 81; candidate += 1) {
      if (values[candidate]) continue;
      let mask = domains[candidate] & ~houses(candidate)
        .reduce((usedMask, house) => usedMask | used[house], 0);
      const current = [];
      for (; mask; mask &= mask - 1) current.push(31 - Math.clz32(mask & -mask));
      if (!current.length) return;
      if (!options.length || current.length < options.length) {
        cell = candidate;
        options = current;
      }
    }
    if (cell < 0) {
      solutions.push(values.join(''));
      return;
    }
    for (const digit of options) {
      values[cell] = digit;
      for (const house of houses(cell)) used[house] |= bit(digit);
      visit();
      for (const house of houses(cell)) used[house] &= ~bit(digit);
      values[cell] = 0;
    }
  }

  visit();
  return { solutions, capped: nodes > budget, nodes };
}

function addRequiredMarks(domains, exchanges, trial) {
  const required = Array(81).fill(0);
  required[trial.cell] |= bit(trial.digit);
  for (const exchange of exchanges) {
    exchange.seats.forEach((cell, index) => {
      required[cell] |= bit(exchange.a[index]) | bit(exchange.b[index]);
    });
  }
  return domains.map((mask, cell) => {
    if (!required[cell]) return 0;
    let allowed = 1022;
    for (let other = 0; other < 81; other += 1) {
      if (peer(cell, other) && required[other]) allowed &= ~required[other];
    }
    return required[cell] & allowed;
  });
}

function masksToCandidateGrid(masks) {
  return masks.map(mask => digits.filter(digit => mask & bit(digit)));
}

function reportPair(input) {
  const trial = input.trial || { cell: 67, digit: 9 };
  const exchanges = input.exchanges;
  const base = input.candidateGrid.map(maskFromText);
  const witnesses = input.witnesses || [];
  const witnessReport = witnesses.map((witness, index) => ({
    index,
    ordinary: ordinarySeatCheck(base, [[trial.cell, trial.digit]]),
    orientations: exchanges.map(exchange => exchange.a.map((digit, seat) =>
      witness[exchange.seats[seat]] === String(digit))),
  }));
  const eligible = addRequiredMarks(base, exchanges, trial);
  const candidates = masksToCandidateGrid(eligible);
  const sampleCount = Number(input.samples || 512);
  const seed = Number(input.seed || 946621);
  let randomState = seed;
  const random = max => {
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    return (randomState >>> 0) % max;
  };
  const stats = {
    samples: 0,
    distinct: 0,
    ordinaryRejected: 0,
    witnessRejected: 0,
    multiple: 0,
    capped: 0,
    unique: 0,
    hits: [],
  };
  const seen = new Set();
  for (let sample = 0; sample < sampleCount; sample += 1) {
    const seedGrid = input.seedSolutions?.[sample % input.seedSolutions.length]
      || input.givens;
    if (!seedGrid) break;
    const domains = domainsFromGrid(seedGrid);
    const solution = solve(domains, 1).solutions[0];
    if (!solution) continue;
    stats.samples += 1;
    const givens = [...solution].map((digit, cell) =>
      eligible[cell] & bit(+digit) ? digit : '0').join('');
    if (seen.has(givens)) continue;
    seen.add(givens);
    stats.distinct += 1;
    const candidateDomains = domainsFromGrid(givens);
    const local = screenExchangePair(candidateDomains,
      [trial.cell, trial.digit], exchanges);
    if (local.ordinary) {
      stats.ordinaryRejected += 1;
      continue;
    }
    if (!local.viable) {
      stats.witnessRejected += 1;
      continue;
    }
    const count = solve(candidateDomains, 2);
    if (count.capped) stats.capped += 1;
    else if (count.solutions.length > 1) stats.multiple += 1;
    else if (count.solutions.length === 1) {
      stats.unique += 1;
      stats.hits.push({ givens, local });
    }
  }
  return {
    trial,
    exchangeSizes: exchanges.map(exchange => exchange.seats.length),
    witnessReport,
    requiredSeats: eligible.filter(Boolean).length,
    stats,
  };
}

function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error('Usage: node scripts/run-guardian-research.cjs <batch.json>');
    process.exitCode = 2;
    return;
  }
  const input = JSON.parse(fs.readFileSync(path.resolve(inputPath), 'utf8'));
  console.log(JSON.stringify(reportPair(input), null, 2));
}

if (require.main === module) main();

module.exports = { domainsFromGrid, reportPair, solve };
