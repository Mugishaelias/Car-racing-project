export class CollisionSystem {
  checkPlayerEnemyCollision(player, enemies) {
    const playerBox = player.getBoundingBox();
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const enemyBox = enemy.getBoundingBox();
      if (playerBox.intersectsBox(enemyBox)) {
        return true;
      }
    }
    return false;
  }
}
