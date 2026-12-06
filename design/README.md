# Pentarchia — design del prototipo giocabile

| File | Contenuto |
|---|---|
| `rules.md` | Regole complete e implementabili, più le «Note per l'implementazione» (macchina a stati, ordine dei controlli, ciclo di priorità, azioni, determinismo). |
| `cards.json` | 27 carte originali (2 domini + 25 carte) per due mazzi da 40 carte, 1 effigie, vocabolario di effetti e liste dei mazzi. |
| `economy.md` | Rarità, buste, offerta massima, cosa è in catena e cosa fuori, interfaccia degli adattatori, schema dei metadati, decisioni aperte. |
| `economy.json` | Gli stessi numeri in forma leggibile da macchina. |

Fazioni: **Fiamma** (aggressivo, mazzo `deck-brace-viva`) e **Marea** (controllo, mazzo `deck-alta-marea`).

## Formato di `cards.json`
Chiavi in inglese. I **valori** enumerati (`type`, `rarity`, `faction`/colori, `keywords`) coincidono con quelli di `packages/core/src/types.ts`.

| `cards.json` | `Facciata` in `types.ts` |
|---|---|
| `id`, `name` | `id`, `nome` |
| `faction`, `colors` | `colori` |
| `cost.generic`, `cost.colored` | `costo.generico`, `costo.colorato` |
| `type` | `tipo` |
| `basic`, `unique` | `fondamentale`, `unico` |
| `subtype` (stringa o `null`) | `sottotipi` (`[subtype]`) |
| `power`, `toughness` | `impulso`, `tempra` |
| `keywords` | `paroleChiave` |
| `text` | `testo` |
| `rarity` | `rarita` |
| `produces` | `produce` |
| `set_id`, `collector_number` | `setId`, `numeroCollezione` |
| `effects[]` | `formula` (trigger `on_resolve`) / `entrata` (trigger `on_enter`) |

### Vocabolario di effetti (in `vocabulary` dentro `cards.json`)
Ogni voce di `effects[]` ha `trigger`, `targets[]` (per ora al massimo uno) e `ops[]`.

| `op` (cards.json) | `Effetto.tipo` in `types.ts` |
|---|---|
| `deal_damage` (a `tN`/`opponent`/`defending_player`) | `danno` |
| `deal_damage` a `opponent_units` | `dannoUnitaAvversarie` |
| `draw` | `pesca` |
| `gain_life` / `lose_life` | `vitalita` / `perdiVitalita` |
| `destroy` | `annienta` |
| `bounce` | `rimbalza` |
| `buff` | `potenzia` |
| `add_marks` | `contrassegni` |
| `counter` | `annulla` |
| `engage` | `impegna` |
| `create_token` | `effigie` |

### Cosa chiede alle estensioni del motore (oltre a `types.ts`)
Queste carte usano elementi che `types.ts` oggi **non** ha; vanno aggiunti al core (le regole li definiscono già):
- trigger `on_attack` (Banditore del Falò, Cinerea);
- effetto continuo `static` (Faro Sommerso);
- `unless_pay` su `counter` (Ostacolo di Bruma);
- `buff` su `your_units` con durata `end_of_turn` (Assalto Concorde);
- `deal_damage` e `engage` verso gruppi o giocatori senza bersaglio scelto (`opponent`, `opponent_units`, `defending_player`) in abilità `on_enter`/`on_attack`;
- `create_token` con `token_id` che punta a `tokens[]`;
- bersaglio `filter.engaged` (Presa dell'Abisso).
Se si vuole restare al `types.ts` attuale, le carte da rimandare sono: Banditore del Falò, Cinerea, Faro Sommerso, Ostacolo di Bruma, Assalto Concorde (tutte `insolita`/`pregiata`/`ordinaria`, nessuna indispensabile per un mazzo giocabile).
