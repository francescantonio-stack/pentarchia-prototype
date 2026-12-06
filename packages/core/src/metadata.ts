import type { Facciata } from "./types";

/**
 * Metadati portabili di una facciata, indipendenti dalla catena.
 * Compatibili con lo schema "name/description/image/attributes" usato da ERC-721/1155,
 * Metaplex e dal campo `extra`/`reference` di NEP-177. Il blocco `pentarchia` contiene
 * i dati di regole completi, cosi qualsiasi motore puo ricostruire la carta.
 */
export interface MetadatiCarta {
  name: string;
  description: string;
  image: string;
  external_url?: string;
  attributes: { trait_type: string; value: string | number }[];
  pentarchia: { schema: "pentarchia.facciata/1"; facciata: Facciata };
}

export function metadatiFacciata(f: Facciata, baseImmagini = "ipfs://<CID>/"): MetadatiCarta {
  const attr: MetadatiCarta["attributes"] = [
    { trait_type: "Tipo", value: f.tipo },
    { trait_type: "Colori", value: f.colori.join("/") || "inerte" },
    { trait_type: "Rarita", value: f.rarita },
    { trait_type: "Set", value: f.setId },
    { trait_type: "Numero", value: f.numeroCollezione },
  ];
  if (f.impulso !== undefined) attr.push({ trait_type: "Impulso", value: f.impulso });
  if (f.tempra !== undefined) attr.push({ trait_type: "Tempra", value: f.tempra });
  for (const k of f.paroleChiave) attr.push({ trait_type: "Parola chiave", value: k });
  return {
    name: f.nome,
    description: [f.testo, f.citazione].filter(Boolean).join(" — "),
    image: `${baseImmagini}${f.setId}-${f.numeroCollezione}.png`,
    attributes: attr,
    pentarchia: { schema: "pentarchia.facciata/1", facciata: f },
  };
}

/** JSON canonico (chiavi ordinate) per calcolare un hash stabile dei metadati su qualsiasi piattaforma. */
export function jsonCanonico(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(jsonCanonico).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${jsonCanonico(o[k])}`)
    .join(",")}}`;
}
