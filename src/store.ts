import { create } from 'zustand'
export const useStory = create<{ time: number; actionTime: number; fps: number; draws: number; triangles: number }>(() => ({ time: 0, actionTime: 0, fps: 0, draws: 0, triangles: 0 }))
