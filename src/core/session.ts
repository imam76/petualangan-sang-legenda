import type { Action, ActionResult, GameEvent } from './actions';
import type { ContentIndex } from './content';
import { applyAction, legalActions } from './engine';
import type { GameState } from './state';

export type SessionListener = (
  state: GameState,
  events: readonly GameEvent[],
  action: Action,
) => void;

/**
 * Pemegang state satu run yang sedang berjalan. Lapisan lain (render, save,
 * jaringan) membaca state dan event dari sini, dan hanya bisa mengubah state
 * dengan mengirim action lewat `dispatch`.
 */
export class GameSession {
  readonly content: ContentIndex;
  #state: GameState;
  readonly #listeners = new Set<SessionListener>();

  constructor(content: ContentIndex, initial: GameState) {
    this.content = content;
    this.#state = initial;
  }

  get state(): GameState {
    return this.#state;
  }

  legalActions(): Action[] {
    return legalActions(this.#state, this.content);
  }

  /** Terapkan action. Pendengar hanya dipanggil kalau action diterima. */
  dispatch(action: Action): ActionResult {
    const result = applyAction(this.#state, action, this.content);
    if (result.ok) {
      this.#state = result.state;
      for (const listener of [...this.#listeners]) {
        listener(result.state, result.events, action);
      }
    }
    return result;
  }

  /** Daftarkan pendengar; mengembalikan fungsi untuk berhenti mendengarkan. */
  subscribe(listener: SessionListener): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }
}
