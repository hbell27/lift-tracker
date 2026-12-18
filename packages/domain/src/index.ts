export function performanceDate(now: Date) {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return [now.getFullYear(), month, day].join("-");
}

export type WeightUnit = "kg" | "lb";

// One pound is exactly 0.45359237 kg. Round once at the storage boundary.
export function storedWeight(weight: number, unit: WeightUnit) {
  const thousandths = Math.round(weight * 1000);
  if (unit === "kg") return thousandths * 1000;
  return Number((BigInt(thousandths) * 45359237n + 50000n) / 100000n);
}

export function displayWeight(millionths: number, unit: WeightUnit) {
  return Math.round(millionths / (unit === "kg" ? 1000 : 453.59237)) / 1000;
}
