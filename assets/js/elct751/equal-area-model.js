import { Outcome, Solver } from './odex-2.0.4.js';

// Undamped single machine against an infinite bus, matching the two videos.
const mechanical = 0.8;
const transfer = 1.6;
const inertia = 5;
const frequency = 60;
const speedFactor = 2 * Math.PI * frequency / (2 * inertia);
const faultAcceleration = speedFactor * mechanical;
const radiansToDegrees = 180 / Math.PI;
const initial = Math.asin(mechanical / transfer);
const unstable = Math.PI - initial;
const criticalAngle = Math.acos(Math.cos(unstable) + mechanical / transfer * (unstable - initial));

export const initialAngle = initial * radiansToDegrees;
export const unstableAngle = unstable * radiansToDegrees;
export const criticalTimeMs = 1000 * Math.sqrt(2 * (criticalAngle - initial) / faultAcceleration);
export const duration = 2;
export const plotLimit = 180;
export const mechanicalPower = mechanical;

export function electricalPower(degrees) {
  return transfer * Math.sin(degrees / radiansToDegrees);
}

export function simulate(clearingMs) {
  const clearing = clearingMs / 1000;
  const clearAngle = initial + faultAcceleration * clearing ** 2 / 2;
  const accelerationArea = mechanical * (clearAngle - initial);
  const brakingArea = clearAngle >= unstable ? 0 :
    transfer * (Math.cos(clearAngle) - Math.cos(unstable)) - mechanical * (unstable - clearAngle);
  const margin = brakingArea - accelerationArea;
  const stability = Math.abs(margin) < 1e-10 ? 'critical' : margin > 0 ? 'stable' : 'unstable';
  const clearingAngle = clearAngle * radiansToDegrees;

  // Solve the fault-on segment analytically, then restart exactly at clearing.
  const fault = Array.from({ length: 41 }, (_, index) => {
    const time = clearing * (index / 40);
    return [time, (initial + faultAcceleration * time ** 2 / 2) * radiansToDegrees];
  });
  const recovery = [[clearing, clearingAngle]];
  const solver = new Solver(2);
  solver.denseOutput = true;
  solver.absoluteTolerance = solver.relativeTolerance = 1e-10;
  const result = solver.solve(
    (_, [angle, speed]) => [speed, speedFactor * (mechanical - transfer * Math.sin(angle))],
    clearing, [clearAngle, faultAcceleration * clearing], duration,
    solver.grid(0.005, (time, [angle]) => {
      if (time <= clearing) return;
      const degrees = angle * radiansToDegrees;
      if (degrees >= plotLimit && stability === 'unstable') {
        const [previousTime, previousAngle] = recovery.at(-1);
        const fraction = (plotLimit - previousAngle) / (degrees - previousAngle);
        recovery.push([previousTime + fraction * (time - previousTime), plotLimit]);
        return false;
      }
      recovery.push([time, degrees]);
    })
  );
  if (result.outcome === Outcome.Converged && recovery.at(-1)[0] < duration) {
    recovery.push([duration, result.y[0] * radiansToDegrees]);
  }
  return { clearing, clearingAngle, accelerationArea, brakingArea, stability, fault, recovery };
}
