import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { GAME_DATA, Generator, Item, Machine, Recipe, Unlock, Unlocks } from "../src/factory/index.js";

const of = (...keys: string[]) => new Unlocks(keys.map(Unlock.of)),
  plastic = Recipe.of("Recipe_Plastic");

describe("Unlock", () => {
  it("has the milestones, the MAM and the alternate recipes, in this order", () => {
    const kinds = Unlock.all.map((u) => u.kind);
    expect([...new Set(kinds)]).toEqual(["milestone", "research", "alternate"]);
    expect(kinds.lastIndexOf("milestone")).toBeLessThan(kinds.indexOf("research"));
    expect(Unlock.all[0].group).toBe("Tier 0");
    expect(Unlock.of("Tier 3 - Coal Power")).toMatchObject({ kind: "milestone", group: "Tier 3", name: "Coal Power", tier: 3 });
    expect(Unlock.of("Quartz Research - Silica")).toMatchObject({ kind: "research", group: "Quartz Research", name: "Silica", tier: undefined, phase: undefined });
    expect(Unlock.of("Recipe_Alternate_Screw")).toMatchObject({ kind: "alternate", group: "Constructor", name: "Cast Screws" });
    expect(() => Unlock.of("Nothing")).toThrow("The game has no unlock Nothing.");
  });
  it("knows the phase of a tier", () => {
    const phaseOf = (tier: number) => Unlock.all.find((u) => u.tier === tier)!.phase!.number;
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(phaseOf)).toEqual([1, 1, 1, 2, 2, 3, 3, 4, 4, 5]);
  });
  it("says what a player can use", () => {
    expect(new Unlocks().canUse(plastic)).toBe(false);
    expect(of("Tier 5 - Oil Processing").canUse(plastic)).toBe(true);
    expect(new Unlocks(Unlock.all).canUse(plastic)).toBe(true);
    // All of them work if everything is unlocked.
    expect(Recipe.all.filter((r) => !new Unlocks(Unlock.all).canUse(r))).toEqual([]);
  });
  it("needs the machine of a recipe too", () => {
    const rod = Recipe.of("Recipe_IronRod");
    expect(Unlock.waysTo(rod)).toEqual([]);
    expect(new Unlocks().canUse(rod)).toBe(false);
    expect(of("Tier 0 - HUB Upgrade 3").canUse(rod)).toBe(true);
    expect(of("Recipe_Alternate_Screw").canUse(Recipe.of("Recipe_Alternate_Screw"))).toBe(false);
  });
  it("knows more than one way", () => {
    const silica = Recipe.of("Recipe_Silica"),
      packed = Recipe.of("Recipe_PackagedTurboFuel");
    expect(of("Quartz Research - Silica", "Tier 0 - HUB Upgrade 3").canUse(silica)).toBe(true);
    expect(of("Tier 7 - Bauxite Refinement", "Tier 0 - HUB Upgrade 3").canUse(silica)).toBe(true);
    // One way of this one needs two things together.
    expect(of("Sulfur Research - Compacted Coal", "Tier 5 - Fluid Packaging").canUse(packed)).toBe(false);
    expect(of("Sulfur Research - Compacted Coal", "Tier 5 - Fluid Packaging", "Tier 5 - Oil Processing").canUse(packed)).toBe(true);
  });
  it("says what is missing, by the shortest way", () => {
    const names = (unlocks: Unlocks, what: Parameters<Unlocks["missingFor"]>[0]) => unlocks.missingFor(what).map((u) => u.name);
    expect(names(new Unlocks(), plastic)).toEqual(["Oil Processing"]);
    // Silica has two ways, and one of them is open.
    expect(names(of("Tier 7 - Bauxite Refinement"), Recipe.of("Recipe_Silica"))).toEqual(["HUB Upgrade 3"]);
    expect(names(new Unlocks(Unlock.all), plastic)).toEqual([]);
  });
  it("needs the recipe of a machine and the fuel of a generator", () => {
    const has = of("Tier 0 - HUB Upgrade 3");
    expect(has.canUse(new Machine("ConstructorMk1"))).toBe(true);
    expect(has.canUse(new Machine("ConstructorMk1", { recipe: Recipe.of("Recipe_Alternate_Screw") }))).toBe(false);
    const coal = new Generator("GeneratorCoal", { fuel: Item.of("Desc_Coal") }),
      compacted = new Generator("GeneratorCoal", { fuel: Item.of("Desc_CompactedCoal") }),
      power = of("Tier 3 - Coal Power");
    expect([power.canUse(coal), power.canUse(compacted)]).toEqual([true, false]);
  });
  it("knows if a player can have an item", () => {
    // Nobody makes what they find in the world, and to unpackage something is no way to make it.
    expect(["Desc_Coal", "Desc_Water", "Desc_Wood"].map((key) => new Unlocks().canUse(Item.of(key)))).toEqual([true, true, true]);
    const packager = of("Tier 5 - Fluid Packaging");
    expect(["Desc_LiquidFuel", "Desc_Fuel", "Desc_PackagedWater"].map((key) => packager.canUse(Item.of(key)))).toEqual([false, false, false]);
    expect(of("Tier 5 - Oil Processing").canUse(Item.of("Desc_LiquidFuel"))).toBe(true);
  });
  it("lists what each one unlocks", () => {
    const steel = Unlock.of("Tier 3 - Basic Steel Production");
    expect(steel.recipes).toContain(Recipe.of("Recipe_IngotSteel"));
    expect(steel.buildings).toContain("FoundryMk1");
    expect(Unlock.of("Recipe_Alternate_Screw").recipes).toEqual([Recipe.of("Recipe_Alternate_Screw")]);
    expect(Unlock.all.filter((u) => !u.recipes.length && !u.buildings.length)).toEqual([]);
    expect(Unlock.all.filter((u) => u.kind === "alternate").every((u) => Recipe.of(u.key).isAlternate)).toBe(true);
  });
  it("leaves what is not known, such as from a mod, unlocked", () => {
    expect(new Unlocks().canUse(Recipe.of("Recipe_ThingOfAMod"))).toBe(true);
    expect(new Unlocks().canUse("toString")).toBe(true);
  });
  it("can be plain data", () => {
    expect(JSON.parse(JSON.stringify([Unlock.of("Tier 3 - Coal Power")]))).toEqual(["Tier 3 - Coal Power"]);
    const text = JSON.stringify(of("Recipe_Alternate_Screw", "Tier 3 - Coal Power"));
    expect(Unlocks.from(JSON.parse(text))).toEqual(of("Tier 3 - Coal Power", "Recipe_Alternate_Screw"));
    expect(Unlocks.from(["Nothing", "Tier 3 - Coal Power"]).size).toBe(1);
  });
});

it("the README and CONTRIBUTING name the version of the game that the data has", () => {
  for (const file of ["README.md", "CONTRIBUTING.md"]) expect(fs.readFileSync(file, "utf8")).toContain(`game version ${GAME_DATA.version}`);
});
