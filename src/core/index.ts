export type {
  Action,
  ActionError,
  ActionErrorCode,
  ActionResult,
  DicePurpose,
  GameEvent,
} from './actions';
export { type BattlePreview, previewBattle } from './battle';
export { enemyRef, HERO_REF, performSkillCheck } from './combat';
export {
  type CardDef,
  type CardKind,
  type ContentDb,
  type ContentIndex,
  type DropDef,
  type IntentDef,
  type ItemDef,
  indexContent,
  type MonsterDef,
  type MonsterTier,
  type PatternCondition,
  type PatternDef,
  type RegionDef,
  type SkillDef,
  type SkillTarget,
  type StatusDef,
  type StatusStacking,
} from './content';
export { findDeckViolations, generateRegionDeck } from './deck';
export {
  DICE_LIMITS,
  type DiceRoll,
  type DiceSpec,
  diceProblem,
  diceRange,
  formatDice,
  parseDice,
  rollDice,
  rollSkillCheck,
  type SkillCheckResult,
} from './dice';
export { runTriggers } from './effect-runner';
export {
  type Amount,
  EFFECT_TARGETS,
  EFFECT_TYPES,
  type Effect,
  type EffectTarget,
  HERO_STAT_NAMES,
  type HeroStatName,
  type Occurrence,
  type Rule,
  STAT_NAMES,
  type StatName,
  TRIGGER_TYPES,
  type Trigger,
  type TriggerType,
} from './effects';
export {
  applyAction,
  checkAction,
  createGame,
  type GameConfig,
  type HeroStart,
  legalActions,
} from './engine';
export { intentDamage } from './intent';
export { createRng, nextInt, nextUint32, type RngState } from './rng';
export {
  BOARD_COLUMNS,
  CENTER_COLUMN,
  DEFEND_BASE_SHIELD,
  EFFECT_CHAIN_LIMIT,
  ELITE_FREE_ROWS,
  HERO_ACTIONS_PER_TURN,
  HERO_BASE_MAX_HP,
  HERO_BASE_STATS,
  HERO_WEAPON_DICE,
  INVENTORY_LIMIT,
  MAX_ENEMIES,
  MAX_STATUS_DURATION,
  MAX_STATUS_POTENCY,
  MIN_ATTACK_DAMAGE,
  POTION_WINDOW,
  REINFORCEMENT_ROUND,
  SKILL_CHECK_DC,
  SKILL_CHECK_DICE,
  VISIBLE_ROWS,
} from './rules';
export { GameSession, type SessionListener } from './session';
export type {
  ActiveStatus,
  BattleState,
  BoardRow,
  BoardState,
  CombatantRef,
  EnemyState,
  GamePhase,
  GameState,
  HeroState,
  HeroStats,
  Intent,
  PendingEnemy,
  RunOutcome,
  RunStats,
} from './state';
