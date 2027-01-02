import { MATERIALS, box, type Model } from "satisfactory-engine/model";
import { GAME_DATA, Recipe, Unlock, Unlocks, kindOf } from "satisfactory-engine/factory";

export default function (
  model: Model,
  {
    tier,
    research,
    alternates,
  }: { tier: number; research: boolean; alternates: boolean },
) {
  const unlocks = new Unlocks();
  for (const unlock of Unlock.all) {
    const isUnlocked = {
      milestone: (unlock.tier ?? 0) <= tier,
      research,
      alternate: alternates,
    };
    if (isUnlocked[unlock.kind]) unlocks.add(unlock);
  }
  const recipes = Recipe.all.filter((recipe) => unlocks.canUse(recipe));
  // The height of each block is the number of recipes that the player can use.
  const machines = [...new Set(recipes.map((recipe) => recipe.machine!))];
  machines.forEach((machine, i) => {
    const count = recipes.filter((recipe) => recipe.machine === machine).length;
    box(model.root, {
      size: [5, count / 2, 5],
      at: [i * 8, count / 4, 0],
      material: MATERIALS.primary,
      edges: true,
    });
    model.label(kindOf(machine).name, [i * 8, count / 2, 0], { sub: String(count) });
  });
  return {
    recipes: `${recipes.length} of ${Recipe.all.length}`,
    forPlastic: unlocks
      .missingFor(Recipe.of("Recipe_Plastic"))
      .map((unlock) => unlock.name),
    gameVersion: GAME_DATA.version,
  };
}
