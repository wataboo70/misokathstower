import type { Player, RankedPlayer } from './types';

/**
 * Orders final scores from highest to lowest and assigns competition ranks.
 * The original fixed player order breaks score ties.
 */
export function rankPlayers(
  players: readonly Player[],
): readonly RankedPlayer[] {
  const fixedOrder = players.map((player, fixedOrderIndex) => ({
    player,
    fixedOrderIndex,
  }));

  fixedOrder.sort((left, right) => {
    if (left.player.score === right.player.score) {
      return left.fixedOrderIndex - right.fixedOrderIndex;
    }

    return left.player.score > right.player.score ? -1 : 1;
  });

  return Object.freeze(
    fixedOrder.map(({ player }) =>
      Object.freeze({
        ...player,
        rank:
          1 +
          players.filter((other) => other.score > player.score).length,
      }),
    ),
  );
}
