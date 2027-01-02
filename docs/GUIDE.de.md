# ReevesAgents-Benutzerhandbuch

[English](GUIDE.md) · **Deutsch** · [Français](GUIDE.fr.md) · [Español](GUIDE.es.md) · [Português](GUIDE.pt.md) · [Italiano](GUIDE.it.md) · [Türkçe](GUIDE.tr.md) · [Русский](GUIDE.ru.md) · [简体中文](GUIDE.zh-Hans.md) · [العربية](GUIDE.ar.md)

Dieses Handbuch bringt dich von der frischen Installation bis zu dem Punkt, an dem ein
Agent die anderen für dich betreibt. Und wenn du stattdessen jeden Befehl mit jeder
Option brauchst: Das steht im [Online-Handbuch](https://reevesagents.com/de/docs/).

## Was ReevesAgents ist

- Ein kostenloser, lokaler Arbeitsbereich, in dem deine KI-Coding-Agenten
  (Claude Code, Codex, Hermes, Oh My Hermes, DeepSeek, Kimi, Gemini CLI, Antigravity CLI, Cline CLI, Crush,
  Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI,
  Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI,
  Rovo CLI, Amp, Auggie CLI und weitere) Seite an Seite auf deiner Maschine arbeiten.
- Ein Agent kann die anderen per MCP erstellen und steuern. Eine
  Claude-Code-Sitzung kann zum Beispiel Codex- und Claude-Code-Agenten an
  getrennten Aufgaben betreiben.
- Du kannst ReevesAgents auch als normalen Arbeitsbereich nutzen: Spawne die
  gewünschten Agenten und füge mit `reevesagents add` immer weitere hinzu. Sie
  laufen nebeneinander, und niemand steuert irgendwen, bis du dich für den MCP
  entscheidest.
- Es setzt auf den CLIs auf, die du ohnehin hast, jedes Login bleibt also da, wo es
  immer war. ReevesAgents hält nie einen API-Schlüssel und rührt deinen Modell-Traffic
  nicht an.
- Der gesamte State ist ein bisschen JSON unter `~/.reeves`. Es gibt keine Datenbank,
  die du betreiben müsstest, kein Docker-Image, das gezogen werden will, und nichts,
  was im Hintergrund mitläuft.

## Bevor du anfängst

- macOS, Linux oder Windows 10 1809+ (natives Windows läuft über die eingebaute winmux (ConPTY)-Laufzeit; WSL geht auch).
- Node.js 22.12 oder neuer.
- tmux 3.0 oder neuer (auf nativem Windows nicht nötig; winmux kommt mit reevesagents).
- Mindestens eine Provider-CLI installiert und angemeldet: Claude Code, Codex,
  OpenCode, Hermes, Oh My Hermes, Kimi, DeepSeek, Pi, Qwen, Aider, Gemini CLI, Antigravity CLI, Cline CLI,
  Crush, Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI,
  Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI oder
  Rovo CLI, Amp oder Auggie CLI.

## Tools

- Neben den Coding-CLIs gibt es fünf Tools: Perplexity CLI (Websuche),
  Google Colab CLI (CPU-, GPU- und TPU-Runtimes), Firebase CLI (Hosting für Web-Apps), Hugging Face CLI (Modelle und
  Datensätze auf dem Hub) und Ollama (lokale und Cloud-Modelle). Die Agenten
  starten sie aus ihrer eigenen Shell.
- `reevesagents tools` zeigt, welche davon installiert sind und ob du angemeldet
  bist (bei Ollama: ob der Server antwortet), jeweils mit Zweck und
  Beispielbefehl. Für Skripte gibt es `--json`.
- Ein Agent mit angehängtem MCP holt sich dieselbe Liste über `list_tools`.
- Firebase einmalig einrichten: `npm install -g firebase-tools`, dann `firebase login`,
  dann `firebase init hosting` im Projektordner. Danach kannst du jeden Agenten bitten,
  die App online zu stellen, und er gibt dir einen Vorschau-Link von Firebase Hosting.
  Der Link ist öffentlich und läuft mit dem Beispielbefehl nach 7 Tagen ab.

## Installation und Überprüfung

- Installiere es mit Homebrew: `brew install mertkayacs/reevesagents/reevesagents`,
  oder global mit einem Node-Paketmanager wie pnpm: `pnpm add -g reevesagents`
- Prüfe deine Maschine: `reevesagents doctor` (prüft Node, tmux, den State-Ordner
  und welche Provider-CLIs sichtbar sind).
- Starte es: `reevesagents`
- Lieber npm, Yarn, Bun oder npx? Siehe [Installation](https://reevesagents.com/de/docs/#install)
  im Online-Handbuch.

## Dein erster Durchlauf

Am schnellsten reproduzierbar startest du von der Kommandozeile. Ein Durchlauf hat einen
Lead-Agenten und beliebig viele Worker; jeder Agent wird als `provider[:nickname[:model]]`
geschrieben:

```sh
reevesagents spawn claude-code:lead codex:worker \
  --name "first run" \
  --prompt "Say hello and list the files in this folder."
```

- `claude-code:lead` ist der Lead, `codex:worker` ein Worker. Ohne benannten Agenten
  startet der Durchlauf den ersten installierten Provider in der Reihenfolge der
  Registry, also so, wie `reevesagents providers` sie auflistet, und schlägt fehl,
  wenn keiner installiert ist.
- `--name` benennt den Durchlauf, `--cwd` setzt den Arbeitsordner (Standard: dort, wo du
  gerade bist), und `--prompt` wird in jeden Agenten eingefügt.

Lieber visuell starten? Führe `reevesagents` für die TUI oder `reevesagents web` für
die lokale Web UI aus und lege den Durchlauf dort an.

Du willst nicht das ganze Team im Voraus planen? Spawne einen Agenten und lass den
Arbeitsbereich mit der Zeit wachsen. `add` hängt sich an deinen jüngsten Durchlauf,
es gibt also keine Durchlauf-id zum Herumkopieren:

```sh
reevesagents spawn claude-code:lead
reevesagents add codex:worker
```

## Die fünf Wege, es zu nutzen

Du erreichst dieselben Durchläufe über fünf Oberflächen. Nimm die, die gerade passt:

- **TUI** (`reevesagents`): die Terminal-App, in der die meisten am Ende wohnen. Alles
  ist ein Menü, du kommst also mit den Pfeiltasten überall hin.
- **Web UI** (`reevesagents web`): dieselben Durchläufe auf einer Browserseite, mit
  Live-Blick in jeden Agenten. Sie antwortet grundsätzlich nur auf Loopback.
- **CLI** (`reevesagents spawn`, `runs`, `peek`, `open`, `stop`): für Skripte, oder für
  die Tage, an denen du lieber tippst als klickst.
- **tmux**: Hier leben die Agenten wirklich. Weil jeder eine echte CLI im eigenen Pane
  ist, unterbricht das Schließen der TUI oder Web UI niemanden.
- **Agent-Control** (`reevesagents attach <cli>`): der Opt-in-MCP, über den ein Agent die
  anderen steuert. Der nächste Abschnitt geht ihn Schritt für Schritt durch.

## Lass einen Agenten die anderen steuern

Das ist die Kernfunktion, und sie bleibt aus, bis du sie einschaltest.

- Schalte sie für deine CLI mit `reevesagents attach cc` ein, oder verbinde mit einem
  bloßen `reevesagents attach` gleich jede installierte CLI, die den Server hosten kann.
  Der Bildschirm **Agentensteuerung** in der TUI und Web UI tut dasselbe.
- `reevesagents hosts` zeigt dir, wo du stehst: jede CLI auf der Maschine, und welche
  davon verbunden sind.
- Starte diese CLI danach einmal neu, denn Tools werden nur beim Sitzungsstart eingelesen
  (das ist schlichtes MCP, der Standardweg, über den ein Agent-Tool einem anderen Befehle
  bereitstellt).
- Von da an kann dein Agent einen neuen Agenten auf eine Aufgabe setzen, in ihn
  hineintippen, mitlesen, was er gerade tut, und freigeben oder ablehnen, was auch immer
  er anfragt.

Ein Beispiel aus der Praxis: Hänge ReevesAgents an Claude Code an, starte es neu, und aus
einer einzigen Claude-Code-Sitzung heraus setzt du einen Codex-Agenten auf ein Issue und
einen zweiten Claude-Code-Agenten auf ein anderes. Danach schaust du beiden zu und lenkst
sie.

- CLIs, die das heute hosten können: cc, codex, kimi, qwen, opencode, hermes, agy, grok.
  OpenCode hängst du genauso an, mit `reevesagents attach opencode` oder einem bloßen `reevesagents attach`.
- Worker bekommen diese Tools standardmäßig nicht, ein Worker kann also keine weiteren
  Agenten starten. Soll ein Worker eigene Sub-Agenten steuern, hänge den MCP auch an
  seine CLI an.
- Zum späteren Trennen: `reevesagents detach cc`.

## Alltägliche Aufgaben

- Sieh nach, was läuft: `reevesagents runs` (mit `--json` für Skripte).
- Beobachte einen Agenten, ohne deine Shell zu verlassen: `reevesagents peek <agent> -n 40`.
- Warte, bis ein Agent fertig ist, statt seinen Status laufend abzufragen: `reevesagents wait <agent> --timeout 300`
  wartet, bis der Pane inaktiv ist, und gibt dann die letzten Zeilen einmal aus. Exit-Codes:
  0 inaktiv, 1 Zeitlimit erreicht, 2 der Anbieter meldet keinen verlässlich erkennbaren Beschäftigtstatus,
  3 der Agent oder sein Pane ist nicht mehr da.
- Spring in den tmux-Pane eines Agenten: `reevesagents open <agent>`.
- Stoppe einen ganzen Durchlauf: `reevesagents stop <run> --yes`.
- Stoppe einen einzelnen Agenten: `reevesagents kill <agent> --yes`.
- Sieh nach, worum Agenten gerade bitten: `reevesagents approvals`, dann
  `approve <id>` oder `deny <id>`.
- `stop` und `kill` beenden Arbeit, und die `delete`-Befehle räumen beendete Datensätze
  weg. Ohne `--yes` läuft keiner von ihnen.

## Einen dev -> review -> fix Flow ausführen

Ein Flow hängt die dev -> review -> fix Schleife an einen Durchlauf und speichert seinen
Zustand in `~/.reeves/flows/<run-id>.json`. Die Zeile in der TUI und die Karte in der Web UI
zeigen ein Badge (etwa `flow: review (2/6)` oder `flow: escalated`); ein Flow, der einen
Menschen braucht, wird in derselben Warnfarbe hervorgehoben wie ein veralteter Durchlauf.

- `reevesagents flow start --run <run> --dev <agent> --review <agent>` — hängt einen Flow an
  einen bestehenden Durchlauf. Beide Agenten müssen bereits zu diesem Durchlauf gehören;
  `--repo` zeigt standardmäßig auf das Arbeitsverzeichnis des Durchlaufs. Mit `--spec <file…>`
  reihst du Blöcke ein, die der Dev nach dem ersten ACCEPT erhält. `--replace` ersetzt nur
  einen abgeschlossenen (`escalated` oder `done`) Flow.
- `reevesagents flow status --run <run>` — Zustand, Rundenbudget, Commit unter Review,
  letztes Verdict, letzte Entscheidung, aktiver Hold und offene Incidents. Mit `--json` für Skripte.
- `reevesagents flow tick --run <run> --dry-run` — zeigt, was die Engine als Nächstes tun
  würde, ohne etwas zu senden oder zu schreiben. Ohne `--dry-run` wird der Schritt über die
  Idle-Prüfung ausgeführt; ein nicht sicher freier Pane wird abgelehnt.
- `reevesagents flow add-spec --run <run> --file <spec.json…>` — reiht weitere Arbeit nach
  dem Start ein. Ein strukturierter Block braucht `requirements` und `checks`; `--markdown <file…>`
  fügt bewusst einen unstrukturierten Brief mit Warnung hinzu.
- `reevesagents flow drop-spec --run <run> --id <spec> --yes` — entfernt einen noch nicht
  gesendeten Block (`--reason <text>` wird protokolliert). Bereits gesendete Blöcke lassen
  sich nicht entfernen. Bei einem importierten Plan gehört die Warteschlange dem Plan; nutze
  dort `flow plan set --item <id> --status skipped`.
- `reevesagents flow pause --run <run>` / `reevesagents flow resume --run <run>` — parkt den
  Flow und nimmt ihn wieder auf. Ein pausierter Flow wird nie getickt und sendet nichts; bei
  einem eskalierten Flow vergibt `resume` ein frisches Rundenbudget.
- `reevesagents flow stop --run <run> --yes` — schließt den Flow endgültig. Die Datei bleibt
  für `flow status` und `flow logs` erhalten; ohne `--yes` wird der Befehl verweigert.
- `reevesagents flow notes --run <run> [--head <sha>] [-r <N>] [--json]` — liest die
  Review-Befunde aus `~/.reeves/flows/<run-id>/notes/<head>-r<N>.md`. Geheimnisse und absolute
  Pfade werden entfernt.
- `reevesagents flow logs --run <run> [-n 20] [--json]` — das Flow-Protokoll (Übergänge,
  Dispatches, Verdicts, Ablehnungen, Eskalationen), niemals mit Prompt-Text.
- `reevesagents flow incidents list --run <run>` — zeigt offene Incidents mit Eigentümer,
  Schweregrad, Alter, Anzahl und Belegen. `claim`, `ack` (bestätigt Übernahme, löst aber nicht
  auf) und `resolve --note <what changed>` verwalten sie. Warnungen gehen an den Orchestrator;
  Blocker geben ihm zehn Minuten für ein ACK und erzeugen danach eine menschliche Freigabe.
- **Fragen von Agenten:** `flow status` zeigt `agent question <agent>: <text>`. Antworte
  direkt im Pane des Agenten; der Flow drückt keine Tasten für dich. Bleibt eine Frage 20
  Minuten unbeantwortet, eskaliert sie einmal als `question_unanswered`.
- **Unterbrochene Sendungen:** `submit_retry` und `dispatch_retry_enter` dokumentieren
  Enter-Wiederholungen, ohne denselben Prompt zweimal einzufügen. Kann Enter nicht bestätigt
  werden, erscheint `dispatch_unconfirmed`; eine unklare Zustellung wird zu `dispatch_unresolved`.
- **Externer Treiber:** Im Produkt tickt nichts selbst. Ein Timer (`reeves-flow-tick.timer`)
  oder Cron-Job führt `reevesagents flow tick --all` aus und sendet höchstens einen Prompt pro
  Durchlauf. Auch manuelles `flow tick --run <id>` oder MCP `flow_step` bewegen einen Flow.
- **Typische Stoppgründe in `flow logs`:** `review_unsubstantiated` (Review ohne Befund),
  `composer_dirty` (fremder Text im Eingabefeld), `target_not_ready` (Pane noch nicht bereit),
  `dispatch_unconfirmed` (Prompt eingefügt, aber Start nicht bestätigt). Ein Flow ohne
  lebenden Durchlauf wird als `orphaned` geparkt.

### Was du in der Web UI siehst

Die Schaltfläche **Logs** im Header öffnet das Benachrichtigungsprotokoll mit Filtern für
Durchlauf, Art und Schweregrad, „Nur ungelesen“ und *Alle als gelesen markieren*. Das
Plan-Icon auf einer Durchlaufkarte öffnet den Plan (`done/total`, Wartepunkte und Details je
Eintrag). Eine Karte mit ungelesenen Meldungen pulsiert für `agent_pulse_ms` (`0` schaltet
das Pulsieren aus).

### Das Benachrichtigungsprotokoll

Ereignisse landen anhängend unter `~/.reeves/notifications.jsonl` (`0600`, rotiert bei 2000
Ereignissen oder 2 MiB):

- `reevesagents notifications list [--run <id>] [--unread] [--kind <kind>] [--severity <level>] [--limit N] [--before <seq>] [--json]`
- `reevesagents notifications read [--seq N] [--json]`

`severity` ist `error`, `warn` oder `info`; `kind` beschreibt das Ereignis (etwa
`flow.escalated`, `flow.review_timeout`, `plan.item_done`, `plan.item_blocked`). Die Flow-
und Plan-Arten sind dem Produkt vorbehalten; über die Ingest-Route gespeicherte Einträge
tragen immer `source: external`. Abrufbar auch über `GET /api/notifications` und `GET /api/state`.

### Wenn der Flow eskaliert

Eine Eskalation ist nie still: Der Tick erzeugt **eine Freigabe** (`flow escalated: <reason>`),
die unter Approvals in der TUI und in der Web UI erscheint.

- **Approve** legt den Eintrag zurück in `queued`, setzt den Rundenzähler auf Null und bringt
  den Flow zurück auf `idle`.
- **Deny** schließt den Flow als `done` (`close_reason` enthält Grund und Notiz) und markiert
  den Eintrag als `skipped`.

Pro Eskalation gibt es genau eine Freigabe; erst nach `flow resume` und einer neuen Eskalation
entsteht eine neue Entscheidung.

### Maschinentokens werden nicht übersetzt

Prompts sind Englisch. Die Maschinentokens — `VERDICT: ACCEPT|CHANGES_REQUESTED`,
`BLOCKER|MAJOR|MINOR`, `file:line`, `no findings` — sind Teil des Vertrags und werden in
keiner Sprache übersetzt. Der Parser akzeptiert zusätzlich das ältere `ВЕРДИКТ:`.

### Zustand und Wiederherstellung

Der Flow-Zustand liegt unter `<registry>/flows/<run-id>.json`, Plan und Notes unter
`<registry>/flows/<run-id>/`. Standard für `<registry>` ist `~/.reeves`; `REEVES_REGISTRY`
wählt ein anderes Verzeichnis. Stoppe vor Upgrades oder Wiederherstellungen den externen
Scheduler und alle manuellen Schritte und sichere Registry und Repository. Ungültiges JSON
wird als Fehler gemeldet statt still zurückgesetzt. Prüfe bei einem pausierten oder
blockierten Flow zuerst `flow status`, `flow logs` und `flow incidents list`.

### Plan-Workflow und geplante Ausführung

`reevesagents flow plan …` spiegelt die Checkliste in `docs/implementation-plan.md` nach
`~/.reeves/flows/<run-id>/plan.json`. Das Dokument bestimmt, welche Einträge existieren; der
Spiegel bestimmt ihren Zustand. Nur beim **ersten Import** werden bereits gesetzte `[x]` als
`done` übernommen; später werden Abweichungen als Konflikt gemeldet.

- `reevesagents flow plan import --run <run> --file docs/implementation-plan.md [--dry-run]` —
  importiert oder re-importiert den Plan (Pfad muss im Repository liegen; Exit-Code 3 bei Konflikten).
- `reevesagents flow plan --run <run> [--json]` — zeigt Fortschritt (`done/total`), offene
  Buckets (`needs_brief`, `blocked_owner`, `missing`, Konflikte) und den nächsten Eintrag.
- `reevesagents flow plan attach --run <run> --item P1.7.1 --spec docs/briefs/P1.7.1.json [--queue]` —
  hängt einen validierten Brief als Snapshot an (empfohlener Ort: `docs/briefs/`).
- `reevesagents flow plan status --item P1.7.1 [--run <run>] [--json]` — Status, Commit,
  Runden, Notes-Verweis und Brief eines Eintrags.
- `reevesagents flow plan next --run <run> [--json]` — zeigt nur lesend den nächsten Eintrag;
  der nächste Tick versendet ihn.
- `reevesagents flow plan set --run <run> --item P1.7.1 --status <status> [--yes] [--note <text>]` —
  verschiebt einen Eintrag manuell (`done` und `skipped` brauchen `--yes`).

Drei Annahmen über dein Repository: Es muss ein Git-Repo mit mindestens einem Commit sein,
jeder Commit gilt als Arbeit (Plane und Briefs deshalb vor `flow start` oder bei pausiertem
Flow committen), und Briefs müssen im Repository liegen. Ein Plan wartet bei fehlendem Brief
oder blockiertem Eintrag; er eskaliert bei `review_timeout`, `rounds_exhausted`,
`total_rounds_exhausted` oder `review_unsubstantiated`. `--max-rounds` begrenzt einen
Eintrag, `--max-total-rounds` den gesamten Flow.

### Wenn ein Eintrag in `in_work` festhängt

Wurde ein Commit nie gereviewed, lässt sich eine verlorene Runde mit fünf Befehlen freigeben:

```bash
reevesagents flow pause --run <id>
reevesagents flow plan --run <id>
reevesagents flow release-round --run <id> --reason "the commit was never reviewed"
reevesagents flow resume --run <id>
reevesagents flow tick --run <id>
```

`flow release-round` funktioniert nur im Zustand `paused`, wenn keine Review-Anfrage aktiv
ist, und setzt den Eintrag mit Protokolleintrag auf `queued` zurück.

### Plan-Badges auf der Durchlaufkarte lesen

Der Chip selbst ist nicht klickbar; das kleine **Plan**-Icon daneben öffnet den Plan.

- **`flow: plan 1/3`** (bernsteinfarben): der Flow arbeitet seinen Plan ab.
- **`flow: done 3/3`** (grün): der Plan ist abgeschlossen.
- **`flow: needs attention`** (rot): etwas wartet auf dich (Eskalation, `review_timeout`,
  fehlender Brief, blockierter Eintrag oder unbestätigter Dispatch).
- **`flow: paused (1/3)`** und **`flow: closed`** (neutral): pausiert bzw. geschlossen.

## Gespeichertes Preset prüfen

Vor dem Start eines gespeicherten Teams zeigt dieser Befehl die Konfiguration jedes Agenten:

```sh
reevesagents show-preset my-team
reevesagents show-preset my-team --json
```

Die Textausgabe listet Beschreibung, Lead und Worker mit Nickname, Provider, Modell, Effort,
Auth-Modus, Berechtigungen und Arbeitsverzeichnis auf; `--json` gibt das gespeicherte
Preset-Objekt inklusive Prompts zurück.

## Kosten niedrig halten

- Setz ein günstiges oder kostenloses Modell als Router davor und lass es das teure nur
  dann wecken, wenn eine Aufgabe das wirklich verdient.
- Routine-Code und Tests sind genau das, wofür die günstigeren Modelle da sind. Heb dir
  das große fürs Planen und Entwerfen auf, statt es fürs Boilerplate-Tippen zu bezahlen.
- Und was immer dich das kostet: Es ist die ganz normale Abrechnung deiner Provider.
  ReevesAgents selbst legt nichts obendrauf.

## Wenn etwas hakt

- Fang mit `reevesagents doctor` an, denn meist nennt es dir das Problem direkt: Node,
  tmux, der State-Ordner und jede Provider-CLI werden geprüft.
- **tmux fehlt:** Installiere es (`brew install tmux` oder `apt install tmux`) und lass
  es dir von doctor bestätigen.
- **Ein Provider wird nicht erkannt:** Prüfe, ob seine CLI installiert ist und ob die ausführbare Datei in deinem `PATH` liegt. Führe dann `reevesagents doctor` erneut aus.
- **Ein erkannter Provider kommt nach dem Start nicht weiter:** Prüfe mit `reevesagents peek <agent-id>`, ob der Provider auf dem Anmeldebildschirm wartet. Melde dich gegebenenfalls über die CLI des Providers an.
- **Die Web UI meldet fehlende Pakete:** Die optionalen Module `ws` und
  `@lydell/node-pty` wurden bei der Installation übersprungen. Eine gewöhnliche
  Neuinstallation bringt sie zurück.
- **Port bereits in Benutzung:** Da ist nichts kaputt. `reevesagents web` nimmt einfach
  den nächsten freien Port und gibt die URL aus. Übergib `--port <n>`, wenn dir der
  Port nicht egal ist.
- Mehr Details unter [Fehlerbehebung](https://reevesagents.com/de/docs/#troubleshooting).

## Wie es weitergeht

- [Doku-Übersicht](README.md): der vollständige Dokumentationsindex.
- [Befehle](https://reevesagents.com/de/docs/#commands): jeder Subcommand mit allen Flags.
- [Agent-Control](https://reevesagents.com/de/docs/#agent-control): das vollständige Opt-in-Modell.
- [Konfiguration](https://reevesagents.com/de/docs/#configuration): was unter `~/.reeves` liegt.
- [docs/mcp.md](mcp.md): das Agent-Control-Design und die Tool-Liste.
