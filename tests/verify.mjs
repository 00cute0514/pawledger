const task = await useTaskSpace("PawLedger-R2-verify");
const page = task.page("p1");
const size = async (width, height) =>
  await page.cdp("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width <= 500,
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
      app ? app.clientHeight : 0,
      Array.from(
        document.querySelectorAll("button, h1, h2, .sheet, .caption, .pager span"),
      )
        .filter((n) => n.scrollWidth > n.clientWidth + 1)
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
const { writeFile, mkdtemp, rm } = await import("node:fs/promises");
const { tmpdir } = await import("node:os");
const { join } = await import("node:path");
const { deflateSync } = await import("node:zlib");
const root = fileURLToPath(new URL("../", import.meta.url));
const tempDir = await mkdtemp(join(tmpdir(), "pawledger-e2e-"));

function makePng(width, height, rgba) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const chunk = (type, data) => {
    const t = Buffer.from(type, "ascii");
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    let crc = 0xffffffff;
    for (const b of Buffer.concat([t, data]))
      crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
    const out = Buffer.alloc(4);
    out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
    return Buffer.concat([len, t, data, out]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const rowLen = 1 + width * 4;
  const raw = Buffer.alloc(rowLen * height);
  const [r, g, b, a] = rgba;
  for (let y = 0; y < height; y++) {
    const baseOff = y * rowLen;
    raw[baseOff] = 0;
    if (r || g || b || a) {
      for (let x = 0; x < width; x++) {
        const p = baseOff + 1 + x * 4;
        raw[p] = r;
        raw[p + 1] = g;
        raw[p + 2] = b;
        raw[p + 3] = a;
      }
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const blankTransparentPath = join(tempDir, "blank_transparent_1024.png");
const blankWhitePath = join(tempDir, "blank_white_640.png");
await writeFile(blankTransparentPath, makePng(1024, 1024, [0, 0, 0, 0]));
await writeFile(blankWhitePath, makePng(640, 480, [255, 255, 255, 255]));
const result = { checks: [], errors: [], responses: 0, features: [] };
const read = () =>
  page.evaluate(() => document.querySelector("main").innerText);
const assert = async (text) => {
  const body = await read();
  if (!body.includes(text))
    throw Error("Missing text: " + text + "\n--- MAIN ---\n" + body.slice(0, 600));
};
const assertNot = async (text) => {
  const body = await read();
  if (body.includes(text)) throw Error("Unexpected text present: " + text);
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
      if (dx || dy || mx || my || clipped.length) console.log("OVERFLOW:", entry);
      if (capture && path === "/pawledger/")
        await page.screenshot({
          path: root + "evidence/screens/" + name + "-" + w + ".png",
        });
    };

    // 1. Sponsor initial state + 1:1 Match badge
    await assert("72.7%");
    await assert("1:1 Match available");
    await assert("Record 01169");
    await check("sponsor", true);

    // 2. First gift -> Receipt #1 with RM 15 remaining
    await tap("Simulate RM 15 gift + RM 15 match");
    await assert("RM 30 of RM 45");
    await assert("RM 15 remaining");
    await check("receipt", w === 390);

    // 3. Return to Sponsor -> Direct completion notice (match = 0) -> complete task
    await tap("Back to Record 01169 / Photo session");
    await assert("Direct completion");
    await tap("Simulate RM 15 gift");
    await assert("Fully funded");
    await assert("RM 0 (funded)");
    await check("complete");

    // 4. Create 3+ receipts and trailing blocked entry (P1-04 & P2-08)
    await tap("Sponsor");
    await assert("Task funded");
    await page.click('button:has-text("Vaccination")');
    await tap("Simulate RM 15 gift + RM 15 match");
    await assert("Receipt #3");
    // Verify single-line pager & 0px overflow with 3 receipts
    const pagerHeight = await page.evaluate(
      () => document.querySelector(".pager span")?.getBoundingClientRect().height || 0,
    );
    if (pagerHeight > 26 || pagerHeight === 0)
      throw Error("Pager span wrapped or missing: " + pagerHeight);
    await check("ledger-paged", w === 390);

    // Rapid 4th attempt -> blocked entry (#4)
    await tap("Sponsor");
    await page.click('button:has-text("Sterilization")');
    await tap("Simulate RM 15 gift + RM 15 match");
    await assert("Blocked attempt");
    await assert("Burst");

    // Now click Funded / View ledger on Photo session -> MUST open Receipt #2 (RM 45 of RM 45), NOT #4!
    await tap("Sponsor");
    await page.click('button:has-text("Photo session")');
    await tap("Funded / View ledger");
    await assert("Receipt #2");
    await assert("RM 45 of RM 45");
    await assert("Page 2 of 2");
    await check("ledger-focus");

    // Page navigation synchronizes selection to first item of page 1 (#4)
    await tap("Previous page");
    await assert("Blocked attempt");
    await assert("Page 1 of 2");
    // And back to Page 2 selects #2
    await tap("Next page");
    await assert("Receipt #2");

    // Back to care goes to Record 01169 / Photo session
    await tap("Back to Record 01169 / Photo session");
    await assert("Funded / View ledger");

    // 5. Profile editor: validation, species-breed warning, Unspecified breed (0), days label, slider 0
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

    // Test species-breed mismatch warning (Cat + Shih Tzu)
    await page.selectOption('select[aria-label="Species"]', "Cat");
    await page.selectOption('select[aria-label="Breed"]', "Shih Tzu");
    await assert("normally listed under Dog");

    // Test Unspecified breed (0) label without mutating raw value
    const hasZeroLabel = await page.evaluate(() =>
      Array.from(
        document.querySelector('select[aria-label="Breed"]').options,
      ).some((o) => o.value === "0" && o.text === "Unspecified breed (0)"),
    );
    if (!hasZeroLabel) throw Error("Missing Unspecified breed (0) option");

    // Restore valid Dog + Mixed Breed for comparison check
    await page.selectOption('select[aria-label="Species"]', "Dog");
    await page.selectOption('select[aria-label="Breed"]', "Mixed Breed");
    if (w === 390) {
      await tap("Compare changes");
      await assert("more days");
      await check("comparison", true);
    } else {
      await assert("more days");
    }
    // Move stay gap slider to 0 -> day estimates disappear
    await page.evaluate(() => {
      const input = document.querySelector('input[type="range"]');
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(input, "0");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await assert("Off (0 d)");
    await assertNot("days freed");
    await assertNot("more days");

    await tap("Use this profile");
    await assert("38 months");
    await check("custom");

    // Switch back to Record 01169
    await tap("Next animal");
    await assert("Female dog, 6 months");

    // 6. Guard: all 4 traffic patterns match ledger rules (P1-03)
    await tap("Guard");
    await tap("Run traffic test");
    await assert("0 blocked");
    await assert("24 of 24");

    await tap("Rapid burst");
    await tap("Run traffic test");
    await assert("21 blocked");
    await check("guard", w === 1440);

    await tap("RM 1 spam");
    await tap("Run traffic test");
    await assert("24 blocked");
    await assert("0 of 24");
    await assert("Risk 22 / Invalid amount 24");
    await assert("Invalid amount / 0");
    await check("guard-spam");

    await tap("Repeated amount");
    await tap("Run traffic test");
    await assert("21 blocked");

    // 7. Costs + Licenses modal (P2-13 & P1-05)
    await tap("Costs");
    await assert("1,334");
    await assert("14 x RM 15 + 20 x RM 30 + 6 x RM 65");
    await check("costs", w === 390);
    await tap("Optimistic");
    await assert("3,822");
    await assert("13.89%");
    await check("optimistic");
    await tap("Conservative");
    await assert("68 for care");
    await check("conservative");

    // Open bundled THIRD_PARTY_NOTICES.txt in modal
    await tap("Third-party & font licenses");
    await page.waitForFunction(
      () =>
        document
          .querySelector(".noticesText")
          ?.textContent?.includes("SIL OPEN FONT LICENSE Version 1.1") || false,
    );
    const noticesBody = await page.evaluate(
      () => document.querySelector(".noticesText").textContent,
    );
    for (const req of [
      "Meta Platforms",
      "Lucide Contributors",
      "Cole Bemis",
      "SIL OPEN FONT LICENSE Version 1.1",
      "The Fraunces Project Authors",
      "The DM Sans Project Authors",
    ]) {
      if (!noticesBody.includes(req)) throw Error("Notice missing: " + req);
    }
    await tap("Close notices");

    // 8. Photos: reject invalid, reject transparent PNG, reject solid white PNG, accept WebP (P2-09 & P2-11)
    await tap("Photos");
    await check("empty");
    await page.setInputFiles("input[type=file]", [root + "package.json"]);
    await page.waitForFunction(() => !!document.querySelector("[role=alert]"));

    await page.setInputFiles("input[type=file]", [blankTransparentPath]);
    await page.waitForFunction(() =>
      document
        .querySelector("[role=alert]")
        ?.textContent?.includes("transparent"),
    );

    await page.setInputFiles("input[type=file]", [blankWhitePath]);
    await page.waitForFunction(() =>
      document.querySelector("[role=alert]")?.textContent?.includes("blank"),
    );

    await page.setInputFiles("input[type=file]", [
      root + "public/portrait.webp",
    ]);
    await page.waitForFunction(() => !!document.querySelector(".metrics"));
    await assert("1536 x 1024 px");
    await assert("Sharpness (Lap. var");
    await assert("Colour richness (Chroma SD");
    await check("photo", w === 1440 || w === 390);
    await tap("Add photo 2 / 27.3% to 31.9%");
    await assert("31.9%");
    // Mobile & desktop must keep case id visible alongside Local photo (P2-11)
    await assert("Local 2 / Local photo");
    await check("attached");

    // Edit profile from case with photo -> Keep attached photo checkbox -> save preserves photo
    await tap("Profile");
    const hasKeepCheckbox = await page.evaluate(
      () => !!document.querySelector(".checkRow input[type=checkbox]:checked"),
    );
    if (!hasKeepCheckbox) throw Error("Keep photo checkbox missing");
    const longest = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll("select")[1].options)
          .map((o) => o.text)
          .sort((a, b) => b.length - a.length)[0],
    );
    await page.selectOption("select >> nth=1", { label: longest });
    await tap("Use this profile");
    await assert(longest);
    await assert("Local 3 / Local photo");
    await check("longest-name", w === 390);

    // 9. Boundary row 4982 (zero-based 4981) live browser parity + 9-receipt multi-page + pool exhaustion check (on /pawledger/)
    if (path === "/pawledger/") {
      await page.goto(base + path);
      // Enter row 4982 exact features
      await tap("Profile");
      await page.selectOption('select[aria-label="Species"]', "Dog");
      await page.selectOption('select[aria-label="Breed"]', "Mixed Breed");
      await page.selectOption('select[aria-label="Sex"]', "Male");
      await page.fill('input[aria-label="Age in months"]', "3");
      await page.fill('input[aria-label="Fee in RM"]', "50");
      await page.fill('input[aria-label="Photo count"]', "1");
      await page.selectOption('select[aria-label="Coat"]', "Black");
      await page.selectOption('select[aria-label="Second colour"]', "White");
      await page.selectOption('select[aria-label="Adult size"]', "Small");
      await page.selectOption('select[aria-label="Fur"]', "Short");
      await page.selectOption('select[aria-label="Vaccinated"]', "Yes");
      await page.selectOption('select[aria-label="Sterilized"]', "No");
      await page.selectOption('select[aria-label="Health"]', "Healthy");
      await tap("Use this profile");
      await assert("1:1 Match available");
      await assert("Simulate RM 15 gift + RM 15 match");
      result.features.push(`row4982-eligible-${w}`);

      // Also verify 9+ receipts & Pool exhausted state via 9 spaced sterilization gifts (simulate pool drain)
      // Switch to fresh reload with Date.now mocked so spaced gifts drain RM 500 pool cleanly
      await page.goto(base + path);
      await page.evaluate(() => {
        let t = 1700000000000;
        Date.now = () => (t += 15000);
      });
      // 9 receipts across 9 fresh local cases with RM 65 Sterilization each:
      // 7 * 65 = 455 used (45 left -> partial match on #8), #8 uses 45 (0 left -> Pool exhausted on #9!)
      for (let i = 0; i < 9; i++) {
        await tap("Profile");
        await page.fill('input[aria-label="Age in months"]', String(6 + i));
        await tap("Use this profile");
        await page.click('button:has-text("Sterilization")');
        await tap("RM 65");
        if (i === 7) {
          await assert("Partial match");
          await assert("Simulate RM 65 gift + RM 45 match");
        }
        if (i === 8) {
          await assert("Pool exhausted");
          await assert("Simulate RM 65 gift");
          await assertNot("+ RM");
        }
        await page.click("button.primary");
        if (i === 8) {
          await assert("Page 1 of 5");
          await check("ledger-9-items");
          await tap("Next page");
          await assert("Page 2 of 5");
          await assert("Receipt #7");
        } else {
          await tap("Sponsor");
        }
      }
      result.features.push(`pool-exhausted-and-9-receipts-${w}`);
    }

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

console.log(
  "SUMMARY:",
  result.checks.length,
  "checks,",
  result.responses,
  "responses,",
  result.errors.length,
  "errors,",
  result.features.length,
  "feature proofs",
);
await rm(tempDir, { recursive: true, force: true });
await writeFile(
  root + "evidence/browser.json",
  JSON.stringify(result, null, 2) + "\n",
);
if (
  result.errors.length ||
  !result.responses ||
  result.checks.some((c) => c.dx || c.dy || c.mx || c.my || c.clipped.length)
)
  throw Error("Browser verification failed");
