import type { GameId, GameMetadata } from './types.ts';

export const GAME_CATALOG: GameMetadata[] = [
  {
    id: 'gaplek',
    name: 'Gaplek',
    tagline: 'Indonesian dominoes · Lowest score wins',
    description:
      'Track remaining pips per round with configurable Jebol limit, Balak & 0-0 multipliers, and Mati (blocked) auto-calc.',
    playerRange: '2–4 players or 2v2',
    accentLabel: 'Available',
    available: true,
  },
];

export function getGameMetadata(id: GameId): GameMetadata {
  return (
    GAME_CATALOG.find((game) => game.id === id) ?? {
      id,
      name: String(id),
      tagline: 'Scoreboard',
      description: 'Scoreboard calculator for this game.',
      playerRange: '2+ players',
      accentLabel: 'Available',
      available: true,
    }
  );
}
