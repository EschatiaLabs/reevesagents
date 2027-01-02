# Guide utilisateur ReevesAgents

[English](GUIDE.md) · [Deutsch](GUIDE.de.md) · **Français** · [Español](GUIDE.es.md) · [Português](GUIDE.pt.md) · [Italiano](GUIDE.it.md) · [Türkçe](GUIDE.tr.md) · [Русский](GUIDE.ru.md) · [简体中文](GUIDE.zh-Hans.md) · [العربية](GUIDE.ar.md)

Ce guide vous emmène d'une installation toute fraîche jusqu'au moment où un
agent fait tourner les autres pour vous. Le jour où il vous faut plutôt chaque
commande et chaque option, tout est recensé dans le [guide en ligne](https://reevesagents.com/fr/docs/).

## Qu'est-ce que ReevesAgents

- Un espace de travail libre et local où vos agents de programmation d'IA
  (Claude Code, Codex, Hermes, Oh My Hermes, DeepSeek, Kimi, Gemini CLI, Antigravity CLI, Cline CLI, Crush,
  Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI,
  Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI,
  Rovo CLI, Amp, Auggie CLI et d'autres) travaillent côte à côte sur votre machine.
- Un agent peut créer et piloter les autres via MCP. Par exemple, une session
  Claude Code peut faire travailler des agents Codex et Claude Code sur des
  tâches distinctes.
- Vous pouvez aussi utiliser ReevesAgents comme un espace de travail normal :
  lancez les agents que vous voulez et continuez d'en ajouter avec
  `reevesagents add`. Ils restent côte à côte, et personne ne pilote personne
  tant que vous n'activez pas le MCP.
- Il se pose sur les CLI que vous avez déjà, si bien que chaque connexion reste
  exactement là où elle a toujours été. ReevesAgents ne détient jamais de clé
  API et ne touche jamais à votre trafic de modèles.
- Tout son état tient dans un peu de JSON sous `~/.reeves`. Aucune base de
  données à faire tourner, aucune image Docker à récupérer, rien qui traîne en
  arrière-plan.

## Avant de commencer

- macOS, Linux ou Windows 10 1809+ (le Windows natif passe par le runtime winmux (ConPTY) intégré ; WSL fonctionne aussi).
- Node.js 22.12 ou plus récent.
- tmux 3.0 ou plus récent (inutile sur Windows natif ; winmux est fourni avec reevesagents).
- Au moins une CLI de fournisseur installée et authentifiée : Claude Code,
  Codex, OpenCode, Hermes, Oh My Hermes, Kimi, DeepSeek, Pi, Qwen, Aider, Gemini CLI, Antigravity CLI,
  Cline CLI, Crush, Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build,
  Kiro CLI, Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI,
  Cursor CLI, Rovo CLI, Amp ou Auggie CLI.

## Outils

- Cinq outils complètent les CLI de code : Perplexity CLI (recherche
  web), Google Colab CLI (runtimes CPU, GPU et TPU), Firebase CLI (hébergement d'applications web), Hugging Face CLI (modèles
  et jeux de données sur le Hub) et Ollama (modèles locaux et cloud). Les agents
  les lancent depuis leur propre shell.
- `reevesagents tools` indique lesquels sont installés et si vous êtes connecté
  (pour Ollama : si le serveur répond), avec un rôle et un exemple de commande
  pour chacun. Ajoutez `--json` pour les scripts.
- Un agent avec le MCP attaché appelle `list_tools` pour obtenir la même
  liste.
- Configuration de Firebase, une seule fois : `npm install -g firebase-tools`, puis
  `firebase login`, puis `firebase init hosting` dans le dossier du projet. Vous pouvez
  ensuite demander à n'importe quel agent de mettre l'application en ligne, et il vous
  donne un lien d'aperçu Firebase Hosting. Le lien est public et expire au bout de
  7 jours avec la commande d'exemple.

## Installation et vérification

- Installez-le avec Homebrew : `brew install mertkayacs/reevesagents/reevesagents`,
  ou globalement avec un gestionnaire de paquets Node comme pnpm : `pnpm add -g reevesagents`
- Vérifiez votre machine : `reevesagents doctor` (contrôle Node, tmux, le dossier
  d'état et les CLI de fournisseurs qu'il détecte).
- Lancez-le : `reevesagents`
- Vous préférez npm, Yarn, Bun ou npx ? Consultez [Installation](https://reevesagents.com/fr/docs/#install)
  dans le guide en ligne.

## Votre première exécution

Le plus rapide à reproduire, c'est la ligne de commande. Une exécution réunit un
agent pilote et autant de workers que vous voulez, chaque agent s'écrivant
`provider[:nickname[:model]]` :

```sh
reevesagents spawn claude-code:lead codex:worker \
  --name "first run" \
  --prompt "Say hello and list the files in this folder."
```

- `claude-code:lead` est le pilote, `codex:worker` un worker. Sans agent nommé,
  l'exécution lance le premier fournisseur installé dans l'ordre du registre, celui
  dans lequel `reevesagents providers` les liste, et échoue si aucun n'est installé.
- `--name` étiquette l'exécution, `--cwd` fixe le dossier de travail (par défaut
  là où vous êtes), et `--prompt` est collé dans chaque agent.

Vous préférez un démarrage visuel ? Lancez `reevesagents` pour la TUI ou
`reevesagents web` pour la Web UI locale, et créez l'exécution directement
depuis l'interface.

Pas envie de planifier toute l'équipe à l'avance ? Lancez un seul agent et
agrandissez l'espace de travail au fur et à mesure. `add` rejoint votre
exécution la plus récente, il n'y a donc aucun id d'exécution à recopier :

```sh
reevesagents spawn claude-code:lead
reevesagents add codex:worker
```

## Les cinq façons de l'utiliser

Cinq surfaces mènent aux mêmes exécutions, à vous de prendre celle qui convient
sur le moment :

- **TUI** (`reevesagents`) : l'application terminal où la plupart des gens
  passent leurs journées. Tout y est menu, alors les flèches du clavier
  suffisent.
- **Web UI** (`reevesagents web`) : les mêmes exécutions sur une seule page de
  navigateur, avec une vue en direct dans n'importe quel agent. Elle ne répond
  jamais ailleurs qu'en loopback.
- **CLI** (`reevesagents spawn`, `runs`, `peek`, `open`, `stop`) : pour les
  scripts, ou pour les jours où vous préférez taper plutôt que cliquer.
- **tmux** : là où les agents vivent pour de bon. Comme chacun est une vraie CLI
  dans son propre panneau, fermer la TUI ou la Web UI n'interrompt jamais
  personne.
- **Contrôle d'agent** (`reevesagents attach <cli>`) : le MCP opt-in qui permet à
  un agent de piloter les autres. La section suivante le déroule pas à pas.

## Laissez un agent en piloter d'autres

C'est la fonctionnalité centrale, et elle reste désactivée tant que vous ne
l'activez pas.

- Activez-la pour votre CLI avec `reevesagents attach cc`, ou lancez un
  simple `reevesagents attach` pour connecter toutes les CLI installées capables
  de l'héberger. L'écran **Contrôle d'agent** de la TUI et de la Web UI fait
  exactement la même chose.
- `reevesagents hosts` vous dit où vous en êtes : toutes les CLI de la machine,
  et lesquelles sont connectées.
- Redémarrez ensuite cette CLI une fois, parce que les outils ne sont chargés
  qu'au démarrage de session (c'est du MCP tout à fait standard, la façon
  habituelle pour un outil d'agent d'exposer des commandes à un autre).
- À partir de là, votre agent peut mettre un nouvel agent sur une tâche, taper
  dedans, lire ce qu'il fait, et approuver ou refuser tout ce qu'il demande.

Un exemple concret : attachez Claude Code, redémarrez-le, et depuis une seule
session Claude Code vous pouvez lancer un agent Codex sur une issue et un second
agent Claude Code sur une autre, puis observer et diriger les deux.

- Les CLI qui peuvent héberger cela aujourd'hui : cc, codex, kimi, qwen,
  opencode, hermes, agy, grok. OpenCode s'attache de la même façon, avec `reevesagents attach opencode` ou un simple `reevesagents attach`.
- Les workers ne reçoivent pas ces outils par défaut ; un worker ne peut donc pas
  lancer d'autres agents. Pour qu'un worker pilote ses propres sous-agents,
  attachez aussi le MCP à la CLI de ce worker.
- Pour vous déconnecter plus tard : `reevesagents detach cc`.

## Tâches quotidiennes

- Voyez ce qui tourne : `reevesagents runs` (ajoutez `--json` pour les scripts).
- Observez un agent sans quitter votre shell : `reevesagents peek <agent> -n 40`.
- Attendez qu’un agent termine au lieu de vérifier son état en boucle : `reevesagents wait <agent> --timeout 300`
  attend que le panneau soit inactif, puis affiche une seule fois les dernières lignes.
  Codes de sortie : 0 inactif, 1 délai dépassé, 2 aucune indication d’activité fiable chez le
  fournisseur, 3 l’agent ou son panneau n’est plus disponible.
- Sautez dans le panneau tmux d'un agent : `reevesagents open <agent>`.
- Arrêtez une exécution entière : `reevesagents stop <run> --yes`.
- Arrêtez un seul agent : `reevesagents kill <agent> --yes`.
- Voyez ce que les agents demandent : `reevesagents approvals`, puis
  `approve <id>` ou `deny <id>`.
- `stop` et `kill` mettent fin au travail, et les commandes `delete` suppriment
  les enregistrements terminés. Toutes refusent de s'exécuter sans `--yes`.

## Exécuter un flow dev -> review -> fix

Un flow attache la boucle dev -> review -> fix à une exécution et conserve son état dans
`~/.reeves/flows/<run-id>.json`. La ligne de la TUI et la carte de la Web UI affichent un
badge (par exemple `flow: review (2/6)` ou `flow: escalated`) ; un flow qui attend une action
humaine apparaît dans la même couleur d'alerte qu'une exécution périmée.

- `reevesagents flow start --run <run> --dev <agent> --review <agent>` — attache un flow à
  une exécution existante. Les deux agents doivent déjà appartenir à cette exécution ;
  `--repo` pointe par défaut vers le dossier de travail de l'exécution. `--spec <file…>` met
  en file les blocs envoyés au dev après le premier ACCEPT. `--replace` ne remplace qu'un flow
  terminé (`escalated` ou `done`).
- `reevesagents flow status --run <run>` — état, budget de tours, commit examiné, dernier
  verdict, dernière décision, blocage actif (`hold`) et incidents ouverts. Ajoutez `--json`
  pour les scripts.
- `reevesagents flow tick --run <run> --dry-run` — affiche la prochaine action sans rien
  envoyer ni écrire. Sans `--dry-run`, le moteur vérifie que le panneau est libre avant de
  coller.
- `reevesagents flow add-spec --run <run> --file <spec.json…>` — ajoute du travail après le
  démarrage. Un bloc structuré exige `requirements` et `checks` ; `--markdown <file…>` ajoute
  volontairement un brief non structuré avec un avertissement.
- `reevesagents flow drop-spec --run <run> --id <spec> --yes` — retire un bloc pas encore
  envoyé (`--reason <text>` est journalisé). Un bloc déjà envoyé ne peut plus être retiré.
  Avec un plan importé, utilisez plutôt `flow plan set --item <id> --status skipped`.
- `reevesagents flow pause --run <run>` / `reevesagents flow resume --run <run>` — met le
  flow en pause puis le reprend. Un flow en pause n'est jamais déclenché et n'envoie rien ; sur
  un flow escaladé, `resume` accorde un nouveau budget de tours.
- `reevesagents flow stop --run <run> --yes` — ferme définitivement le flow. Le fichier est
  conservé pour `flow status` et `flow logs` ; la commande refuse de tourner sans `--yes`.
- `reevesagents flow notes --run <run> [--head <sha>] [-r <N>] [--json]` — lit les constats
  de revue dans `~/.reeves/flows/<run-id>/notes/<head>-r<N>.md`. Les secrets et chemins absolus
  sont retirés.
- `reevesagents flow logs --run <run> [-n 20] [--json]` — journal du flow (transitions,
  envois, verdicts, refus, escalades), sans jamais contenir le texte d'un prompt.
- `reevesagents flow incidents list --run <run>` — liste les incidents ouverts avec
  propriétaire, gravité, âge, compteur et preuves. `claim`, `ack` (prise en charge sans
  résolution) et `resolve --note <what changed>` permettent de les traiter. Les avertissements
  vont à l'orchestrateur ; les bloqueurs lui laissent dix minutes pour un ACK puis créent une
  approbation humaine.
- **Quand un agent pose une question :** `flow status` affiche `agent question <agent>: <text>`.
  Répondez dans son panneau ; le flow n'envoie jamais de touches à votre place. Sans réponse
  après 20 minutes, elle escalade une fois en `question_unanswered`.
- **Envois interrompus :** `submit_retry` et `dispatch_retry_enter` tracent les tentatives
  d'appui sur Entrée sans jamais recoller le même prompt. Si Entrée n'est pas confirmé,
  `dispatch_unconfirmed` apparaît ; une livraison ambiguë devient `dispatch_unresolved`.
- **Pilote externe :** rien dans le produit ne se déclenche tout seul. Un timer
  (`reeves-flow-tick.timer`) ou cron lance `reevesagents flow tick --all` et envoie au plus un
  prompt par passage. Un `flow tick --run <id>` manuel ou MCP `flow_step` avance aussi un flow.
- **Motifs d'arrêt fréquents dans `flow logs` :** `review_unsubstantiated` (revue sans
  constat), `composer_dirty` (texte étranger dans le champ de saisie), `target_not_ready`
  (panneau pas encore prêt), `dispatch_unconfirmed` (prompt collé mais démarrage non confirmé).
  Un flow dont l'exécution n'existe plus passe en `orphaned`.

### Ce que vous voyez dans la Web UI

Le bouton **Logs** de l'en-tête ouvre le journal des notifications avec des filtres par
exécution, type, gravité, « non lus uniquement » et *Tout marquer comme lu*. L'icône de plan
sur une carte ouvre le plan (`done/total`, éléments en attente et détails). Une carte avec des
messages non lus pulse pendant `agent_pulse_ms` (`0` désactive l'animation).

### Le journal des notifications

Chaque événement est ajouté à `~/.reeves/notifications.jsonl` (`0600`, rotation à 2000
événements ou 2 Mio) :

- `reevesagents notifications list [--run <id>] [--unread] [--kind <kind>] [--severity <level>] [--limit N] [--before <seq>] [--json]`
- `reevesagents notifications read [--seq N] [--json]`

`severity` vaut `error`, `warn` ou `info` ; `kind` indique l'événement (`flow.escalated`,
`flow.review_timeout`, `plan.item_done`, `plan.item_blocked`, etc.). Les types flow et plan
sont réservés au produit ; les événements ingérés sont toujours marqués `source: external`.
Lisible aussi via `GET /api/notifications` et `GET /api/state`.

### Quand le flow escalade

Une escalade n'est jamais silencieuse : le tick crée **une approbation** (`flow escalated: <reason>`)
visible dans Approvals de la TUI et dans la Web UI.

- **Approve** remet l'élément en `queued`, remet le compteur de tours à zéro et ramène le flow
  à `idle`.
- **Deny** ferme le flow en `done` (avec `close_reason` et votre note) et marque l'élément en
  `skipped`.

Une escalade crée une seule approbation ; une nouvelle décision n'apparaît qu'après un
`flow resume` suivi d'une nouvelle escalade.

### Les jetons machine ne sont pas traduits

Les prompts sont en anglais. Les jetons machine — `VERDICT: ACCEPT|CHANGES_REQUESTED`,
`BLOCKER|MAJOR|MINOR`, `file:line`, `no findings` — font partie du contrat et ne sont jamais
traduits. Le parseur accepte encore l'ancienne orthographe `ВЕРДИКТ:`.

### État et reprise

L'état du flow est stocké sous `<registry>/flows/<run-id>.json`, le plan et les notes sous
`<registry>/flows/<run-id>/`. Par défaut `<registry>` vaut `~/.reeves` ; `REEVES_REGISTRY`
permet de choisir un autre répertoire. Arrêtez le planificateur externe et toute étape
manuelle avant une mise à jour ou une restauration, puis sauvegardez le registre et le dépôt.
Un JSON invalide renvoie une erreur au lieu d'être réinitialisé. Inspectez d'abord
`flow status`, `flow logs` et `flow incidents list`.

### Flux de plan et exécution planifiée

`reevesagents flow plan …` reflète la liste de tâches de `docs/implementation-plan.md` dans
`~/.reeves/flows/<run-id>/plan.json`. Le document définit les éléments existants et le miroir
leur état. Seul le **premier import** reprend les cases `[x]` déjà cochées comme `done` ; par
la suite, un désaccord est signalé comme conflit.

- `reevesagents flow plan import --run <run> --file docs/implementation-plan.md [--dry-run]` —
  importe ou réimporte le plan (le chemin doit rester dans le dépôt ; code de sortie 3 en cas de conflit).
- `reevesagents flow plan --run <run> [--json]` — progression (`done/total`), éléments en
  attente (`needs_brief`, `blocked_owner`, `missing`, conflits) et élément suivant.
- `reevesagents flow plan attach --run <run> --item P1.7.1 --spec docs/briefs/P1.7.1.json [--queue]` —
  attache un brief validé en instantané (emplacement conseillé : `docs/briefs/`).
- `reevesagents flow plan status --item P1.7.1 [--run <run>] [--json]` — état, commit, tours,
  notes et brief d'un élément.
- `reevesagents flow plan next --run <run> [--json]` — lit seulement le prochain élément ; le
  tick suivant l'envoie.
- `reevesagents flow plan set --run <run> --item P1.7.1 --status <status> [--yes] [--note <text>]` —
  met à jour un élément à la main (`done` et `skipped` exigent `--yes`).

Trois hypothèses sur le dépôt : ce doit être un dépôt git avec au moins un commit, tout commit
est traité comme du travail (commitez plan et briefs avant `flow start` ou pendant une pause),
et les briefs doivent vivre dans le dépôt. Un plan attend s'il manque un brief ou si un
élément est bloqué ; il escalade sur `review_timeout`, `rounds_exhausted`,
`total_rounds_exhausted` ou `review_unsubstantiated`. `--max-rounds` limite un élément et
`--max-total-rounds` tout le flow.

### Quand un élément reste bloqué en `in_work`

Si un commit n'a jamais été relu, cinq commandes libèrent le tour perdu :

```bash
reevesagents flow pause --run <id>
reevesagents flow plan --run <id>
reevesagents flow release-round --run <id> --reason "the commit was never reviewed"
reevesagents flow resume --run <id>
reevesagents flow tick --run <id>
```

`flow release-round` exige l'état `paused` sans revue en cours, et remet l'élément en `queued`
avec une entrée dans le journal.

### Lire les badges de plan sur une carte d'exécution

La puce n'est pas cliquable ; la petite icône **Plan** à côté ouvre le plan.

- **`flow: plan 1/3`** (ambre) : le flow avance dans son plan.
- **`flow: done 3/3`** (vert) : le plan est terminé.
- **`flow: needs attention`** (rouge) : une action est attendue (escalade, `review_timeout`,
  brief manquant, élément bloqué ou envoi non confirmé).
- **`flow: paused (1/3)`** et **`flow: closed`** (neutre) : en pause ou fermé.

## Inspecter un preset enregistré

Avant de lancer une équipe enregistrée, vérifiez la configuration de chaque agent :

```sh
reevesagents show-preset my-team
reevesagents show-preset my-team --json
```

La sortie texte affiche la description puis le pilote et les workers avec leur surnom,
fournisseur, modèle, effort, mode d'authentification, permissions et dossier de travail ;
`--json` renvoie l'objet preset complet avec ses prompts.

## Maintenir les coûts bas

- Placez un modèle bon marché ou gratuit en amont comme routeur, et laissez-le
  réveiller le modèle cher seulement quand une tâche le mérite vraiment.
- Le code courant et les tests, c'est exactement ce pour quoi les petits modèles
  sont faits. Gardez le gros pour la planification et la conception, plutôt que
  de le payer à écrire du boilerplate.
- Quoi que tout cela vous coûte, c'est la facturation normale de vos
  fournisseurs. ReevesAgents, lui, n'ajoute rien par-dessus.

## En cas de problème

- Commencez par `reevesagents doctor`, parce qu'il met en général un nom sur le
  problème : Node, tmux, le dossier d'état et chaque CLI de fournisseur y
  passent.
- **tmux manquant :** installez-le (`brew install tmux` ou `apt install tmux`) et
  laissez doctor confirmer.
- **Un fournisseur n'est pas détecté :** vérifiez que sa CLI est installée et que son exécutable figure dans votre `PATH`. Relancez ensuite `reevesagents doctor`.
- **Un fournisseur détecté se bloque au lancement :** lancez `reevesagents peek <agent-id>` pour voir si le fournisseur attend sur un écran de connexion. Si c'est le cas, connectez-vous avec sa CLI.
- **La Web UI signale des paquets manquants :** les modules optionnels `ws` et
  `@lydell/node-pty` ont été sautés à l'installation. Une réinstallation normale
  les ramène.
- **Port déjà utilisé :** rien de grave, `reevesagents web` prend simplement le
  port libre suivant et affiche l'URL. Passez `--port <n>` si le numéro vous
  importe.
- Plus de détails dans [Dépannage](https://reevesagents.com/fr/docs/#troubleshooting).

## Où aller ensuite

- [Accueil de la doc](README.md) : l'index complet de la documentation.
- [Commandes](https://reevesagents.com/fr/docs/#commands) : chaque sous-commande et chaque flag.
- [Contrôle d'agent](https://reevesagents.com/fr/docs/#agent-control) : le modèle opt-in complet.
- [Configuration](https://reevesagents.com/fr/docs/#configuration) : ce qui vit sous `~/.reeves`.
- [docs/mcp.md](mcp.md) : la conception du Contrôle d'agent et la liste des outils.
