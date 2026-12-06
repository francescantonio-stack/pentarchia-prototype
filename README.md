# Pentarchia · prototipo giocabile

Gioco di carte collezionabili originale, con meccaniche da TCG classico riscritte con parole, nomi e carte nostre.
Questo repository contiene il **motore di regole**, il **client web** (partita contro l'IA) e lo scheletro degli
**adattatori di catena**. Il gioco è **indipendente da qualsiasi blockchain**: funziona interamente offline;
NEAR, Solana, EVM o catene future si collegano come moduli separati, senza toccare il motore.

## Struttura
| Cartella | Contenuto |
|---|---|
| `design/` | Fonte di verità: `rules.md`, `cards.json` (27 carte + 1 effigie, 2 mazzi da 40), economia |
| `packages/core` | Motore TypeScript puro e deterministico (turni, coda di risoluzione, scontro, controlli automatici), IA, test |
| `apps/web` | Client Vite + React (interfaccia in italiano) |
| `adapters` | Interfacce `CollectionProvider` / `RandomnessSource` e adattatore offline |
| `e2e` | Script che gioca partite complete nel browser cliccando l'interfaccia |

## Comandi
```bash
npm install
npm test                         # test del motore (unitari + 200 partite simulate) e degli adattatori
npm run sim -- 50                # simulazioni IA vs IA e casuale vs IA, tutte le combinazioni di mazzi
npm run dev                      # client in locale
npm run build                    # build statica in apps/web/dist
cd e2e && npm install && URL=http://localhost:4173/ PARTITE=3 node play.mjs   # partite end-to-end nel browser
```

## Semplificazioni del prototipo
- Pagamento dell'essenza automatico (il motore accetta anche un `pagamento` esplicito).
- Le abilità innescate senza bersaglio scelto (nessuna carta del set ne ha con bersaglio): se servisse, il motore sceglie il primo bersaglio legale.
- `Ostacolo di Bruma` («salvo paghi 2»): il controllore paga automaticamente se ha 2 domini liberi.
- Ordine dei danni fra più intercettori: quello della dichiarazione.
- Passaggi automatici nell'interfaccia quando non hai giocate possibili (disattivabili con «Fermati sempre»).
- Un solo avversario IA euristico; nessuna partita in rete.

Pentarchia è un progetto originale e non è affiliato ad alcun altro gioco di carte.
