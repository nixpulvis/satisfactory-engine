import { describe, expect, it } from "vitest";
import { Building, Factory, Extractor, Generator, Machine, Splitter, Item, Recipe } from "../src/factory/index.js";
import { Model } from "../src/model/index.js";
import { isMachine } from "../src/items/recipes.js";
import { keys } from "./keys.js";

const near = (v: number[]) => v.map((n) => expect.closeTo(n, 6));

describe("Machine", () => {
  it("knows its recipes, its rates and its power", () => {
    const m = new Machine("AssemblerMk1", { recipe: Recipe.of("Recipe_IronPlateReinforced"), clock: 2, somersloops: 2 });
    expect(m.name).toBe("Assembler");
    expect(m.recipes).toContain(Recipe.of("Recipe_IronPlateReinforced"));
    expect(keys(m.rates)).toEqual({
      in: [
        ["Desc_IronPlate", 60],
        ["Desc_IronScrew", 120],
      ],
      out: [["Desc_IronPlateReinforced", 20]],
    });
    expect(m.consumption).toBeCloseTo(15 * 2 ** 1.321929 * 4);
    expect([m.powerShards, m.somersloops, m.somersloopSlots]).toEqual([2, 2, 2]);
    expect(m.size).toEqual({ width: 9, length: 16, height: 11 });
  });
  it("has the places of its belts and pipes where it stands", () => {
    const at = (turns: number) => new Machine("OilRefinery", { at: [10, 1, 20], turns, recipe: Recipe.of("Recipe_Plastic") }).ports,
      [oil, turned] = [at(0), at(2)].map((ports) => ports.find((p) => p.pipe && !p.out)!);
    expect(keys(oil.items)).toEqual(["Desc_LiquidOil"]);
    expect(keys(at(0).find((p) => p.pipe && p.out)!.items)).toEqual(["Desc_HeavyOilResidue"]);
    expect(keys(at(0).find((p) => !p.pipe && !p.out)!.items)).toEqual([]);
    expect(turned.at).toEqual(near([20 - oil.at[0], oil.at[1], 40 - oil.at[2]]));
    expect(turned.way).toEqual(near([-oil.way[0], 0, -oil.way[2]]));
  });
  it("tells which way each port goes", () => {
    const outs = (b: Building) => b.ports.map((p) => p.out);
    expect(new Set(outs(new Building("PipelineJunction_Cross")))).toEqual(new Set([undefined]));
    expect(outs(new Splitter()).filter((out) => out)).toHaveLength(3);
    expect(new Generator("GeneratorCoal").ports.map((p) => p.out)).toEqual([false, false]);
    expect(new Extractor("WaterPump").ports.map((p) => p.out)).toEqual([true]);
  });
  it("can be a miner, a pump or a generator", () => {
    const miner = new Extractor("MinerMk1", { item: Item.of("Desc_OreIron") });
    expect(keys(miner.rates.out)).toEqual([["Desc_OreIron", 60]]);
    miner.purity = "pure";
    expect(keys(miner.rates.out)).toEqual([["Desc_OreIron", 120]]);
    expect(miner.items).toHaveLength(10);
    // It has no choice, thus nobody has to set it.
    expect(keys(new Extractor("WaterPump").rates.out)).toEqual([["Desc_Water", 120]]);
    const coal = new Generator("GeneratorCoal", { fuel: Item.of("Desc_Coal"), clock: 2 });
    expect([coal.production, coal.consumption]).toEqual([150, 0]);
    expect(coal.fuels[0].name).toBe("Coal");
    for (const type of Generator.types) expect(new Generator(type).fuels.length, type).toBeGreaterThan(0);
    for (const type of Extractor.types) expect(new Extractor(type).items.length, type).toBeGreaterThan(0);
  });
  it("has a fuel, a node or a recipe, and never two of them", () => {
    const [coal, screw] = [Item.of("Desc_Coal"), Recipe.of("Recipe_Screw")],
      [generator, pump, miner] = [new Generator("GeneratorFuel"), new Extractor("WaterPump"), new Extractor("MinerMk1")];
    expect(() => (generator.fuel = coal)).toThrow("does not burn Coal");
    expect(() => (pump.item = coal)).toThrow("takes no Coal");
    expect(() => (pump.purity = "pure")).toThrow("Water has no purity");
    expect(() => (miner.purity = "best" as never)).toThrow("No node");
    expect(() => ((miner as Machine).recipe = screw)).toThrow("no recipe Screw");
    expect(miner.recipes).toEqual([]);
    expect(() => new Machine("GeneratorCoal" as never)).toThrow('new Generator("GeneratorCoal")');
    expect(() => new Generator("MinerMk1" as never)).toThrow('new Extractor("MinerMk1")');
    expect(() => new Factory({ buildings: [miner] }).withSettings(() => ({ fuel: coal }))).toThrow("has no fuel");
  });
  it("keeps the fuel and the node in plain data, and in a copy", () => {
    const buildings = [
        new Generator("GeneratorCoal", { id: "g", fuel: Item.of("Desc_Coal") }),
        new Extractor("MinerMk1", { id: "m", item: Item.of("Desc_OreIron"), purity: "pure" }),
      ],
      data = new Factory({ buildings }).toData().buildings,
      again = new Factory({ buildings: structuredClone(data) });
    expect(data).toMatchObject([{ fuel: "Desc_Coal" }, { item: "Desc_OreIron", purity: "pure" }]);
    expect(again.machines.map((m) => m.rates)).toEqual(buildings.map((m) => m.rates));
    expect(again.analysis.machines.map(({ machine, count }) => [machine.id, count])).toEqual([["g", 1], ["m", 1]]); // prettier-ignore
  });
  it("can't be wrong", () => {
    expect(() => new Machine("SmelterMk1", { recipe: Recipe.of("Recipe_Screw") })).toThrow("Smelter has no recipe Screws.");
    expect(() => new Machine("SmelterMk1", { clock: 3 })).toThrow("from 1% to 250%");
    expect(() => new Machine("SmelterMk1", { somersloops: 2 })).toThrow("room for 1");
    expect(() => new Building("SmelterMk1")).toThrow("new Machine");
    expect(() => new Machine("PowerPoleMk1" as never)).toThrow('new Building("PowerPoleMk1")');
  });
  it("has a type for each building with a recipe", () => {
    for (const type of new Set(Recipe.all.map((r) => r.machine))) expect(new Machine(type as never).recipes.length, type).toBeGreaterThan(0);
    expect(isMachine("PowerPoleMk1")).toBe(false);
  });
});

describe("Building", () => {
  it("is plain data to a factory, and a factory gives buildings and machines", () => {
    const pole = new Building("PowerPoleMk1", { id: "pole" }),
      data = { id: "smelter", type: "SmelterMk1", position: [8, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] } as const,
      factory = new Factory({ buildings: [pole, { ...data, position: [8, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] }] });
    expect(factory.buildings[0]).toBe(pole);
    expect(factory.buildings[1]).toBeInstanceOf(Machine);
    expect(JSON.parse(JSON.stringify(factory.buildings[1]))).toEqual(data);
    // Also after a change, and in a part of a larger one.
    const changed = new Factory().add({ id: "a", factory: factory.withSettings(() => ({ recipe: Recipe.of("Recipe_IngotIron") })), at: [0, 0, 8] }).flat.buildings[1];
    expect(changed).toBeInstanceOf(Machine);
    expect(keys((changed as Machine).rates.out)).toEqual([["Desc_IronIngot", 30]]);
  });
  it("has an id of its own, and a size from its model", () => {
    expect(new Building("PowerPoleMk1").id).not.toBe(new Building("PowerPoleMk1").id);
    expect(new Building("PowerPoleMk1").size.height).toBeCloseTo(7);
    expect(new Building("PowerPoleMk1", { at: [1, 2, 3] }).tip).toEqual(near([1, 9, 3]));
    // Only what a player can stretch takes a height.
    expect(() => new Building("StorageContainerMk1", { height: 8 })).toThrow("takes no height");
    // @ts-expect-error A machine has one size.
    expect(() => new Machine("ConstructorMk1", { height: 5 })).toThrow("one size");
    expect(new Building("Ladder", { height: 8 }).size.height).toBeCloseTo(8);
  });
  it("draws itself at its place", () => {
    const model = new Model(undefined as never),
      group = new Building("StorageContainerMk2", { at: [5, 0, 0], turns: 1 }).draw(model);
    expect(group.parent).toBe(model.root);
    expect(group.children[0].position.toArray()).toEqual([5, 0, 0]);
  });
});

describe("the settings of a machine after new", () => {
  it("takes what the game has, and nothing else", () => {
    const m = new Machine("ConstructorMk1");
    expect(m.recipe).toBeUndefined();
    m.recipe = Recipe.of("Recipe_IronPlate");
    m.clock = 2.5;
    m.somersloops = 1;
    expect(keys(m.rates.out)).toEqual([["Desc_IronPlate", 100]]);
    expect(() => (m.recipe = Recipe.of("Recipe_Plastic"))).toThrow("Constructor has no recipe Plastic");
    expect(() => (m.clock = 3)).toThrow(RangeError);
    expect(() => (m.somersloops = 2)).toThrow("room for 1");
    // Nothing of that changed it, and a copy has all.
    expect({ ...m }).toMatchObject({ recipe: Recipe.of("Recipe_IronPlate"), clock: 2.5, boost: 2 });
    expect(new Factory({ buildings: [Building.from({ ...m })] }).toData().buildings[0]).toMatchObject({ recipe: "Recipe_IronPlate", clock: 2.5, boost: 2 });
    expect(structuredClone({ ...m })).toMatchObject({ recipe: { key: "Recipe_IronPlate" }, clock: 2.5 });
    m.recipe = undefined;
    expect(keys(m.rates.out)).toEqual([]);
  });

  it("does not change in a factory, which has its results already", () => {
    const m = new Machine("SmelterMk1", { recipe: Recipe.of("Recipe_IngotIron") }),
      factory = new Factory({ buildings: [m] });
    expect(() => (m.clock = 2)).toThrow("is in a factory");
    expect(() => (m.somersloops = 1)).toThrow("is in a factory");
    expect(factory.withSettings(() => ({ clock: 2 })).machines[0].clock).toBe(2);
    // What it does not have is an error there too.
    expect(() => factory.withSettings(() => ({ clock: 3 }))).toThrow("from 1% to 250%");
    expect(() => factory.withSettings(() => ({ recipe: Recipe.of("Recipe_Plastic") }))).toThrow("no recipe Plastic");
    expect(() => factory.withSettings(() => ({ somersloops: 2 }))).toThrow("room for 1");
    expect(m.clock).toBeUndefined();
  });
});

describe("what all buildings have", () => {
  it("knows the power that it needs, also if it is no machine", () => {
    expect(new Building("StreetLight").consumption).toBe(1);
    expect(new Building("TrainStation").consumption).toBe(50);
    expect(new Building("ResourceSink").consumption).toBe(30);
    expect(new Building("PowerPoleMk1").consumption).toBe(0);
    expect(new Machine("ConstructorMk1").consumption).toBe(0);
    expect(new Machine("ConstructorMk1", { recipe: Recipe.of("Recipe_IronPlate") }).consumption).toBe(4);
  });

  it("knows where a Power Line joins it, as it is turned", () => {
    const [plain] = new Building("ResourceSink").powerConnectors,
      [turned] = new Building("ResourceSink", { at: [10, 0, 0], turns: 2 }).powerConnectors;
    expect(turned).toEqual([expect.closeTo(10 - plain[0], 6), plain[1], expect.closeTo(-plain[2], 6)]);
    expect(new Building("Railing_01").powerConnectors).toEqual([]);
  });

  it("says if its shape is a guess", () => {
    expect(new Building("ConveyorWallHole").isGuess).toBe(true);
    expect(new Machine("ConstructorMk1").isGuess).toBe(false);
  });
});
