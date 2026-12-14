import {sql} from 'drizzle-orm';
import type {DatabaseOperations} from './client.js';
import {chestItems, chests, items} from './schema.js';

export const creationTokenId = 'creation-token';

export async function seedCatalogue(
  database: DatabaseOperations,
): Promise<void> {
  await database.orm.transaction(async transaction => {
    await transaction
      .insert(items)
      .values([
        {
          id: 'rusty-key',
          name: 'Rusty key',
          rarity: 'common',
          spriteX: 4,
          spriteY: 4,
        },
        {
          id: 'copper-ring',
          name: 'Copper ring',
          rarity: 'rare',
          spriteX: 7,
          spriteY: 4,
        },
        {
          id: 'blue-gem',
          name: 'Blue gem',
          rarity: 'epic',
          spriteX: 2,
          spriteY: 7,
        },
        {
          id: 'red-gem',
          name: 'Red gem',
          rarity: 'common',
          spriteX: 1,
          spriteY: 7,
        },
        {
          id: creationTokenId,
          name: 'Token of Creation',
          rarity: 'common',
          spriteX: 5,
          spriteY: 5,
        },
      ])
      .onConflictDoUpdate({
        target: items.id,
        set: {
          name: sql`excluded.name`,
          rarity: sql`excluded.rarity`,
          spriteX: sql`excluded.sprite_x`,
          spriteY: sql`excluded.sprite_y`,
        },
      });
    await transaction
      .insert(chests)
      .values([
        {
          id: 'basic-chest',
          name: 'Basic chest',
          price: 0,
          spriteX: 0,
          spriteY: 0,
        },
        // Deliberately unaffordable, so a locked chest can be seen in the store.
        {
          id: 'royal-chest',
          name: 'Royal chest',
          price: 9999,
          spriteX: 5,
          spriteY: 3,
        },
      ])
      .onConflictDoUpdate({
        target: chests.id,
        set: {
          name: sql`excluded.name`,
          price: sql`excluded.price`,
          spriteX: sql`excluded.sprite_x`,
          spriteY: sql`excluded.sprite_y`,
        },
      });
    await transaction
      .insert(chestItems)
      .values([
        {chestId: 'basic-chest', itemId: 'rusty-key'},
        {chestId: 'basic-chest', itemId: 'copper-ring'},
        {chestId: 'basic-chest', itemId: 'blue-gem'},
        {chestId: 'royal-chest', itemId: 'rusty-key'},
        {chestId: 'royal-chest', itemId: 'copper-ring'},
        {chestId: 'royal-chest', itemId: 'blue-gem'},
        {chestId: 'royal-chest', itemId: 'red-gem'},
      ])
      .onConflictDoNothing();
  });
}
