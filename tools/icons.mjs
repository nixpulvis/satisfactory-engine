// Makes src/factory/data/icons.json: the number that the game has for the icon of each item and building. A blueprint and a sign save that number.
// The list is from Satisfactory-Icons (MIT license): https://github.com/SyBozz/Satisfactory-Icons
//
//   curl -o icons.lua https://raw.githubusercontent.com/SyBozz/Satisfactory-Icons/main/icons/all-icons.lua
//   node tools/icons.mjs icons.lua
import fs from "node:fs";
import path from "node:path";

const DATA = path.join(import.meta.dirname, "../src"),
  { items } = JSON.parse(fs.readFileSync(path.join(DATA, "items/data/recipes.json"), "utf8")),
  icons = new Map();
// Some items are there twice, mostly because the game hides an old icon. For the fluids the second one counts, and for these three the first.
// The list also has old numbers. The game shows the picture of something else for these, or none: seen in the game for the walkways.
const OLD = [24, 28, 36, 61, 62, 63, 64, 140];
const FIRST = ["Biomass", "Dark Matter Crystal", "Supercomputer"];
for (const [, id, name] of fs.readFileSync(process.argv[2], "utf8").matchAll(/\[(\d+)\]="([^"]+)"/g))
  if (!OLD.includes(+id) && (!FIRST.includes(name) || !icons.has(name))) icons.set(name, +id);

// The list has the name that this item had before.
icons.set("Screws", icons.get("Screw"));

// A name can be a little different in the two lists: "Wall Mounted Flood Light" and "Wall-Mounted Flood Light".
// These have a different name on the signs than in the build menu.
const ON_SIGNS = {
  WalkwayStraight: "Straight Walkway",
  WalkwayCross: "Walkway Intersection",
  WalkwayT: "Walkway T-Junction",
  WalkwayTrun: "Walkway Corner",
  CatwalkStraight: "Straight Catwalk",
  CatwalkCross: "Catwalk Intersection",
  CatwalkT: "Catwalk T-Junction",
  GeneratorCoal: "Coal-Powered Generator",
  GeneratorFuel: "Fuel-Powered Generator",
};
const plain = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, ""),
  byName = new Map([...icons].map(([name, id]) => [plain(name), id])),
  buildings = JSON.parse(fs.readFileSync(path.join(DATA, "factory/data/buildings.json"), "utf8")),
  list = [
    ...Object.entries(items).map(([type, item]) => [type, icons.get(item[0])]),
    ...Object.entries(buildings).map(([type, { name }]) => [`Build_${type}`, name && byName.get(plain(ON_SIGNS[type] ?? name))]),
  ]
    .filter(([, id]) => id !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1));
fs.writeFileSync(path.join(DATA, "factory/data/icons.json"), "{\n" + list.map(([type, id]) => `  ${JSON.stringify(type)}: ${id}`).join(",\n") + "\n}\n");
console.log(
  `${list.filter(([type]) => items[type]).length} of ${Object.keys(items).length} items and ${list.filter(([type]) => !items[type]).length} of ${Object.keys(buildings).length} buildings have an icon`,
);
