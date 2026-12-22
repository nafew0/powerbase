// PowerBase game layer (docs/DESIGN.md §7). Owned by Opus.
export { RewardProvider, useGame, useRewardContext, originOf } from './RewardProvider';
export { useRewards } from './useRewards';
export { PointsPill } from './PointsPill';
export { playSound, isSoundEnabled, setSoundEnabled, unlockAudio, type SoundName } from './sound';
export { fireConfetti } from './confetti';
export { ACHIEVEMENT_COPY, CHECKLIST_COPY, weekLabel } from './copy';
export type { Milestone, RewardEvent, PodiumEntry, ScreenPoint } from './types';
export * from './contract';
