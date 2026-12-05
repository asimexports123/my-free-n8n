import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const outDir = path.resolve("browser_runner/output");
await fs.mkdir(outDir, { recursive: true });

const targetUrl = process.env.TARGET_URL || "https://thehackstack.com/add-product";
const result = {
  targetUrl,
  startedAt: new Date().toISOString(),
  status: null,
  finalUrl: null,
  title: null,
  pageText: "",
  forms: [],
  buttons: [],
  links: [],
  errors: []
};

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    locale: "en-US",
    timezoneId: "Asia/Kolkata",
    viewport: { width: 1440, height: 1000 }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);

  try {
    const response = await page.goto(targetUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    result.status = response?.status() ?? null;
    await page.waitForTimeout(2500);
    result.finalUrl = page.url();
    result.title = await page.title();
    result.pageText = (await page.locator("body").innerText().catch(() => "")).slice(0, 16000);

    result.forms = await page.locator("form").evaluateAll(forms => forms.map((form, index) => ({
      index,
      action: form.getAttribute("action"),
      method: (form.getAttribute("method") || "GET").toUpperCase(),
      fields: Array.from(form.querySelectorAll("input, textarea, select, button")).map(el => ({
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute("type"),
        name: el.getAttribute("name"),
        id: el.id || null,
        placeholder: el.getAttribute("placeholder"),
        required: Boolean(el.required),
        ariaLabel: el.getAttribute("aria-label"),
        text: (el.innerText || el.value || "").trim().slice(0, 160)
      }))
    })));

    result.buttons = await page.locator("button, input[type=submit], input[type=button]").evaluateAll(elements =>
      elements.slice(0, 80).map(el => ({
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute("type"),
        text: (el.innerText || el.value || "").trim().slice(0, 120),
        disabled: Boolean(el.disabled)
      }))
    );

    result.links = await page.locator("a[href]").evaluateAll(elements =>
      elements.slice(0, 100).map(el => ({
        text: (el.innerText || "").trim().slice(0, 120),
        href: el.href
      }))
    );
  } catch (error) {
    result.errors.push(String(error?.stack || error));
  }

  const safeName = targetUrl.replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/gi, "_").slice(0, 80);
  await page.screenshot({
    path: path.join(outDir, safeName + ".png"),
    fullPage: true,
    animations: "disabled"
  }).catch(error => result.errors.push("Screenshot: " + String(error)));

  await fs.writeFile(path.join(outDir, safeName + ".json"), JSON.stringify(result, null, 2));
  console.log("HOLLRZ_BROWSER_RESULT_BEGIN");
  console.log(JSON.stringify(result, null, 2));
  console.log("HOLLRZ_BROWSER_RESULT_END");
} catch (error) {
  result.errors.push(String(error?.stack || error));
  await fs.writeFile(path.join(outDir, "runner-error.json"), JSON.stringify(result, null, 2));
  console.error(error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
