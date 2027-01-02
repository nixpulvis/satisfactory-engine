import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Factory, Machine, Stack, Recipe } from "../src/factory/index.js";
import { Model } from "../src/model/index.js";
import { keys } from "./keys.js";

describe("Recipe", () => {
  it("knows what it takes and makes, and there is one of each", () => {
    const plate = Recipe.of("Recipe_IronPlate");
    expect([plate.name, plate.machine, plate.time, plate.consumption, plate.isAlternate]).toEqual(["Iron Plate", "ConstructorMk1", 6, 4, false]);
    expect(keys([plate.in, plate.out])).toEqual([[["Desc_IronIngot", 3]], [["Desc_IronPlate", 2]]]);
    expect(keys(plate.rates)).toEqual({ in: [["Desc_IronIngot", 30]], out: [["Desc_IronPlate", 20]] });
    expect(new Machine("ConstructorMk1").recipes).toContain(plate);
    expect(Recipe.all.filter((r) => r === plate)).toHaveLength(1);
    expect(JSON.stringify({ recipe: plate })).toBe('{"recipe":"Recipe_IronPlate"}');
  });
  it("is only what a machine can be set to in the game", () => {
    expect(Recipe.all.every((r) => r.key.startsWith("Recipe_"))).toBe(true);
    expect(new Set(Recipe.all.map((r) => r.machine)).size).toBe(11);
  });
  it("has the names and the power of the current game version", () => {
    const names = ["Recipe_Screw", "Recipe_Alternate_Screw", "Recipe_Alternate_IronIngot_Leached"].map((key) => Recipe.of(key).name);
    expect(names).toEqual(["Screws", "Alternate: Cast Screws", "Alternate: Leached Iron Ingot"]);
    // The MAM unlocks these two, and no Hard Drive.
    expect(["Recipe_Alternate_EnrichedCoal", "Recipe_Alternate_PolyesterFabric"].map((key) => Recipe.of(key).isAlternate)).toEqual([false, false]);
    expect(Recipe.all.filter((r) => !r.consumption).map((r) => r.name)).toEqual([]);
  });
  it("has only a name if the library does not know it", () => {
    const own = Recipe.of("Recipe_ThingOfAMod");
    expect([own.name, own.machine, own.in, own.rates, own.consumption]).toEqual(["Thing Of AMod", undefined, [], { in: [], out: [] }, 0]);
  });
});

it("a machine needs more power for each step of its clock speed", () => {
  expect([0.5, 1, 2].map(Machine.powerFactor)).toEqual([expect.closeTo(0.4), 1, expect.closeTo(2.5)]);
});

describe("a stack of a factory", () => {
  const { buffer, byteOffset, byteLength } = fs.readFileSync(path.join(import.meta.dirname, "../demo/api/blueprints/Iron Rods.sbp")),
    rods = Factory.readBlueprint("Iron Rods", buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer);
  it("has its space and its openings", () => {
    const stack = new Stack(rods, { copies: 1 });
    expect(stack.factory).toBe(rods);
    expect(stack.space.max.map((v, i) => v - stack.space.min[i])).toEqual([rods.size.width, rods.size.height + rods.floorBelow, rods.size.length]);
    expect([...rods.inputs, ...rods.outputs]).toHaveLength(rods.ports.length);
  });
  it("draws all copies, and only if it has a factory", () => {
    const model = new Model(),
      stack = new Stack(rods, { copies: 4, rows: 2 });
    stack.draw(model);
    expect(model.root.children.length).toBeGreaterThan(4);
    const { ports, space } = rods;
    expect(() => new Stack({ ports, space }, { copies: 4 }).draw(new Model())).toThrow();
  });
});
