// Controlla il layout a misure da telefono e da desktop, e gioca partite complete in verticale.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const URL = process.env.URL ?? "http://127.0.0.1:4173/";
const CHROME = process.env.CHROME ?? "/usr/bin/google-chrome";
const OUT = process.env.SHOTS ?? join(dirname(fileURLToPath(import.meta.url)), "screenshots");
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "360x800", width: 360, height: 800 },
  { name: "390x844", width: 390, height: 844 },
  { name: "412x915", width: 412, height: 915 },
  { name: "1280x800", width: 1280, height: 800 },
];

const clic = async (loc, ms = 2500) => {
  try {
    await loc.click({ timeout: ms });
    return true;
  } catch {
    return false;
  }
};

function attachErrors(page, bucket) {
  page.on("console", (m) => {
    if (m.type() === "error") bucket.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => bucket.push(`pageerror: ${e.message}`));
  page.on("requestfailed", (r) => {
    const t = r.failure()?.errorText ?? "";
    if (t.includes("ERR_ABORTED")) return;
    bucket.push(`requestfailed: ${r.url()} ${t}`);
  });
}

async function overflow(page) {
  return page.evaluate(() => {
    const w = window.innerWidth;
    const doc = document.documentElement.scrollWidth;
    const body = document.body.scrollWidth;
    const worst = Math.max(doc, body);
    const offenders = [...document.querySelectorAll("body *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.right > w + 1.5;
      })
      .slice(0, 8)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return `${el.tagName.toLowerCase()}.${el.className.toString().split(" ").slice(0, 3).join(".")} right=${Math.round(r.right)} w=${w}`;
      });
    return { inner: w, scroll: worst, ok: worst <= w + 1, offenders };
  });
}

async function visita(page, nome, file) {
  const o = await overflow(page);
  await page.screenshot({ path: join(OUT, file), fullPage: true });
  return { pagina: nome, ...o, file };
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const errori = [];
const report = [];

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const locErr = [];
  attachErrors(page, locErr);
  await page.goto(URL, { waitUntil: "networkidle" });
  if ((await page.content()).includes("One chain")) locErr.push("testo vietato 'One chain'");

  report.push({ viewport: vp.name, ...(await visita(page, "home", `${vp.name}-home.png`)) });

  await clic(page.getByRole("button", { name: "Apri il menu", exact: true }).or(page.getByRole("button", { name: "Collezione", exact: true })));
  await clic(page.getByRole("button", { name: "Collezione", exact: true }));
  await page.waitForTimeout(200);
  report.push({ viewport: vp.name, ...(await visita(page, "collezione", `${vp.name}-collezione.png`)) });

  await clic(page.getByRole("button", { name: "Apri il menu", exact: true }).or(page.getByRole("button", { name: "Regole", exact: true })));
  await clic(page.getByRole("button", { name: "Regole", exact: true }));
  await page.waitForTimeout(200);
  report.push({ viewport: vp.name, ...(await visita(page, "regole", `${vp.name}-regole.png`)) });

  await clic(page.getByRole("button", { name: "Apri il menu", exact: true }).or(page.getByRole("button", { name: "Gioca" })));
  await clic(page.getByRole("button", { name: "Gioca", exact: true }));
  await page.waitForTimeout(200);
  report.push({ viewport: vp.name, ...(await visita(page, "menu", `${vp.name}-menu.png`)) });

  // apri una partita e fotografa rilancio + tavolo
  await clic(page.getByRole("button", { name: /^Gioca contro l'IA/ }));
  await page.locator(".overlay .pannello, .mano-grande, .pannello h2").first().waitFor({ timeout: 8000 });
  report.push({ viewport: vp.name, ...(await visita(page, "rilancio", `${vp.name}-rilancio.png`)) });
  await clic(page.getByRole("button", { name: /^Tieni/ }));
  await page.waitForTimeout(800);
  report.push({ viewport: vp.name, ...(await visita(page, "partita", `${vp.name}-partita.png`)) });

  for (const e of locErr) errori.push(`${vp.name}: ${e}`);
  await page.close();
}

// due partite complete a 390x844 (iPhone 14-like)
const risultati = [];
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  attachErrors(page, errori);
  await page.goto(URL, { waitUntil: "networkidle" });
  const PARTITE = Number(process.env.PARTITE ?? 2);
  for (let n = 0; n < PARTITE; n++) {
    if (n === 0) {
      await clic(page.locator(".mazzo").nth(0));
      await clic(page.getByRole("button", { name: /^Gioca contro l'IA/ }));
    }
    const t0 = Date.now();
    let passi = 0, bloccato = 0, ultimoLog = 0;
    while (true) {
      passi++;
      if (await page.locator(".info-popover").count()) await page.keyboard.press("Escape");
      if (Date.now() - t0 > 240000) {
        errori.push(`partita ${n}: tempo scaduto`);
        await page.screenshot({ path: join(OUT, `stuck-${n}.png`) });
        break;
      }
      const st = await page.evaluate(() => {
        const s = window.__pentarchia?.stato();
        return s ? { fase: s.fase, log: s.log.length, vincitore: s.vincitore, turno: s.turno } : null;
      });
      if (st?.fase === "finita" && (await page.locator(".pannello.fine").count())) {
        risultati.push({ partita: n, vincitore: st.vincitore === 0 ? "giocatore" : st.vincitore === 1 ? "IA" : "pareggio", turno: st.turno, passi });
        console.log("Fine partita", n, risultati.at(-1));
        await page.screenshot({ path: join(OUT, `fine-${n}.png`) });
        if (n < PARTITE - 1) await clic(page.getByRole("button", { name: /^Rivincita/ }));
        break;
      }
      if (st && st.log === ultimoLog) bloccato++;
      else bloccato = 0;
      ultimoLog = st?.log ?? 0;
      if (bloccato > 160) {
        errori.push(`partita ${n}: nessun progresso (turno ${st?.turno})`);
        await page.screenshot({ path: join(OUT, `stuck-${n}.png`) });
        break;
      }
      const tieni = page.getByRole("button", { name: /^Tieni/ });
      if (await tieni.count()) {
        if (await tieni.isDisabled()) await clic(page.locator(".overlay .mano-grande .carta:not(.selezionata)").first());
        else await clic(tieni);
        continue;
      }
      const scarta = page.getByRole("button", { name: /^Scarta/ });
      if (await scarta.count()) {
        if (await scarta.isDisabled()) await clic(page.locator(".overlay .mano-grande .carta:not(.selezionata)").first());
        else await clic(scarta);
        continue;
      }
      if (await page.getByText(/Scegli un bersaglio/).count()) {
        const b = page.locator(".bersagliabile");
        if (await b.count()) await clic(b.last());
        else await clic(page.getByRole("button", { name: "Annulla", exact: true }));
        continue;
      }
      const tutte = page.getByRole("button", { name: "Tutte", exact: true });
      if (await tutte.count()) {
        if (Math.random() < 0.8) await clic(tutte);
        await clic(page.getByRole("button", { name: /Assalta con|Nessun assalto/ }));
        continue;
      }
      const confInt = page.getByRole("button", { name: /^(Conferma .+ intercetti|Nessun intercetto)/ });
      if (await confInt.count()) {
        const mie = page.locator(".campo-0 .riga-unita .carta.selezionabile");
        if ((await mie.count()) && Math.random() < 0.6) {
          await clic(mie.first());
          const att = page.locator(".campo-1 .carta.bersagliabile");
          if (await att.count()) await clic(att.first());
        }
        await clic(page.getByRole("button", { name: /^(Conferma .+ intercetti|Nessun intercetto)/ }));
        continue;
      }
      const giocabili = page.locator(".mano .carta.giocabile");
      if ((await giocabili.count()) && Math.random() < 0.85) {
        await clic(giocabili.first());
        await page.waitForTimeout(60);
        continue;
      }
      const primario = page.locator(".messaggio .btn.primario");
      if (await primario.count()) {
        await clic(primario.first());
        continue;
      }
      await page.waitForTimeout(150);
    }
  }
  await page.close();
}

await browser.close();

const overflowFail = report.filter((r) => !r.ok);
console.log(JSON.stringify({ overflowFail, report: report.map((r) => ({ viewport: r.viewport, pagina: r.pagina, inner: r.inner, scroll: r.scroll, ok: r.ok, offenders: r.offenders })), risultati, errori }, null, 2));
if (overflowFail.length || errori.length || risultati.length < 2) process.exit(1);
