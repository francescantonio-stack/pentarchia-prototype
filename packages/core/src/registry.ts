import type { Facciata } from "./types";
import { CARTE, EFFIGIE } from "./cards";

/** Catalogo delle facciate note al motore. Sostituibile (es. da design/cards.json). */
let catalogo: Record<string, Facciata> = Object.fromEntries([...CARTE, ...EFFIGIE].map((f) => [f.id, f]));

export function registraCarte(facciate: Facciata[], sostituisci = false): void {
  if (sostituisci) catalogo = {};
  for (const f of facciate) catalogo[f.id] = f;
}

export function facciataPerId(id: string): Facciata {
  const f = catalogo[id];
  if (!f) throw new Error(`Facciata sconosciuta: ${id}`);
  return f;
}

export function tutteLeFacciate(): Facciata[] {
  return Object.values(catalogo);
}
