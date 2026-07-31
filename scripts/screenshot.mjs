import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3001";
const OUT_DIR = path.resolve(process.cwd(), ".playwright-screenshots");

const pages = [
  { name: "01-home", path: "/" },
  { name: "02-juegos", path: "/juegos" },
  { name: "03-juego-detalle", path: "/juegos/bloque-buster" },
  { name: "04-salon", path: "/salon" },
];

const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

async function run() {
  await mkdir(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({ channel: "chrome" });

  for (const [viewportName, viewport] of Object.entries(viewports)) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();

    for (const { name, path: routePath } of pages) {
      const url = `${BASE_URL}${routePath}`;
      console.log(`Capturing ${url} (${viewportName})`);
      await page.goto(url, { waitUntil: "load", timeout: 90000 });
      await page.waitForTimeout(500);
      await page.screenshot({
        path: path.join(OUT_DIR, `${name}-${viewportName}.png`),
        fullPage: true,
      });
    }

    await context.close();
  }

  await browser.close();
  console.log(`Screenshots saved to ${OUT_DIR}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
