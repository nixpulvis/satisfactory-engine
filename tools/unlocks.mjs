// Makes src/factory/data/unlocks.json: what unlocks each recipe for a machine and each building. The two files are the ones of tools/recipes.mjs:
//
//   node tools/unlocks.mjs Recipes.json Buildings.json
//
// What needs nothing, or only the AWESOME Shop, is not in the file.
import fs from "node:fs";
import path from "node:path";

const DATA = path.join(import.meta.dirname, "../src"),
  read = (f) => JSON.parse(fs.readFileSync(f, "utf8")),
  [recipes, buildings] = process.argv.slice(2, 4).map(read),
  known = read(path.join(DATA, "items/data/recipes.json")).recipes,
  HARD_DRIVE = "[[Hard Drive|Hard Drive scanning]]",
  // "[[Tier 3]] - Coal Power" or "[[Quartz Research|MAM Quartz Research]] - Silica"
  keyOf = (text) => {
    const [, page, name] = /^\[\[([^\]|]+)(?:\|[^\]]*)?\]\] - (.+)$/.exec(text) ?? [];
    return page === "AWESOME Shop" ? undefined : page && /^Tier \d$| Research$/.test(page) ? `${page} - ${name}` : error(text);
  },
  error = (text) => {
    throw new Error(`Nobody knows what this means: ${text}`);
  },
  /** The ways to unlock something. One of them is enough, and it needs all in it. own is the key of an alternate recipe, which a Hard Drive gives. */
  waysOf = (text, own) => {
    // What follows after a Hard Drive only says when it can have the recipe.
    const [before, drive] = text.split(HARD_DRIVE),
      ways = before
        .split("<br>")
        .join(" ")
        .split(/ OR\b/)
        .map((way) => way.trim())
        .filter(Boolean)
        .map((way) => way.split(/ AND\b/).map((t) => keyOf(t.trim())));
    if (drive !== undefined) ways.push([own ?? error(text)]);
    // If one way needs nothing that this library knows, all of it is there from the start.
    return ways.some((way) => way.includes(undefined)) ? [] : ways;
  },
  needs = {},
  add = (key, text, own) => {
    const ways = text && text !== "Onboarding" ? waysOf(text, own) : [];
    if (ways.length) needs[key] = ways;
  };
for (const [c, versions] of Object.entries(recipes)) {
  const key = c.replace(/_C$/, "");
  if (known[key]) add(key, versions.find((v) => v.stable)?.unlockedBy, key);
}
for (const [c, versions] of Object.entries(buildings)) {
  const b = versions.find((v) => v.stable);
  if (b && !b.isVehicle && !/FICSMAS/.test(b.unlockedBy)) add(c.replace(/^(Desc|BP|Build)_|_C$/g, ""), b.unlockedBy);
}
fs.writeFileSync(
  path.join(DATA, "factory/data/unlocks.json"),
  "{\n" +
    Object.keys(needs)
      .sort()
      .map((k) => `${JSON.stringify(k)}: ${JSON.stringify(needs[k])}`)
      .join(",\n") +
    "\n}\n",
);
console.log(`${Object.keys(needs).length} recipes and buildings, ${new Set(Object.values(needs).flat(2)).size} unlocks`);
