import { MathUtils } from 'three'

export const street = {
  halfWidth: 19,
  crosswalk: .55,
  laneCenters: [6.86, 8.34],
  crossingDuration: 6,
  roadHalfWidth: 111,
  carsPerLane: 29,
}

const gap = 7
const carsPerLane = street.carsPerLane
const loopLength = gap * carsPerLane
const drivingDuration = 14
const cycleDuration = street.crossingDuration + drivingDuration
const amberDuration = 2.1
export type TrafficSignal = 'red' | 'amber' | 'green'

export function trafficPhase(elapsed: number, reduce: boolean) {
  // Begin near the end of a green phase so the gag can happen soon after load.
  const time = reduce ? 2.4 : elapsed + 15.9
  const seconds = time % cycleDuration
  const laps = Math.floor(time / cycleDuration)
  const eased = MathUtils.smootherstep(seconds, street.crossingDuration, cycleDuration)
  const signal: TrafficSignal = seconds < street.crossingDuration
    ? 'red'
    : seconds >= cycleDuration - amberDuration ? 'amber' : 'green'
  return { seconds, laps, signal, distance: (laps + eased) * gap * 3 }
}

export function laneX(car: number, distance: number) {
  const lane = Math.floor(car / carsPerLane)
  const offset = (car % carsPerLane) * gap + 2.5 + distance
  const centered = MathUtils.euclideanModulo(offset + loopLength / 2, loopLength) - loopLength / 2
  return street.crosswalk + centered * (lane === 0 ? 1 : -1)
}
