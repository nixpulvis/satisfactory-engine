import { describe, expect, it } from "vitest";
import { Belt, Factory, Generator, Machine, Pipe, Item, Recipe, type FactoryData, type BuildingData, type End } from "../src/factory/index.js";
import { describeBuilding } from "../src/factory/describe.js";
import { piecePower, pieceShards } from "../src/production/piece.js";
import { mostSpeed, numbersOf } from "../src/production/numbers.js";
import { pieceOf } from "../src/production/openings.js";
import { platesOf } from "../src/production/plates.js";
import { keys } from "./keys.js";

const end = (name: string, to?: string, pipe = false): End => ({ name, pipe, ...(to && { to: to.split(" ") as [string, string] }) });
const building = (id: string, type: string, more: Partial<BuildingData> = {}): BuildingData => ({
  id,
  type,
  position: [0, 0, 0],
  rotation: [0, 0, 0, 1],
  scale: [1, 1, 1],
  ...more,
});
const blueprint = (...buildings: BuildingData[]): FactoryData => ({ name: "x", description: "", designer: [4, 4, 4], cost: [], buildings, gameBuild: 0 });
const belt = (id: string, from?: string, to?: string, mark = 1) =>
  building(id, "ConveyorBeltMk" + mark, { path: [[0, 0, 0], [4, 0, 0]], ends: [end("ConveyorAny0", from), end("ConveyorAny1", to)] }); // prettier-ignore
const maker = (id: string, recipe: string, from?: string, to?: string, more: Partial<BuildingData> = {}) =>
  building(id, "ConstructorMk1", { recipe: "Recipe_" + recipe, ends: [end("Input0", from), end("Output0", to)], ...more });

/** 15 ingots make 15 rods, and a second machine makes screws of 10 rods. */
const screws = (rods: Partial<BuildingData> = {}, screws: Partial<BuildingData> = {}) =>
  blueprint(
    belt("in", undefined, "rod Input0"),
    maker("rod", "IronRod", "in ConveyorAny1", "between ConveyorAny0", rods),
    belt("between", "rod Output0", "screw Input0"),
    maker("screw", "Screw", "between ConveyorAny1", "out ConveyorAny0", screws),
    belt("out", "screw Output0"),
  );
const textsIn = (problems: { text: string }[]) => problems.map(({ text }) => text);
const flow = (b: FactoryData) => Object.fromEntries([...numbersOf(b).flows].map(([id, f]) => [id, f.perMinute]));

describe("numbersOf", () => {
  it("slows a machine down if its product has no place to go", () => {
    const { piece, problems, power } = numbersOf(screws());
    expect(piece.net).toEqual({ Desc_IronIngot: expect.closeTo(-10), Desc_IronScrew: 40 });
    expect(piece.limits.get("rod")).toEqual({ efficiency: expect.closeTo(2 / 3), item: "Desc_IronRod", waits: false });
    expect(flow(screws())).toEqual({ in: 10, between: 10, out: 40 });
    expect([power.consumption, power.maxConsumption]).toEqual([expect.closeTo(4 + (4 * 2) / 3), 8]);
    expect(textsIn(problems)).toEqual(["1 machine makes more Iron Rod than the factory can use, so it stops at times."]);
  });
  it("slows a machine down if it gets too few parts", () => {
    const b = screws({ clock: 0.5 }, { clock: 1.5 }),
      { piece, problems } = numbersOf(b);
    expect(piece.net).toEqual({ Desc_IronIngot: -7.5, Desc_IronScrew: expect.closeTo(30) });
    expect(piece.limits.get("screw")).toEqual({ efficiency: expect.closeTo(0.5), item: "Desc_IronRod", waits: true });
    expect(textsIn(problems)).toEqual(["1 machine gets too little Iron Rod, so it waits at times."]);
    const about = describeBuilding(b.buildings[3], b, numbersOf(b));
    expect(about.numbers).toContainEqual(["Efficiency", "50%"]);
    expect(about.numbers).toContainEqual(["Waits for", "Iron Rod"]);
    expect(keys(about.recipe!.out)).toEqual([{ item: "Desc_IronScrew", perMinute: expect.closeTo(30), full: 60 }]);
  });
  it("sinks what is left", () => {
    const b = screws(),
      [rod, between, screw] = [b.buildings[1], b.buildings[2], b.buildings[3]],
      splitter = building("s", "ConveyorAttachmentSplitter", { ends: [end("Input1", "between ConveyorAny1"), end("Output1", "a ConveyorAny0"), end("Output2", "b ConveyorAny0")] });
    between.ends![1].to = ["s", "Input1"];
    screw.ends![0].to = ["a", "ConveyorAny1"];
    b.buildings.push(
      splitter,
      belt("a", "s Output1", "screw Input0"),
      belt("b", "s Output2", "sink Input0"),
      building("sink", "ResourceSink", { ends: [end("Input0", "b ConveyorAny1")] }),
    );
    const { piece } = numbersOf(b);
    expect(piece.limits.size).toBe(0);
    expect(piece.sunk).toEqual({ Desc_IronRod: 5 });
    expect(piece.net).toEqual({ Desc_IronIngot: -15, Desc_IronScrew: 40 });
    expect(flow(b)).toMatchObject({ between: 15, a: 10, b: 5 });
    expect(rod.id).toBe("rod");
  });
  it("tells what is on a belt, and if the belt is too slow", () => {
    const b = screws({ clock: 1 }, { clock: 1.5, boost: 2 }),
      { flows, problems } = numbersOf(b);
    expect(keys(flows.get("out"))).toEqual({ perMinute: 120, items: ["Desc_IronScrew"], most: 60 });
    expect(keys(flows.get("in")!.items)).toEqual(["Desc_IronIngot"]);
    expect(textsIn(problems)).toEqual(["1 Mk.1 belt is too slow for the 120/min that it must carry."]);
    expect(describeBuilding(b.buildings[4], b, numbersOf(b)).numbers).toContainEqual(["Carries", "120/min Screws"]);
  });
  it("passes through a container", () => {
    const b = screws();
    b.buildings[2].ends![1].to = ["box", "Input0"];
    b.buildings[3].ends![0].to = ["last", "ConveyorAny1"];
    b.buildings.push(
      building("box", "StorageContainerMk1", { ends: [end("Input0", "between ConveyorAny1"), end("Output1", "last ConveyorAny0")] }),
      belt("last", "box Output1", "screw Input0"),
    );
    expect(flow(b)).toEqual({ in: 10, between: 10, last: 10, out: 40 });
  });
  it("counts pumps and lights", () => {
    expect(numbersOf(blueprint(building("a", "PipelinePump"), building("b", "StreetLight"), building("c", "StreetLight", { mod: "Other" }))).power).toEqual({
      consumption: 5,
      maxConsumption: 5,
      production: 0,
    });
  });
});

describe("generators", () => {
  const generator = (more: Partial<BuildingData> = {}) =>
    blueprint(building("g", "GeneratorCoal", { ends: [end("Input0"), end("FGPipeConnectionFactory", undefined, true)], ...more }));
  it("make power without a known fuel", () => {
    const { power, piece, problems } = numbersOf(generator({ clock: 2 }));
    expect(power).toEqual({ consumption: 0, maxConsumption: 0, production: 150 });
    expect(piece.net).toEqual({});
    expect(textsIn(problems).join()).toContain("no fuel");
  });
  it("burn what a person chooses", () => {
    const b = new Factory(generator()).withSettings(() => ({ fuel: Item.of("Desc_Coal"), clock: 2 })).toData(),
      { power, piece, problems } = numbersOf(b);
    expect(piece.net).toEqual({ Desc_Coal: -30, Desc_Water: -90 });
    expect(power.production).toBe(150);
    expect(power.consumption).toBe(0);
    expect(textsIn(problems)).toEqual([]);
    expect(piece.ports.map((p) => [p.out, p.items])).toEqual([[false, [Item.of("Desc_Coal")]], [false, [Item.of("Desc_Water")]]]); // prettier-ignore
  });
  it("leave the waste of the wiki", () => {
    const { in: needs, out } = new Generator("GeneratorNuclear", { fuel: Item.of("Desc_NuclearFuelRod") }).rates;
    expect(keys(needs)).toEqual([["Desc_NuclearFuelRod", 0.2], ["Desc_Water", 240]]); // prettier-ignore
    expect(keys(out)).toEqual([["Desc_NuclearWaste", 10]]);
  });
});

describe("withSettings", () => {
  it("changes the speed, the Somersloops and the recipe, and not the first blueprint", () => {
    const b = screws(),
      c = new Factory(b).withSettings((m) => m.id === "screw" && { clock: 2, somersloops: 1 });
    expect(c.buildings.find((o) => o.id === "screw")).toMatchObject({ clock: 2, boost: 2 });
    expect(c.machines.find((o) => o.id === "rod")).toMatchObject({ clock: undefined, recipe: Recipe.of("Recipe_IronRod") });
    expect(b.buildings.every((o) => o.clock === undefined)).toBe(true);
  });
  it("needs four times the power for the double output", () => {
    const [one, two] = [undefined, 1].map((somersloops) => new Factory(blueprint(maker("m", "IronPlate"))).withSettings(() => ({ somersloops })).analysis.piece);
    expect(two.net).toEqual({ Desc_IronIngot: -30, Desc_IronPlate: 40 });
    expect(piecePower(two)).toBe(4 * piecePower(one));
  });
  it("knows the Power Shards for a speed", () => {
    expect([0.5, 1, 1.01, 1.5, 2, 2.5].map(Machine.powerShardsFor)).toEqual([0, 0, 1, 1, 2, 3]);
  });
  it("lists the recipes with the alternate ones last", () => {
    const names = new Machine("SmelterMk1").recipes.map((r) => r.name);
    expect(names).toContain("Iron Ingot");
    expect(names.findIndex((n) => n.startsWith("Alternate"))).toBeGreaterThan(names.lastIndexOf("Iron Ingot"));
  });
});

describe("Item", () => {
  it("counts the clock speed for both sides, and Somersloops only for what it makes", () => {
    expect(keys(new Machine("ConstructorMk1", { recipe: Recipe.of("Recipe_IronPlate"), clock: 0.5, somersloops: 1 }).rates)).toEqual({
      in: [["Desc_IronIngot", 15]],
      out: [["Desc_IronPlate", 20]],
    });
  });
  it("knows its name, its unit and its points, and there is one of each", () => {
    const [plate, water] = ["Desc_IronPlate", "Desc_Water"].map(Item.of);
    expect([plate.name, plate.isFluid, plate.sinkPoints, plate.rateText(20)]).toEqual(["Iron Plate", false, 6, "20/min"]);
    expect([water.name, water.isFluid, water.sinkPoints, water.rateText(1200)]).toEqual(["Water", true, 0, "1,200 m³/min"]);
    expect(Item.of("Desc_Water")).toBe(water);
    expect(JSON.stringify([plate])).toBe('["Desc_IronPlate"]');
    expect(Item.of("Desc_ThingOfAMod").name).toBe("ThingOfAMod");
  });
});

it("a belt, a lift and a pipe take another mark, and only one that the game has", () => {
  const belt = new Belt([0, 1, 0], [0, 1, 8]),
    pipe = Object.assign(new Pipe([0, 1, 0], [0, 1, 8]), { type: "PipelineMK2_NoIndicator" });
  belt.mark = 5;
  pipe.mark = 1;
  expect([belt.type, belt.mark, pipe.type]).toEqual(["ConveyorBeltMk5", 5, "Pipeline_NoIndicator"]);
  expect(() => (belt.mark = 7)).toThrow(RangeError);
  new Factory({ buildings: [belt] });
  expect(() => (belt.mark = 1)).toThrow("in a factory");
  const factory = new Factory({ buildings: [belt, pipe] }).withMarks(() => 2, { exact: true });
  expect(factory.buildings.map((b) => b.type)).toEqual(["ConveyorBeltMk2", "PipelineMK2_NoIndicator"]);
});

describe("platesOf", () => {
  const plates = (b: FactoryData) => platesOf(b, numbersOf(b));
  it("tells what each machine makes and needs, and what each belt carries", () => {
    expect(plates(screws()).map((p) => [p.id, p.lines, p.wrong])).toEqual([
      ["in", ["Iron Ingot 10/min"], false],
      ["rod", ["Iron Rod 10/min"], true],
      ["between", ["Iron Rod 10/min"], false],
      ["screw", ["Screws 40/min"], false],
      ["out", ["Screws 40/min"], false],
    ]);
  });
  it("has one plate, in the middle, for belts that follow each other", () => {
    const b = blueprint(
      belt("a", undefined, "b ConveyorAny0"),
      belt("b", "a ConveyorAny1", "c ConveyorAny0"),
      belt("c", "b ConveyorAny1", "rod Input0"),
      maker("rod", "IronRod", "c ConveyorAny1"),
    );
    b.buildings.slice(0, 3).forEach((o, i) => (o.position = [i * 4, 0, 0]));
    expect(plates(b).filter((p) => p.layer === "belts")).toEqual([{ id: "b", layer: "belts", lines: ["Iron Ingot 15/min"], at: [6, 0, 0], size: 12, rank: 1, wrong: false }]);
  });
  it("marks a belt that is too slow", () => {
    expect(plates(screws({ clock: 2.5 }, { clock: 2.5 })).find((p) => p.id === "out")).toMatchObject({ lines: ["Screws 100/min"], wrong: true });
  });
});

describe("branches", () => {
  const split = (more: Partial<BuildingData> = {}) => {
    const b = blueprint(
      belt("in", undefined, "s Input1"),
      building("s", "ConveyorAttachmentSplitter", {
        ends: [end("Output2", "a ConveyorAny0"), end("Output1"), end("Input1", "in ConveyorAny1"), end("Output3", "rod Input0")],
        ...more,
      }),
      belt("a", "s Output2", "plate Input0"),
      maker("plate", "IronPlate", "a ConveyorAny1"),
      maker("rod", "IronRod", "s Output3"),
    );
    return { b, about: describeBuilding(b.buildings[1], b, numbersOf(b)) };
  };
  it("tells what goes through each side of a splitter, and where to", () => {
    const { about } = split();
    expect(about.branches).toEqual([
      { out: false, items: "Iron Ingot", rate: "45/min" },
      { out: true, side: "left", items: "Iron Ingot", rate: "15/min", to: { id: "rod", name: "Constructor" } },
      { out: true, side: "right", items: "Iron Ingot", rate: "30/min", to: { id: "plate", name: "Constructor" } },
    ]);
  });
  it("tells what a Smart Splitter lets through", () => {
    const { about } = split({
      type: "ConveyorAttachmentSplitterSmart",
      rules: [
        { output: "Output3", rule: "item", item: "Desc_IronIngot" },
        { output: "Output2", rule: "overflow" },
      ],
    });
    expect(about.facts).toContainEqual(["Lets through, left", "Iron Ingot"]);
    expect(about.facts).toContainEqual(["Lets through, right", "Overflow"]);
  });
  it("tells how fast a container without an output fills up", () => {
    const b = blueprint(
      maker("rod", "IronRod", undefined, "out ConveyorAny0"),
      belt("out", "rod Output0", "box Input0"),
      building("box", "StorageContainerMk1", { ends: [end("Input0", "out ConveyorAny1"), end("Output1")] }),
    );
    const about = describeBuilding(b.buildings[2], b, numbersOf(b));
    expect(about.branches).toEqual([{ out: false, items: "Iron Rod", rate: "15/min", to: { id: "rod", name: "Constructor" } }]);
    expect(about.numbers).toContainEqual(["Fills up by", "15/min"]);
  });
});

describe("mostSpeed", () => {
  it("stops at 250% of the fastest machine", () => {
    expect(mostSpeed(screws())).toBe(2.5);
    expect(mostSpeed(screws({ clock: 0.5 }, { clock: 1.25 }))).toBe(2);
  });
  it("stops when the fastest belt is full", () => {
    // 20 machines on one belt make 800 screws, and a Mk.6 belt takes 1200.
    const many = Array.from({ length: 20 }, (_, i) => maker("m" + i, "Screw", undefined, `j${i} Input2`)),
      b = blueprint(
        ...many,
        ...many.map((_, i) =>
          building("j" + i, "ConveyorAttachmentMerger", {
            ends: [end("Input1", i ? `b${i - 1} ConveyorAny1` : undefined), end("Input2", `m${i} Output0`), end("Output1", `b${i} ConveyorAny0`)],
          }),
        ),
        ...many.map((_, i) => belt("b" + i, `j${i} Output1`, i < 19 ? `j${i + 1} Input1` : undefined, 6)),
      );
    expect(numbersOf(b).flows.get("b19")?.perMinute).toBeCloseTo(800);
    expect(mostSpeed(b)).toBeCloseTo(1.5);
  });
  it("counts the Power Shards", () => {
    const { piece } = numbersOf(screws());
    expect([1, 1.5, 1.6, 2.5].map((run) => pieceShards(piece, run))).toEqual([0, 2, 4, 6]);
  });
});
