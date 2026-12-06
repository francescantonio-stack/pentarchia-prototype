# Pentarchia — Regole del prototipo giocabile (v1.0, definitive)

Testo originale, scritto per essere implementato dal motore (`packages/core`). Le meccaniche seguono il formato di riferimento descritto nel documento di progetto; parole, termini e frasi sono nostri. I termini di gioco sono quelli del documento di progetto e del file `packages/core/src/types.ts`. Le deviazioni dal formato completo sono sempre marcate **«semplificazione prototipo»**.

Il prototipo è per **due giocatori**, partita singola, mazzi da **40 carte**.

---

## 1. Glossario essenziale

| Termine | Significato |
|---|---|
| Essenza | Risorsa che paga i costi. Cinque colori: `alba`, `marea`, `velo`, `fiamma`, `selva`; più l'essenza `inerte` (solo per la parte generica di un costo). Il prototipo usa solo `fiamma` e `marea`. |
| Dominio | Carta-risorsa permanente. Impegnandola produce essenza. Non è una formula e non usa la coda. |
| Impegnare / liberare | Girare una presenza per usarla (stato `impegnata`) / riportarla pronta. |
| Presenza | Carta o effigie in campo. |
| Unità | Presenza con impulso (forza) e tempra (tenuta). Assale e intercetta. |
| Formula | Carta (o abilità) in corso di proferimento, sulla coda. |
| Proferire | Giocare una carta non-dominio pagandone il costo. |
| Effigie | Oggetto creato da un effetto; non è una carta. |
| Coda | Coda di risoluzione, LIFO. |
| Diritto di azione | Permesso di proferire, attivare o passare. |
| Controlli automatici | Verifiche del motore dopo ogni evento (§11). |
| Archivio | Zona pubblica di carte usate/annientate. |
| Oltremondo | Zona pubblica di allontanamento. |

---

## 2. Allestimento della partita

1. **Mazzo legale (prototipo).** Esattamente **40 carte**. Al massimo **4 copie** dello stesso nome, esclusi i domini fondamentali (`basic: true`). Una carta `unique` ha di fatto 1 copia. Nessuna panca *(semplificazione prototipo: niente panca, niente incontro al meglio di tre)*.
2. **Vitalità iniziale: 20** per giocatore.
3. **Chi inizia.** Si estrae in modo deterministico dal seme di partita (§15.5). Chi inizia **salta la pesca del suo primo turno** (solo quella).
4. **Riserva.** Ogni mazzo viene rimescolato (§15.5) e diventa la riserva coperta.
5. **Mano iniziale.** Ogni giocatore pesca **7 carte**.
6. **Rilancio iniziale** (§12), poi comincia il turno 1.
7. **Limite di mano:** 7 carte (verificato nella pulizia).
8. **Turno massimo** *(semplificazione prototipo)*: dopo il turno 60 (30 per giocatore) la partita finisce in **pareggio**. Serve a evitare partite infinite contro l'IA.

---

## 3. Risorse: domini ed essenza

- Ogni turno, nella **propria fase principale**, con la **coda vuota** e avendo il diritto di azione, un giocatore può mettere in campo **un solo dominio** dalla mano (azione speciale `giocaDominio`). Non usa la coda, non può essere interrotto. Il contatore si azzera all'inizio di ogni turno del giocatore.
- Un dominio è una presenza. Ha l'abilità di essenza: «**Impegna**: produci 1 essenza del suo colore» (`produces`). Un dominio può essere impegnato anche nel turno in cui entra (non soffre di stordimento d'ingresso, §9.1).
- Un'**abilità di essenza** non usa la coda: si esegue subito e non può essere interrotta.
- **Pozza di essenza.** L'essenza prodotta resta in una pozza del giocatore finché non viene spesa; la pozza si svuota alla fine di ogni passo e fase.
  - *Semplificazione prototipo:* l'essenza è prodotta **solo durante il pagamento di un costo**. L'azione che proferisce/attiva indica quali domini impegnare (`pagamento`); il motore verifica che l'essenza prodotta copra il costo e spende tutto. L'essenza in eccesso va persa. Fuori dal pagamento la pozza è sempre vuota. Non esiste essenza «fluttuante» tra azioni.
- **Pagamento del costo.** Un costo ha una parte **generica** (`generic`, pagabile con qualsiasi essenza, anche inerte) e una parte **colorata** (`colored`, un'essenza di quel colore per ogni unità richiesta). Costo totale = generico + somma dei colorati (`essence_value`). Nel prototipo nessun effetto modifica i costi, nessun costo è `X`, ibrido o alternativo.
- L'essenza `inerte` esiste nel modello ma nessuna carta del prototipo la produce.

---

## 4. Tipi di carta e sopratipi

| Tipo (`type`) | Come si gioca | Note |
|---|---|---|
| `dominio` | Azione speciale, uno per turno (§3) | Produce essenza. Non è una formula. |
| `unita` | Si proferisce, solo in propria fase principale a coda vuota (salvo `prontezza`) | Ha `power` e `toughness`. Resta in campo. |
| `reliquia` | Come l'unità | Presenza inanimata. *Tipo previsto, nessuna carta nel prototipo.* |
| `suggello` | Come l'unità | Effetto duraturo. Nessun suggello locale *(semplificazione prototipo)*. |
| `rituale` | Si proferisce solo in propria fase principale a coda vuota | Alla risoluzione va nell'archivio. |
| `reazione` | Si proferisce ogni volta che si ha il diritto di azione | Alla risoluzione va nell'archivio. |

*Semplificazione prototipo:* `emissario` e `fronte` (previsti nel documento di progetto) sono **fuori ambito**; le unità assalgono solo i giocatori.

**Sopratipi.**
- **Fondamentale** (`basic`): i domini di base. Esclusi dal limite delle 4 copie.
- **Unico** (`unique`): se un giocatore controlla due presenze Uniche con lo stesso nome, ne sceglie una e l'altra va nell'archivio (§11).

**Effigie.** Un'effigie ha le caratteristiche scritte dall'effetto che la crea (qui `tokens` in `cards.json`). Entra in campo sotto il controllo di chi l'ha creata, come una unità appena entrata (soffre di stordimento d'ingresso).

**Caratteristiche.** `impulso`/`tempra` (`power`/`toughness`) correnti = valori base + effetti continui (`static`) + effetti temporanei (`end_of_turn`) + contrassegni. Tutti i modificatori sono **additivi**, quindi l'ordine di applicazione è irrilevante *(semplificazione prototipo: niente strati, nessun effetto che imposti o rimuova valori o abilità)*.

---

## 5. Zone

| Zona | Visibilità | Note |
|---|---|---|
| `riserva` (library) | Coperta, ordine nascosto | Si pesca dalla cima. |
| `mano` | Privata del proprietario | |
| `campo` | Pubblica | Domini, unità, reliquie, suggelli, effigie. |
| `coda` | Pubblica | LIFO. |
| `archivio` | Pubblica | |
| `oltremondo` | Pubblica | Nessuna carta del prototipo vi manda carte, la zona esiste per il motore. |
| zona riservata | — | Vuota nel prototipo. |

- Una carta che cambia zona diventa **un nuovo oggetto**: perde danni, effetti temporanei, stato impegnato e ogni legame con l'oggetto precedente.
- Un'effigie che lascia il campo **cessa di esistere** (non va nell'archivio, non innesca abilità «va nell'archivio»).
- Quando due o più carte vanno nella stessa zona simultaneamente, il proprietario sceglie l'ordine *(semplificazione prototipo: ordine per `uid` crescente, salvo la riserva; il rilancio sceglie l'ordine)*.

---

## 6. Struttura del turno

Il turno ha 5 fasi e 13 passi. Ogni passo ha un nome-chiave (usato dal motore, uguale a `Passo` in `types.ts`).

| Fase | Passo (`passo`) | Cosa succede | Diritto di azione |
|---|---|---|---|
| **Inizio** | `liberazione` | (a) il giocatore attivo libera tutte le sue presenze; (b) il contatore domini giocati va a 0. Il danno segnato **non** si toglie qui. | No |
| | `mantenimento` | Si innescano le abilità `at_upkeep`. | Sì |
| | `pesca` | Il giocatore attivo pesca 1 carta (saltata dal primo giocatore al turno 1). Poi le abilità innescate. | Sì |
| **Principale (prima)** | `principale1` | Azioni: dominio, rituali, unità, ecc. | Sì |
| **Scontro** | `inizioScontro` | Si innescano gli eventi «all'inizio dello scontro». | Sì |
| | `assalti` | Dichiarazione degli assalitori (§8.2). Se nessuno assale, tutti i passi successivi dello scontro vengono saltati e si va a `fineScontro`. | Sì (dopo la dichiarazione) |
| | `intercetti` | Dichiarazione degli intercettori (§8.3). | Sì (dopo la dichiarazione) |
| | `dannoAnticipato` | Presente **solo** se un assalitore o un intercettore ha colpo anticipato o doppio colpo. | Sì |
| | `danni` | Danno ordinario. | Sì |
| | `fineScontro` | Termina lo scontro; assalitori/intercettori cessano di esserlo. | Sì |
| **Principale (seconda)** | `principale2` | Come `principale1`. | Sì |
| **Chiusura** | `fine` | Si innescano `at_end_step`. | Sì |
| | `pulizia` | (1) Il giocatore attivo scarta fino a 7 carte; (2) **contemporaneamente** si toglie tutto il danno segnato e finiscono gli effetti `end_of_turn`. Di norma nessun diritto di azione. | Solo se qualcosa si innesca o i controlli cambiano lo stato: dopo la risoluzione si ripete `pulizia` (senza altro scarto se non necessario). |

Dopo `pulizia` comincia il turno dell'avversario (`attivo` si inverte, `turno` aumenta di 1).

---

## 7. Proferire formule, abilità e costi

### 7.1 Quando si può proferire
- **Reazione** o **qualsiasi carta con `prontezza`:** ogni volta che si ha il diritto di azione.
- **Rituale, unità, reliquia, suggello (senza `prontezza`):** solo nella propria fase principale (`principale1` o `principale2`), con la **coda vuota** e avendo il diritto di azione.
- **Dominio:** non si proferisce, si mette in campo (§3).

### 7.2 Passi del proferimento (atomici per il motore)
1. La carta passa dalla mano alla **coda**.
2. Si scelgono i **bersagli** (uno per ogni voce `targets`, vedi §7.4). Se un bersaglio richiesto non esiste, la carta **non si può proferire**.
3. Si determina il costo totale (nessuna modifica nel prototipo; *per `scotto` vedi §10*).
4. Si paga il costo (§3). Se non si può pagare, l'azione è rifiutata e lo stato non cambia.
5. La formula è sulla coda. Il proferente **riceve di nuovo il diritto di azione**.

Le abilità innescate in attesa non entrano in coda durante i passi 1-4.

### 7.3 Abilità
- **Attivata** (`trigger: "activated"`): ha un costo (`cost`: essenza, `engage: true`, `sacrifice_self: true`). Si attiva con diritto di azione; senza `is_essence_ability` usa la coda. Se il costo richiede `engage`, l'unità non deve avere stordimento d'ingresso (a meno di `impeto`). *Nessuna carta del prototipo ha abilità attivate oltre l'essenza dei domini.*
- **Innescata** (`on_enter`, `on_attack`, `on_die`, `at_upkeep`, `at_end_step`): si innesca quando l'evento avviene; resta «in attesa» e la prima volta che un giocatore starebbe per ricevere il diritto di azione (dopo i controlli automatici) viene messa in coda: prima quelle del giocatore attivo, poi quelle dell'altro (che quindi si risolvono per prime, LIFO). Se un giocatore ha più abilità innescate, ordine scelto dal controllore *(prototipo: ordine di innesco)*. I bersagli si scelgono nel momento in cui entrano in coda. Un'abilità innescata da una presenza **resta in coda anche se la presenza lascia il campo**; i riferimenti a `self` usano l'ultimo stato noto.
- **Continua** (`static`): vale finché la presenza è in campo.

### 7.4 Bersagli
- `kind`: `unit` (unità in campo), `player`, `unit_or_player`, `spell` (formula in coda, non ancora risolta e diversa da chi la bersaglia).
- `controller`: `any` | `you` | `opponent`. `filter.engaged`: `true`/`false`.
- Un'unità con **schermo** non può essere designata dall'avversario del suo controllore (né da formule né da abilità).
- **Alla risoluzione** i bersagli vengono controllati di nuovo. Se **tutti** i bersagli sono diventati illegali (cambiato zona, schermo, ecc.), la formula **svanisce**: non fa nulla e va nell'archivio (reazione/rituale). Se solo alcuni sono illegali, l'effetto si applica ai legali. Una formula senza bersagli si risolve sempre.
- I riferimenti agli oggetti sono per `uid`; un oggetto che ha cambiato zona è un oggetto nuovo e **non** è più lo stesso bersaglio.

### 7.5 Risoluzione degli effetti (`ops`)
Per ogni `effects[]` con `trigger: on_resolve` (o dell'abilità innescata), le `ops` si eseguono **in ordine**:

| `op` | Effetto |
|---|---|
| `deal_damage {to, amount}` | Infligge danno. A un'unità segna danno; a un giocatore toglie vitalità. Il danno è inflitto da una fonte (la carta/presenza): vale per `colpoFatale` e `trasfusione`. |
| `draw {to, amount}` | Il giocatore pesca. Se la riserva è vuota durante una pesca, si segna `pescaDaVuota` (§13). |
| `discard {to, amount}` | Scarta (sceglie il giocatore). |
| `gain_life` / `lose_life` | Cambia la vitalità. `lose_life` non è danno. |
| `destroy {to}` | L'unità è annientata e va nell'archivio, salvo `infrangibile`. |
| `buff {to, power, toughness, duration}` | Modifica additiva. `end_of_turn`: finisce nella pulizia. `static`: solo da `trigger: static`. `permanent`: resta finché la presenza resta in campo. |
| `grant_keyword {to, keyword, duration}` | Aggiunge una parola chiave. |
| `add_marks {to, amount}` | Aggiunge contrassegni +1/+1. *Non usato dalle carte.* |
| `counter {to, unless_pay?}` | Interrompe la formula: va nell'archivio senza risolversi. Con `unless_pay: N`, il controllore della formula può pagare N essenza (generica) in questo momento (con i suoi domini liberi); se paga, la formula resta e si risolve. |
| `create_token {token_id, count, controller}` | Crea effigie (da `tokens`). |
| `bounce {to}` | Riporta in mano al proprietario. |
| `engage {to}` | Impegna la/le presenze. |
| `add_essence {color, amount}` | Solo abilità di essenza. |

Riferimenti `to`: `tN` (bersaglio scelto), `self`, `controller`, `opponent`, `defending_player` (solo `on_attack`), `your_units`, `opponent_units`, `all_units`. I riferimenti di gruppo (`*_units`) colpiscono le unità presenti **al momento della risoluzione** (per `buff` con durata, solo quelle: le unità arrivate dopo non ricevono il bonus).

---

## 8. Coda, diritto di azione e scontro

### 8.1 Coda e diritto di azione
1. In ogni passo con diritto di azione, **il giocatore attivo lo riceve per primo**.
2. Chi ha il diritto può: proferire, attivare, o **passare**.
3. Se agisce (proferisce/attiva): l'oggetto va in coda, i passaggi consecutivi si azzerano, e **chi ha agito riceve di nuovo il diritto**.
4. Se **entrambi** passano di seguito:
   - **coda non vuota:** si risolve **l'oggetto in cima** (LIFO). Poi il giocatore attivo riceve il diritto.
   - **coda vuota:** il passo (o la fase) finisce e si passa al successivo.
5. Dopo ogni risoluzione e prima che qualcuno riceva il diritto: **controlli automatici** (§11), poi si mettono in coda le abilità innescate in attesa; si ripete finché nulla cambia.
6. Si può rispondere a qualsiasi oggetto in coda con reazioni e abilità attivate; anche le **reazioni** possono rispondere a reazioni.
7. **Non è consentito** proferire rituali/unità con la coda non vuota (salvo `prontezza`).

### 8.2 Dichiarazione degli assalitori (`assalti`)
- Il giocatore attivo sceglie un insieme (anche vuoto) di unità **idonee**. Un'unità è idonea se: è sua, è **libera** (non impegnata), non ha `presidio`, e **controllata dall'inizio del turno** (entrata prima di questo turno) oppure ha `impeto`.
- Ogni unità assalitrice si **impegna**, salvo `allerta`. Tutti assalgono l'unico avversario *(semplificazione prototipo: niente assalto a emissari o fronti)*.
- Gli eventi `on_attack` si innescano ora. Poi si ha il diritto di azione. Se non è stato dichiarato nessun assalitore, lo scontro termina.

### 8.3 Dichiarazione degli intercettori (`intercetti`)
- Il difensore assegna unità **libere** alle assalitrici. Un'unità intercetta **al più una** assalitrice; più unità possono intercettare la stessa.
- **Restrizioni:** un'assalitrice con `sovrastare` può essere intercettata solo da unità con `sovrastare` o `altitudine`. Un'assalitrice con `doppioIntercetto` richiede **almeno due** intercettori (o nessuno). Un'unità con `presidio` può intercettare.
- Nessun obbligo di intercettare. Le unità che intercettano **non** si impegnano.
- Per ogni assalitrice intercettata da più unità, l'attaccante **fissa l'ordine degli intercettori** *(semplificazione prototipo: l'ordine si fissa in questo momento, non a danno)*. Poi si ha il diritto di azione.

### 8.4 Danni (`dannoAnticipato`, `danni`)
- Si salta `dannoAnticipato` se nessuna unità coinvolta (assalitrice o intercettrice) ha `colpoAnticipato` o `doppioColpo` **al momento di entrare nel passo**.
- In `dannoAnticipato` infliggono danno **solo** le unità con `colpoAnticipato` o `doppioColpo`. Poi controlli automatici (§11), poi si ha il diritto di azione.
- In `danni` infliggono danno **tutte** le unità ancora in campo e coinvolte **tranne** quelle con solo `colpoAnticipato` (già fatto); le unità con `doppioColpo` infliggono ancora.
- In ogni passo i danni sono **simultanei**; il danno segnato si verifica dopo, nei controlli.
- **Assalitrice non intercettata:** assegna tutto l'impulso al giocatore assalito.
- **Assalitrice intercettata:** assegna il proprio impulso alle intercettatrici **in ordine**: deve assegnare almeno il **danno letale** (tempra − danno già segnato; **1** se la fonte ha `colpoFatale`) alla prima prima di passare alla successiva. Il resto, dopo che tutte hanno ricevuto il letale, può andare a qualsiasi intercettatrice; con `oltrepassare`, il resto va **al giocatore** assalito.
- **Assalitrice intercettata i cui intercettori sono tutti usciti dal campo:** non infligge danno, salvo `oltrepassare` (tutto al giocatore).
- **Intercettrice:** assegna tutto il proprio impulso all'assalitrice che intercetta (se ancora in campo).
- Impulso ≤ 0 non infligge danno. Danno 0 non è danno.
- `trasfusione`: ogni danno inflitto da quella fonte (a unità o giocatore) fa guadagnare altrettanta vitalità al controllore della fonte, nello stesso istante del danno.
- Un'unità danneggiata da una fonte con `colpoFatale` (almeno 1 danno) è marcata `feritaDaFatale` (annientata nei controlli, salvo `infrangibile`).
- Il danno segnato rimane fino alla `pulizia`.

### 8.5 Fine scontro (`fineScontro`)
Ultimo diritto di azione; poi le unità cessano di essere assalitrici/intercettatrici (stato di scontro azzerato).

---

## 9. Regole sulle presenze

### 9.1 Stordimento d'ingresso
Un'unità non può assalire né attivare abilità con costo `engage` finché il suo controllore non l'ha controllata ininterrottamente dall'inizio del suo turno più recente. `impeto` ignora questa regola. I domini non la subiscono.

### 9.2 Unico
Controlli automatici (§11).

### 9.3 Cambio di controllo
Non esistono effetti che cambino il controllo nel prototipo.

---

## 10. Parole chiave (definizione per il motore)

Gli id sono quelli di `ParolaChiave` in `types.ts` (stringa camelCase). `scotto` si scrive `"scotto:N"` ed è previsto dalle regole ma **non** usato dalle carte del prototipo e non presente in `types.ts` (da aggiungere se serve).

| Nome | id | Effetto |
|---|---|---|
| Sovrastare | `sovrastare` | Può essere intercettata solo da unità con `sovrastare` o `altitudine`. |
| Altitudine | `altitudine` | Può intercettare unità con `sovrastare`. |
| Oltrepassare | `oltrepassare` | Il danno in eccesso rispetto al letale assegnato alle intercettatrici va al giocatore assalito (§8.4). |
| Colpo fatale | `colpoFatale` | Qualsiasi danno inflitto da questa fonte a un'unità è sufficiente ad annientarla (salvo `infrangibile`); per l'assegnazione il danno letale è 1. |
| Trasfusione | `trasfusione` | Il danno inflitto da questa fonte fa guadagnare altrettanta vitalità al suo controllore. |
| Colpo anticipato | `colpoAnticipato` | Infligge danno nel passo `dannoAnticipato`, non in `danni`. |
| Doppio colpo | `doppioColpo` | Infligge danno sia in `dannoAnticipato` sia in `danni`. |
| Allerta | `allerta` | Non si impegna quando assale. |
| Impeto | `impeto` | Ignora lo stordimento d'ingresso (§9.1). |
| Doppio intercetto | `doppioIntercetto` | Può essere intercettata solo da due o più unità. |
| Schermo | `schermo` | Non può essere designata come bersaglio dall'avversario del suo controllore. |
| Scotto N | `scotto:N` | Chi la designa come bersaglio (avversario) paga N essenza in più. *Semplificazione prototipo:* trattato come costo aggiuntivo al momento del proferimento (al passo 3 di §7.2), non come abilità innescata. Se non si può pagare, non si può designare. |
| Presidio | `presidio` | Non può assalire. Può intercettare. |
| Infrangibile | `infrangibile` | Non è annientata da `destroy`, da danno letale né da `colpoFatale`. La tempra a 0 o meno la fa comunque lasciare il campo. |
| Prontezza | `prontezza` | Si può proferire quando si potrebbe proferire una reazione. |

Le carte del prototipo usano: `impeto`, `colpoAnticipato`, `allerta`, `oltrepassare`, `altitudine`, `sovrastare`, `prontezza`, `presidio`, `schermo`.

---

## 11. Controlli automatici (stato)

Il motore li esegue **prima di ogni diritto di azione** e dopo ogni azione speciale o fine di danno. Ordine fisso, si ripete l'intero ciclo finché nulla cambia:

1. Un giocatore con vitalità ≤ 0 perde. Un giocatore con `pescaDaVuota` perde. Un giocatore che ha abbandonato perde.
   - Se tutti i giocatori rimasti perdono insieme, la partita è un **pareggio**.
2. Un'unità con tempra ≤ 0 va nell'archivio (anche se `infrangibile`).
3. Un'unità con `danno ≥ tempra` (tempra > 0), o `feritaDaFatale`, è annientata e va nell'archivio, salvo `infrangibile`.
4. Contrassegni +1/+1 e −1/−1 sulla stessa presenza si annullano a coppie. *(Nessuna carta li usa.)*
5. **Unico:** per ogni nome con due o più presenze `unique` sotto lo stesso controllo, il controllore ne sceglie una *(prototipo: tiene quella con `ordine` minore)*; le altre vanno nell'archivio.
6. Un'effigie che non è in campo cessa di esistere.
7. Se nel ciclo qualcosa è cambiato, si ripete dal punto 1.
8. Quando il ciclo è stabile, si mettono in coda le abilità innescate in attesa (§7.3) e si **ripete dal punto 1**, finché nessuna nuova abilità è in attesa.
9. Se la partita è finita, ogni altra attività si interrompe.

Nota: le abilità `on_die` si innescano con l'evento «va nell'archivio» dal campo; nessuna carta del prototipo le usa.

---

## 12. Rilancio iniziale

1. Ogni giocatore pesca 7 carte.
2. A partire da chi inizia, ogni giocatore decide in sequenza: **tenere** o **rilanciare**. Chi rilancia rimescola l'intera mano nella riserva e pesca di nuovo 7 carte, poi decide ancora. Chi tiene non può più rilanciare.
3. Quando un giocatore tiene dopo `N` rilanci, mette `N` carte **dalla mano sul fondo della riserva**, nell'ordine che preferisce. `N` ≤ 7: se `N = 7` la mano è vuota e non si mette sotto nulla (tetto di 7 rilanci).
4. Solo dopo che **entrambi** hanno tenuto si comincia il turno 1.

Nel `types.ts` corrente: azioni `rilancio` (rilancia) e `tieni` con `sotto` (elenco di `uid` messi sotto).

---

## 13. Come si vince e si perde

- **Vitalità:** ≤ 0 → sconfitta (controllo automatico).
- **Pesca da riserva vuota:** quando un giocatore deve pescare e la riserva è vuota, si segna `pescaDaVuota`; al prossimo controllo perde.
- **Abbandono:** il giocatore che abbandona perde subito (azione `abbandona`, in qualsiasi momento, anche senza diritto di azione).
- **Pareggio:** entrambi perdono nello stesso controllo; oppure superamento del turno massimo (§2.8).
- **Contrassegni tossici** (sconfitta per accumulo) — **fuori ambito**, non implementati.
- **Effetti con vittoria/sconfitta esplicita** — nessuna carta del prototipo.

---

## 14. Semplificazioni del prototipo (elenco)

1. Due giocatori, nessuna panca, mazzi esattamente da 40 carte.
2. Niente emissari, fronti, suggelli locali.
3. Essenza prodotta solo durante il pagamento; nessun costo X, ibrido, alternativo o modificatore di costo.
4. Modificatori di caratteristiche solo additivi (nessuno strato).
5. `scotto` come costo aggiuntivo (se mai usato).
6. Ordine degli intercettatori fissato alla dichiarazione.
7. Nessun cambio di controllo, nessuna copia, nessun effetto di sostituzione/prevenzione.
8. Ordini di simultaneità e scelte secondarie deterministici (§15).
9. Turno massimo 60 → pareggio.

---

## 15. Note per l'implementazione

### 15.1 Dati e riferimenti
- Carte: `design/cards.json` (`cards`, `tokens`, `decks`). Chiavi in inglese; i **valori** enumerati (`type`, `rarity`, `faction`, `keywords`) sono già quelli di `packages/core/src/types.ts`. Tabella di corrispondenza campi in `design/README.md`.
- Ogni oggetto in partita ha un `uid` numerico crescente (`prossimoUid`). L'`ordine` di ingresso in campo cresce (`prossimoOrdine`).

### 15.2 Macchina a stati
```
PARTITA
  fase = "rilancio"   → [fase di rilancio, §12]  → fase = "gioco"
  fase = "gioco"      → ciclo dei turni
  fase = "finita"     → nessuna azione accettata (tranne lettura)

TURNO (attivo, turno n):
  passo ∈ [ liberazione, mantenimento, pesca, principale1,
            inizioScontro, assalti, intercetti, dannoAnticipato, danni, fineScontro,
            principale2, fine, pulizia ]
  entrata passo → eseguire azioni di ingresso (vedi tabella) → se il passo ha diritto di azione: PRIORITA(passo)
  uscita → prossimo passo (con salti: nessun assalitore → vai a fineScontro; niente colpoAnticipato → salta dannoAnticipato)
```

Azioni di ingresso:
- `liberazione`: libera tutte le presenze di `attivo`; `dominiGiocatiTurno = 0`; nessuna priorità.
- `mantenimento`: segna innescate `at_upkeep`. Priorità.
- `pesca`: se non (turno 1 e attivo = iniziale) → `draw(attivo, 1)`. Priorità.
- `principale1`/`principale2`: priorità.
- `inizioScontro`: priorità.
- `assalti`: azione richiesta `dichiaraAssalti`; poi `on_attack`; priorità. Se vuoto → vai a `fineScontro`.
- `intercetti`: azione richiesta `dichiaraIntercetti` (del difensore); poi priorità.
- `dannoAnticipato`: se necessario infliggi (§8.4), poi controlli, poi priorità.
- `danni`: infliggi, controlli, priorità.
- `fineScontro`: priorità; all'uscita azzera `scontro`.
- `fine`: segna `at_end_step`. Priorità.
- `pulizia`: scarta fino a 7 (azione richiesta `scarta` se in eccesso: *prototipo: l'IA e il client scelgono; nessuna priorità durante lo scarto*); togli danno e `end_of_turn` insieme; poi controlli; se qualcosa è in attesa o è cambiato → priorità e ripeti `pulizia` (senza nuove pesche).

### 15.3 Ciclo di priorità (pseudocodice)
```
function priorityLoop():
  holder = attivo; passes = 0
  loop:
    runChecks()                       // §11, comprende l'inserimento delle innescate
    if fase == "finita": return
    action = await decide(holder)     // legalAzioni(holder)
    if action.tipo == "passa":
      passes += 1
      if passes == 2:
        if coda.length == 0: return   // il passo finisce
        resolveTop()                  // LIFO
        runChecks()
        holder = attivo; passes = 0
      else:
        holder = opponent(holder)
    else:                              // proferisci | attiva | giocaDominio (mai in coda)
      apply(action)
      passes = 0                       // chi ha agito riceve di nuovo
      // giocaDominio non usa la coda ma resta la stessa regola dei passaggi
```
`giocaDominio` è un'azione speciale: azzera i passaggi e il giocatore ricontrolla il diritto; non passa dalla coda.

### 15.4 Ordine esatto dei controlli (da implementare come `runChecks`)
```
repeat:
  changed = false
  1. perdite (vitalità ≤ 0, pescaDaVuota, abbandono) → fase = "finita", esito (vincitore | "pareggio")
  2. unità con tempra ≤ 0 → archivio                     (changed)
  3. unità con danno ≥ tempra o feritaDaFatale (salvo infrangibile) → archivio   (changed)
  4. annulla +1/+1 e −1/−1                                (changed)
  5. Unico: elimina i doppioni                            (changed)
  6. effigie fuori dal campo → rimosse                    (changed)
until !changed
if innescateInAttesa non vuote:
  per ogni giocatore (prima attivo, poi altro): scegli bersagli, metti in coda
  goto repeat (all'inizio)
```
Ogni uscita di una presenza dal campo (`archivio`, `rimbalza`, ecc.) deve rimuovere `modifiche` e `danno` e registrare l'evento `leave_field` / `on_die`.

### 15.5 Determinismo e casualità
- `seme` (intero a 32 bit) iniziale in `StatoPartita`. RNG: `rng` (mulberry32 già in uso nel core) — qualsiasi PRNG purché deterministico e documentato; **mai** `Math.random`.
- Ordine di consumo: (1) chi inizia (1 estrazione), (2) rimescolamento mazzo del giocatore 0, (3) del giocatore 1 (Fisher–Yates dalla fine verso l'inizio), poi ogni rimescolamento di rilancio nell'ordine delle azioni.
- Le azioni sono il log: stato + azione → nuovo stato, univoco.

### 15.6 Azioni (giocatore → motore)
`rilancio`, `tieni{sotto[]}`, `giocaDominio{uid}`, `proferisci{uid, bersaglio?, pagamento: uid[]}`, `attiva{uid, abilita, bersaglio?, pagamento}`, `passa`, `dichiaraAssalti{assalitori[]}`, `dichiaraIntercetti{blocchi[]}`, `scarta{uid[]}`, `abbandona`. Le azioni illegali lanciano `AzioneIllegale` senza modificare lo stato. `pagamento` è l'elenco dei `uid` dei domini da impegnare; se omesso, il motore sceglie un pagamento valido deterministico (colorato prima, poi generico con i domini di colore non necessario) *(solo per l'IA/UI prototipo)*.
- Per `dichiaraIntercetti`: `blocchi` implica l'ordine degli intercettori per assalitore (§8.3).
- Per l'assegnazione del danno: se l'assalitrice ha più intercettori, il motore assegna in ordine il letale a ciascuno e il resto all'ultimo (o al giocatore con `oltrepassare`); *il client prototipo non chiede scelte di danno*.

### 15.7 Informazioni nascoste
Riserva e mano avversaria non vanno mai nello stato inviato al client avversario (`vista(giocatore)`). Il motore autoritativo conserva lo stato completo.

### 15.8 Adattatori di catena
Il motore **non** importa nulla di blockchain. Mazzi e collezioni arrivano da un `CollectionProvider` (vedi `economy.md`). Il motore vede solo `defId` (id di facciata) e un identificatore opaco di esemplare.
