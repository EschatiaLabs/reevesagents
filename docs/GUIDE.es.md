# Guía del usuario de ReevesAgents

[English](GUIDE.md) · [Deutsch](GUIDE.de.md) · [Français](GUIDE.fr.md) · **Español** · [Português](GUIDE.pt.md) · [Italiano](GUIDE.it.md) · [Türkçe](GUIDE.tr.md) · [Русский](GUIDE.ru.md) · [简体中文](GUIDE.zh-Hans.md) · [العربية](GUIDE.ar.md)

Esta guía te lleva desde una instalación limpia hasta el punto en que un agente
ejecuta a los demás por ti. Cuando lo que necesites sea cada comando y cada
opción, eso vive en la [guía en línea](https://reevesagents.com/es/docs/).

## Qué es ReevesAgents

- Un espacio de trabajo gratuito y local donde tus agentes de codificación de IA
  (Claude Code, Codex, Hermes, Oh My Hermes, DeepSeek, Kimi, Gemini CLI, Antigravity CLI, Cline CLI, Crush,
  Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI,
  Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI,
  Rovo CLI, Amp, Auggie CLI y más) trabajan codo con codo en tu máquina.
- Un agente puede crear y dirigir a los demás por MCP. Por ejemplo, una sesión
  de Claude Code puede ejecutar agentes de Codex y Claude Code en tareas
  separadas.
- También puedes usar ReevesAgents como un espacio de trabajo normal: genera los
  agentes que quieras y sigue añadiendo más con `reevesagents add`. Están codo
  con codo, y nadie controla a nadie hasta que optas por el MCP.
- Se apoya en las CLI que ya tienes, así que cada inicio de sesión se queda
  donde siempre ha estado. ReevesAgents nunca guarda una clave de API y nunca
  toca el tráfico de tus modelos.
- Todo su estado es un poco de JSON bajo `~/.reeves`. No hay base de datos que
  levantar, ni Docker que descargar, ni nada rondando en segundo plano.

## Antes de empezar

- macOS, Linux o Windows 10 1809+ (el Windows nativo funciona con el runtime winmux (ConPTY) incluido; WSL también sirve).
- Node.js 22.12 o superior.
- tmux 3.0 o superior (no se necesita en Windows nativo; winmux viene con reevesagents).
- Al menos una CLI de proveedor instalada y autenticada: Claude Code, Codex,
  OpenCode, Hermes, Oh My Hermes, Kimi, DeepSeek, Pi, Qwen, Aider, Gemini CLI, Antigravity CLI, Cline CLI,
  Crush, Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI,
  Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI o
  Rovo CLI, Amp o Auggie CLI.

## Herramientas

- Cinco herramientas acompañan a las CLIs de programación: Perplexity CLI
  (búsqueda web), Google Colab CLI (entornos de ejecución con CPU, GPU y TPU),
  Firebase CLI (alojamiento de aplicaciones web),
  Hugging Face CLI (modelos y conjuntos de datos en el Hub) y Ollama (modelos
  locales y en la nube). Los agentes las ejecutan desde su propia shell.
- `reevesagents tools` muestra cuáles están instaladas y si tienes la sesión
  iniciada (en Ollama: si el servidor responde), con el propósito y un comando
  de ejemplo de cada una. Añade `--json` para scripts.
- Un agente con el MCP adjunto llama a `list_tools` para obtener la misma lista.
- Configura Firebase una sola vez: `npm install -g firebase-tools`, luego
  `firebase login` y después `firebase init hosting` en la carpeta del proyecto. A partir
  de ahí puedes pedir a cualquier agente que publique la aplicación, y te da un enlace de
  vista previa de Firebase Hosting. El enlace es público y caduca a los 7 días con el
  comando de ejemplo.

## Instalar y comprobar

- Instálalo con Homebrew: `brew install mertkayacs/reevesagents/reevesagents`, o
  de forma global con un gestor de paquetes de Node como pnpm: `pnpm add -g reevesagents`
- Comprueba tu máquina: `reevesagents doctor` (verifica Node, tmux, la carpeta
  de estado y qué CLI de proveedor puede ver).
- Lánzalo: `reevesagents`
- ¿Prefieres npm, Yarn, Bun o npx? Consulta
  [Instalación](https://reevesagents.com/es/docs/#install) en la guía en línea.

## Tu primer run

El run más rápido de reproducir sale de la línea de comandos. Un run tiene un
agente principal (lead) y cualquier número de trabajadores (workers); cada agente
se escribe como `provider[:nickname[:model]]`:

```sh
reevesagents spawn claude-code:lead codex:worker \
  --name "first run" \
  --prompt "Say hello and list the files in this folder."
```

- `claude-code:lead` es el principal, `codex:worker` es un trabajador. Si no
  nombras ningún agente, el run inicia el primer proveedor instalado según el orden
  del registro, el mismo en que los lista `reevesagents providers`, y falla si no hay
  ninguno instalado.
- `--name` etiqueta el run, `--cwd` establece la carpeta de trabajo (por defecto
  donde estás), y `--prompt` se pega en cada agente.

¿Prefieres un inicio visual? Ejecuta `reevesagents` para la TUI o
`reevesagents web` para la Web UI local y crea el run desde allí.

¿No quieres planificar todo el equipo de antemano? Genera un agente y haz crecer
el espacio de trabajo sobre la marcha. `add` se une a tu run más reciente, así
que no hay ningún id de run que andar copiando:

```sh
reevesagents spawn claude-code:lead
reevesagents add codex:worker
```

## Las cinco formas de usarlo

Accedes a los mismos runs a través de cinco superficies. Elige la que se ajuste
al momento:

- **TUI** (`reevesagents`): la aplicación de terminal en la que la mayoría acaba
  viviendo. Todo es un menú, así que con las flechas te basta.
- **Web UI** (`reevesagents web`): los mismos runs en una página del navegador,
  con una vista en vivo de cualquier agente. Nunca responde fuera del loopback.
- **CLI** (`reevesagents spawn`, `runs`, `peek`, `open`, `stop`): para scripts,
  o para los días en que prefieres teclear a navegar.
- **tmux**: donde viven los agentes en realidad. Como cada uno es una CLI real
  en su propio panel, cerrar la TUI o la Web UI no interrumpe a nadie.
- **Agent control** (`reevesagents attach <cli>`): el MCP opt-in que permite a
  un agente dirigir al resto. La siguiente sección lo explica paso a paso.

## Deja que un agente dirija a los otros

Esta es la característica principal, y permanece desactivada hasta que la
actives.

- Actívala para tu CLI con `reevesagents attach cc`, o ejecuta un
  `reevesagents attach` a secas para conectar todas las CLI instaladas que
  puedan alojarlo. La pantalla **Agent control** de la TUI y la Web UI hace
  exactamente lo mismo.
- `reevesagents hosts` te dice cómo vas: todas las CLI de la máquina, y cuáles
  de ellas están conectadas.
- Después reinicia esa CLI una vez, porque las herramientas solo se cargan al
  arrancar la sesión (esto es MCP normal y corriente, la forma estándar de que
  una herramienta de agente exponga comandos a otra).
- A partir de ahí, tu agente puede poner a un agente nuevo en una tarea,
  escribirle, leer qué está haciendo y aprobar o denegar lo que pida.

Un ejemplo práctico: adjúntalo a Claude Code, reinícialo, y desde una sola
sesión de Claude Code puedes generar un agente Codex en una issue y un segundo
agente Claude Code en otra, y luego observar y dirigir ambos.

- CLI que pueden alojar esto hoy: cc, codex, kimi, qwen, opencode, hermes, agy, grok.
  OpenCode se adjunta de la misma manera, con `reevesagents attach opencode` o con un simple `reevesagents attach`.
- Los trabajadores no reciben estas herramientas por defecto, así que un
  trabajador no puede generar más agentes. Para que un trabajador dirija sus
  propios subagentes, adjunta el MCP también a la CLI de ese trabajador.
- Para desconectarse más tarde: `reevesagents detach cc`.

## Tareas cotidianas

- Ve qué está en ejecución: `reevesagents runs` (añade `--json` para scripts).
- Observa un agente sin salir de tu shell: `reevesagents peek <agent> -n 40`.
- Espera a que termine un agente en vez de consultar su estado repetidamente: `reevesagents wait <agent> --timeout 300`
  espera hasta que el panel queda inactivo y entonces muestra las últimas líneas una sola vez.
  Códigos de salida: 0 inactivo, 1 tiempo de espera agotado, 2 el proveedor no tiene una señal
  fiable de actividad, 3 el agente o su panel ya no está disponible.
- Salta al panel tmux de un agente: `reevesagents open <agent>`.
- Detén todo un run: `reevesagents stop <run> --yes`.
- Detén un agente individual: `reevesagents kill <agent> --yes`.
- Ve qué están pidiendo los agentes: `reevesagents approvals`, y luego
  `approve <id>` o `deny <id>`.
- `stop` y `kill` terminan trabajo, y los comandos `delete` eliminan registros
  finalizados. Todos se niegan a ejecutarse sin `--yes`.

## Ejecutar un flow dev -> review -> fix

Un flow acopla el bucle dev -> review -> fix a un run y guarda su estado en
`~/.reeves/flows/<run-id>.json`. La fila en la TUI y la tarjeta en la Web UI muestran una
insignia (por ejemplo `flow: review (2/6)` o `flow: escalated`); un flow que necesita ayuda
humana se resalta con el mismo color de aviso que un run obsoleto.

- `reevesagents flow start --run <run> --dev <agent> --review <agent>` — acopla un flow a un
  run existente. Ambos agentes deben pertenecer ya a ese run y `--repo` apunta por defecto a su
  carpeta de trabajo. Añade `--spec <file…>` para encolar bloques tras el primer ACCEPT.
  `--replace` solo reinicia un flow cerrado (`escalated` o `done`).
- `reevesagents flow status --run <run>` — estado, presupuesto de rondas, commit revisado,
  último veredicto, última decisión, espera activa (`hold`) e incidentes abiertos. Añade
  `--json` para scripts.
- `reevesagents flow tick --run <run> --dry-run` — muestra qué haría el motor sin enviar ni
  escribir nada. Sin `--dry-run`, comprueba que el panel esté libre antes de pegar.
- `reevesagents flow add-spec --run <run> --file <spec.json…>` — encola más trabajo tras
  iniciar. Un bloque estructurado exige `requirements` y `checks`; `--markdown <file…>` encola
  a propósito un brief no estructurado con advertencia.
- `reevesagents flow drop-spec --run <run> --id <spec> --yes` — descarta un bloque aún no
  enviado (`--reason <text>` queda registrado). Un bloque ya enviado no se puede descartar. Con
  un plan importado, usa `flow plan set --item <id> --status skipped`.
- `reevesagents flow pause --run <run>` / `reevesagents flow resume --run <run>` — pausa y
  reanuda el flow. En pausa no se ejecuta ningún tick ni se envía nada; en un flow escalado,
  `resume` concede un presupuesto nuevo de rondas.
- `reevesagents flow stop --run <run> --yes` — cierra el flow definitivamente. El archivo se
  conserva para `flow status` y `flow logs`; sin `--yes` se niega a ejecutarse.
- `reevesagents flow notes --run <run> [--head <sha>] [-r <N>] [--json]` — lee los hallazgos
  de revisión en `~/.reeves/flows/<run-id>/notes/<head>-r<N>.md`. Los secretos y rutas absolutas
  se eliminan.
- `reevesagents flow logs --run <run> [-n 20] [--json]` — diario del flow (transiciones,
  envíos, veredictos, rechazos y escaladas), sin incluir nunca el cuerpo de un prompt.
- `reevesagents flow incidents list --run <run>` — muestra incidentes abiertos con propietario,
  gravedad, antigüedad, recuento y evidencias. `claim`, `ack` (asume responsabilidad sin
  resolver) y `resolve --note <what changed>` los gestionan. Las advertencias van al
  orquestador; los bloqueos le dan diez minutos para hacer ACK y luego crean una aprobación
  humana.
- **Cuando un agente hace una pregunta:** `flow status` imprime `agent question <agent>: <text>`.
  Responde en su panel; el flow nunca pulsa teclas por ti. Si queda sin respuesta 20 minutos,
  escala una vez como `question_unanswered`.
- **Envíos interrumpidos:** `submit_retry` y `dispatch_retry_enter` registran reintentos de
  Enter sin volver a pegar el mismo prompt. Si no se confirma Enter aparece
  `dispatch_unconfirmed`; una entrega ambigua pasa a `dispatch_unresolved`.
- **Controlador externo:** nada interno avanza el flow automáticamente. Un temporizador
  (`reeves-flow-tick.timer`) o cron ejecuta `reevesagents flow tick --all` y envía como mucho
  un prompt por pasada. Un `flow tick --run <id>` manual o MCP `flow_step` también lo avanza.
- **Motivos frecuentes en `flow logs`:** `review_unsubstantiated` (revisión sin hallazgos),
  `composer_dirty` (texto ajeno en la caja de entrada), `target_not_ready` (panel aún no listo)
  y `dispatch_unconfirmed` (prompt pegado pero inicio no confirmado). Un flow cuyo run ya no
  existe queda en `orphaned`.

### Qué ves en la Web UI

El botón **Logs** de la cabecera abre el diario de notificaciones con filtros por run, tipo,
gravedad, «solo no leídas» y *Marcar todo como leído*. El icono de plan en una tarjeta abre el
plan (`done/total`, elementos pendientes y detalles). Una tarjeta con novedades no leídas
pulsa durante `agent_pulse_ms` (`0` desactiva el pulso).

### El diario de notificaciones

Cada evento se añade a `~/.reeves/notifications.jsonl` (`0600`, rotado a los 2000 eventos o
2 MiB):

- `reevesagents notifications list [--run <id>] [--unread] [--kind <kind>] [--severity <level>] [--limit N] [--before <seq>] [--json]`
- `reevesagents notifications read [--seq N] [--json]`

`severity` es `error`, `warn` o `info`; `kind` indica qué ocurrió (`flow.escalated`,
`flow.review_timeout`, `plan.item_done`, `plan.item_blocked`, etc.). Los tipos de flow y plan
son exclusivos del producto; los eventos ingeridos siempre llevan `source: external`. También
disponible en `GET /api/notifications` y `GET /api/state`.

### Cuando el flow escala

Una escalada nunca es silenciosa: el tick crea **una aprobación** (`flow escalated: <reason>`)
que aparece en Approvals de la TUI y en la Web UI.

- **Approve** devuelve el elemento a `queued`, reinicia el contador de rondas y deja el flow
  en `idle`.
- **Deny** cierra el flow como `done` (con `close_reason` y tu nota) y marca el elemento como
  `skipped`.

Una escalada genera una sola aprobación; solo tras `flow resume` y otra escalada se crea una
nueva decisión.

### Los tokens de máquina no se traducen

Los prompts están en inglés. Los tokens de máquina — `VERDICT: ACCEPT|CHANGES_REQUESTED`,
`BLOCKER|MAJOR|MINOR`, `file:line`, `no findings` — forman parte del contrato y nunca se
traducen. El analizador sigue aceptando la grafía anterior `ВЕРДИКТ:`.

### Estado y recuperación

El estado del flow vive en `<registry>/flows/<run-id>.json`, y el plan y las notas en
`<registry>/flows/<run-id>/`. Por defecto `<registry>` es `~/.reeves`; `REEVES_REGISTRY`
permite elegir otro directorio. Detén el planificador externo y los pasos manuales antes de
actualizar o restaurar, y haz copia del registro y del repositorio. Un JSON inválido informa
error en vez de reiniciarse. Revisa primero `flow status`, `flow logs` y `flow incidents list`.

### Flujo de plan y ejecución programada

`reevesagents flow plan …` refleja la lista de `docs/implementation-plan.md` en
`~/.reeves/flows/<run-id>/plan.json`. El documento decide qué elementos existen y el espejo su
estado. Solo la **primera importación** adopta los `[x]` ya marcados como `done`; después, las
diferencias se informan como conflicto.

- `reevesagents flow plan import --run <run> --file docs/implementation-plan.md [--dry-run]` —
  importa o reimporta el plan (la ruta debe estar dentro del repositorio; código de salida 3 si hay conflictos).
- `reevesagents flow plan --run <run> [--json]` — progreso (`done/total`), listas pendientes
  (`needs_brief`, `blocked_owner`, `missing`, conflictos) y siguiente elemento.
- `reevesagents flow plan attach --run <run> --item P1.7.1 --spec docs/briefs/P1.7.1.json [--queue]` —
  adjunta un brief validado como instantánea (lugar recomendado: `docs/briefs/`).
- `reevesagents flow plan status --item P1.7.1 [--run <run>] [--json]` — estado, commit,
  rondas, notas y brief de un elemento.
- `reevesagents flow plan next --run <run> [--json]` — solo lee el siguiente elemento; el
  siguiente tick lo envía.
- `reevesagents flow plan set --run <run> --item P1.7.1 --status <status> [--yes] [--note <text>]` —
  mueve un elemento a mano (`done` y `skipped` exigen `--yes`).

Tres suposiciones sobre tu repositorio: debe ser un repositorio git con al menos un commit,
cualquier commit cuenta como trabajo (haz commit del plan y los briefs antes de `flow start` o
con el flow en pausa), y los briefs deben vivir dentro del repositorio. Un plan espera si falta
un brief o hay un elemento bloqueado; escala por `review_timeout`, `rounds_exhausted`,
`total_rounds_exhausted` o `review_unsubstantiated`. `--max-rounds` limita un elemento y
`--max-total-rounds` todo el flow.

### Cuando un elemento queda atascado en `in_work`

Si un commit nunca fue revisado, cinco comandos liberan la ronda perdida:

```bash
reevesagents flow pause --run <id>
reevesagents flow plan --run <id>
reevesagents flow release-round --run <id> --reason "the commit was never reviewed"
reevesagents flow resume --run <id>
reevesagents flow tick --run <id>
```

`flow release-round` solo funciona en estado `paused` sin revisión en curso, y devuelve el
elemento a `queued` dejando rastro en el diario.

### Leer las insignias de plan en la tarjeta de un run

El chip no es clicable; el pequeño icono **Plan** al lado abre el plan.

- **`flow: plan 1/3`** (ámbar): el flow está avanzando por su plan.
- **`flow: done 3/3`** (verde): el plan ha terminado.
- **`flow: needs attention`** (rojo): algo te espera (escalada, `review_timeout`, brief
  faltante, elemento bloqueado o envío sin confirmar).
- **`flow: paused (1/3)`** y **`flow: closed`** (neutro): en pausa o cerrado.

## Inspeccionar un preset guardado

Antes de iniciar un equipo guardado, inspecciona la configuración que recibirá cada agente:

```sh
reevesagents show-preset my-team
reevesagents show-preset my-team --json
```

La salida de texto muestra la descripción, el lead y los workers con su apodo, proveedor,
modelo, esfuerzo, modo de autenticación, permisos y carpeta de trabajo; `--json` devuelve el
objeto preset guardado con sus prompts.

## Mantener el costo bajo

- Pon delante un modelo barato o gratuito como enrutador, y deja que despierte
  al caro solo cuando una tarea de verdad lo merezca.
- El código rutinario y las pruebas son justo para lo que están los modelos
  baratos. Guárdate el grande para planificar y diseñar, en vez de pagarle por
  escribir boilerplate.
- Lo que esto te cueste es la facturación normal de tus proveedores. ReevesAgents
  no añade nada por su cuenta.

## Cuando algo no va bien

- Empieza por `reevesagents doctor`, porque casi siempre te dice dónde está el
  problema: revisa Node, tmux, la carpeta de estado y cada CLI de proveedor.
- **Falta tmux:** instálalo (`brew install tmux` o `apt install tmux`) y deja
  que doctor lo confirme.
- **Un proveedor no se detecta:** comprueba que su CLI esté instalada y que su ejecutable esté en tu `PATH`. Después, vuelve a ejecutar `reevesagents doctor`.
- **Un proveedor detectado se queda bloqueado al arrancar:** usa `reevesagents peek <agent-id>` para ver si está esperando en una pantalla de inicio de sesión. Si es así, inicia sesión desde la CLI del proveedor.
- **La Web UI reporta paquetes faltantes:** los módulos opcionales `ws` y
  `@lydell/node-pty` se quedaron fuera al instalar. Reinstalar de la forma
  normal los trae de vuelta.
- **El puerto ya está en uso:** no pasa nada; `reevesagents web` toma el
  siguiente puerto libre e imprime la URL. Pasa `--port <n>` si te importa cuál.
- Más detalle en [Resolución de problemas](https://reevesagents.com/es/docs/#troubleshooting).

## Dónde ir después

- [Inicio de la documentación](README.md): el índice completo.
- [Comandos](https://reevesagents.com/es/docs/#commands): cada subcomando y flag.
- [Agent control](https://reevesagents.com/es/docs/#agent-control): el modelo opt-in completo.
- [Configuración](https://reevesagents.com/es/docs/#configuration): qué vive bajo `~/.reeves`.
- [docs/mcp.md](mcp.md): el diseño de Agent control y la lista de herramientas.
