import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const outDir = path.resolve("output");
await fs.mkdir(outDir, { recursive: true });

const urls = (process.env.TARGET_URLS || process.env.TARGET_URL || "https://www.insidr.ai/submit-tools/")
  .split(/\r?\n/)
  .map(value => value.trim())
  .filter(Boolean);

const safeSlug = value => value.replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/gi, "_").slice(0, 90);

let browser;
const results = [];

try {
  browser = await chromium.launch({ headless: true });
  for (const targetUrl of urls) {
    const result = {
      targetUrl,
      startedAt: new Date().toISOString(),
      status: null,
      finalUrl: null,
      title: null,
      pageText: "",
      forms: [],
      buttons: [],
      relevantLinks: [],
      captchaIndicators: [],
      errors: []
    };
    const context = await browser.newContext({
      locale: "en-US",
      timezoneId: "Asia/Kolkata",
      viewport: { width: 1440, height: 1000 }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    try {
      const response = await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
      result.status = response?.status() ?? null;
      await page.waitForTimeout(2200);
      result.finalUrl = page.url();
      result.title = await page.title();
      result.pageText = (await page.locator("body").innerText().catch(() => "")).slice(0, 18000);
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
          text: (el.innerText || el.value || "").trim().slice(0, 180),
          options: el.tagName === "SELECT" ? Array.from(el.options).map(o => ({text:o.text,value:o.value})).slice(0,40) : undefined
        }))
      }))));
      result.buttons = await page.locator("button, input[type=submit], input[type=button]").evaluateAll(elements =>
        elements.slice(0, 80).map(el => ({
          tag: el.tagName.toLowerCase(),
          type: el.getAttribute("type"),
          text: (el.innerText || el.value || "").trim().slice(0, 140),
          disabled: Boolean(el.disabled)
        }))
      );
      result.relevantLinks = await page.locator("a[href]").evaluateAll(elements =>
        elements.map(el => ({ text:(el.innerText||"").trim().slice(0,100), href:el.href }))
          .filter(el => /submit|add|launch|register|signup|sign-up|contact|tool|product/i.test(el.text + " " + el.href))
          .slice(0,100)
      );
      const body = result.pageText.toLowerCase();
      result.captchaIndicators = ["captcha","turnstile","recaptcha","hcaptcha","verify you are human","cloudflare challenge"]
        .filter(term => body.includes(term));
      await page.screenshot({ path:path.join(outDir,safeSlug(targetUrl)+".png"), fullPage:true, animations:"disabled" })
        .catch(error => result.errors.push("Screenshot: " + String(error)));
    } catch (error) {
      result.errors.push(String(error?.stack || error));
    } finally {
      await context.close();
    }
    await fs.writeFile(path.join(outDir,safeSlug(targetUrl)+".json"), JSON.stringify(result,null,2));
    results.push(result);
    console.log("HOLLRZ_BROWSER_RESULT_BEGIN");
    console.log(JSON.stringify(result,null,2));
    console.log("HOLLRZ_BROWSER_RESULT_END");
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
