// The examples of the API page. Each file in the folder examples is the code that the page shows, and the same code draws the model beside it.
import { LAYERS, Extractor, Generator, Recipe, type Layer, type DesignerName, type Factory, type MachineType, type Purity } from "../../src/factory/index.js";
import type { Floors, Model } from "../../src/model/index.js";
import belt from "./examples/belt.js";
import categories from "./examples/categories.js";
import chain from "./examples/chain.js";
import clashes from "./examples/clashes.js";
import compose from "./examples/compose.js";
import floors from "./examples/floors.js";
import details from "./examples/details.js";
import fuel from "./examples/fuel.js";
import groups from "./examples/groups.js";
import hypertubes from "./examples/hypertubes.js";
import idle from "./examples/idle.js";
import join from "./examples/join.js";
import lanes from "./examples/lanes.js";
import machines from "./examples/machines.js";
import marks from "./examples/marks.js";
import materials from "./examples/materials.js";
import networks from "./examples/networks.js";
import numbers from "./examples/numbers.js";
import pick from "./examples/pick.js";
import piece from "./examples/piece.js";
import pipes from "./examples/pipes.js";
import problems from "./examples/problems.js";
import power from "./examples/power.js";
import read from "./examples/read.js";
import recipes from "./examples/recipes.js";
import repeat from "./examples/repeat.js";
import routes from "./examples/routes.js";
import shapes from "./examples/shapes.js";
import plan from "./examples/plan.js";
import phases from "./examples/phases.js";
import sink from "./examples/sink.js";
import unlocks from "./examples/unlocks.js";
import solve from "./examples/solve.js";
import speeds from "./examples/speeds.js";
import splitters from "./examples/splitters.js";
import stack from "./examples/stack.js";
import storage from "./examples/storage.js";
import through from "./examples/through.js";
import trains from "./examples/trains.js";
import viewer from "./examples/viewer.js";
import write from "./examples/write.js";

/** What a person can change. The key of a control is the name of the value in the code. */
export type Control =
  | { is: "range"; label: string; value: number; min: number; max: number; step?: number; text?(value: number): string }
  | { is: "choice"; label: string; value: string; options: Record<string, string> }
  | { is: "check"; label: string; value: boolean };
/** The values of the controls, as the code takes them. */
type Values<C> = { [K in keyof C]: C[K] extends { is: "range" } ? number : C[K] extends { is: "check" } ? boolean : string };

/** The files that the examples use. */
export type FileName = "Iron Ingots" | "Reinforced Iron Plates" | "Iron Rods" | "Modular Frames" | "Plastic" | "My Factory";
export interface Files {
  bytes(name: FileName): ArrayBuffer;
  factory(name: FileName): Factory;
}
interface Base {
  /** The name of its file, and its address on the page. */
  id: string;
  title: string;
  text: string;
  files?: FileName[];
  /** The angle of the camera at the start. Without it, the camera is at a corner of the model. */
  azimuth?: number;
}
/** An example draws a model, makes a viewer of its own, or only gives a result. What it returns shows below the code. */
export type Example = Base & { controls: Record<string, Control> } & (
    | { draw(model: Model, values: never, files: Files): unknown }
    /** It can return a function, which the page calls with the values of the controls. */
    | { mount(element: HTMLElement, files: Files, tell: (result: unknown) => void): void | ((values: never) => unknown) }
    | { give(files: Files): unknown }
  );
/** An example whose code gets exactly the values of its controls. */
const drawn = <C extends Record<string, Control>>(o: Base & { controls: C; draw(model: Model, values: Values<C>, files: Files): unknown }) => o as Example;
const plain = (o: Base & { draw(model: Model, values: unknown, files: Files): unknown }): Example => ({ controls: {}, ...o });

/** For parts in a row along x: nearly from the front, or from behind. */
const FRONT = -2.85,
  BACK = 0.7;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const range = (label: string, value: number, min: number, max: number, more: { step?: number; text?(value: number): string } = {}) =>
  ({ is: "range", label, value, min, max, ...more }) as const;
const choice = (label: string, value: string, options: Record<string, string>) => ({ is: "choice", label, value, options }) as const;
const check = (label: string, value = false) => ({ is: "check", label, value }) as const;
const recipeNames = (...keys: string[]) => Object.fromEntries(keys.map((key) => [key, Recipe.of(key).name]));

/** What each entry point of the library is for. */
export const MODULES = {
  factory: "Builds, reads, draws and analyzes factories of any size. It also provides the items, recipes and Space Elevator phases of the game. Start with this module.",
  model: "Draws shapes, belts and pipes in 3D, and provides the viewer that shows them.",
  blueprint:
    "Collects the files that a person adds, reads the blueprint categories from a save, and defines the errors for bad files. To read or write a blueprint, call `Factory.readBlueprint` or `writeBlueprint` in the `factory` module.",
};

/** The examples, by what a person wants to do. One topic can use more than one entry point. */
export const TOPICS: { id: string; name: string; text: string; examples: Example[] }[] = [
  {
    id: "view",
    name: "View",
    text: "Show a model that a person can turn, and respond to clicks on it.",
    examples: [
      {
        id: "viewer",
        title: "Show a model",
        text: "A `Viewer` shows a model that a person can turn, move and zoom. `show` draws a `Factory`, a `Stack` or a single building, and sets the camera so that all of it fits. To show something else, pass an object with a `name` and a `draw` method, which gets an empty model to draw in.",
        controls: {},
        mount: viewer,
      },
      {
        id: "pick",
        title: "Identify a building",
        text: "Click a building to see its details. The viewer passes the building under the mouse to `onHover` and `onClick`, and `viewer.mark` highlights it. `factory.analysis.describe` returns the game's description of the building and what it does in this factory.",
        files: ["Iron Rods"],
        controls: {},
        mount: (element, files, tell) => pick(element, files.factory("Iron Rods"), tell),
      },
      {
        id: "floors",
        title: "Look between two floors",
        text: "`drawCopy` adds a factory to a larger model. If the factory has an upper floor, the viewer can move the floors apart.",
        files: ["Reinforced Iron Plates"],
        controls: { floors: choice("Floors", "split", { split: "Apart", built: "As built", lower: "Lower", upper: "Upper" }) },
        mount: (element, files) => floors(element, files.factory("Reinforced Iron Plates")) as (values: { floors: Floors }) => unknown,
      },
    ],
  },
  {
    id: "shapes-and-buildings",
    name: "Buildings and shapes",
    text: "Create anything that you can build in the game with `new`. Draw all other parts of a model with functions.",
    examples: [
      plain({ id: "shapes", azimuth: FRONT, title: "Basic shapes", text: "All other parts consist of these shapes. Sizes are in meters, and y points up.", draw: shapes }),
      plain({
        id: "materials",
        azimuth: FRONT,
        title: "Colors",
        text: "The library exports the colors of machines, belts, pipes, other parts and mods. Use them to match your own shapes to the rest of a model.",
        draw: materials,
      }),
      drawn({
        id: "machines",
        title: "Machines",
        text: "A `Machine` knows its name, size, recipes and power, and where belts and pipes connect to it. Create a machine from its class name in the game. Then draw the machine or add it to a `Factory`.",
        controls: {
          type: choice("Machine", "OilRefinery", {
            SmelterMk1: "Smelter",
            ConstructorMk1: "Constructor",
            AssemblerMk1: "Assembler",
            FoundryMk1: "Foundry",
            ManufacturerMk1: "Manufacturer",
            OilRefinery: "Refinery",
            Blender: "Blender",
          }),
        },
        draw: (model, { type }) => machines(model, { type: type as MachineType }),
      }),
      drawn({
        id: "fuel",
        title: "Generators and miners",
        text: "Generators and extractors are machines without a recipe. A `Generator` has a `fuel`. An `Extractor`, such as a miner or a pump, has the `item` and the `purity` of its node.",
        controls: {
          fuel: choice("Fuel", "Desc_Coal", Object.fromEntries(new Generator("GeneratorCoal").fuels.map(({ key, name }) => [key, name]))),
          purity: choice("Purity", "normal", Object.fromEntries(Object.keys(Extractor.purities).map((purity) => [purity, purity[0].toUpperCase() + purity.slice(1)]))),
        },
        draw: (model, values) => fuel(model, { ...values, purity: values.purity as Purity }),
      }),
      plain({ id: "power", azimuth: FRONT, title: "Power lines", text: "A `PowerLine` connects two buildings at the same connectors as in the game.", draw: power }),
      plain({
        id: "storage",
        azimuth: FRONT,
        title: "Storage and special buildings",
        text: "This example draws containers, the AWESOME Sink, the Dimensional Depot Uploader, the HUB and the Space Elevator.",
        draw: storage,
      }),
      plain({ id: "trains", title: "Trains", text: "This example draws stations, platforms, tracks, cars and signals.", draw: trains }),
      plain({
        id: "hypertubes",
        azimuth: FRONT,
        title: "Hypertubes and elevators",
        text: "Draw a `Hypertube` through a list of points. Then call `model.rider` to send a person through it.",
        draw: hypertubes,
      }),
      plain({
        id: "details",
        azimuth: FRONT,
        title: "Lights, signs, beams and railings",
        text: "Everything that you build is a `Building`, which knows its name, size, cost and power. The last parts in this example are functions, because they explain a model and do not exist in the build menu.",
        draw: details,
      }),
    ],
  },
  {
    id: "groups-of-parts",
    name: "Groups",
    text: "A group holds parts so that you can place, turn and copy them together. The group itself draws nothing. Pass the group to a drawing function, and the function adds its shape to that group.",
    examples: [
      drawn({
        id: "groups",
        azimuth: FRONT,
        title: "Parts that belong together",
        text: "`groupAt` creates an empty group at a place and rotates it in quarter turns. All parts that you add to the group move and turn with it.",
        controls: { count: range("Groups", 4, 1, 8), turns: range("Turn of each next one", 0.5, 0, 2, { step: 0.25 }) },
        draw: groups,
      }),
      drawn({
        id: "repeat",
        title: "Many copies",
        text: "To draw hundreds of copies as fast as one, combine two functions. `merge` joins all parts of a group that share a material, and `repeat` draws one shape at many places.",
        controls: { count: range("Copies", 100, 1, 400) },
        draw: repeat,
      }),
    ],
  },
  {
    id: "belts-and-pipes",
    name: "Belts and pipes",
    text: "Draw belts, lifts and pipes, choose their mark, and connect them to machines.",
    examples: [
      drawn({
        id: "join",
        title: "Join two machines",
        text: "A `Belt` from an output to an input finds its own path, with turns of 90° as in the game. Each end can also be a point or a building. If an end is a building, the belt uses the opening with the shortest path. If the game does not allow the path, for example because it is too steep, the constructor throws an error.",
        controls: {
          x: range("To the side", 12, -24, 24, { text: (v) => `${v} m` }),
          y: range("Up", 0, 0, 8, { text: (v) => `${v} m` }),
          turns: range("Quarter turns", 0, 0, 3),
          to: choice("The belt ends at", "input", { input: "the input", point: "a point" }),
        },
        draw: (model, { to, ...values }) => join(model, { ...values, to: to as "input" | "point" }),
      }),
      drawn({
        id: "belt",
        title: "Belts and lifts",
        text: "To control the path of a `Belt`, pass a list of points. Items move from the first point to the last. A `Lift` carries items straight up or down.",
        controls: { mark: range("Mk.", 1, 1, 6), height: range("Lift", 8, 4, 16, { text: (v) => `${v} m` }) },
        draw: belt,
      }),
      drawn({
        id: "pipes",
        title: "Pipes",
        text: "A `Pipe` also finds its own path between two buildings, and it can go straight up. Where pipes meet, place a junction between them.",
        controls: { mark: range("Mk.", 1, 1, 2) },
        draw: pipes,
      }),
      drawn({
        id: "splitters",
        azimuth: 0.3,
        title: "Splitters and mergers",
        text: "Each splitter and merger in the game has its own class, which accepts only the settings that the game offers. You can change `center`, `left` and `right` until the building is in a factory. Orange arrows mark inputs, and white arrows mark outputs. The signs behind the arrows show the settings.",
        controls: { turns: range("Quarter turns", 0, 0, 3) },
        draw: splitters,
      }),
      drawn({
        id: "speeds",
        title: "Choose a belt that is fast enough",
        text: "`Belt.markFor` and `Pipe.markFor` return the lowest mark that can carry a rate. `speeds` lists the rate that each mark carries.",
        controls: { rate: range("Rate", 100, 10, 1300, { step: 10, text: (v) => `${v} per minute` }) },
        draw: speeds,
      }),
      drawn({
        id: "marks",
        title: "Upgrade belts",
        text: "`withMarks` returns a new factory with faster belts, lifts or pipes. The original factory does not change.",
        files: ["Iron Rods"],
        controls: { mark: range("Mk.", 3, 1, 6) },
        draw: (model, values, files) => marks(model, files.factory("Iron Rods"), values),
      }),
      drawn({
        id: "clashes",
        title: "Find parts that overlap",
        text: "`clashes` finds belts, lifts, splitters and pipes that overlap, which nobody can build in the game. Move the upper belt until the list is empty.",
        controls: { height: range("Height of the belt", 3, 2, 8, { step: 0.5, text: (v) => `${v} m` }) },
        draw: clashes,
      }),
    ],
  },
  {
    id: "files",
    name: "Blueprint files",
    text: "Read, change and write the blueprint files of the game.",
    examples: [
      drawn({
        id: "read",
        title: "Read and draw a file",
        text: "`Factory.readBlueprint` reads a blueprint file, and `draw` adds the factory to a model. Each layer is a group that you can hide.",
        files: ["Reinforced Iron Plates"],
        controls: { layer: choice("Layer", "all", { all: "All", ...LAYERS }) },
        draw: (model, { layer }, files) => read(model, files.bytes("Reinforced Iron Plates"), { layer: layer as Layer | "all" }),
      }),
      drawn({
        id: "write",
        title: "Create a blueprint in code",
        text: "`writeBlueprint` creates the two files that the game reads. This example then reads those files again with `Factory.readBlueprint`.",
        controls: { copies: range("Smelters", 3, 1, 4) },
        draw: write,
      }),
      drawn({
        id: "chain",
        title: "Connect power without poles",
        text: "`withChainedPower` removes the power poles and runs the power lines from building to building. In the game, you must first research Upgraded Power Connectors.",
        files: ["Iron Rods"],
        controls: { chained: check("Without poles", true) },
        draw: (model, values, files) => chain(model, files.factory("Iron Rods"), values),
      }),
      {
        id: "categories",
        title: "Group blueprints as in the build menu",
        text: "The game stores the blueprint categories in the save file. `Save.read` opens that file, and `group` sorts your blueprints into its categories.",
        files: ["My Factory"],
        controls: {},
        give: (files) => categories(files.bytes("My Factory")),
      },
    ],
  },
  {
    id: "rates",
    name: "Rates and power",
    text: "Calculate what one machine or one factory takes, makes and consumes.",
    examples: [
      drawn({
        id: "recipes",
        title: "Recipes, power and speed",
        text: "Calculate what one machine takes and makes in a minute. Change the clock speed and the Somersloops to see how the rates and the power change.",
        controls: {
          recipe: choice("Recipe", "Recipe_IronPlateReinforced", recipeNames("Recipe_IronPlateReinforced", "Recipe_ModularFrame", "Recipe_Rotor", "Recipe_Motor")),
          clock: range("Clock speed", 1, 0.01, 2.5, { step: 0.01, text: percent }),
          somersloops: range("Somersloops", 0, 0, 2),
        },
        draw: recipes,
      }),
      plain({
        id: "piece",
        title: "Find what goes in and out",
        text: "The `analysis` of a factory follows its belts and pipes. `net` contains what goes in and out of the factory. Below 0 is what it needs, and above 0 is what it makes. To find the open ends of the belts and pipes, read `ports` of the factory.",
        files: ["Iron Rods"],
        draw: (model, _, files) => piece(model, files.factory("Iron Rods")),
      }),
      drawn({
        id: "problems",
        azimuth: FRONT,
        title: "Ask what one building does",
        text: "`analysis.of` returns what one building does: what a machine takes and makes, its efficiency, or the flow on a belt. `problems` lists what is wrong in the whole factory. With Copper Ingots on the belt, the Constructor cannot make Iron Rods, so both machines stop.",
        controls: { recipe: choice("Recipe of the Smelter", "Recipe_IngotCopper", recipeNames("Recipe_IngotCopper", "Recipe_IngotIron")) },
        draw: problems,
      }),
      drawn({
        id: "numbers",
        title: "Find what holds a factory back",
        text: "The `analysis` calculates the power and lists the `problems` of the factory, such as a machine that waits. `layout.plates` has the numbers for the model. Lower the clock speed of the Constructors that make rods, and see which machines then wait.",
        files: ["Reinforced Iron Plates"],
        controls: { clock: range("Clock speed of the rods", 1, 0.1, 2.5, { step: 0.05, text: percent }) },
        draw: (model, values, files) => numbers(model, files.factory("Reinforced Iron Plates"), values),
      }),
      plain({
        id: "routes",
        title: "Find which machine feeds which",
        text: "`routes` traces each item from one machine to the next, through all belts and splitters between them.",
        files: ["Reinforced Iron Plates"],
        draw: (model, _, files) => routes(model, files.factory("Reinforced Iron Plates")),
      }),
      drawn({
        id: "idle",
        azimuth: BACK,
        title: "Find belts that carry nothing",
        text: "A Refinery that makes only a fluid needs no belt at its output. `idle` finds such belts, and this example marks them in the model.",
        files: ["Plastic"],
        controls: { recipe: choice("Recipe", "Recipe_ResidualFuel", recipeNames("Recipe_ResidualFuel", "Recipe_Plastic")) },
        draw: (model, values, files) => idle(model, files.factory("Plastic"), values),
      }),
      plain({
        id: "sink",
        azimuth: FRONT,
        title: "Points in the AWESOME Sink",
        text: "An `Item` knows its name, its unit, and the points that it earns in the AWESOME Sink.",
        draw: sink,
      }),
      drawn({
        id: "phases",
        azimuth: FRONT,
        title: "Phases of the Space Elevator",
        text: "`Phase.all` lists the phases in order. `needs` lists the parts of one phase, and `minutesFor` calculates how long those parts take at your rates.",
        controls: { phase: range("Phase", 2, 1, 5), rate: range("Rate of each part", 5, 1, 60, { text: (v) => `${v} per minute` }) },
        draw: (model, values) => phases(model, values),
      }),
      drawn({
        id: "unlocks",
        azimuth: FRONT,
        title: "What a player has unlocked",
        text: "`Unlock.all` lists the milestones, the research in the MAM and the alternate recipes of the game. `Unlocks` has those of one player: `canUse` says if they can use a machine or a recipe, and `missingFor` what they still need for it. Move the tier up, and see which recipes of each machine the milestones unlock. `GAME_DATA` is the version of the game that this data was checked against.",
        controls: { tier: range("Tier", 3, 0, 9), research: check("All research in the MAM", false), alternates: check("All alternate recipes", false) },
        draw: (model, values) => unlocks(model, values),
      }),
    ],
  },
  {
    id: "factories",
    name: "Factories",
    text: "Combine factories, connect them, and calculate how many copies you need.",
    examples: [
      drawn({
        id: "compose",
        title: "Factories in factories",
        text: "A `Factory` can contain buildings and other factories. Where the belts of two parts meet, the library joins them. A factory can have any size, but a Blueprint Designer cannot. This example marks the buildings that do not fit in the designer.",
        files: ["Iron Rods"],
        controls: { copies: range("Copies", 3, 1, 8), designer: choice("Designer", "Mk.1", { "Mk.1": "Mk.1", "Mk.2": "Mk.2", "Mk.3": "Mk.3" }) },
        draw: (model, { copies, designer }, files) => compose(model, files.factory("Iron Rods"), { copies, designer: designer as DesignerName }),
      }),
      drawn({
        id: "networks",
        title: "Inspect the connections",
        text: "A `Network` contains nodes and the connections between them. Each factory has one network for belts, one for pipes and one for power. A node is a machine, or a whole factory inside a larger one.",
        files: ["Reinforced Iron Plates"],
        controls: { kind: choice("Network", "belts", { belts: "Belts", power: "Power" }) },
        draw: (model, { kind }, files) => networks(model, files.factory("Reinforced Iron Plates"), { kind: kind as "belts" | "power" }),
      }),
      drawn({
        id: "lanes",
        title: "Connect copies side by side",
        text: "A lane is a belt that goes straight through a factory, so that copies side by side connect. `lanes` lists the lanes of a factory. To bring the items in at the other end, call `withTurnedLanes`.",
        files: ["Iron Rods"],
        controls: { turned: check("Turn the input") },
        draw: (model, values, files) => lanes(model, files.factory("Iron Rods"), values),
      }),
      drawn({
        id: "stack",
        title: "Rows and floors",
        text: "A `Stack` arranges copies of a factory in rows and floors, and finds the belts that connect them. `draw` adds the copies and the belts to a model. `wiringSteps` returns instructions for building those belts in the game.",
        files: ["Iron Rods"],
        controls: { copies: range("Copies", 8, 1, 16), rows: range("Rows", 2, 1, 4), floors: range("Floors", 2, 1, 3) },
        draw: (model, values, files) => stack(model, files.factory("Iron Rods"), values),
      }),
      drawn({
        id: "through",
        title: "Run pipes through the floors",
        text: "`through` finds where a pipe can go straight up to the next floor. If you do not pass it to the `Stack`, the pipe goes around the copies.",
        files: ["Plastic"],
        controls: { floors: range("Floors", 2, 1, 3), inside: check("Through the copies", true) },
        draw: (model, values, files) => through(model, files.factory("Plastic"), values),
      }),
      drawn({
        id: "solve",
        title: "Calculate how many copies you need",
        text: "Set the output that you want, and call `solve` on a `Network`. In the solution, `copies` returns how many copies of each factory you need. If a limit prevents that output, `shortfalls` reports which one.",
        files: ["Iron Ingots", "Iron Rods", "Reinforced Iron Plates", "Modular Frames"],
        controls: {
          rate: range("Modular Frames", 6, 2, 12, { text: (v) => `${v}/min` }),
          limit: range("Most copies of Iron Ingots", 0, 0, 4, { text: (v) => (v ? String(v) : "No limit") }),
        },
        draw: (model, values, files) =>
          solve(model, (["Iron Ingots", "Iron Rods", "Reinforced Iron Plates", "Modular Frames"] as const).map(files.factory), values), // prettier-ignore
      }),
      {
        id: "plan",
        title: "Share a plan as a link",
        text: "A `Plan` describes what a person wants to build: the factories and their places, the connections, and how much to make. `linkTo` stores the whole plan in a link that opens in Satisfactory Composer. To save the plan as a file, call `write`.",
        files: ["Iron Ingots", "Iron Rods"],
        controls: {},
        give: (files) => plan(files.factory("Iron Ingots"), files.factory("Iron Rods")),
      },
    ],
  },
];
