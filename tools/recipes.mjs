// Makes src/items/data/recipes.json, and the names in src/factory/data/names.json, from the documentation files of the game, in the form that the
// Satisfactory Wiki keeps up to date. After an update of the game, get the three files again and run this:
//
//   for f in Recipes Items Buildings; do curl -o $f.json "https://satisfactory.wiki.gg/index.php?title=Template:Docs$f.json&action=raw"; done
//   node tools/recipes.mjs Recipes.json Items.json Buildings.json 1.2.5.3
//   node tools/unlocks.mjs Recipes.json Buildings.json
//
// The last word is the version of the game. Look at its patch notes first: the wiki does not say for which version its files are.
import fs from "node:fs";
import path from "node:path";

const DATA = path.join(import.meta.dirname, "../src"),
  NAMES = path.join(DATA, "factory/data/names.json"),
  // Each class has a list of versions. The stable one counts, and not the one of the Experimental branch.
  read = (file) =>
    Object.fromEntries(
      Object.entries(JSON.parse(fs.readFileSync(file, "utf8"))).flatMap(([c, versions]) => {
        const version = versions.find((v) => v.stable);
        return version ? [[c, version]] : [];
      }),
    ),
  [recipes, items, buildings] = process.argv.slice(2, 5).map(read),
  version = process.argv[5],
  short = (c) => c.replace(/_C$/, ""),
  machine = (c) => short(c).replace(/^Desc_/, ""),
  list = (l) => l.map(({ item, amount }) => [short(item), amount]),
  // The wiki leaves out the word that the game puts in front of the name.
  nameOf = (r) => (r.alternate ? "Alternate: " : "") + r.name,
  // The exponent for a different clock speed. It is the same for all machines, and the files of the wiki do not have it.
  EXPONENT = 1.321929,
  // A vehicle burns a fuel too.
  isGenerator = (c) => buildings[c]?.powerGenerated > 0 && buildings[c].burnsFuel.length > 0 && !buildings[c].isVehicle,
  inMachine = Object.values(recipes).filter((r) => r.producedIn.length && !isGenerator(r.producedIn[0])),
  // What a person can make only in the FICSMAS event is left out, and so is what needs it, such as the fireworks.
  always = inMachine.filter((r) => !r.seasons.length),
  seasonal = new Set(inMachine.filter((r) => r.seasons.length).flatMap((r) => r.products.map((i) => i.item))),
  made = always.filter((r) => !r.ingredients.some((i) => seasonal.has(i.item))),
  generators = Object.values(buildings).filter((b) => isGenerator(b.className)),
  used = new Set([...made.flatMap((r) => [...r.ingredients, ...r.products]).map((i) => i.item), ...generators.flatMap((g) => g.burnsFuel.map((f) => f.fuel))]),
  sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
if (!/^\d+(\.\d+){3}$/.test(version)) throw new Error("Give the version of the game too, such as 1.2.5.3.");
const out = {
  // The name, 1 for a fluid, and the points in an AWESOME Sink. Without points, the sink does not take it.
  items: sorted(
    Object.fromEntries(
      [...used].map((c) => {
        const { name, form, sinkPoints } = items[c],
          // The data has no points for the capsule, because they go to a counter of their own. The number is from the wiki.
          points = c === "Desc_AlienDNACapsule_C" ? 1000 : sinkPoints;
        return [short(c), form !== "solid" ? [name, 1] : points ? [name, 0, points] : [name]];
      }),
    ),
  ),
  // The power at 100% in MW, and the exponent for a different clock speed.
  machines: sorted(Object.fromEntries([...new Set(made.flatMap((r) => r.producedIn))].map((c) => [machine(c), [buildings[c].powerUsage, EXPONENT]]))),
  // The power in MW, the water in m³ per minute, and for each fuel: how many it burns in a minute, and what is left of one.
  generators: sorted(
    Object.fromEntries(
      generators.map((g) => [
        machine(g.className),
        {
          mw: g.powerGenerated,
          water: g.supplementPerMinute,
          fuels: g.burnsFuel.map(({ fuel, byproduct, byproductAmount }) => [
            short(fuel),
            +((g.powerGenerated * 60) / items[fuel].energy).toFixed(6),
            ...(byproduct ? [[short(byproduct), byproductAmount]] : []),
          ]),
        },
      ]),
    ),
  ),
  recipes: sorted(
    Object.fromEntries(
      made.map((r) => [
        short(r.className),
        // The power of a recipe with a variable power is its mean.
        {
          name: nameOf(r),
          machine: machine(r.producedIn[0]),
          time: r.duration,
          in: list(r.ingredients),
          out: list(r.products),
          ...(r.maxPower && { mw: (r.minPower + r.maxPower) / 2 }),
        },
      ]),
    ),
  ),
};
const lines = (o) =>
  "{\n" +
  Object.entries(o)
    .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
    .join(",\n") +
  "\n  }";
fs.writeFileSync(
  path.join(DATA, "items/data/recipes.json"),
  "{\n" +
    Object.entries(out)
      .map(([k, v]) => `  ${JSON.stringify(k)}: ${lines(v)}`)
      .join(",\n") +
    "\n}\n",
);
console.log(`${made.length} recipes, ${used.size} items`);

fs.writeFileSync(path.join(DATA, "factory/data/game.json"), JSON.stringify({ version, checked: new Date().toISOString().slice(0, 10) }) + "\n");

// The names also have items that no machine makes, such as the equipment. A name that the files do not have stays as it is.
const names = JSON.parse(fs.readFileSync(NAMES, "utf8"));
for (const [c, r] of Object.entries(recipes)) if (names[short(c)]) names[short(c)] = nameOf(r);
for (const [c, { name }] of Object.entries(items)) names[short(c)] = name;
fs.writeFileSync(
  NAMES,
  "{\n" +
    Object.entries(sorted(names))
      .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
      .join(",\n") +
    "\n}\n",
);
console.log(`${Object.keys(names).length} names`);
