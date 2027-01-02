// Opens the built pages in a real browser: the demo page with real blueprint files, and the API page with all its examples.
//
//   npm run build:demo && node tools/browser-test.mjs
import fs from "node:fs";
import path from "node:path";
import { folder, launch, open } from "./browser.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."),
  files = folder(path.join(ROOT, "site")),
  fixture = (f) => path.join(ROOT, "test/fixtures", f),
  problems = [];
const check = (what, ok) => {
  console.log(ok ? "ok:" : "PROBLEM:", what);
  if (!ok) problems.push(what);
};
/** The number of colors in the picture of a model. An empty one has one or two. */
const colors = (page, q) =>
  page.evaluate((q) => {
    const c = document.querySelector(q),
      { data } = c.getContext("2d").getImageData(0, 0, c.width, c.height);
    return new Set(new Uint32Array(data.buffer)).size;
  }, q);
const browser = await launch();
const visit = async (what, address, options, f) => {
  const s = await open(browser, files, { address: "http://site.test/" + address, ...options });
  try {
    await f(s.page);
  } catch (e) {
    check(`${what}: ${String(e).split("\n")[0]}`, false);
  }
  check(`${what}: no errors ${s.errors.join(" ")}`, !s.errors.length);
  check(`${what}: asks no other site for anything ${s.blocked.join(" ")}`, !s.blocked.length);
  await s.close();
};
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const shows = (page, name) => page.waitForFunction((n) => document.querySelector("#name").textContent === n, name);
/** Move the mouse over the model until it points at something with this name, and give the place. */
const pointAt = async (page, name) => {
  const { x, y, width, height } = await page.locator("#view canvas").boundingBox(),
    named = () => page.locator("#tip").evaluate((e, name) => !e.hidden && e.innerText.startsWith(name), name);
  for (let b = 0.3; b < 0.8; b += 0.03)
    for (let a = 0.2; a < 0.8; a += 0.03) {
      const at = [x + a * width, y + b * height];
      await page.mouse.move(...at);
      await page.waitForTimeout(20);
      if (!(await named())) continue;
      // The name comes with the next picture, thus it can still be the one of the place before.
      await page.waitForTimeout(100);
      if (await named()) return at;
    }
  throw new Error(`The mouse did not find ${name}`);
};
const choose = async (page, ...names) => {
  await page.setInputFiles("#file", names.map(fixture));
  await shows(page, names[0].replace(/\.sbp$/, ""));
  await page.waitForTimeout(300);
};

await Promise.all([
  visit("example", "", {}, async (page) => {
    await shows(page, "Reinforced Iron Plates");
    const info = async () => (await page.locator("#info").innerText()).replace(/\s+/g, " "),
      step = async (name) => {
        await page.locator("#steps button", { hasText: name }).click();
        return info();
      },
      bare = () => page.locator("#view").evaluate((e) => e.classList.contains("bare"));
    check("example: starts with one blueprint", (await info()).includes("Input Iron Ingot 60/min Output Reinforced Iron Plate 5/min"));
    check("example: draws it, with the numbers", (await colors(page, "#view canvas")) > 20 && !(await bare()));
    check("example: feeds it", (await step("Feed it")).startsWith("Input Iron Ore 60/min Output Reinforced Iron Plate 5/min Power Consumption 49.9 MW"));
    check("example: adds a miner", (await step("Add a miner")).startsWith("Output Reinforced Iron Plate 5/min Power Consumption 54.9 MW"));
    // The view draws the new plates a moment later.
    await page
      .locator(".lb:not(.part)", { hasText: "Iron Ore" })
      .first()
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    const plates = await page.locator(".lb:not(.part)").evaluateAll((l) => l.filter((e) => e.style.visibility === "visible").map((e) => e.innerText));
    check(
      `example: each kind of machine has its plate before the belts: ${plates.join(", ")}`,
      ["Iron Ore 60/min", "Iron Ingot 30/min", "Iron Plate 15/min", "Iron Rod 15/min", "Screws 30/min", "Reinforced Iron Plate 5/min"].every((t) => plates.includes(t)),
    );
    await page.locator("#info .open", { hasText: "Iron Ore" }).click();
    await page.fill("#set-clock", "50");
    await page.press("#set-clock", "Enter");
    check("example: with a slower miner, the machines after it wait", (await info()).includes("too little Iron Ore"));
    await step("Feed it");
    check("example: a setting stays for the next steps", (await step("Add a miner")).includes("too little Iron Ore"));
    await choose(page, "two-foundations-1-2.sbp");
    check("example: a file takes its place", !(await page.locator("#steps").isVisible()) && (await bare()));
  }),
  visit("viewer", "?blueprint=Reinforced%20Iron%20Plates", {}, async (page) => {
    await shows(page, "Reinforced Iron Plates");
    await page.waitForTimeout(300);
    check("viewer: opens a blueprint of the site", (await colors(page, "#view canvas")) > 20 && (await page.locator("#info").innerText()).includes("Reinforced Iron Plate"));
    check("viewer: the blueprint has something on each layer", (await page.locator("#layers button").count()) === 7);
    check(
      "viewer: tells the mark of the designer",
      (await page.locator("#designer .dz3").innerText()) === "Blueprint Mk.3" && (await page.locator("#designer").innerText()).includes("6 × 6 foundations"),
    );
    check("viewer: the blueprints of the example are not in a list", !(await page.locator("#served").isVisible()) && !(await page.locator("#list").isVisible()));
    await choose(page, "container-and-belts.sbp", "container-and-belts.sbpcfg");
    check("viewer: draws the blueprint", (await colors(page, "#view canvas")) > 20);
    const text = await page.locator("#info").innerText();
    check(
      "viewer: lists the buildings, the cost and the description",
      ["Storage Container", "Iron Plate", "u-1-1-single-container-2"].every((t) => text.includes(t)),
    );
    const far = () => page.locator("#view canvas").evaluate((c) => +c.dataset.cam.split(",")[2]),
      before = await far();
    await page.locator("#view canvas").hover({ position: { x: 100, y: 200 } });
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(200);
    check("viewer: the wheel zooms", (await far()) > before);
    await page.click("[data-a=reset]");
    const all = await page.locator("#view canvas").evaluate((c) => c.toDataURL());
    await page.locator("#layers button", { hasText: "Belts" }).click();
    await page.waitForTimeout(200);
    check("viewer: hides a layer", all !== (await page.locator("#view canvas").evaluate((c) => c.toDataURL())));
    await choose(page, "two-foundations-1-2.sbp");
    check("viewer: opens a second file", (await page.locator("#info").innerText()).includes("Foundation 1m"));
    await page.setInputFiles("#file", { name: "bad.sbp", mimeType: "", buffer: Buffer.from("not a blueprint") });
    await page.waitForFunction(() => !document.querySelector("#error").hidden);
    check("viewer: explains a bad file", (await page.locator("#error").innerText()).includes("not a blueprint file"));
  }),
  visit("details", "?blueprint=Iron%20Ingots", {}, async (page) => {
    await shows(page, "Iron Ingots");
    await page.locator("#view").scrollIntoViewIfNeeded();
    const part = page.locator("#part"),
      tip = page.locator("#tip");
    let at = await pointAt(page, "Smelter");
    check("details: the name has the recipe with it", (await tip.innerText()).includes("Iron Ingot"));
    check("details: pointing opens nothing", !(await part.isVisible()));
    await page.mouse.down();
    await page.mouse.move(at[0] + 40, at[1], { steps: 4 });
    await page.mouse.up();
    check("details: a drag is not a click", !(await part.isVisible()));
    // A press on a button can scroll the page, thus the machine is then at a different place.
    await page.click("[data-a=reset]");
    at = await pointAt(page, "Smelter");
    await page.mouse.click(...at);
    const text = await part.innerText();
    check(
      "details: a click tells what a machine makes",
      ["Smelter", "Smelts ore into ingots", "8.5 m", "(width × length × height)", "Iron Ore", "30/min", "4 MW"].every((t) => text.includes(t)),
    );
    await page.keyboard.press("Escape");
    check("details: Escape closes them", !(await part.isVisible()));
    await page.mouse.click(...at);
    await page.locator("#layers button", { hasText: "Machines" }).click();
    check("details: they close when the layer is hidden", !(await part.isVisible()));
    await choose(page, "mod-circuitry.sbp");
    await page.locator("#view").scrollIntoViewIfNeeded();
    const { x, y, width, height } = await page.locator("#view canvas").boundingBox();
    await page.mouse.click(x + width / 2, y + height / 2);
    check("details: tells which mod a building is from", (await part.innerText()).includes("FicsitWiremod") && (await part.locator(".swatch").count()) === 1);
  }),
  visit("numbers", "", {}, async (page) => {
    await shows(page, "Reinforced Iron Plates");
    await page.locator("#steps button", { hasText: "Feed it" }).click();
    const info = page.locator("#info"),
      has = async (what, ...texts) => {
        const text = (await info.innerText()).replace(/\s+/g, " ");
        check(`numbers: ${what}`, texts.every((t) => text.includes(t))); // prettier-ignore
      };
    await has("tells what a blueprint needs and makes, and its power", "Input Iron Ore 60/min", "Output Reinforced Iron Plate 5/min", "Power Consumption 49.9 MW");
    await info.locator(".open", { hasText: "Iron Ingot" }).click();
    const part = page.locator("#part");
    check("numbers: a click on a recipe opens its machine", (await part.locator("h2").innerText()) === "Smelter");
    await page.fill("#set-clock", "50");
    await page.press("#set-clock", "Enter");
    await has("a slower smelter leaves the others without ingots", "Input Iron Ore 45/min", "too little Iron Ingot", "settings for 1 machine");
    check("numbers: the field keeps the focus", await page.locator("#set-clock").evaluate((e) => e === document.activeElement));
    await part.locator("button", { hasText: "Use for all 2" }).click();
    await has("one setting goes to all that are alike", "Input Iron Ore 30/min", "2 × Smelter, 50%", "settings for 2 machines");
    await page.selectOption("#set-somersloops", "1");
    await part.locator("button", { hasText: "Use for all 2" }).click();
    await has("Somersloops give the double", "Input Iron Ore 30/min", "Output Reinforced Iron Plate 5/min", "50%, 1 Somersloop");
    await info.locator("button", { hasText: "Back to the file" }).click();
    await has("goes back to the file", "Input Iron Ore 60/min", "Power Consumption 49.9 MW");
    check("numbers: the note is gone", !(await info.innerText()).includes("your settings"));
    await page.keyboard.press("Escape");
    await page.locator("#view").scrollIntoViewIfNeeded();
    await pointAt(page, "Conveyor Belt");
    const splitter = await pointAt(page, "Conveyor Splitter");
    check("numbers: a splitter tells what goes through each side", /Input: [\d.]+\/min Iron.*Left: [\d.]+\/min Iron/s.test(await page.locator("#tip").innerText()));
    await page.mouse.click(...splitter);
    await part.locator("li .open").last().click();
    check("numbers: a click on a branch opens what is there", ["Constructor", "Smelter"].includes(await part.locator("h2").innerText()));
    await page.keyboard.press("Escape");
    const plates = async () =>
      (await page.locator(".lb").evaluateAll((l) => l.filter((e) => e.style.visibility === "visible").map((e) => e.innerText))).join(", ").replace(/\n/g, " ");
    await page.click("[data-a=labels]");
    check("numbers: a button hides them", await page.locator("#view").evaluate((e) => e.classList.contains("bare")));
    await page.click("[data-a=labels]");
    await page.waitForTimeout(200);
    const all = await plates();
    check(
      "numbers: a button shows them on the model",
      all.includes("Reinforced Iron Plate 5/min") &&
        !all.includes("MW") &&
        all.includes("Iron Ore 30/min") &&
        !(await page.locator("#view").evaluate((e) => e.classList.contains("bare"))),
    );
    await page.locator("#layers button", { hasText: "Belts" }).click();
    await page.waitForTimeout(200);
    check("numbers: they go away with their layer", !(await plates()).includes("Iron Ore 30/min"));
    await page.locator("#layers button", { hasText: "Belts" }).click();
    await page.click("[data-a=labels]");
    check("numbers: a belt tells what it carries", /[\d.]+\/min [A-Z]/.test(await page.locator("#tip").innerText()));
  }),
  visit("details on a phone", "?blueprint=Reinforced%20Iron%20Plates", { width: 390, height: 844, hasTouch: true, isMobile: true }, async (page) => {
    await shows(page, "Reinforced Iron Plates");
    await page.locator("#view canvas").scrollIntoViewIfNeeded();
    const q = await page.locator("#view canvas").boundingBox();
    await page.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2);
    await page.waitForTimeout(200);
    check("details on a phone: a tap opens them in view", await page.locator("#part h2").evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight));
    check("details on a phone: no name stays on the model", !(await page.locator("#tip").isVisible()));
    check("details on a phone: the page fits", await fits(page));
  }),
  visit("many blueprints", "", {}, async (page) => {
    // The list as text: # for a session, ## for a category, ### for a subcategory, * for the one that shows.
    const list = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("#sessions :is(summary, h3, h4, button)")]
          .filter((e) => e.checkVisibility())
          .map((e) => ({ SUMMARY: "# ", H3: "## ", H4: "### " })[e.tagName] ?? (e.hasAttribute("aria-current") ? "* " : ""))
          .map((mark, i) => mark + [...document.querySelectorAll("#sessions :is(summary, h3, h4, button)")].filter((e) => e.checkVisibility())[i].textContent)
          .join(", "),
      );
    const same = async (what, wanted) => {
      const is = await list();
      check(`many blueprints: ${what}${is === wanted ? "" : `, not ${is}`}`, is === wanted);
    };
    const title = (name) => shows(page, name);
    const GROUPS = "## Buildings, ### Floors, * Floors, ## Factory, ### Storage, Storage, Storage Copy, ## Undefined, Logic";
    await page.setInputFiles("#folder", fixture("SaveGames"));
    await title("Floors");
    await same("a folder has the groups of the newest save", `# My Factory, 4, ${GROUPS}, # Old World, 1`);
    await page.locator("#sessions button", { hasText: "Storage Copy" }).click();
    await title("Storage Copy");
    await same("a press on a name opens it", `# My Factory, 4, ${GROUPS.replace("* Floors", "Floors").replace("Storage Copy", "* Storage Copy")}, # Old World, 1`);
    check("many blueprints: the description comes with it", (await page.locator("#info").innerText()).includes("u-1-1-single-container-2"));

    // Single files first, and the save later.
    await page.reload();
    const my = (n) => fixture(`SaveGames/blueprints/My Factory/${n}`);
    await page.setInputFiles("#file", [my("Storage.sbp"), my("Floors.sbp"), my("Logic.sbp")]);
    await title("Floors");
    await same("files without a save are in one list", "* Floors, Logic, Storage");
    check("many blueprints: says how to get the groups", (await page.locator("#groups-note").innerText()).includes("SaveGames"));
    await page.setInputFiles("#file", fixture("SaveGames/1234/My Factory.sav"));
    await page.waitForSelector("#sessions h3");
    await same("a save that comes later makes the groups", GROUPS.replace(", Storage Copy", ""));

    // A drop of a folder. A page can't make a folder for a drop, thus this one has the same shape.
    await page.reload();
    await page.evaluate(() => {
      const file = (name, text) => ({ isFile: true, name, fullPath: "/Dropped/" + name, file: (ok) => ok(new File([text], name)) }),
        parts = [[file("bad.sbp", "no"), file("notes.txt", "no")], [file("worse.sbp", "no")], []];
      const folder = { isFile: false, name: "Dropped", fullPath: "/Dropped", createReader: () => ({ readEntries: (ok) => ok(parts.shift()) }) };
      const e = new Event("drop", { cancelable: true });
      e.dataTransfer = { items: [{ webkitGetAsEntry: () => folder }], files: [] };
      window.dispatchEvent(e);
    });
    await page.waitForFunction(() => !document.querySelector("#error").hidden);
    await same("a dropped folder gives all its files", "bad, worse");
  }),
  visit("API", "api.html", {}, async (page) => {
    // An example starts when a person scrolls to it.
    for (const id of await page.locator(".card").evaluateAll((l) => l.map((e) => e.id))) {
      await page.locator("#" + id).scrollIntoViewIfNeeded();
      const flat = await page.locator(`#${id} .flat`).count();
      // The viewer writes data-cam with the first picture.
      await page.waitForSelector(flat ? `#${id} .result:not(:empty)` : `#${id} canvas[data-cam]`);
      const result = await page.locator(`#${id} .result`).textContent();
      check(`API: the example ${id} works`, !result.includes("did not work") && (flat || (await colors(page, `#${id} canvas`)) > 20));
    }
    const set = (q, value) => page.locator(q).evaluate((e, value) => ((e.value = value), e.dispatchEvent(new Event("input"))), value),
      result = (id) => page.locator(`#${id} .result`),
      until = (id, text) => page.waitForFunction(([id, text]) => document.querySelector(`#${id} .result`).textContent.includes(text), [id, text]);
    await set("#marks input", 5);
    await until("marks", "after: 5");
    await set("#numbers input", 0.25);
    await until("numbers", "too little");
    await set("#compose input", 1);
    await until("compose", '"does not fit": 0');
    await set("#clashes input", 6);
    await until("clashes", "[]");
    check("API: a control changes the example", true);
    // Count the labels that the page shows after each frame, while a slider moves.
    await page.locator("#recipes").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const least = await page.evaluate(async () => {
      const slider = document.querySelector("#recipes input[type=range]"),
        counts = [];
      for (let i = 0; i < 8; i++) {
        slider.valueAsNumber += 0.1;
        slider.dispatchEvent(new Event("input"));
        for (let k = 0; k < 2; k++) {
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
          counts.push([...document.querySelectorAll("#recipes .lb")].filter((e) => e.style.visibility === "visible").length);
        }
      }
      return Math.min(...counts);
    });
    check("API: the labels stay while a slider moves", least === 3);
    await page.locator("#pick").scrollIntoViewIfNeeded();
    const before = await result("pick").textContent(),
      q = await page.locator("#pick canvas").boundingBox();
    for (let x = 0.1; x < 0.9 && before === (await result("pick").textContent()); x += 0.1) await page.mouse.click(q.x + x * q.width, q.y + q.height * 0.62);
    check("API: a click tells what a building is", before !== (await result("pick").textContent()));

    /** If a link of the contents brings its part to the top, also after the examples on the way have started. */
    const jumps = async (id) => {
      await page.locator(`#toc a[href="#${id}"]`).click();
      await page.waitForTimeout(500);
      return page.locator("#" + id).evaluate((e) => Math.abs(e.getBoundingClientRect().top) < 40);
    };
    for (const id of ["machines", "stack", "files", "reference"]) check(`API: the contents lead to ${id}`, await jumps(id));

    // The list has what a person can import, and no more.
    for (const module of ["factory", "model", "blueprint"]) {
      const names = Object.keys(await import(`../dist/${module}/index.js`)),
        listed = await page
          .locator(`.name[id^="${module}."]`)
          .evaluateAll((l) => l.filter((e) => !/^(interface|type)$/.test(e.querySelector(".kind").textContent)).map((e) => e.id.split(".")[1]));
      check(`API: lists all names of ${module}`, names.sort().join() === listed.sort().join());
    }
    await page.fill("#search", "wiringSteps");
    check("API: the search finds what is on a class", (await page.locator(".name:visible").evaluateAll((l) => l.map((e) => e.id))).join() === "factory.Stack");
    await page.fill("#search", "");
    await page.locator("#stack .code a", { hasText: "Stack" }).first().click();
    const name = page.locator("[id='factory.Stack']");
    check("API: a name in the code leads to its types", (await name.locator(".code").innerText()).includes("class Stack"));
    check("API: the types lead back to the examples", (await name.locator("a", { hasText: "Rows and floors" }).count()) === 1);
  }),
  visit("API on a phone", "api.html", { width: 390, height: 844, hasTouch: true, isMobile: true, colorScheme: "dark" }, async (page) => {
    await page.locator("#stack").scrollIntoViewIfNeeded();
    await page.waitForSelector("#stack canvas[data-cam]");
    check("API on a phone: fits the screen", await fits(page));
    check("API on a phone: the contents are closed", !(await page.locator("#toc").isVisible()));
    await page.locator("#contents summary").click();
    await page.locator('#toc a[href="#pipes"]').click();
    await page.waitForTimeout(500);
    check("API on a phone: the contents lead to an example", await page.locator("#pipes").evaluate((e) => Math.abs(e.getBoundingClientRect().top) < 40));
  }),
  visit("example on a phone", "", { width: 390, height: 844, hasTouch: true, isMobile: true }, async (page) => {
    await shows(page, "Reinforced Iron Plates");
    check("example on a phone: fits the screen", await fits(page));
  }),
  visit("viewer on a phone", "", { width: 390, height: 844, colorScheme: "dark" }, async (page) => {
    await choose(page, "mod-circuitry.sbp");
    check("viewer on a phone: fits the screen", await fits(page));
    check("viewer on a phone: says which shapes are a guess", (await page.locator("#info").innerText()).includes("guess"));
  }),
]);
await browser.close();
console.log(problems.length ? `FAILED: ${problems.length} problems` : "OK");
process.exit(problems.length ? 1 : 0);
