export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night'

export function dayPartAt(hour: number): DayPart {
  if (hour >= 5 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 20) return 'evening'
  return 'night'
}

const neutralCity = {
  foundation:'#cfddd5', grass:'#b8d6cb', road:'#96b2bd', paving:'#eff1df',
  warmHouse:'#e9c4b9', coolHouse:'#d9e5f3', accentHouse:'#ecceb6', shop:'#f5dbac',
}

export type Lighting = {
  sun: [number, number, number]
  sunColor: string
  skyColor: string
  horizon: string
  fill: string
  bounce: string
  sunIntensity: number
  skyIntensity: number
  ambientIntensity: number
  fillIntensity: number
  shadowColor: string
  shadowOpacity: number
  shadowLength: number
  window: string
  city: typeof neutralCity
}

export const lighting: Record<DayPart, Lighting> = {
  morning: {
    sun: [-13, 10, 8], sunColor: '#ffd0a3', skyColor: '#c8ddf4', horizon: '#f6dbbf',
    fill: '#b9d5ef', bounce: '#d5b094', sunIntensity: 2.16, skyIntensity: .99, ambientIntensity: .42, fillIntensity: .44,
    shadowColor: '#607786', shadowOpacity: .36, shadowLength: 1.12, window: '#93b4c2',
    city: { foundation:'#c2cfbf', grass:'#9fc4aa', road:'#859caa', paving:'#efdbc1', warmHouse:'#dda18a', coolHouse:'#b2c9da', accentHouse:'#d9be94', shop:'#e1ae74' },
  },
  afternoon: {
    sun: [-5, 21, 8], sunColor: '#fff1cb', skyColor: '#caeaff', horizon: '#d5eaf2',
    fill: '#9bc9e8', bounce: '#9fb99f', sunIntensity: 1.93, skyIntensity: 1.01, ambientIntensity: .43, fillIntensity: .67,
    shadowColor: '#526875', shadowOpacity: .29, shadowLength: .78, window: '#80bfd9',
    city: { foundation:'#b2cdc0', grass:'#84ba9b', road:'#7694aa', paving:'#d9e4d6', warmHouse:'#dc9984', coolHouse:'#a4c9e5', accentHouse:'#e6bd89', shop:'#efc37d' },
  },
  evening: {
    sun: [16, 7.5, 4], sunColor: '#ffb886', skyColor: '#d2c5f4', horizon: '#efcfbf',
    fill: '#a8bdf0', bounce: '#d9a993', sunIntensity: 2.0, skyIntensity: .86, ambientIntensity: .38, fillIntensity: .46,
    shadowColor: '#755b76', shadowOpacity: .41, shadowLength: 1.08, window: '#dbb58e', city: neutralCity,
  },
  night: {
    sun: [-10, 15, -7], sunColor: '#a9c0ff', skyColor: '#879fdb', horizon: '#263655',
    fill: '#a6bdfa', bounce: '#52627c', sunIntensity: .86, skyIntensity: .72, ambientIntensity: .49, fillIntensity: .72,
    shadowColor: '#172438', shadowOpacity: .25, shadowLength: .75, window: '#e6ba74', city: neutralCity,
  },
}

export function selectDayPart(date = new Date(), preview?: string | null): DayPart {
  if (isDayPart(preview)) return preview
  return dayPartAt(date.getHours())
}

export function isDayPart(value: string | null | undefined): value is DayPart {
  return !!value && Object.prototype.hasOwnProperty.call(lighting, value)
}
