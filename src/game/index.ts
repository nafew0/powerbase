// PowerBase game layer (docs/DESIGN.md §7). Owned by Opus.
export { RewardProvider, useRewardContext, originOf } from './RewardProvider';
export { useRewards, usePointsSummary } from './useRewards';
export { PointsPill } from './PointsPill';
export { playSound, isSoundEnabled, setSoundEnabled, unlockAudio, type SoundName } from './sound';
export { fireConfetti } from './confetti';
export { ACHIEVEMENT_COPY, CHECKLIST_COPY } from './copy';
export type { RewardEvent, PodiumEntry, ScreenPoint } from './types';
export * from './contract';
