# Work on Satisfactory Engine

The [README](README.md) says how to install it and run the tests. `npm run format` formats the code, which GitHub checks too.

## Add a building

`src/factory/catalog.ts` says which shape each building has. A building that is not there appears as a box with `guess: true`. One line in `KNOWN` fixes that.

`src/factory/power.ts` has the places where a power line can join each building. `tools/joints.mjs` measures them in blueprints that the game saved.

`src/factory/data/saved.json` has what the game saves for each building. `tools/saved.mjs` measures that in blueprints from the game, and in saves for what no blueprint there has.

Not done yet: the paint colors of a building do not show, and the directions of some buildings, such as corner ramps, are not checked against the game.

## Add an example to the API page

Each example is a file in `demo/api/examples`. The page shows its code, and runs the same code to draw the model beside it. Write such a file, and add it to `demo/api/examples.ts` with its title, its text and its controls.

The list of all names at the end of the page comes from the comments in the code. Run `npm run build` after a change to them.

## The data of the game

Do not edit these files by hand. Run the tools again after an update of the game.

| File                                 | Tool                     | Where it comes from                                                                                               |
| ------------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `src/items/data/recipes.json`        | `tools/recipes.mjs`      | The documentation files of the game, from the [wiki](https://satisfactory.wiki.gg/wiki/Template:DocsRecipes.json) |
| `src/factory/data/names.json`        | `tools/recipes.mjs`      | The same files                                                                                                    |
| `src/factory/data/unlocks.json`      | `tools/unlocks.mjs`      | The same files                                                                                                    |
| `src/factory/data/game.json`         | `tools/recipes.mjs`      | The version of the game, which you give                                                                           |
| `src/factory/data/descriptions.json` | `tools/descriptions.mjs` | The texts of the game                                                                                             |
| `src/factory/data/icons.json`        | `tools/icons.mjs`        | The numbers of the icons in the game                                                                              |
| `src/factory/data/saved.json`        | `tools/saved.mjs`        | Blueprints and saves from the game                                                                                |
| `src/factory/data/costs.json`        | `tools/costs.mjs`        | What the buildings cost that saved.json does not have, from the game                                              |

The recipes, the names of the items, the texts, the costs and the unlocks are the ones of game version 1.2.5.3 (December 2026). `GAME_DATA` has the version and the day of the last check, for the apps. No amount, time or power of a recipe changed from version 1.0 to that one.

The names and the sizes of the buildings come from the documentation file of game Update 8. Newer buildings are in `catalog.ts`. Blueprint files are written in the form of game version 1.1, which later versions read too.

## The demo page

`npm run build:demo` makes a folder `site` with the demo and the API page, for any static host. `node tools/demo.mjs` makes the two blueprints of its example.

To serve your own blueprints, put the `.sbp` file, and the `.sbpcfg` file with the same name, in `demo/public/blueprints`. Folders are the groups in the list: `Category/Subcategory/NAME.sbp`. `?blueprint=Category/Subcategory/NAME` opens one directly.

`npm run pictures` takes the pictures of the README again.

## Release

Each push to `master` runs the tests and then puts the new pages live. Each pull request from a branch of this repository has a preview, with the link in a comment.

Change `version` in `package.json`, commit, and push. The [guide](https://github.com/nixpulvis/satisfactory-guide) and [Composer](https://github.com/nixpulvis/satisfactory-composer) each name one commit of this library. Run `npm run update-library` there to move them to the new one.
