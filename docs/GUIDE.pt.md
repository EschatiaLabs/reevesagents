# Guia do Utilizador do ReevesAgents

[English](GUIDE.md) · [Deutsch](GUIDE.de.md) · [Français](GUIDE.fr.md) · [Español](GUIDE.es.md) · **Português** · [Italiano](GUIDE.it.md) · [Türkçe](GUIDE.tr.md) · [Русский](GUIDE.ru.md) · [简体中文](GUIDE.zh-Hans.md) · [العربية](GUIDE.ar.md)

Este guia acompanha-o desde uma instalação feita do zero até ao ponto em que
tem um agente a conduzir os restantes por si. Quando precisar de cada comando
e de cada opção, está tudo no [guia online](https://reevesagents.com/pt/docs/).

## O que é o ReevesAgents

- Um espaço de trabalho livre e local onde os seus agentes de código de IA
  (Claude Code, Codex, Hermes, Oh My Hermes, DeepSeek, Kimi, Gemini CLI, Antigravity CLI, Cline CLI, Crush,
  Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI,
  Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI,
  Rovo CLI, Amp, Auggie CLI e outros) trabalham lado a lado na sua máquina.
- Um agente pode criar e conduzir os outros através do MCP. Por exemplo, uma
  sessão de Claude Code pode pôr agentes Codex e Claude Code a trabalhar em
  tarefas separadas.
- Também pode usar o ReevesAgents como um espaço de trabalho normal: crie os
  agentes que quiser e continue a adicionar mais com `reevesagents add`. Ficam
  lado a lado, e ninguém controla ninguém até optar pelo MCP.
- Assenta em cima das CLIs que já tem, por isso cada início de sessão fica
  onde sempre esteve. O ReevesAgents nunca guarda uma chave de API e nunca
  toca no tráfego dos seus modelos.
- Todo o estado dele é um punhado de JSON em `~/.reeves`. Não há uma base de
  dados para manter nem um Docker para descarregar, e nada fica a correr em
  segundo plano.

## Antes de começar

- macOS, Linux ou Windows 10 1809+ (o Windows nativo roda pelo runtime winmux (ConPTY) embutido; WSL também serve).
- Node.js 22.12 ou mais recente.
- tmux 3.0 ou mais recente (não é necessário no Windows nativo; o winmux vem com o reevesagents).
- Pelo menos uma CLI de fornecedor instalada e com sessão iniciada: Claude Code,
  Codex, OpenCode, Hermes, Oh My Hermes, Kimi, DeepSeek, Pi, Qwen, Aider, Gemini CLI, Antigravity CLI,
  Cline CLI, Crush, Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build,
  Kiro CLI, Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI,
  Cursor CLI, Rovo CLI, Amp ou Auggie CLI.

## Ferramentas

- Cinco ferramentas acompanham as CLIs de programação: Perplexity CLI (pesquisa
  na web), Google Colab CLI (ambientes de execução com CPU, GPU e TPU), Firebase CLI
  (alojamento de aplicações web), Hugging Face CLI
  (modelos e conjuntos de dados no Hub) e Ollama (modelos locais e na nuvem). Os
  agentes executam-nas a partir da sua própria shell.
- `reevesagents tools` mostra quais estão instaladas e se tem a sessão iniciada
  (no Ollama: se o servidor responde), com a finalidade e um comando de exemplo
  de cada uma. Acrescente `--json` para scripts.
- Um agente com o MCP associado chama `list_tools` para obter a mesma lista.
- Configure o Firebase uma única vez: `npm install -g firebase-tools`, depois
  `firebase login` e, por fim, `firebase init hosting` na pasta do projeto. A partir daí
  pode pedir a qualquer agente que publique a aplicação, e ele dá-lhe uma ligação de
  pré-visualização do Firebase Hosting. A ligação é pública e expira ao fim de 7 dias com
  o comando de exemplo.

## Instalar e verificar

- Instale-o com o Homebrew: `brew install mertkayacs/reevesagents/reevesagents`,
  ou globalmente com um gestor de pacotes de Node como o pnpm: `pnpm add -g reevesagents`
- Verifique a sua máquina: `reevesagents doctor` (verifica o Node, o tmux, a
  pasta de estado e que CLIs de fornecedor consegue ver).
- Lance-o: `reevesagents`
- Prefere npm, Yarn, Bun ou npx? Consulte [Instalação](https://reevesagents.com/pt/docs/#install)
  no guia online.

## A sua primeira execução

A execução reproduzível mais rápida faz-se a partir da linha de comandos. Uma
execução tem um agente principal e os trabalhadores que quiser; cada agente
escreve-se como `provider[:nickname[:model]]`:

```sh
reevesagents spawn claude-code:lead codex:worker \
  --name "first run" \
  --prompt "Say hello and list the files in this folder."
```

- `claude-code:lead` é o principal e `codex:worker` é um trabalhador. Se não
  indicar nenhum agente, a execução inicia o primeiro fornecedor instalado pela ordem
  do registo, a mesma em que `reevesagents providers` os lista, e falha se nenhum
  estiver instalado.
- `--name` dá nome à execução, `--cwd` define a pasta de trabalho (por defeito,
  a pasta onde está) e `--prompt` é colado em cada agente.

Prefere um arranque visual? Execute `reevesagents` para a TUI ou
`reevesagents web` para a Web UI local e crie a execução a partir daí.

Não quer planear a equipa toda à partida? Crie um agente e faça crescer o
espaço de trabalho à medida que avança. O `add` junta-se à sua execução mais
recente, por isso não há nenhum id de execução para andar a copiar:

```sh
reevesagents spawn claude-code:lead
reevesagents add codex:worker
```

## Os cinco modos de utilização

Chega às mesmas execuções por cinco superfícies. Escolha a que servir o
momento:

- **TUI** (`reevesagents`): a aplicação de terminal onde a maioria das pessoas
  acaba por viver. Está tudo em menus, por isso as setas do teclado chegam.
- **Web UI** (`reevesagents web`): as mesmas execuções numa única página do
  browser, com uma vista em direto para dentro de qualquer agente. Nunca
  responde fora do loopback.
- **CLI** (`reevesagents spawn`, `runs`, `peek`, `open`, `stop`): para scripts,
  ou para os dias em que apetece mais escrever comandos do que andar em menus.
- **tmux**: é aqui que os agentes vivem de facto. Como cada um é uma CLI real
  no seu próprio painel, fechar a TUI ou a Web UI não interrompe ninguém.
- **Agent control** (`reevesagents attach <cli>`): o MCP opt-in que deixa um
  agente conduzir os restantes. A secção seguinte percorre-o passo a passo.

## Deixe um agente conduzir os restantes

Esta é a funcionalidade central, e fica desligada até ser você a ligá-la.

- Ligue-a com `reevesagents attach cc`, ou corra `reevesagents attach` sem
  argumentos para ligar todas as CLIs instaladas que a conseguem alojar. O
  ecrã **Agent control** da TUI e da Web UI faz exatamente o mesmo.
- `reevesagents hosts` mostra o ponto da situação: todas as CLIs da máquina e
  quais delas estão ligadas.
- Depois reinicie essa CLI uma vez, porque as ferramentas só são carregadas no
  arranque da sessão (isto é MCP puro e simples, a forma padrão de uma
  ferramenta de agente expor comandos a outra).
- A partir daí, o seu agente pode pôr um agente novo numa tarefa, escrever-lhe
  no prompt, ler o que ele anda a fazer e aprovar ou recusar o que ele pedir.

Um exemplo concreto: ligue o ReevesAgents ao Claude Code, reinicie-o e, de
dentro de uma sessão Claude Code, consegue criar um agente Codex numa issue e
um segundo agente Claude Code noutra, e depois observar e orientar ambos.

- As CLIs que hoje conseguem alojar isto: cc, codex, kimi, qwen, opencode,
  hermes, agy, grok. O OpenCode liga-se da mesma forma, com `reevesagents attach opencode` ou com um simples `reevesagents attach`.
- Os trabalhadores não recebem estas ferramentas por defeito, por isso um
  trabalhador não consegue criar mais agentes. Para deixar um trabalhador
  conduzir os seus próprios subagentes, ligue o MCP também à CLI desse
  trabalhador.
- Para desligar mais tarde: `reevesagents detach cc`.

## Tarefas do dia a dia

- Veja o que está a correr: `reevesagents runs` (acrescente `--json` para scripts).
- Observe um agente sem sair da sua shell: `reevesagents peek <agent> -n 40`.
- Espere que um agente termine em vez de consultar repetidamente o seu estado: `reevesagents wait <agent> --timeout 300`
  aguarda até que o painel fique inativo e depois mostra as últimas linhas uma única vez.
  Códigos de saída: 0 inativo, 1 tempo de espera esgotado, 2 o fornecedor não tem um sinal
  fiável de atividade, 3 o agente ou o seu painel já não está disponível.
- Entre no painel tmux de um agente: `reevesagents open <agent>`.
- Pare uma execução inteira: `reevesagents stop <run> --yes`.
- Pare um único agente: `reevesagents kill <agent> --yes`.
- Veja o que os agentes estão a pedir: `reevesagents approvals`, depois
  `approve <id>` ou `deny <id>`.
- `stop` e `kill` terminam trabalho, e os comandos `delete` removem registos
  terminados. Todos eles se recusam a correr sem `--yes`.

## Executar um flow dev -> review -> fix

Um flow associa o ciclo dev -> review -> fix a uma execução e guarda o seu estado em
`~/.reeves/flows/<run-id>.json`. A linha na TUI e o cartão na Web UI mostram uma etiqueta
(por exemplo `flow: review (2/6)` ou `flow: escalated`); um flow que precisa de intervenção
humana é destacado com a mesma cor de aviso de uma execução desatualizada.

- `reevesagents flow start --run <run> --dev <agent> --review <agent>` — associa um flow a uma
  execução existente. Ambos os agentes têm de pertencer já a essa execução e `--repo` aponta
  por defeito para a pasta de trabalho da execução. Acrescente `--spec <file…>` para colocar
  blocos em fila após o primeiro ACCEPT. `--replace` apenas reinicia um flow fechado
  (`escalated` ou `done`).
- `reevesagents flow status --run <run>` — estado, orçamento de rondas, commit em revisão,
  último veredicto, última decisão, espera ativa (`hold`) e incidentes abertos. Acrescente
  `--json` para scripts.
- `reevesagents flow tick --run <run> --dry-run` — mostra o que o motor faria a seguir sem
  enviar nem escrever nada. Sem `--dry-run`, confirma que o painel está livre antes de colar.
- `reevesagents flow add-spec --run <run> --file <spec.json…>` — coloca mais trabalho em fila
  depois de iniciar. Um bloco estruturado exige `requirements` e `checks`; `--markdown <file…>`
  adiciona propositadamente um brief não estruturado com aviso.
- `reevesagents flow drop-spec --run <run> --id <spec> --yes` — remove um bloco ainda não
  enviado (`--reason <text>` fica registado). Um bloco já enviado não pode ser removido. Com
  um plano importado, use `flow plan set --item <id> --status skipped`.
- `reevesagents flow pause --run <run>` / `reevesagents flow resume --run <run>` — pausa e
  retoma o flow. Em pausa não é executado nenhum tick nem nada é enviado; num flow escalado,
  `resume` atribui um novo orçamento de rondas.
- `reevesagents flow stop --run <run> --yes` — fecha o flow definitivamente. O ficheiro é
  mantido para `flow status` e `flow logs`; sem `--yes`, o comando recusa-se a correr.
- `reevesagents flow notes --run <run> [--head <sha>] [-r <N>] [--json]` — lê os apontamentos
  de revisão em `~/.reeves/flows/<run-id>/notes/<head>-r<N>.md`. Segredos e caminhos absolutos
  são removidos.
- `reevesagents flow logs --run <run> [-n 20] [--json]` — diário do flow (transições,
  envios, veredictos, recusas e escaladas), nunca incluindo o corpo de um prompt.
- `reevesagents flow incidents list --run <run>` — lista incidentes abertos com responsável,
  gravidade, idade, contagem e evidências. `claim`, `ack` (assume responsabilidade sem
  resolver) e `resolve --note <what changed>` gerem-nos. Avisos vão para o orquestrador;
  bloqueios dão-lhe dez minutos para ACK e depois criam uma aprovação humana.
- **Quando um agente faz uma pergunta:** `flow status` apresenta `agent question <agent>: <text>`.
  Responda no painel do agente; o flow nunca envia teclas por si. Se ficar sem resposta
  durante 20 minutos, escala uma vez como `question_unanswered`.
- **Envios interrompidos:** `submit_retry` e `dispatch_retry_enter` registam novas tentativas
  de Enter sem voltar a colar o mesmo prompt. Se o Enter não puder ser confirmado surge
  `dispatch_unconfirmed`; uma entrega ambígua torna-se `dispatch_unresolved`.
- **Controlador externo:** nada no produto faz tick sozinho. Um temporizador
  (`reeves-flow-tick.timer`) ou cron executa `reevesagents flow tick --all` e envia no máximo
  um prompt por passagem. Um `flow tick --run <id>` manual ou MCP `flow_step` também avança o
  flow.
- **Motivos frequentes em `flow logs`:** `review_unsubstantiated` (revisão sem constatações),
  `composer_dirty` (texto alheio na caixa de entrada), `target_not_ready` (painel ainda não
  pronto) e `dispatch_unconfirmed` (prompt colado mas arranque não confirmado). Um flow cuja
  execução já não existe fica em `orphaned`.

### O que vê na Web UI

O botão **Logs** no cabeçalho abre o diário de notificações com filtros por execução, tipo,
gravidade, «apenas não lidas» e *Marcar tudo como lido*. O ícone de plano num cartão abre o
plano (`done/total`, itens em espera e detalhes). Um cartão com novidades não lidas pulsa
durante `agent_pulse_ms` (`0` desativa a pulsação).

### O diário de notificações

Cada evento é acrescentado a `~/.reeves/notifications.jsonl` (`0600`, rodado aos 2000 eventos
ou 2 MiB):

- `reevesagents notifications list [--run <id>] [--unread] [--kind <kind>] [--severity <level>] [--limit N] [--before <seq>] [--json]`
- `reevesagents notifications read [--seq N] [--json]`

`severity` é `error`, `warn` ou `info`; `kind` indica o que aconteceu (`flow.escalated`,
`flow.review_timeout`, `plan.item_done`, `plan.item_blocked`, etc.). Os tipos de flow e plano
são exclusivos do produto; eventos ingeridos levam sempre `source: external`. Também acessível
em `GET /api/notifications` e `GET /api/state`.

### Quando o flow escala

Uma escalada nunca é silenciosa: o tick cria **uma aprovação** (`flow escalated: <reason>`)
que surge em Approvals na TUI e na Web UI.

- **Approve** devolve o item a `queued`, repõe o contador de rondas a zero e regressa o flow a
  `idle`.
- **Deny** fecha o flow como `done` (com `close_reason` e a sua nota) e marca o item como
  `skipped`.

Uma escalada cria uma única aprovação; só após `flow resume` e nova escalada existe outra
decisão.

### Os tokens de máquina não são traduzidos

Os prompts estão em inglês. Os tokens de máquina — `VERDICT: ACCEPT|CHANGES_REQUESTED`,
`BLOCKER|MAJOR|MINOR`, `file:line`, `no findings` — fazem parte do contrato e nunca são
traduzidos. O parser continua a aceitar a grafia antiga `ВЕРДИКТ:`.

### Estado e recuperação

O estado do flow fica em `<registry>/flows/<run-id>.json`, e o plano e as notas em
`<registry>/flows/<run-id>/`. Por defeito `<registry>` é `~/.reeves`; `REEVES_REGISTRY`
escolhe outro diretório. Pare o agendador externo e quaisquer passos manuais antes de
atualizar ou restaurar, e faça cópia de segurança do registo e do repositório. Um JSON
inválido reporta erro em vez de reiniciar o estado. Verifique primeiro `flow status`,
`flow logs` e `flow incidents list`.

### Fluxo de plano e execução agendada

`reevesagents flow plan …` espelha a lista de `docs/implementation-plan.md` em
`~/.reeves/flows/<run-id>/plan.json`. O documento define que itens existem e o espelho o seu
estado. Apenas a **primeira importação** aceita os `[x]` já marcados como `done`; depois
disso, divergências são assinaladas como conflito.

- `reevesagents flow plan import --run <run> --file docs/implementation-plan.md [--dry-run]` —
  importa ou reimporta o plano (o caminho tem de ficar dentro do repositório; código de saída 3 em caso de conflito).
- `reevesagents flow plan --run <run> [--json]` — progresso (`done/total`), listas em espera
  (`needs_brief`, `blocked_owner`, `missing`, conflitos) e próximo item.
- `reevesagents flow plan attach --run <run> --item P1.7.1 --spec docs/briefs/P1.7.1.json [--queue]` —
  anexa um brief validado como snapshot (local recomendado: `docs/briefs/`).
- `reevesagents flow plan status --item P1.7.1 [--run <run>] [--json]` — estado, commit,
  rondas, notas e brief de um item.
- `reevesagents flow plan next --run <run> [--json]` — apenas lê o próximo item; o tick
  seguinte envia-o.
- `reevesagents flow plan set --run <run> --item P1.7.1 --status <status> [--yes] [--note <text>]` —
  move um item manualmente (`done` e `skipped` exigem `--yes`).

Três pressupostos sobre o repositório: tem de ser um repositório git com pelo menos um commit,
qualquer commit conta como trabalho (faça commit do plano e dos briefs antes de `flow start` ou
em pausa), e os briefs têm de estar dentro do repositório. Um plano aguarda se faltar um brief
ou houver um item bloqueado; escala por `review_timeout`, `rounds_exhausted`,
`total_rounds_exhausted` ou `review_unsubstantiated`. `--max-rounds` limita um item e
`--max-total-rounds` todo o flow.

### Quando um item fica preso em `in_work`

Se um commit nunca chegou a ser revisto, cinco comandos libertam a ronda perdida:

```bash
reevesagents flow pause --run <id>
reevesagents flow plan --run <id>
reevesagents flow release-round --run <id> --reason "the commit was never reviewed"
reevesagents flow resume --run <id>
reevesagents flow tick --run <id>
```

`flow release-round` só funciona em `paused` sem revisão em curso, devolvendo o item a
`queued` com entrada no diário.

### Ler as etiquetas de plano no cartão da execução

O chip não é clicável; o pequeno ícone **Plan** ao lado abre o plano.

- **`flow: plan 1/3`** (âmbar): o flow está a percorrer o plano.
- **`flow: done 3/3`** (verde): o plano está concluído.
- **`flow: needs attention`** (vermelho): algo aguarda por si (escalada, `review_timeout`,
  brief em falta, item bloqueado ou envio não confirmado).
- **`flow: paused (1/3)`** e **`flow: closed`** (neutro): em pausa ou fechado.

## Inspecionar um preset guardado

Antes de arrancar uma equipa guardada, verifique a configuração de cada agente:

```sh
reevesagents show-preset my-team
reevesagents show-preset my-team --json
```

A saída em texto mostra a descrição, o principal e os trabalhadores com alcunha, fornecedor,
modelo, esforço, modo de autenticação, permissões e diretório de trabalho; `--json` devolve o
objeto preset guardado com os seus prompts.

## Manter o custo baixo

- Ponha um modelo barato ou gratuito à frente, a fazer de router, e deixe-o
  acordar o modelo caro só quando a tarefa realmente o merecer.
- Código de rotina e testes são exatamente aquilo para que os modelos mais
  baratos servem. Guarde o modelo grande para planear e desenhar, em vez de
  lhe pagar para escrever boilerplate.
- O que isto lhe custar é a faturação normal dos seus fornecedores. O
  ReevesAgents em si não acrescenta nada por cima.

## Quando algo parece errado

- Comece por `reevesagents doctor`, porque na maior parte das vezes ele
  diz-lhe logo qual é o problema: verifica o Node, o tmux, a pasta de estado e
  cada CLI de fornecedor.
- **tmux em falta:** instale-o (`brew install tmux` ou `apt install tmux`) e
  deixe o doctor confirmar.
- **Um fornecedor não é detetado:** confirme que a CLI está instalada e que o executável está no seu `PATH`. Depois, volte a executar `reevesagents doctor`.
- **Um fornecedor detetado fica bloqueado após o arranque:** execute `reevesagents peek <agent-id>` para ver se está à espera no ecrã de início de sessão. Nesse caso, inicie sessão pela CLI do fornecedor.
- **A Web UI reporta pacotes em falta:** os módulos opcionais `ws` e
  `@lydell/node-pty` ficaram de fora na instalação. Uma reinstalação normal
  volta a trazê-los.
- **Porta já em uso:** não há nada de errado. O `reevesagents web` limita-se a
  ocupar a porta livre seguinte e a imprimir o URL. Passe `--port <n>` se
  quiser uma em concreto.
- Mais detalhe em [Resolução de Problemas](https://reevesagents.com/pt/docs/#troubleshooting).

## Para onde ir a seguir

- [Início da documentação](README.md): o índice completo da documentação.
- [Comandos](https://reevesagents.com/pt/docs/#commands): todos os subcomandos e flags.
- [Agent control](https://reevesagents.com/pt/docs/#agent-control): o modelo opt-in completo.
- [Configuração](https://reevesagents.com/pt/docs/#configuration): o que fica em `~/.reeves`.
- [docs/mcp.md](mcp.md): o design do Agent control e a lista de ferramentas.
