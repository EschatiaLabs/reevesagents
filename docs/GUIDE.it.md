# Guida dell'Utente di ReevesAgents

[English](GUIDE.md) · [Deutsch](GUIDE.de.md) · [Français](GUIDE.fr.md) · [Español](GUIDE.es.md) · [Português](GUIDE.pt.md) · **Italiano** · [Türkçe](GUIDE.tr.md) · [Русский](GUIDE.ru.md) · [简体中文](GUIDE.zh-Hans.md) · [العربية](GUIDE.ar.md)

Questa guida ti porta da un'installazione pulita fino al punto in cui è un agente a far girare gli altri per te. Quando invece ti servono tutti i comandi e tutte le opzioni, quelli vivono nella [guida online](https://reevesagents.com/it/docs/).

## Cos'è ReevesAgents

- Uno spazio di lavoro gratuito e locale dove i tuoi agenti di codifica IA (Claude Code, Codex, Hermes, Oh My Hermes, DeepSeek, Kimi, Gemini CLI, Antigravity CLI, Cline CLI, Crush, Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI, Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI, Rovo CLI, Amp, Auggie CLI e altri) lavorano fianco a fianco sulla tua macchina.
- Un agente può creare e guidare gli altri tramite MCP. Per esempio, una sessione Claude Code può far lavorare agenti Codex e Claude Code su compiti separati.
- Puoi anche usare ReevesAgents come un normale spazio di lavoro: genera gli agenti che vuoi e continua ad aggiungerne altri con `reevesagents add`. Restano fianco a fianco, e nessuno guida nessuno finché non colleghi l'MCP.
- Si appoggia alle CLI che hai già, quindi ogni login resta esattamente dov'è sempre stato. ReevesAgents non custodisce mai una chiave API e non tocca mai il tuo traffico verso i modelli.
- Tutto il suo stato è un po' di JSON sotto `~/.reeves`. Non c'è un database da tenere in piedi, niente Docker da scaricare e niente che rimanga acceso in background.

## Prima di iniziare

- macOS, Linux o Windows 10 1809+ (il Windows nativo funziona tramite il runtime winmux (ConPTY) integrato; va bene anche WSL).
- Node.js 22.12 o più recente.
- tmux 3.0 o più recente (non serve su Windows nativo; winmux è incluso in reevesagents).
- Almeno una CLI di provider installata e loggata: Claude Code, Codex, OpenCode, Hermes, Oh My Hermes, Kimi, DeepSeek, Pi, Qwen, Aider, Gemini CLI, Antigravity CLI, Cline CLI, Crush, Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI, Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI, Rovo CLI, Amp o Auggie CLI.

## Strumenti

- Cinque strumenti affiancano le CLI di coding: Perplexity CLI (ricerca web), Google Colab CLI (runtime CPU, GPU e TPU), Firebase CLI (hosting di app web), Hugging Face CLI (modelli e dataset sull'Hub) e Ollama (modelli locali e cloud). Gli agenti li eseguono dalla propria shell.
- `reevesagents tools` mostra quali sono installati e se hai effettuato l'accesso (per Ollama: se il server risponde), con scopo e comando di esempio per ciascuno. Aggiungi `--json` per gli script.
- Un agente con l'MCP collegato chiama `list_tools` per ottenere la stessa lista.
- Configura Firebase una sola volta: `npm install -g firebase-tools`, poi `firebase login`, poi `firebase init hosting` nella cartella del progetto. Da quel momento puoi chiedere a qualsiasi agente di mettere online l'app, e ti dà un link di anteprima di Firebase Hosting. Il link è pubblico e scade dopo 7 giorni con il comando di esempio.

## Installa e verifica

- Installalo con Homebrew: `brew install mertkayacs/reevesagents/reevesagents`, oppure globalmente con un gestore di pacchetti Node come pnpm: `pnpm add -g reevesagents`
- Controlla la tua macchina: `reevesagents doctor` (verifica Node, tmux, la cartella dello stato e quali CLI di provider riesce a vedere).
- Avvialo: `reevesagents`
- Preferisci npm, Yarn, Bun o npx? Vedi [Installazione](https://reevesagents.com/it/docs/#install) nella guida online.

## Il tuo primo run

Il modo più rapido e riproducibile di partire è la riga di comando. Un run ha un agente lead e quanti worker vuoi, e ogni agente si scrive come `provider[:nickname[:model]]`:

```sh
reevesagents spawn claude-code:lead codex:worker \
  --name "first run" \
  --prompt "Say hello and list the files in this folder."
```

- `claude-code:lead` è il lead, `codex:worker` è un worker. Senza agenti nominati, il run avvia il primo provider installato nell'ordine del registro, lo stesso in cui li elenca `reevesagents providers`, e fallisce se non ne è installato nessuno.
- `--name` etichetta il run, `--cwd` imposta la cartella di lavoro (di default quella in cui ti trovi) e `--prompt` viene incollato in ogni agente.

Preferisci partire da un'interfaccia? Lancia `reevesagents` per la TUI, oppure `reevesagents web` per la Web UI locale, e crea il run da lì.

Non hai voglia di pianificare tutto il team in anticipo? Genera un agente e fai crescere lo spazio di lavoro strada facendo. `add` si unisce al tuo run più recente, così non c'è nessun id di run da copiare in giro:

```sh
reevesagents spawn claude-code:lead
reevesagents add codex:worker
```

## I cinque modi di usarlo

Agli stessi run arrivi da cinque superfici. Scegli quella che si adatta al momento:

- **TUI** (`reevesagents`): l'app da terminale dove si finisce per vivere. È tutta a menu, quindi ti bastano le frecce.
- **Web UI** (`reevesagents web`): gli stessi run su una sola pagina del browser, con una vista dal vivo dentro qualsiasi agente. Risponde solo e soltanto su loopback.
- **CLI** (`reevesagents spawn`, `runs`, `peek`, `open`, `stop`): per gli script, o per i giorni in cui preferisci digitare piuttosto che navigare.
- **tmux**: il posto dove gli agenti vivono davvero. Siccome ognuno è una CLI reale nel suo riquadro, chiudere la TUI o la Web UI non interrompe nessuno.
- **Agent control** (`reevesagents attach <cli>`): l'MCP opt-in che mette un agente alla guida degli altri. La sezione dopo lo percorre passo passo.

## Lascia che un agente guidi gli altri

È la funzione centrale, e resta spenta finché non sei tu ad accenderla.

- Accendila per la tua CLI con `reevesagents attach cc`, oppure lancia `reevesagents attach` da solo per collegare ogni CLI installata in grado di ospitarla. La schermata **Controllo agenti** nella TUI e nella Web UI fa la stessa identica cosa.
- `reevesagents hosts` ti dice a che punto sei: tutte le CLI presenti sulla macchina, e quali di loro sono collegate.
- Poi riavvia quella CLI una volta, perché gli strumenti vengono caricati solo all'avvio della sessione (è MCP puro e semplice, il modo standard con cui uno strumento di agente espone comandi a un altro).
- Da lì in poi il tuo agente può mettere un nuovo agente su un compito, scriverci dentro, leggere cosa sta facendo e approvare o negare qualunque cosa chieda.

Un esempio concreto: collega Claude Code, riavvialo, e da dentro una sola sessione Claude Code puoi lanciare un agente Codex su una issue e un secondo agente Claude Code su un'altra, e poi seguirli e pilotarli entrambi.

- CLI che oggi possono ospitarlo: cc, codex, kimi, qwen, opencode, hermes, agy, grok. OpenCode si collega allo stesso modo, con `reevesagents attach opencode` o con un semplice `reevesagents attach`.
- I worker questi strumenti di default non li ricevono, quindi un worker non può generare altri agenti. Se vuoi che uno guidi dei sub-agenti suoi, collega l'MCP anche alla sua CLI.
- Per scollegarti più avanti: `reevesagents detach cc`.

## Attività quotidiane

- Vedi cosa sta girando: `reevesagents runs` (aggiungi `--json` per gli script).
- Tieni d'occhio un agente senza lasciare la shell: `reevesagents peek <agent> -n 40`.
- Aspetta che un agente finisca invece di controllarne di continuo lo stato: `reevesagents wait <agent> --timeout 300`
  attende che il riquadro sia inattivo e poi mostra le ultime righe una sola volta.
  Codici di uscita: 0 inattivo, 1 tempo scaduto, 2 il provider non ha un segnale affidabile
  di attività, 3 l’agente o il suo riquadro non è più disponibile.
- Salta nel riquadro tmux di un agente: `reevesagents open <agent>`.
- Ferma un intero run: `reevesagents stop <run> --yes`.
- Ferma un singolo agente: `reevesagents kill <agent> --yes`.
- Vedi cosa stanno chiedendo gli agenti: `reevesagents approvals`, poi `approve <id>` o `deny <id>`.
- `stop` e `kill` terminano il lavoro, e i comandi `delete` rimuovono i record terminati. Tutti si rifiutano di girare senza `--yes`.

## Eseguire un flow dev -> review -> fix

Un flow collega il ciclo dev -> review -> fix a un run e salva il suo stato in `~/.reeves/flows/<run-id>.json`. La riga nella TUI e la scheda nella Web UI mostrano un badge (ad esempio `flow: review (2/6)` o `flow: escalated`); un flow che richiede intervento umano è evidenziato con lo stesso colore di avviso di un run obsoleto.

- `reevesagents flow start --run <run> --dev <agent> --review <agent>` — collega un flow a un run esistente. Entrambi gli agenti devono appartenere già a quel run e `--repo` punta di default alla cartella di lavoro del run. Aggiungi `--spec <file…>` per mettere in coda i blocchi dopo il primo ACCEPT. `--replace` sostituisce solo un flow chiuso (`escalated` o `done`).
- `reevesagents flow status --run <run>` — stato, budget di round, commit in revisione, ultimo verdetto, ultima decisione, attesa attiva (`hold`) e incidenti aperti. Aggiungi `--json` per gli script.
- `reevesagents flow tick --run <run> --dry-run` — mostra la prossima azione senza inviare né scrivere nulla. Senza `--dry-run`, verifica che il riquadro sia libero prima di incollare.
- `reevesagents flow add-spec --run <run> --file <spec.json…>` — aggiunge lavoro dopo l'avvio. Un blocco strutturato richiede `requirements` e `checks`; `--markdown <file…>` accoda intenzionalmente un brief non strutturato con avviso.
- `reevesagents flow drop-spec --run <run> --id <spec> --yes` — rimuove un blocco non ancora inviato (`--reason <text>` viene registrato). Un blocco già inviato non può essere rimosso. Con un piano importato usa invece `flow plan set --item <id> --status skipped`.
- `reevesagents flow pause --run <run>` / `reevesagents flow resume --run <run>` — mette in pausa e riprende il flow. In pausa non viene eseguito alcun tick né inviato nulla; su un flow in escalation, `resume` assegna un nuovo budget di round.
- `reevesagents flow stop --run <run> --yes` — chiude definitivamente il flow. Il file resta per `flow status` e `flow logs`; senza `--yes` il comando rifiuta di procedere.
- `reevesagents flow notes --run <run> [--head <sha>] [-r <N>] [--json]` — legge i rilievi di revisione in `~/.reeves/flows/<run-id>/notes/<head>-r<N>.md`. Segreti e percorsi assoluti sono già rimossi.
- `reevesagents flow logs --run <run> [-n 20] [--json]` — registro del flow (transizioni, invii, verdetti, rifiuti ed escalation), senza mai contenere il testo di un prompt.
- `reevesagents flow incidents list --run <run>` — mostra gli incidenti aperti con proprietario, gravità, età, conteggio e prove. `claim`, `ack` (presa in carico senza risoluzione) e `resolve --note <what changed>` li gestiscono. Gli avvisi vanno all'orchestratore; i blocchi gli lasciano dieci minuti per un ACK e poi creano un'approvazione umana.
- **Quando un agente fa una domanda:** `flow status` mostra `agent question <agent>: <text>`. Rispondi nel suo riquadro; il flow non preme mai tasti al posto tuo. Se resta senza risposta per 20 minuti, va in escalation una volta come `question_unanswered`.
- **Invii interrotti:** `submit_retry` e `dispatch_retry_enter` registrano i tentativi di Invio senza incollare di nuovo lo stesso prompt. Se Invio non è confermato compare `dispatch_unconfirmed`; una consegna ambigua diventa `dispatch_unresolved`.
- **Driver esterno:** nulla nel prodotto avanza da solo. Un timer (`reeves-flow-tick.timer`) o cron esegue `reevesagents flow tick --all` e invia al massimo un prompt per passaggio. Anche `flow tick --run <id>` manuale o MCP `flow_step` fanno avanzare il flow.
- **Motivi frequenti in `flow logs`:** `review_unsubstantiated` (revisione senza rilievi), `composer_dirty` (testo estraneo nella casella di input), `target_not_ready` (riquadro non ancora pronto) e `dispatch_unconfirmed` (prompt incollato ma avvio non confermato). Un flow senza run attivo viene parcheggiato come `orphaned`.

### Cosa vedi nella Web UI

Il pulsante **Logs** nell'intestazione apre il registro delle notifiche con filtri per run, tipo, gravità, «solo non lette» e *Segna tutto come letto*. L'icona del piano su una scheda apre il piano (`done/total`, elementi in attesa e dettagli). Una scheda con novità non lette pulsa per `agent_pulse_ms` (`0` disattiva la pulsazione).

### Il registro delle notifiche

Ogni evento viene aggiunto a `~/.reeves/notifications.jsonl` (`0600`, ruotato a 2000 eventi o 2 MiB):

- `reevesagents notifications list [--run <id>] [--unread] [--kind <kind>] [--severity <level>] [--limit N] [--before <seq>] [--json]`
- `reevesagents notifications read [--seq N] [--json]`

`severity` è `error`, `warn` o `info`; `kind` indica cosa è successo (`flow.escalated`, `flow.review_timeout`, `plan.item_done`, `plan.item_blocked`, ecc.). I tipi flow e plan sono riservati al prodotto; gli eventi importati hanno sempre `source: external`. Disponibile anche via `GET /api/notifications` e `GET /api/state`.

### Quando il flow va in escalation

Un'escalation non è mai silenziosa: il tick crea **un'approvazione** (`flow escalated: <reason>`) che compare in Approvals nella TUI e nella Web UI.

- **Approve** rimette l'elemento in `queued`, azzera il contatore dei round e riporta il flow a `idle`.
- **Deny** chiude il flow come `done` (con `close_reason` e la tua nota) e segna l'elemento come `skipped`.

Una escalation crea una sola approvazione; solo dopo `flow resume` e una nuova escalation nasce un'altra decisione.

### I token di macchina non vengono tradotti

I prompt sono in inglese. I token di macchina — `VERDICT: ACCEPT|CHANGES_REQUESTED`, `BLOCKER|MAJOR|MINOR`, `file:line`, `no findings` — fanno parte del contratto e non vengono mai tradotti. Il parser accetta ancora la grafia precedente `ВЕРДИКТ:`.

### Stato e ripristino

Lo stato del flow risiede in `<registry>/flows/<run-id>.json`, mentre piano e note sono in `<registry>/flows/<run-id>/`. Il valore predefinito di `<registry>` è `~/.reeves`; `REEVES_REGISTRY` seleziona una directory diversa. Ferma lo scheduler esterno e i passaggi manuali prima di aggiornare o ripristinare, poi esegui un backup di registro e repository. Un JSON non valido produce un errore invece di essere azzerato. Controlla prima `flow status`, `flow logs` e `flow incidents list`.

### Flusso del piano ed esecuzione pianificata

`reevesagents flow plan …` rispecchia la lista di `docs/implementation-plan.md` in `~/.reeves/flows/<run-id>/plan.json`. Il documento definisce quali elementi esistono e il mirror il loro stato. Solo la **prima importazione** accetta i `[x]` già spuntati come `done`; in seguito le discrepanze sono segnalate come conflitti.

- `reevesagents flow plan import --run <run> --file docs/implementation-plan.md [--dry-run]` — importa o reimporta il piano (il percorso deve stare nel repository; codice di uscita 3 per conflitti).
- `reevesagents flow plan --run <run> [--json]` — avanzamento (`done/total`), elenchi in attesa (`needs_brief`, `blocked_owner`, `missing`, conflitti) e prossimo elemento.
- `reevesagents flow plan attach --run <run> --item P1.7.1 --spec docs/briefs/P1.7.1.json [--queue]` — allega un brief validato come snapshot (posizione consigliata: `docs/briefs/`).
- `reevesagents flow plan status --item P1.7.1 [--run <run>] [--json]` — stato, commit, round, note e brief di un elemento.
- `reevesagents flow plan next --run <run> [--json]` — legge solo il prossimo elemento; il tick successivo lo invia.
- `reevesagents flow plan set --run <run> --item P1.7.1 --status <status> [--yes] [--note <text>]` — aggiorna manualmente un elemento (`done` e `skipped` richiedono `--yes`).

Tre presupposti sul repository: deve essere un repository git con almeno un commit, ogni commit conta come lavoro (fai commit di piano e brief prima di `flow start` o in pausa) e i brief devono restare nel repository. Un piano attende se manca un brief o c'è un elemento bloccato; va in escalation per `review_timeout`, `rounds_exhausted`, `total_rounds_exhausted` o `review_unsubstantiated`. `--max-rounds` limita un elemento e `--max-total-rounds` l'intero flow.

### Quando un elemento resta fermo in `in_work`

Se un commit non è mai stato revisionato, cinque comandi liberano il round perso:

```bash
reevesagents flow pause --run <id>
reevesagents flow plan --run <id>
reevesagents flow release-round --run <id> --reason "the commit was never reviewed"
reevesagents flow resume --run <id>
reevesagents flow tick --run <id>
```

`flow release-round` funziona solo in `paused` senza revisione attiva e rimette l'elemento in `queued` con traccia nel registro.

### Leggere i badge del piano sulla scheda del run

Il chip non è cliccabile; la piccola icona **Plan** accanto apre il piano.

- **`flow: plan 1/3`** (ambra): il flow sta scorrendo il piano.
- **`flow: done 3/3`** (verde): il piano è completato.
- **`flow: needs attention`** (rosso): qualcosa ti aspetta (escalation, `review_timeout`, brief mancante, elemento bloccato o invio non confermato).
- **`flow: paused (1/3)`** e **`flow: closed`** (neutro): in pausa o chiuso.

## Ispezionare un preset salvato

Prima di avviare un team salvato, controlla la configurazione di ogni agente:

```sh
reevesagents show-preset my-team
reevesagents show-preset my-team --json
```

L'output testuale mostra descrizione, lead e worker con nickname, provider, modello, effort, modalità di autenticazione, permessi e cartella di lavoro; `--json` restituisce l'oggetto preset completo dei suoi prompt.

## Tenere i costi bassi

- Metti davanti un modello economico o gratuito a fare da smistatore, e lascia che svegli quello costoso solo quando un compito se lo merita davvero.
- Codice di routine e test sono esattamente il mestiere dei modelli più economici. Tieni quello grande per pianificare e progettare, invece di pagarlo per scrivere boilerplate.
- Qualunque cifra ti costi, è la normale fatturazione dei tuoi provider. ReevesAgents di suo non ci aggiunge niente.

## Quando qualcosa non torna

- Parti da `reevesagents doctor`, perché il più delle volte il problema te lo dice per nome: passa in rassegna Node, tmux, la cartella dello stato e ogni CLI di provider.
- **tmux manca:** installalo (`brew install tmux` o `apt install tmux`) e lascia che sia doctor a confermare.
- **Un provider non viene rilevato:** verifica che la sua CLI sia installata e che il suo eseguibile sia nel tuo `PATH`. Poi esegui di nuovo `reevesagents doctor`.
- **Un provider rilevato si blocca all'avvio:** esegui `reevesagents peek <agent-id>` per vedere se è fermo alla schermata di accesso. In tal caso, accedi tramite la CLI del provider.
- **La Web UI segnala pacchetti mancanti:** i moduli opzionali `ws` e `@lydell/node-pty` sono stati saltati all'installazione. Di solito basta reinstallare per riaverli.
- **Porta già in uso:** non si è rotto niente; `reevesagents web` prende la prima porta libera e stampa l'URL. Passa `--port <n>` se vuoi decidere tu quale.
- Più dettagli in [Risoluzione dei problemi](https://reevesagents.com/it/docs/#troubleshooting).

## Dove andare dopo

- [Home della documentazione](README.md): l'indice completo della documentazione.
- [Comandi](https://reevesagents.com/it/docs/#commands): ogni sottocomando e flag.
- [Agent control](https://reevesagents.com/it/docs/#agent-control): il modello opt-in completo.
- [Configurazione](https://reevesagents.com/it/docs/#configuration): cosa vive sotto `~/.reeves`.
- [docs/mcp.md](mcp.md): il design di Agent control e l'elenco degli strumenti.
