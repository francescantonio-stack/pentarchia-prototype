// Gioca partite complete nel browser cliccando l'interfaccia come farebbe un giocatore.
// Uso: URL=http://localhost:4173/ PARTITE=3 node play.mjs
import { chromium } from "playwright-core";

const URL = process.env.URL ?? "http://localhost:4173/";
const PARTITE = Number(process.env.PARTITE ?? 3);
const CHROME = process.env.CHROME ?? "/usr/bin/google-chrome";
const MAZZO = process.env.MAZZO; // indice del mazzo da scegliere (0/1), alterna se assente

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const errori = [];
page.on("console", (m) => { if (m.type() === "error") errori.push(`console: ${m.text()}`); });
page.on("pageerror", (e) => errori.push(`pageerror: ${e.message}`));
page.on("requestfailed", (r) => errori.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));

await page.goto(URL, { waitUntil: "networkidle" });
const titolo = await page.title();
console.log("Titolo:", titolo);
if ((await page.content()).includes("One chain")) errori.push("testo vietato 'One chain' presente");

const clic = async (loc) => { try { await loc.click({ timeout: 2500 }); return true; } catch { return false; } };
const risultati = [];
for (let n = 0; n < PARTITE; n++) {
  if (n === 0) {
    const mazzi = page.locator(".mazzo");
    await mazzi.nth(Number(MAZZO ?? 0) % 2).click();
    await clic(page.getByRole("button", { name: /^Gioca contro l'IA/ }));
  }
  const t0 = Date.now();
  let passi = 0, bloccato = 0, ultimoLog = 0;
  while (true) {
    passi++;
    if (await page.locator(".info-popover").count()) await page.keyboard.press("Escape");
    if (passi === 70 && n === 0) await page.screenshot({ path: "/tmp/pent_mid.png" });
    if (Date.now() - t0 > 240000) { errori.push(`partita ${n}: tempo scaduto`); break; }
    const st = await page.evaluate(() => {
      const s = window.__pentarchia?.stato();
      return s ? { fase: s.fase, log: s.log.length, vincitore: s.vincitore, turno: s.turno } : null;
    });
    if (st?.fase === "finita" && (await page.locator(".pannello.fine").count())) {
      risultati.push({ partita: n, vincitore: st.vincitore === 0 ? "giocatore" : st.vincitore === 1 ? "IA" : "pareggio", turno: st.turno, passi });
      console.log("Fine partita", n, risultati.at(-1));
      if (n < PARTITE - 1) await clic(page.getByRole("button", { name: /^Rivincita/ }));
      break;
    }
    if (st && st.log === ultimoLog) bloccato++; else bloccato = 0;
    ultimoLog = st?.log ?? 0;
    if (bloccato > 120) { errori.push(`partita ${n}: nessun progresso (turno ${st?.turno})`); break; }

    // 1. rilancio / scarto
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
    // 2. bersaglio richiesto
    if (await page.getByText(/Scegli un bersaglio/).count()) {
      const b = page.locator(".bersagliabile");
      if (await b.count()) await clic(b.last()); else await clic(page.getByRole("button", { name: "Annulla", exact: true }));
      continue;
    }
    // 3. assalti
    const tutte = page.getByRole("button", { name: "Tutte", exact: true });
    if (await tutte.count()) {
      if (Math.random() < 0.8) await clic(tutte);
      await clic(page.getByRole("button", { name: /Assalta con|Nessun assalto/ }));
      continue;
    }
    // 4. intercetti: a volte intercetta con la prima unita disponibile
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
    // 5. giocate dalla mano
    const giocabili = page.locator(".mano .carta.giocabile");
    if ((await giocabili.count()) && Math.random() < 0.85) {
      await clic(giocabili.first());
      await page.waitForTimeout(60);
      continue;
    }
    // 6. bottone principale
    const primario = page.locator(".messaggio .btn.primario");
    if (await primario.count()) { await clic(primario.first()); continue; }
    await page.waitForTimeout(150);
  }
}
await page.screenshot({ path: process.env.SCREEN ?? "/tmp/pentarchia-fine.png" });
// schermata a meta partita
console.log(JSON.stringify({ risultati, errori }, null, 1));
await browser.close();
process.exit(errori.length || risultati.length < PARTITE ? 1 : 0);
