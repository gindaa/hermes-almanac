import type { GameModule } from '../../core/types.ts';
import { getGameMetadata } from '../../core/registry.ts';
import { isValidGaplekSession } from './domain/scoring.ts';
import type { GaplekSession } from './domain/types.ts';

export const gaplekGameModule: GameModule<GaplekSession> = {
  metadata: getGameMetadata('gaplek'),
  isValidSession: isValidGaplekSession,
};
