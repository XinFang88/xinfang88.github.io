const bidA = 10;
const bidB = 35;

export function solveTwoBus(load, lineLimit) {
  // All load is at B. Use the cheaper generator at A until the line is full.
  const genA = Math.min(load, lineLimit);
  const genB = load - genA;
  const atLimit = genA === lineLimit;
  return {
    genA, genB, atLimit,
    cost: bidA * genA + bidB * genB,
    priceA: bidA,
    // Use the cost of increasing load when load equals the limit.
    priceB: atLimit ? bidB : bidA
  };
}
