# ReevesAgents Kullanıcı Rehberi

[English](GUIDE.md) · [Deutsch](GUIDE.de.md) · [Français](GUIDE.fr.md) · [Español](GUIDE.es.md) · [Português](GUIDE.pt.md) · [Italiano](GUIDE.it.md) · **Türkçe** · [Русский](GUIDE.ru.md) · [简体中文](GUIDE.zh-Hans.md) · [العربية](GUIDE.ar.md)

Bu rehber sizi temiz bir kurulumdan alıp bir agent'ın diğerlerini sizin yerinize çalıştırdığı noktaya kadar götürür. Her komutun ve seçeneğin dökümünü aradığınız gün ise bakacağınız yer [çevrimiçi kılavuz](https://reevesagents.com/tr/docs/).

## ReevesAgents nedir

- AI kodlama agent'larınızın (Claude Code, Codex, Hermes, Oh My Hermes, DeepSeek, Kimi, Gemini CLI, Antigravity CLI, Cline CLI, Crush, Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI, Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI, Rovo CLI, Amp, Auggie CLI ve daha fazlası) makinenizde yan yana çalıştığı ücretsiz, yerel bir çalışma alanı.
- Bir agent MCP üzerinden diğerlerini oluşturup yönetebilir. Örneğin bir Claude Code oturumu, ayrı görevlere atanmış Codex ve Claude Code agent'larını çalıştırabilir.
- ReevesAgents'ı düz bir çalışma alanı olarak da kullanabilirsiniz: istediğiniz agent'ları oluşturun ve `reevesagents add` ile eklemeye devam edin. Yan yana dururlar; siz MCP'yi devreye alana kadar kimse kimseyi kontrol etmez.
- Zaten elinizde olan CLI'lerin üstüne oturur, bu yüzden her giriş öteden beri durduğu yerde kalır. ReevesAgents hiçbir zaman API anahtarı tutmaz, model trafiğinize de elini sürmez.
- Bütün durumu `~/.reeves` altındaki bir avuç JSON'dan ibaret. Ayakta tutulacak bir veritabanı, çekilecek bir Docker imajı, arka planda bekleyen bir süreç yok.

## Başlamadan önce

- macOS, Linux veya Windows 10 1809+ (yerel Windows, gömülü winmux (ConPTY) çalışma zamanıyla çalışır; WSL de olur).
- Node.js 22.12 veya daha yenisi.
- tmux 3.0 veya daha yenisi (yerel Windows'ta gerekmez; winmux reevesagents ile birlikte gelir).
- Kurulu ve giriş yapılmış en az bir sağlayıcı CLI'si: Claude Code, Codex, OpenCode, Hermes, Oh My Hermes, Kimi, DeepSeek, Pi, Qwen, Aider, Gemini CLI, Antigravity CLI, Cline CLI, Crush, Goose, Kilo Code, Letta Code, Mistral Vibe, Grok Build, Kiro CLI, Factory Droid, Qoder CLI, Warp, Junie CLI, GitHub Copilot CLI, Cursor CLI, Rovo CLI, Amp veya Auggie CLI.

## Araçlar

- Kodlama CLI'lerinin yanında beş araç bulunur: Perplexity CLI (web araması), Google Colab CLI (CPU, GPU ve TPU çalışma ortamları), Firebase CLI (web uygulaması barındırma), Hugging Face CLI (Hub üzerindeki modeller ve veri kümeleri) ve Ollama (yerel ve bulut modelleri). Agent'lar bunları kendi kabuklarından çalıştırır.
- `reevesagents tools` hangilerinin kurulu olduğunu ve giriş yapıp yapmadığınızı (Ollama için: sunucunun yanıt verip vermediğini) her biri için amaç ve örnek komutla gösterir. Script'ler için `--json` ekleyin.
- MCP'si bağlı bir agent aynı listeyi almak için `list_tools` aracını çağırır.
- Firebase kurulumu bir kez yapılır: `npm install -g firebase-tools`, ardından `firebase login`, sonra proje klasöründe `firebase init hosting`. Bundan sonra herhangi bir agent'tan uygulamayı yayına almasını isteyebilirsiniz; size Firebase Hosting'den bir önizleme bağlantısı verir. Bağlantı herkese açıktır ve örnek komutla 7 gün sonra sona erer.

## Kurulum ve kontrol

- Homebrew ile kurun: `brew install mertkayacs/reevesagents/reevesagents`, ya da pnpm gibi bir Node paket yöneticisiyle global olarak: `pnpm add -g reevesagents`
- Makinenizi kontrol edin: `reevesagents doctor` (Node'u, tmux'u, durum klasörünü ve hangi sağlayıcı CLI'lerini görebildiğini doğrular).
- Başlatın: `reevesagents`
- npm, Yarn, Bun ya da npx ile kurmak isterseniz çevrimiçi kılavuzdaki [Kurulum](https://reevesagents.com/tr/docs/#install) bölümüne bakın.

## İlk run'ınız

Tekrarlanabilir bir run'ı en hızlı komut satırından açarsınız. Bir run'da bir lead agent ile istediğiniz sayıda worker bulunur ve her agent `provider[:nickname[:model]]` biçiminde yazılır:

```sh
reevesagents spawn claude-code:lead codex:worker \
  --name "first run" \
  --prompt "Say hello and list the files in this folder."
```

- `claude-code:lead` burada lead, `codex:worker` ise worker. Hiç agent yazmazsanız run, kayıt sırasındaki ilk kurulu sağlayıcıyı başlatır (`reevesagents providers` da onları bu sırayla listeler) ve hiçbiri kurulu değilse hata verir.
- `--name` run'a etiketini verir, `--cwd` çalışma klasörünü seçer (varsayılanı o an bulunduğunuz yer), `--prompt` ise her agent'a yapıştırılır.

Görsel başlamayı tercih ederseniz TUI için `reevesagents`, yerel Web UI için `reevesagents web` çalıştırın ve run'ı oradan oluşturun.

Bütün takımı baştan planlamak istemiyor musunuz? Tek bir agent oluşturun, çalışma alanını da ilerledikçe büyütün. `add`, en son run'ınıza katılır, yani ortada kopyalanacak bir run id'si olmaz:

```sh
reevesagents spawn claude-code:lead
reevesagents add codex:worker
```

## Kullanmanın beş yolu

Aynı run'lara beş ayrı yüzeyden ulaşırsınız. O an hangisi işinize geliyorsa onu seçin:

- **TUI** (`reevesagents`): çoğu kişinin gününü içinde geçirdiği terminal uygulaması. Her şey görünür bir menü olduğu için ok tuşlarından fazlasına ihtiyacınız olmaz.
- **Web UI** (`reevesagents web`): aynı run'ların tek bir tarayıcı sayfasına toplanmış hali, üstelik istediğiniz agent'ın içine canlı bakabilirsiniz. Dışarıya hiç açılmaz, yalnızca loopback üzerinden yanıt verir.
- **CLI** (`reevesagents spawn`, `runs`, `peek`, `open`, `stop`): script'ler için, bir de gezinmektense yazmayı tercih ettiğiniz günler için.
- **tmux**: agent'ların asıl yaşadığı yer. Her biri kendi pane'inde gerçek bir CLI olduğundan, TUI'yi ya da Web UI'yi kapatmanız kimsenin işini yarıda kesmez.
- **Agent Kontrol** (`reevesagents attach <cli>`): bir agent'ın diğerlerini yönetmesini sağlayan opt-in MCP. Bir sonraki bölüm bunu adım adım anlatıyor.

## Bir agent'ın geri kalanını yönetmesini sağlayın

Temel özellik bu ve siz açana kadar kapalı durur.

- Kendi CLI'niz için `reevesagents attach cc` ile açın. Barındırabildiği her kurulu CLI'yi tek seferde bağlamak isterseniz argümansız bir `reevesagents attach` da yeter. TUI ve Web UI'daki **Agent Kontrol** ekranı aynı işi görür.
- `reevesagents hosts` durumu önünüze serer: makinedeki her CLI ve bunlardan hangilerinin bağlı olduğu.
- Sonra o CLI'yi bir kez yeniden başlatın, çünkü araçlar yalnızca oturum başında yüklenir (bu düpedüz MCP: bir agent aracının komutlarını bir diğerine açmasının standart yolu).
- O noktadan sonra agent'ınız yeni bir agent'ı göreve koyar, içine yazar, ne yaptığını okur ve her ne istiyorsa onaylar ya da reddeder.

Somut bir örnek: Claude Code'a bağlanın ve yeniden başlatın. Artık tek bir Claude Code oturumunun içinden bir issue'ya Codex agent'ı, bir başkasına ikinci bir Claude Code agent'ı çıkarabilir, sonra ikisini birden izleyip yönlendirebilirsiniz.

- Bunu bugün barındırabilen CLI'ler: cc, codex, kimi, qwen, opencode, hermes, agy, grok. OpenCode da aynı şekilde, `reevesagents attach opencode` veya yalın `reevesagents attach` ile bağlanır.
- Worker'lar bu araçları varsayılan olarak almaz, dolayısıyla bir worker kendi başına yeni agent açamaz. Bir worker'ın kendi alt agent'larını yönetmesini istiyorsanız MCP'yi o worker'ın CLI'sine de bağlayın.
- Sonradan bağlantıyı kesmek için: `reevesagents detach cc`.

## Gündelik görevler

- Neyin çalıştığını görün: `reevesagents runs` (script'ler için `--json` ekleyin).
- Kabuktan çıkmadan bir agent'ı izleyin: `reevesagents peek <agent> -n 40`.
- Durumunu tekrar tekrar sorgulamak yerine agent'ın bitirmesini bekleyin: `reevesagents wait <agent> --timeout 300`
  pane boşta kalana kadar bekler, ardından son satırları bir kez yazdırır. Çıkış kodları:
  0 boşta, 1 zaman aşımı, 2 sağlayıcıdan doğrulanmış bir meşguliyet sinyali yok,
  3 agent veya pane artık yok.
- Bir agent'ın tmux pane'ine atlayın: `reevesagents open <agent>`.
- Bir run'ı bütünüyle durdurun: `reevesagents stop <run> --yes`.
- Tek bir agent'ı durdurun: `reevesagents kill <agent> --yes`.
- Agent'ların ne istediğini görün: `reevesagents approvals`, ardından `approve <id>` veya `deny <id>`.
- `stop` ve `kill` işi bitirir, `delete` komutları da sonlanmış kayıtları kaldırır. Hiçbiri `--yes` olmadan çalışmaya yanaşmaz.

## Bir dev -> review -> fix akışı çalıştırma

Bir akış (flow), dev -> review -> fix döngüsünü tek bir run'a bağlar ve durumunu `~/.reeves/flows/<run-id>.json` içinde saklar. TUI'deki run satırı ve Web UI'daki run kartı bir rozet gösterir (örneğin `flow: review (2/6)` veya `flow: escalated`); insan bekleyen bir akış eski bir run ile aynı uyarı rengiyle vurgulanır.

- `reevesagents flow start --run <run> --dev <agent> --review <agent>` — mevcut bir run'a akış bağlar. İki agent da o run'a ait olmalıdır ve `--repo` varsayılan olarak run'ın çalışma klasörüdür. İlk ACCEPT'ten sonra sıraya alınacak bloklar için `--spec <file…>` ekleyin. `--replace` yalnızca kapanmış (`escalated` veya `done`) bir akışı değiştirir.
- `reevesagents flow status --run <run>` — durum, tur bütçesi, incelenen commit, son karar (`verdict`), son yönlendirme, aktif bekleme (`hold`) ve açık olaylar. Script'ler için `--json` ekleyin.
- `reevesagents flow tick --run <run> --dry-run` — hiçbir şey göndermeden veya yazmadan motorun sıradaki adımını gösterir. `--dry-run` olmadan çalıştırıldığında pane'in boş olduğundan emin olur.
- `reevesagents flow add-spec --run <run> --file <spec.json…>` — başladıktan sonra ek iş sıraya alır. Yapılandırılmış blok `requirements` ve `checks` içermelidir; `--markdown <file…>` uyarıyla birlikte yapılandırılmamış bir özet ekler.
- `reevesagents flow drop-spec --run <run> --id <spec> --yes` — henüz gönderilmemiş bir bloğu çıkarır (`--reason <text>` günlüğe yazılır). Gönderilmiş blok çıkarılamaz. İçe aktarılmış bir plan varsa `flow plan set --item <id> --status skipped` kullanın.
- `reevesagents flow pause --run <run>` / `reevesagents flow resume --run <run>` — akışı duraklatır ve sürdürür. Duraklatılmış akış hiç tetiklenmez ve gönderim yapmaz; yükseltilmiş (`escalated`) akışta `resume` taze bir tur bütçesi verir.
- `reevesagents flow stop --run <run> --yes` — akışı kalıcı olarak kapatır. Dosya `flow status` ve `flow logs` için saklanır; `--yes` olmadan komut çalışmaz.
- `reevesagents flow notes --run <run> [--head <sha>] [-r <N>] [--json]` — inceleme bulgularını `~/.reeves/flows/<run-id>/notes/<head>-r<N>.md` dosyasından okur. Gizli bilgiler ve mutlak yollar temizlenmiştir.
- `reevesagents flow logs --run <run> [-n 20] [--json]` — akış günlüğü (geçişler, gönderimler, kararlar, redler ve yükseltmeler); prompt metni içermez.
- `reevesagents flow incidents list --run <run>` — açık olayları sahip, ciddiyet, yaş, sayı ve kanıtlarla listeler. `claim`, `ack` (sorumluluk alır ancak çözmez) ve `resolve --note <what changed>` ile yönetilir. Uyarılar orkestratöre gider; engelleyiciler (`blocker`) ona ACK için on dakika tanır, ardından insan onayı oluşturur.
- **Bir agent soru sorduğunda:** `flow status`, `agent question <agent>: <text>` çıktısını verir. Yanıtı agent'ın pane'inde verin; akış sizin yerinize tuş göndermez. 20 dakika yanıtsız kalan soru bir kez `question_unanswered` olarak yükseltilir.
- **Kesintiye uğrayan gönderimler:** `submit_retry` ve `dispatch_retry_enter`, aynı prompt'u yeniden yapıştırmadan Enter tekrarlarını kaydeder. Enter doğrulanamazsa `dispatch_unconfirmed` görünür; belirsiz teslimat `dispatch_unresolved` olur.
- **Harici sürücü:** ürün içinde hiçbir şey kendi kendine tick atmaz. Bir zamanlayıcı (`reeves-flow-tick.timer`) veya cron işi `reevesagents flow tick --all` çalıştırır ve geçiş başına en fazla bir prompt gönderir. Elle `flow tick --run <id>` veya MCP `flow_step` de akışı ilerletir.
- **`flow logs` içindeki sık durma nedenleri:** `review_unsubstantiated` (bulgusuz inceleme), `composer_dirty` (girdi kutusunda yabancı metin), `target_not_ready` (pane henüz hazır değil) ve `dispatch_unconfirmed` (prompt yapıştırıldı ama başlangıç doğrulanmadı). Run'ı artık olmayan akış `orphaned` olarak park edilir.

### Web UI'da gördükleriniz

Üstteki **Logs** düğmesi, bildirim günlüğünü run, tür, ciddiyet, «yalnızca okunmamışlar» filtreleri ve *Tümünü okundu işaretle* seçeneğiyle açar. Run kartındaki plan simgesi planı açar (`done/total`, bekleyen öğeler ve ayrıntılar). Okunmamış bildirimi olan kart `agent_pulse_ms` boyunca yanıp söner (`0` kapatır).

### Bildirim günlüğü

Her olay `~/.reeves/notifications.jsonl` dosyasına eklenir (`0600`, 2000 olayda veya 2 MiB'de döndürülür):

- `reevesagents notifications list [--run <id>] [--unread] [--kind <kind>] [--severity <level>] [--limit N] [--before <seq>] [--json]`
- `reevesagents notifications read [--seq N] [--json]`

`severity` değeri `error`, `warn` veya `info`; `kind` ne olduğunu belirtir (`flow.escalated`, `flow.review_timeout`, `plan.item_done`, `plan.item_blocked` vb.). Flow ve plan türleri ürüne özeldir; dışarıdan alınan olaylar daima `source: external` olur. `GET /api/notifications` ve `GET /api/state` üzerinden de okunur.

### Akış yükseltildiğinde (`escalated`)

Bir yükseltme hiçbir zaman sessiz değildir: tick **bir onay** (`flow escalated: <reason>`) oluşturur ve bu onay TUI'deki Approvals ekranında ile Web UI'da görünür.

- **Approve** öğeyi `queued` durumuna döndürür, tur sayacını sıfırlar ve akışı `idle` yapar.
- **Deny** akışı `done` olarak kapatır (`close_reason` ve notunuzla birlikte) ve öğeyi `skipped` işaretler.

Bir yükseltme tek bir onay oluşturur; yeni bir karar yalnızca `flow resume` ve sonraki bir yükseltmeden sonra oluşur.

### Makine belirteçleri çevrilmez

Prompt'lar İngilizcedir. `VERDICT: ACCEPT|CHANGES_REQUESTED`, `BLOCKER|MAJOR|MINOR`, `file:line`, `no findings` makine belirteçleri sözleşmenin parçasıdır ve hiçbir dilde çevrilmez. Ayrıştırıcı eski `ВЕРДИКТ:` yazımını da kabul etmeyi sürdürür.

### Durum ve kurtarma

Akış durumu `<registry>/flows/<run-id>.json`, plan ve notlar `<registry>/flows/<run-id>/` altındadır. `<registry>` varsayılan olarak `~/.reeves` dizinidir; `REEVES_REGISTRY` başka bir dizin seçer. Güncelleme veya geri yükleme öncesinde harici zamanlayıcıyı ve elle yürütülen adımları durdurun, kayıt dizinini ve depoyu yedekleyin. Geçersiz JSON sessizce sıfırlanmak yerine hata verir. Önce `flow status`, `flow logs` ve `flow incidents list` çıktılarını inceleyin.

### Plan iş akışı ve zamanlanmış yürütme

`reevesagents flow plan …`, `docs/implementation-plan.md` içindeki listeyi `~/.reeves/flows/<run-id>/plan.json` dosyasına yansıtır. Hangi öğelerin var olduğuna belge, durumlarına ise yansıma karar verir. Yalnızca **ilk içe aktarma**, zaten işaretli `[x]` satırlarını `done` olarak alır; sonrasında uyuşmazlıklar çakışma olarak raporlanır.

- `reevesagents flow plan import --run <run> --file docs/implementation-plan.md [--dry-run]` — planı içe veya yeniden içe aktarır (yol depo içinde olmalıdır; çakışma durumunda çıkış kodu 3).
- `reevesagents flow plan --run <run> [--json]` — ilerleme (`done/total`), bekleyen listeler (`needs_brief`, `blocked_owner`, `missing`, çakışmalar) ve sıradaki öğe.
- `reevesagents flow plan attach --run <run> --item P1.7.1 --spec docs/briefs/P1.7.1.json [--queue]` — doğrulanmış bir özeti anlık görüntü olarak bağlar (önerilen konum: `docs/briefs/`).
- `reevesagents flow plan status --item P1.7.1 [--run <run>] [--json]` — bir öğenin durumu, commit'i, turları, notları ve özeti.
- `reevesagents flow plan next --run <run> [--json]` — yalnızca sıradaki öğeyi okur; bir sonraki tick gönderir.
- `reevesagents flow plan set --run <run> --item P1.7.1 --status <status> [--yes] [--note <text>]` — bir öğeyi elle taşır (`done` ve `skipped` için `--yes` gerekir).

Deponuzla ilgili üç varsayım: en az bir commit'i olan bir git deposu olmalıdır, her commit iş sayılır (planı ve özetleri `flow start` öncesinde veya duraklatılmışken commit'leyin) ve özetler depo içinde yaşamalıdır. Bir plan eksik özet veya engelli öğe varsa bekler; `review_timeout`, `rounds_exhausted`, `total_rounds_exhausted` veya `review_unsubstantiated` durumunda yükseltilir. `--max-rounds` tek öğeyi, `--max-total-rounds` tüm akışı sınırlar.

### Bir öğe `in_work` durumunda takılı kaldığında

Bir commit hiç incelenmediyse beş komut kayıp turu serbest bırakır:

```bash
reevesagents flow pause --run <id>
reevesagents flow plan --run <id>
reevesagents flow release-round --run <id> --reason "the commit was never reviewed"
reevesagents flow resume --run <id>
reevesagents flow tick --run <id>
```

`flow release-round` yalnızca `paused` durumunda ve etkin inceleme yokken çalışır; öğeyi günlüğe kayıt düşerek `queued` durumuna döndürür.

### Run kartındaki plan rozetlerini okuma

Rozetin kendisi tıklanabilir değildir; yanındaki küçük **Plan** simgesi planı açar.

- **`flow: plan 1/3`** (kehribar): akış planı yürütüyor.
- **`flow: done 3/3`** (yeşil): plan tamamlandı.
- **`flow: needs attention`** (kırmızı): sizden işlem bekleniyor (yükseltme, `review_timeout`, eksik özet, engelli öğe veya doğrulanmamış gönderim).
- **`flow: paused (1/3)`** ve **`flow: closed`** (nötr): duraklatıldı veya kapalı.

## Kayıtlı bir preset'i inceleme

Kayıtlı bir takımı başlatmadan önce her agent'ın alacağı yapılandırmayı inceleyin:

```sh
reevesagents show-preset my-team
reevesagents show-preset my-team --json
```

Metin çıktısı açıklamayı, ardından lead ve worker yuvalarını takma ad, sağlayıcı, model, efor, kimlik doğrulama modu, izinler ve çalışma diziniyle listeler; `--json`, prompt'larıyla birlikte kayıtlı preset nesnesini döndürür.

## Maliyeti düşük tutmak

- Öne yönlendirici olarak ucuz ya da ücretsiz bir model koyun, pahalı olanı da yalnızca bir iş gerçekten hak ettiğinde uyandırsın.
- Rutin kod ve testler zaten tam olarak ucuz modellerin işi. Büyük modele boilerplate yazdırıp para saymak yerine onu plana ve tasarıma saklayın.
- Bunun size maliyeti ne olursa olsun, hepsi sağlayıcılarınızın bildik faturasıdır. ReevesAgents'ın üstüne eklediği bir şey yok.

## Bir şeyler ters göründüğünde

- İşe `reevesagents doctor` ile başlayın, çünkü sorunun adını çoğu zaman sizin yerinize o koyar: Node, tmux, durum klasörü ve her sağlayıcı CLI'si tek tek kontrol edilir.
- **tmux eksik:** kurun (`brew install tmux` veya `apt install tmux`), gerisini doctor'a doğrulatın.
- **Bir sağlayıcı algılanmıyor:** CLI aracının kurulu olduğunu ve çalıştırılabilir dosyasının `PATH` içinde yer aldığını kontrol edin. Ardından `reevesagents doctor` komutunu yeniden çalıştırın.
- **Algılanan sağlayıcı başlatıldıktan sonra ilerlemiyor:** Oturum açma ekranında bekleyip beklemediğini `reevesagents peek <agent-id>` ile kontrol edin. Gerekirse sağlayıcının CLI aracı üzerinden oturum açın.
- **Web UI eksik paket bildiriyor:** opsiyonel `ws` ve `@lydell/node-pty` modülleri kurulum sırasında atlanmış demektir. Normal bir yeniden kurulum ikisini de geri getirir.
- **Port zaten kullanımda:** ortada bir sorun yok, `reevesagents web` sıradaki boş portu alıp URL'yi yazdırır. Hangi port olacağı sizin için önemliyse `--port <n>` verin.
- Daha fazla ayrıntı [Sorun Giderme](https://reevesagents.com/tr/docs/#troubleshooting) bölümünde.

## Sonra nereye

- [Doküman ana sayfası](README.md): tam dokümantasyon dizini.
- [Komutlar](https://reevesagents.com/tr/docs/#commands): her alt komut ve flag.
- [Agent Kontrol](https://reevesagents.com/tr/docs/#agent-control): opt-in modelinin tamamı.
- [Yapılandırma](https://reevesagents.com/tr/docs/#configuration): `~/.reeves` altında neler var.
- [docs/mcp.md](mcp.md): Agent Kontrol tasarımı ve araç listesi.
