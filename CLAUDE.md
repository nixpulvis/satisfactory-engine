# Satisfactory engine (the library)

A TypeScript library that reads Satisfactory blueprint files, draws them in 3D and plans factories with them. The [API page](https://nixpulvis.com/satisfactory-engine/api.html) (`demo/api.html`) has the classes and the functions. `CONTRIBUTING.md` has the commands, and how to add a building or an example. The README is only an introduction: keep it short, and put the rest on the API page.

Three apps use it, so a change here can change all of them:

- `demo`: the page Satisfactory Engine, in this repository. It shows a blueprint, feeds it from a second one and adds a miner, and it opens the files of a person. It has no link to the guide, on purpose.
  `demo/api.html` is its API page: live examples with their code, and a list of all exports. Give each new export a comment, because the list shows it (without one, the build fails), and add an example (`demo/api/examples`) if it does something that a person can see.
- [satisfactory-guide](https://github.com/nixpulvis/satisfactory-guide): the guide.
- [satisfactory-composer](https://github.com/nixpulvis/satisfactory-composer): the tool that plans factories.

## Where things are

- `src/model`: machines, belts, pipes, other parts, and the viewer (camera, mouse, touch). It knows nothing about files.
- `src/blueprint`: only the files. It reads `.sbp`, `.sbpcfg` and `.sav` files, and `write.ts` writes the first two.
- `src/items`: the items, the recipes, the phases of the Space Elevator, and the power of each machine. It is internal: `src/factory/index.ts` exports what is public.
- `src/production`: the math of what a factory makes, and how many copies it needs. `numbers.ts` has all numbers of one factory, `balance.ts` finds the machines that wait or stop, and `stuck.ts` the items that block a belt. It is internal too.
- `src/factory`: all that is in a factory, and the classes that put the rest together. `catalog.ts` has the shape of each building, `extent.ts` has how much room it takes, `power.ts` has the places where wires join it, and `data` has what the game says about it. `clashes.ts` finds belts, lifts and pipes that stand in each other. `Building` is one building with all that is known about it (`BuildingData` is its plain data, as `FactoryData` is for a factory). What needs more than a place has a class of its own: `Machine`, `Generator`, `Extractor`, `Belt`, `Lift`, `Pipe`, `PowerLine`, `Splitter` and others. `Factory` has buildings and other factories, at any size. `Network` is what is connected to what, inside of a factory and between factories. `Stack` has the rows and floors of many copies with the lines that join them, and `wiring.ts` says how to build those lines. `Unlocks` has what a player has unlocked. `Plan` has what a person wants to build, and makes a file or a link of it; its `data` can have more that belongs to an app. `Analysis` has what a factory does: `net`, `problems`, `of(building)` and more. `Layout` has where its belts and pipes go. Both work each thing out one time. Objects have an `Item` and a `Recipe`; only plain data (`FactoryData`, `BuildingData`) has their keys. New features belong here first. The functions behind these classes are not exported.
- `tools`: scripts that make the data. Do not edit `descriptions.json`, `game.json`, `icons.json`, `saved.json` and `unlocks.json` in `src/factory/data`, or `src/items/data/recipes.json`, by hand.

## The rules that matter most

- Code that more than one app needs belongs here, and not in the apps. The code is idiomatic TypeScript with clear names and named options.
- Each concept has one name, and each thing has one way to do it. The word is Factory, also in comments and on the page: a blueprint is only the file that the game saves, or what a person picks in the build menu. If a new function replaces an old one, remove the old one from the exports.
- Anything that a player builds in the game is made with `new`. `Building` is the base class and has only what all buildings have; the rest is on the class that has it. A class takes only what the game has, and throws an error for the rest.
- Models are simple and blocky. Do not style them more than the game does.
- Sizes, places and directions come from the game's data or from saved blueprints. Mark what is a guess with `guess: true`.
- Descriptions of items are the text of the game or the wiki, never our own.
- Use the words of the game, on the page and in the code: Input, Output, Efficiency, Clock speed, Consumption, Production, Somersloop. If you don't know the word, look it up.
- Write rates as 30/min or 30 m³/min, and say what the numbers of a size mean.
- The guide's models must stay the same or get strictly better.
- Belts part only on level ground, where a splitter fits. Two lifts never share a column. A lift has whole meters and is at least 4 m.
- A blueprint must never give free parts. The game charges the cost in the file, but gives back the real cost when the player deletes it. If you add a building, or a part that has a length, look up how the game counts its cost, and add it to `units` in `src/factory/cost.ts` and to the tests.
- No zoom buttons, and no blueprint editor in the browser.

## Test and release

- `npm test` runs the tests, builds, opens the package in plain Node, compiles the code in the README, and opens the demo page in Chromium. Also run `npx prettier --check src test demo README.md CONTRIBUTING.md`, as GitHub does.
- If you change a shape, look at a picture of it too. If the README's pictures show it, `npm run pictures` takes them again.
- Change `version` in `package.json`, commit, and push to `master`. Commits have no co-author or attribution lines.
- The demo page goes live by itself at https://nixpulvis.com/satisfactory-engine/ after a push to `master`. Each pull request has a live preview, with the link in a comment.
- The apps name the full hash of one commit here. In each app, run `npm run update-library` (see its README) and `npm test`, and then push. Each app goes live by itself after that.

Known limits and ideas are in the [issues](https://github.com/nixpulvis/satisfactory-engine/issues). Older ones about the demo page are in the issues of the guide.
