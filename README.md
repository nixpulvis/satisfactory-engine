# Satisfactory Engine

Build and analyze [Satisfactory](https://www.satisfactorygame.com) factories in code, and see them in your browser.

![A Miner feeds two Smelters, and these feed a factory that makes Reinforced Iron Plates. Labels show what each machine and belt carries.](docs/pictures/factory.png)

Satisfactory Engine is a TypeScript library with three modules. Most apps start with `factory` and add the others when they need them.

```ts
import { Belt, Factory, Item, Machine, Network, Plan, Recipe, Stack } from "satisfactory-engine/factory";
```

The `factory` module builds, reads and analyzes factories. Create machines, belts and other buildings with `new`, and group them in a `Factory`, or load a `Factory` from a blueprint file. To choose what a machine makes, look up a `Recipe` or an `Item` by its class name in the game. The `analysis` of a factory reports what it makes, how much power it uses, and which machines wait for parts. To plan something larger, arrange copies with `Stack`, connect factories with `Network`, or save the whole design as a `Plan`.

```ts
import { Model, Viewer, box, repeat } from "satisfactory-engine/model";
```

The `model` module draws in 3D with [three.js](https://threejs.org). A `Viewer` shows a scene that a user can turn, move and zoom. A `Model` holds the contents of that scene. Draw a `Factory` in it, or add your own shapes with functions such as `box`.

```ts
import { BlueprintError, Save, fromDrop, fromInput } from "satisfactory-engine/blueprint";
```

The `blueprint` module handles the files around a factory. `fromInput` and `fromDrop` collect the files that a user picks or drops on your page. `Save` reads the blueprint categories from a save file. Catch `BlueprintError` to explain why a file did not load. To read or write the blueprint itself, call `Factory.readBlueprint` or `writeBlueprint` in the `factory` module.

The recipes, costs and unlocks of the library were checked against game version 1.2.5.3 on January 2, 2027. `GAME_DATA` has this version and date for your app, and `Unlocks` tells you which milestones, research or alternate recipes a player still needs for a machine.

The library runs in the browser and needs no server. It reads blueprint files on the computer of the user who opens them, and does not upload them.

|                                   ![Two floors of Constructors, joined by belts and a lift](docs/pictures/stack.png)                                   |                                     ![A Smelter and a Constructor with a belt between them](docs/pictures/belt.png)                                     |
| :----------------------------------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------: |
| `Stack` arranges eight copies of a factory on two floors, and [adds the belts between them](https://nixpulvis.com/satisfactory-engine/api.html#stack). | `Belt` connects a Smelter to a Constructor, and [finds its own path](https://nixpulvis.com/satisfactory-engine/api.html#join) between the two machines. |

To learn more, explore the following pages:

- The [API page](https://nixpulvis.com/satisfactory-engine/api.html) documents every export and shows live examples with their code.
- The [demo](https://nixpulvis.com/satisfactory-engine/) opens your own blueprints.
- [Satisfactory Composer](https://nixpulvis.com/satisfactory-composer/) uses the library to plan whole factories from your blueprints.
- The [guide to the game](https://nixpulvis.com/satisfactory-guide/) uses the library to show a 3D model of each blueprint.

## Install

The package is not on npm. To install it from GitHub, run the following commands:

```sh
npm install github:nixpulvis/satisfactory-engine
npm install --save-dev @types/three # for TypeScript
```

The API still changes often. Your `package-lock.json` records the commit that you installed, so your app keeps that version until you update.

## Build your first factory

The following example builds a factory that makes Iron Rods from Iron Ore. It prints the rates of the factory, and then draws the factory in an element of your page:

```ts
import { Belt, Factory, Machine, Recipe } from "satisfactory-engine/factory";
import { Viewer } from "satisfactory-engine/model";
import "satisfactory-engine/viewer.css";

const smelter = new Machine("SmelterMk1", { recipe: Recipe.of("Recipe_IngotIron") });
const constructor = new Machine("ConstructorMk1", { at: [12, 0, 24], recipe: Recipe.of("Recipe_IronRod"), clock: 2 });
const belt = new Belt(smelter, constructor);
const factory = new Factory({ name: "Iron Rods", buildings: [smelter, constructor, belt] });

for (const [item, rate] of factory.analysis.net) console.log(item.name, item.rateText(rate)); // Iron Ore -30/min, Iron Rod 30/min

// The element needs a width and a height.
const viewer = new Viewer(document.querySelector<HTMLElement>("#view")!);
viewer.show(factory);
```

The viewer needs the styles in `satisfactory-engine/viewer.css`.

### Try it locally

The code works with any bundler that supports TypeScript and CSS imports. If you do not have a project yet, [Vite](https://vite.dev) is a quick way to run it. Save the code as `main.ts`, and save this page as `index.html` beside it:

```html
<div id="view" style="height: 100vh"></div>
<script type="module" src="/main.ts"></script>
```

Then run `npx vite`, and open the address that it prints.

### Read and write blueprint files

To start from a blueprint file, call `Factory.readBlueprint(name, await file.arrayBuffer())`. To create the `.sbp` and `.sbpcfg` files for the game, call `factory.writeBlueprint()`.

> [!NOTE]
> The tests compare written files with files that the game saved. Nobody has yet opened a blueprint in the game that this library created from nothing.

## Develop the library

Install Node.js 22 or later, and then run the following commands:

```sh
npm install
npx playwright install chromium # once, for the tests
npm run dev                     # the demo and the API page, on your computer
npm test
```

`npm test` reads real blueprints from the game, runs every example of the API page in a browser, and compiles the code in this README. To learn how to add a building or an example, read [CONTRIBUTING.md](CONTRIBUTING.md).

To report a problem or request a feature, [open an issue](https://github.com/nixpulvis/satisfactory-engine/issues).

## License

This project uses the [MIT license](LICENSE). [LICENSES.txt](LICENSES.txt) lists the licenses of the works that this package uses. Coffee Stain Studios makes Satisfactory, and this project is not connected to them.
