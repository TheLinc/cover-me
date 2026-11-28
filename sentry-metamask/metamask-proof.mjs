import { chromium } from "playwright";

const [label, port, expectMetaMask] = process.argv.slice(2);
const base = `http://localhost:${port}`;

const rejectFrom = (name, message, causeMessage) => `{
  const cause = new Error(${JSON.stringify(causeMessage)});
  const err = new Error(${JSON.stringify(message)}, { cause });
  err.name = ${JSON.stringify(name)};
  Promise.reject(err);
}
`;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
const sent = [];

await page.route((url) => url.pathname === "/monitoring", async (route) => {
  const body = route.request().postData() ?? "";
  for (const line of body.split("\n")) {
    try {
      const item = JSON.parse(line);
      for (const ex of item.exception?.values ?? []) sent.push(`${ex.type}: ${ex.value}`);
    } catch {}
  }
  await route.fulfill({ status: 200, body: "{}" });
});
await page.route(`${base}/scripts/inpage.js`, (route) =>
  route.fulfill({ contentType: "text/javascript", body: rejectFrom("i", "Failed to connect to MetaMask", "MetaMask extension not found") }),
);
await page.route(`${base}/proof-control.js`, (route) =>
  route.fulfill({ contentType: "text/javascript", body: rejectFrom("Error", "Proof control error", "control cause") }),
);

await page.goto(base, { waitUntil: "networkidle", timeout: 180_000 });
await page.waitForFunction(() => window.__SENTRY__ !== undefined, null, { timeout: 30_000 });
await page.addScriptTag({ url: "/scripts/inpage.js" });
await page.addScriptTag({ url: "/proof-control.js" });
await page.waitForTimeout(5000);
await browser.close();

console.log(`[${label}] ${base}  exceptions sent to Sentry:`);
for (const s of sent) console.log(`  ${s}`);

const metaMaskSent = sent.some((s) => s.includes("MetaMask"));
const controlSent = sent.some((s) => s.includes("Proof control error"));
if (!controlSent) throw new Error("control error never reached Sentry, so the run proves nothing");
if (metaMaskSent !== (expectMetaMask === "sent")) {
  throw new Error(`expected MetaMask error to be ${expectMetaMask}, it was ${metaMaskSent ? "sent" : "dropped"}`);
}
console.log(`  => MetaMask error ${metaMaskSent ? "SENT" : "DROPPED"}, control error sent`);
