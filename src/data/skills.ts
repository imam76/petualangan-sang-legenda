import type { SkillDef } from '../core/content';

/** Skill contoh. Skill sebenarnya masuk lewat #16. */
export const skills: readonly SkillDef[] = [
  { id: 'tebasan_kuat', name: 'Tebasan Kuat', actionCost: 1, cooldown: 2, target: 'enemy' },
];
