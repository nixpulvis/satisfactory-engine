// What a player has to unlock in the game before they can build or make something. tools/unlocks.mjs makes the data.
import { Item } from "../items/item.js";
import { Phase } from "../items/phases.js";
import { Recipe } from "../items/recipe.js";
import { Extractor, Generator, Machine } from "./building.js";
import { kindOf } from "./catalog.js";
import raw from "./data/unlocks.json" with { type: "json" };

// For each recipe and each type of building: the ways to unlock it. One of them is enough, and it needs all in it.
const WAYS = raw as Record<string, string[][]>;

/** How a player gets an unlock: with a milestone in the HUB, with research in the MAM, or as an alternate recipe from a Hard Drive. */
export type UnlockKind = "milestone" | "research" | "alternate";

/**
 * Something that a player unlocks: a milestone, a research in the MAM, or an alternate recipe. Each one has exactly one object, so you can compare them with
 * `===`. `Unlocks` has those of one player.
 */
export class Unlock {
  private static readonly known: ReadonlyMap<string, Unlock> = Unlock.fromData();

  private constructor(
    /** Its group and its name, such as "Tier 3 - Coal Power". For an alternate recipe, it is the key of the recipe. */
    readonly key: string,
    readonly kind: UnlockKind,
    /** The tier, such as "Tier 3", the research tree, such as "Quartz Research", or the machine of an alternate recipe, such as "Constructor". */
    readonly group: string,
    /** The name in the game, such as "Coal Power". */
    readonly name: string,
  ) {}

  private static fromData(): Map<string, Unlock> {
    const order: UnlockKind[] = ["milestone", "research", "alternate"],
      all = [...new Set(Object.values(WAYS).flat(2))].map((key) => {
        if (key.startsWith("Recipe_")) {
          const { machine, name } = Recipe.of(key);
          return new Unlock(key, "alternate", kindOf(machine!).name, name.replace("Alternate: ", ""));
        }
        const [group, name] = key.split(" - ");
        return new Unlock(key, group.startsWith("Tier ") ? "milestone" : "research", group, name);
      }),
      // The alternate recipes go by name only.
      by = (u: Unlock) => (u.kind === "alternate" ? "" : u.group);
    all.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || by(a).localeCompare(by(b)) || a.name.localeCompare(b.name));
    return new Map(all.map((u) => [u.key, u]));
  }
  /** All of them: the milestones by tier, then the research by tree, and then the alternate recipes by name. */
  static get all(): Unlock[] {
    return [...Unlock.known.values()];
  }
  /** The one with a key. It throws an error if the game has none. */
  static of(key: string): Unlock {
    const one = Unlock.known.get(key);
    if (!one) throw new Error(`The game has no unlock ${key}.`);
    return one;
  }
  /** The ways to unlock a recipe or a type of building. One way is enough, and it needs all in it. It is empty for what a player has from the start. */
  static waysTo(what: Recipe | string): Unlock[][] {
    const key = String(what);
    return (Object.hasOwn(WAYS, key) ? WAYS[key] : []).map((way) => way.map(Unlock.of));
  }

  /** The recipes for machines that it unlocks, alone or together with others. */
  get recipes(): Recipe[] {
    return this.unlocked.filter((key) => key.startsWith("Recipe_")).map(Recipe.of);
  }
  /** The types of buildings that it unlocks, alone or together with others. */
  get buildings(): string[] {
    return this.unlocked.filter((key) => !key.startsWith("Recipe_"));
  }
  private get unlocked(): string[] {
    return Object.keys(WAYS).filter((key) => WAYS[key].some((way) => way.includes(this.key)));
  }
  /** The tier of a milestone, from 0 to 9. Only milestones have one. */
  get tier(): number | undefined {
    return this.kind === "milestone" ? Number(this.group.slice("Tier ".length)) : undefined;
  }
  /** The phase in which a player can get a milestone: the first tiers, up to Tier 2, in Phase 1, and then two more in each phase. Only milestones have one. */
  get phase(): Phase | undefined {
    return this.tier === undefined ? undefined : Phase.all[Math.max(0, Math.floor((this.tier - 1) / 2))];
  }
  /** The key, as in plain data. */
  toJSON(): string {
    return this.key;
  }
  /** The key, as in a file. */
  toString(): string {
    return this.key;
  }
}

/** What a player can use: a machine with its recipe or its fuel, a recipe, an item, or a type of building. */
export type Unlockable = Machine | Recipe | Item | string;

/**
 * What one player has unlocked: a `Set` of `Unlock`. `new Unlocks(Unlock.all)` has everything, and `new Unlocks()` nothing. As plain data, it is a list of keys,
 * which `from` reads.
 */
export class Unlocks extends Set<Unlock> {
  /** Read a list of keys. It leaves out what the game does not have, such as a key from another version. */
  static from(keys: Iterable<string>): Unlocks {
    const some = new Set(keys);
    return new Unlocks(Unlock.all.filter(({ key }) => some.has(key)));
  }
  /**
   * If the player can use something. A recipe needs its machine too, a machine its recipe or its fuel, and an item a recipe that makes it, if nobody finds it in
   * the world. What the library does not know, such as a recipe of a mod, counts as unlocked.
   */
  canUse(what: Unlockable): boolean {
    return !this.missingFor(what).length;
  }
  /** What the player still has to unlock to use something. If there is more than one way, it is the one with the least to unlock. */
  missingFor(what: Unlockable): Unlock[] {
    if (what instanceof Item) return shortest(waysToMake(what).map((way) => this.missingForAll(way)));
    if (what instanceof Machine) {
      const fuel = what instanceof Generator ? what.fuel : undefined;
      return this.missingForAll([what.type, ...(what.recipe ? [what.recipe] : []), ...(fuel ? [fuel] : [])]);
    }
    const own = shortest(Unlock.waysTo(what).map((way) => way.filter((one) => !this.has(one)))),
      machine = what instanceof Recipe ? what.machine : undefined;
    return machine ? [...new Set([...own, ...this.missingFor(machine)])] : own;
  }
  private missingForAll(all: Unlockable[]): Unlock[] {
    return [...new Set(all.flatMap((one) => this.missingFor(one)))];
  }
  /** The keys, as plain data. */
  toJSON(): string[] {
    return [...this].map((one) => one.key);
  }
}

const shortest = (ways: Unlock[][]): Unlock[] => [...ways].sort((a, b) => a.length - b.length)[0] ?? [];

const known = new Map<Item, Unlockable[][]>();
/** The items that the extractors take from a node. */
const found = () => new Set(Extractor.types.flatMap((type) => new Extractor(type).items));
/**
 * The ways to make an item, the usual recipes first. It has none if a player finds the item in the world, such as Wood or Coal. To unpackage something is no way
 * to make it, and who packages it must be able to make what goes in.
 */
function waysToMake(item: Item): Unlockable[][] {
  let ways = known.get(item);
  if (!ways) {
    const packages = (r: Recipe) => r.machine === "Packager",
      all = found().has(item) ? [] : Recipe.all.filter((r) => r.out.some(([made]) => made === item) && !(packages(r) && r.out.length > 1));
    all.sort((a, b) => Number(a.isAlternate) - Number(b.isAlternate));
    known.set(item, (ways = all.map((r) => [r, ...(packages(r) ? r.in.map(([part]) => part) : [])])));
  }
  return ways;
}
