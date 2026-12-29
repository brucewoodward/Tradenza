import type { RiskPlanLeg } from './executions'

// Align execution sums and fractional allocations with entry_quantity numeric(18,8).
export function positionQty(contracts: number, entry: number) {
  return Number((contracts || entry || 1).toFixed(8))
}

export function allocateLegs(stored: RiskPlanLeg[] | undefined, total: number): RiskPlanLeg[] {
  const legs = stored?.length ? stored : [{ ticks: 0, qty: total }]
  // The first level is read-only and always absorbs the unallocated quantity.
  // Recompute it even for plans saved with a rounded whole-contract quantity.
  const partials = legs.slice(1).reduce((sum, leg) => sum + leg.qty, 0)
  const qty = Math.max(0, Number((total - partials).toFixed(8)))
  return [{ ...legs[0], qty }, ...legs.slice(1)]
}

export function exceedsPosition(legs: RiskPlanLeg[], total: number) {
  return Number(legs.reduce((sum, leg) => sum + leg.qty, 0).toFixed(8)) > total
}
