import type { ModifierID } from '../engine/types';
import type { ModifierDefinition } from './types';

// Phase 1: Register modifiers here
export class ModifierRegistry {
  private modifiers = new Map<ModifierID, ModifierDefinition>();
  /** Story bosses (story/boss): they run like cards but are never drafted or listed. */
  private hidden = new Map<ModifierID, ModifierDefinition>();

  register(mod: ModifierDefinition): void {
    this.modifiers.set(mod.id, mod);
  }

  /** Registers a definition that runs like a card but is not one: getAll() leaves it out. */
  registerHidden(mod: ModifierDefinition): void {
    this.hidden.set(mod.id, mod);
  }

  get(id: ModifierID): ModifierDefinition | undefined {
    return this.modifiers.get(id) ?? this.hidden.get(id);
  }

  getAll(): ModifierDefinition[] {
    return Array.from(this.modifiers.values());
  }
}

export const modifierRegistry = new ModifierRegistry();
