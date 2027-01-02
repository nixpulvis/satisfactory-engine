// The version of the game that the data has. tools/recipes.mjs writes it.
import game from "./data/game.json" with { type: "json" };

/**
 * The version of the game that the recipes, the names, the costs and the unlocks of this library were checked against, and the day of that check, such as
 * 2027-01-02.
 */
export const GAME_DATA: Readonly<{ version: string; checked: string }> = game;
