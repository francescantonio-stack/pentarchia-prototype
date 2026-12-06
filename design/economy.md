# Pentarchia — Economia delle carte (prototipo, v1.0)

Proposta di design, **da equilibrare**: non sono dati di mercato né prezzi. Nessuna ipotesi su una catena specifica: ogni catena si aggancia con un adattatore (§6). Gli stessi numeri sono in `economy.json`.

## 1. Rarità

| Id (`rarity`) | Nome | Ruolo | In busta |
|---|---|---|---|
| `basic` | Fondamentale | Domini di base | 1 per busta (slot dedicato), anche vendibili a parte; offerta aperta |
| `ordinaria` | Ordinaria | Volume di gioco | 10 per busta |
| `insolita` | Insolita | Motori intermedi | 3 per busta |
| `pregiata` | Pregiata | Carta di punta | slot rara: 87,5 % |
| `eminente` | Eminente | Massima rarità | slot rara: 12,5 % |

Il documento di progetto indicava «10 + 3 + 1 su 15»: la quindicesima carta è lo **slot Fondamentale** (decisione di questo file).

## 2. Contenuto della busta (15 carte)

| Slot | Quantità | Estrazione |
|---|---|---|
| Ordinarie | 10 | uniforme tra le facciate ordinarie con offerta residua |
| Insolite | 3 | uniforme tra le insolite con offerta residua |
| Rara | 1 | 87,5 % Pregiata / 12,5 % Eminente, poi uniforme nella rarità |
| Fondamentale | 1 | uniforme tra i domini fondamentali dell'edizione |

Medie per busta: 10 ord., 3 ins., 0,875 preg., 0,125 emin., 1 fond.
**Duplicati nella stessa busta:** ammessi nel prototipo (il pool è di 27 facciate). Per un set grande si può imporre «nessun duplicato per rarità» senza cambiare il resto.
**Finitura:** ogni carta non fondamentale ha l'8 % di probabilità di essere `lucida`. È un attributo dell'esemplare, neutro per le regole.

## 3. Offerta massima ed edizioni

- **Edizione di prototipo `proto-alpha`**: solo testnet, massimo **10 000 buste**.
- **Fondamentali:** offerta aperta, senza tetto, prezzo minimo.
- **Tetto per facciata** (non fondamentali): `ceil(buste_max × tasso_slot_rarità / facciate_nella_rarità × 1,2)`. Il 1,2 è il margine contro la varianza dell'estrazione.

| Rarità | Facciate | Attese per facciata | Tetto per facciata |
|---|---|---|---|
| Ordinaria | 13 | 7 692 | 9 231 |
| Insolita | 8 | 3 750 | 4 500 |
| Pregiata | 2 | 4 375 | 5 250 |
| Eminente | 2 | 625 | 750 |

- Se una facciata raggiunge il tetto, l'estrazione la esclude e **ripete** nella stessa rarità. Con la formula sopra l'intera rarità non si esaurisce prima del tetto di buste (probabilità trascurabile); se succedesse, la vendita si chiude.
- **Mazzi pre-costruiti** (`deck-brace-viva`, `deck-alta-marea`) si possono coniare direttamente dalle liste in `cards.json`; non consumano il tetto di buste ma consumano il tetto per facciata (decisione aperta, §8).
- Una nuova edizione = nuovo `set_id`, nuove facciate, tetti propri. Una facciata non riapre mai dopo il tetto.

## 4. Royalty e commissioni

- Obiettivo di royalty di creatore: **5 %** sul secondario (`creator_bps_target = 500`), dichiarata nei metadati e **applicata dove la catena o il marketplace lo permettono** (esecuzione migliore possibile, non garantita). Le commissioni del marketplace si sommano e vanno mostrate all'ordine.
- Nessuna commissione sulle partite: le partite sono fuori catena.

## 5. Cosa sta in catena e cosa fuori

| In catena (tramite adattatore) | Fuori catena |
|---|---|
| Proprietà degli esemplari (chi possiede quale carta) | Motore di regole ed esecuzione delle partite |
| Eventi di conio delle buste (`pack_id`, riferimento al seme, id delle facciate) | Costruzione e legalità del mazzo |
| Iscrizione ai tornei e cassa dei premi | Matchmaking, avversari IA |
| Ancoraggio (hash) dei log firmati delle partite dei tornei | Log completi firmati, repliche |
| Parametri di royalty | Dati e illustrazioni delle facciate (IPFS/Arweave, §7) |

Il motore non importa nulla di blockchain. Un mazzo si «attesta» così: l'adattatore verifica che l'account possieda gli esemplari e restituisce al motore solo `defId` (id di facciata) più un id opaco di esemplare.

## 6. Interfaccia degli adattatori (indipendente dalla catena)

Ogni catena (Solana, NEAR, EVM, quelle future) implementa lo stesso contratto. Contratti, test e client dipendono solo da questa interfaccia.

```ts
interface ChainAdapter {
  readonly chainId: string;                          // CAIP-2, es. "solana:...", "near:mainnet", "eip155:1"
  ownerOf(instance: InstanceRef): Promise<AccountId>;
  listCards(owner: AccountId): Promise<InstanceRef[]>;
  mint(to: AccountId, items: MintItem[], packId: string): Promise<TxRef>;
  transfer(from: AccountId, to: AccountId, instance: InstanceRef): Promise<TxRef>;
  attestDeck(owner: AccountId, instances: InstanceRef[]): Promise<DeckAttestation>;
  randomness: PackRandomnessProvider;                // §6.1
  tournament?: TournamentAdapter;                    // iscrizione, cassa, erogazione
  anchorMatchLog?(hash: string, matchId: string): Promise<TxRef>;
}
type AccountId = string;   // CAIP-10: "<chain>:<account>"
type InstanceRef = string; // CAIP-19 style: "<chain>/<contract-or-collection>:<token-id>"
```
Esiste anche un adattatore **locale/finto** (nessuna catena): stesse funzioni, stato in memoria o in un file; è quello usato dal prototipo e dai test. Il gioco si può giocare anche senza catena.

### 6.1 Casualità delle buste
`PackRandomnessProvider` ha due modalità; l'adattatore dichiara quale offre:

1. **VRF/servizio verificabile:** la catena fornisce un valore casuale verificabile (es. servizio nativo o oracolo). Il seme è quel valore.
2. **Impegno e rivelazione (commit-reveal):** giocatore e operatore impegnano ciascuno un hash di un segreto *prima* dell'acquisto; poi rivelano. `seme = SHA-256("pentarchia/seed/v1" || segreto_giocatore || segreto_operatore || pack_id)`. Se l'operatore non rivela entro il tempo limite, il giocatore recupera il pagamento.

Non si usa mai il solo seme di blocco come unica fonte.

**Funzione di estrazione (pura):** `derivePack(seed, pack_id, stato_offerta) → 15 face_id`. Flusso di numeri: `flusso_i = SHA-256(seme || "pentarchia/pack/v1" || pack_id || u32be(i))`, con scelta uniforme per campionamento a rifiuto su parole da 64 bit. Ordine degli slot: ordinarie, insolite, rara, fondamentale. Chiunque, con seme e stato di offerta, ricalcola la busta.

## 7. Schema dei metadati (puntatori)

- **Facciata** (identità di regole e arte): oggetto di `cards.json` (`cards[]`), file `design/cards.json`, schema TypeScript `Facciata` in `packages/core/src/types.ts`. Pubblicata come JSON **immutabile** su IPFS o Arweave: `ipfs://<CID>/<face_id>.json`.
- **Impronta della facciata:** `face_hash = SHA-256(JCS(facciata))` (JSON canonico, RFC 8785). Contenuta nei metadati dell'esemplare per verificare che la facciata non sia cambiata.
- **Esemplare** (campi propri): `instance_id`, `face_id`, `face_hash`, `set_id`/`edition`, `serial` (n-esimo esemplare della facciata), `finish` (`standard`|`lucida`), `pack_id`.
- **Mappatura sugli standard di catena (decisa dall'adattatore):**

| Campo Pentarchia | NEAR (NEP-177) | Solana (Metaplex) | EVM (ERC-721/1155 JSON) |
|---|---|---|---|
| `face_id`, `name` | `title` | `name` | `name` |
| descrizione | `description` | `description` | `description` |
| `media_uri` | `media` | `image` | `image` |
| URI facciata | `reference` | `uri` (off-chain JSON) | `tokenURI` / `uri` |
| `face_hash` | `reference_hash` | attributo | attributo / `properties` |
| `rarity`, `faction`, `serial`, `finish` | `extra` | `attributes[]` | `attributes[]` |
| royalty 5 % | NEP-199 | creators/royalty plugin | ERC-2981 |

- Collezioni: una per `set_id`. Formato esemplare (un NFT per esemplare oppure semi-fungibile per facciata) lo sceglie l'adattatore: il motore vede solo `face_id` + id opaco.
- Il vincolo «una copia non gioca due tavoli» sta nel server di partita, non nel contratto.

## 8. Decisioni aperte

1. Prezzo delle buste e dei mazzi pre-costruiti (e valuta).
2. Se i mazzi pre-costruiti consumano il tetto per facciata.
3. Divieto di duplicati nella stessa busta per i set grandi.
4. Se i fondamentali si coniano solo in busta o anche a prezzo fisso.
5. Percorsi di ottenimento senza spesa (premi, missioni) e relativo tetto.
6. Royalty effettiva (5 % è una proposta) e chi la riceve.
7. Formato esemplare (NFT singolo o semi-fungibile) per ogni catena.
