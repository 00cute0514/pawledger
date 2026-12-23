const task = await useTaskSpace("PawLedger-local-1223");
const page = task.page("p1");
const size = async (width, height) =>
  await page.cdp("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
const base = "http://127.0.0.1:48173";
const view = async () =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    const el = document.documentElement,
      main = document.querySelector("main"),
      app = document.querySelector("section");
    return [
      innerWidth,
      innerHeight,
      el.scrollWidth - innerWidth,
      el.scrollHeight - innerHeight,
      main.scrollWidth - main.clientWidth,
      main.scrollHeight - main.clientHeight,
      app.clientHeight,
      Array.from(document.querySelectorAll("button, h1, h2, .sheet, .caption"))
        .filter((n) => n.scrollWidth > n.clientWidth)
        .map((n) => n.innerText),
    ];
  });
const tap = async (name) =>
  await page.click('loc=role:button[name="' + name + '"]');
await page.cdp("egoAutomated.disable");
for (const domain of ["Network", "Log", "Runtime"])
  await page.cdp(domain + ".enable");
await page.cdp("Network.setBypassServiceWorker", { bypass: true });
await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.events();

const { fileURLToPath } = await import("node:url");
const { writeFile } = await import("node:fs/promises");
const root = fileURLToPath(new URL("../", import.meta.url));
const result = { checks: [], errors: [], responses: 0 };
const read = () =>
  page.evaluate(() => document.querySelector("main").innerText);
const assert = async (text) => {
  if (!(await read()).includes(text)) throw Error(text + " missing");
};
for (const path of ["/", "/pawledger/"])
  for (const [w, h] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
  ]) {
    await size(w, h);
    await page.goto(base + path);
    const check = async (name, capture = false) => {
      const [width, height, dx, dy, mx, my, content, clipped] = await view();
      if (w !== width || h !== height) throw Error("Viewport mismatch");
      const entry = {
        path,
        width,
        height,
        name,
        dx,
        dy,
        mx,
        my,
        content,
        clipped,
      };
      result.checks.push(entry);
      if (dx || dy || mx || my || clipped.length) console.log(entry);
      if (capture && path === "/pawledger/")
        await page.screenshot({
          path: root + "evidence/screens/" + name + "-" + w + ".png",
        });
    };
    await assert("72.7%");
    await check("sponsor", true);
    await tap("Simulate RM 15 gift + RM 15 match");
    await assert("RM 30 of RM 45");
    await check("receipt", w === 390);
    await tap("Sponsor");
    await tap("Simulate RM 15 gift");
    await assert("Fully funded");
    await check("complete");
    await tap("Profile");
    await check("fields", w === 1280);
    await page.fill('input[aria-label="Age in months"]', "-1");
    if (
      !(await page.evaluate(
        () => document.querySelector("form button").disabled,
      ))
    )
      throw Error("negative age accepted");
    await page.fill('input[aria-label="Age in months"]', "38");
    if (w === 390) {
      await tap("Compare changes");
      await check("comparison", true);
    }
    await tap("Use this profile");
    await assert("38 months");
    await check("custom");
    await tap("Next animal");
    await assert("Female dog, 6 months");
    await tap("Guard");
    await tap("Run traffic test");
    await assert("0 blocked");
    await tap("Rapid burst");
    await tap("Run traffic test");
    await assert("21 blocked");
    await check("guard", w === 1440);
    await tap("Costs");
    await assert("1,334");
    await check("costs", w === 390);
    await tap("Optimistic");
    await assert("3,822");
    await check("optimistic");
    await tap("Conservative");
    await assert("68 for care");
    await check("conservative");
    await tap("Photos");
    await check("empty");
    await page.setInputFiles("input[type=file]", [root + "package.json"]);
    await page.waitForFunction(() => !!document.querySelector("[role=alert]"));
    await page.setInputFiles("input[type=file]", [
      root + "public/portrait.png",
    ]);
    await page.waitForFunction(() => !!document.querySelector(".metrics"));
    await assert("1536");
    await check("photo", w === 1440 || w === 390);
    await tap("Add photo 2 / 27.3% to 31.9%");
    await assert("31.9%");
    await check("attached");
    await tap("Profile");
    const longest = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll("select")[1].options)
          .map((o) => o.text)
          .sort((a, b) => b.length - a.length)[0],
    );
    await page.selectOption("select >> nth=1", { label: longest });
    await tap("Use this profile");
    await assert(longest);
    await check("longest-name", w === 390);
    for (const { method, params: p } of await page.events()) {
      if (method === "Network.responseReceived") result.responses++;
      if (
        (method === "Runtime.consoleAPICalled" && p.type === "error") ||
        method === "Runtime.exceptionThrown" ||
        (method === "Log.entryAdded" && p.entry.level === "error") ||
        (method === "Network.responseReceived" && p.response.status >= 400) ||
        method === "Network.loadingFailed"
      )
        result.errors.push({
          path,
          w,
          method,
          status: p.response?.status,
          message: p.entry?.text || p.errorText || p.exceptionDetails?.text,
        });
    }
  }
console.log(result.checks.length, result.responses, result.errors);
await writeFile(
  root + "evidence/browser.json",
  JSON.stringify(result, null, 2),
);
if (
  result.errors.length ||
  !result.responses ||
  result.checks.some((c) => c.dx || c.dy || c.mx || c.my || c.clipped.length)
)
  throw Error("Browser verification failed");
