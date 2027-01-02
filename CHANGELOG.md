# Changelog

## [2.13.0](https://github.com/EschatiaLabs/reevesagents/compare/v2.12.1...v2.13.0) (2027-01-02)


### Features

* **core:** export the wait functions from the package API ([#833](https://github.com/EschatiaLabs/reevesagents/issues/833)) ([441b6a9](https://github.com/EschatiaLabs/reevesagents/commit/441b6a9a43d47946bcbde86b2ac56c3dcaf70b9c))
* **mcp:** add an available_only filter to list_providers ([#692](https://github.com/EschatiaLabs/reevesagents/issues/692)) ([d86eb94](https://github.com/EschatiaLabs/reevesagents/commit/d86eb94d006ce9491b26c1091eb02a1cf485ac35)), closes [#688](https://github.com/EschatiaLabs/reevesagents/issues/688)
* **mcp:** add gemini, kiro, and copilot to automatic MCP attachment ([#754](https://github.com/EschatiaLabs/reevesagents/issues/754)) ([1571d2f](https://github.com/EschatiaLabs/reevesagents/commit/1571d2f2d9bb29d6b3e859acc001130208a0108d))
* **mcp:** let flow_start queue initial spec files ([#835](https://github.com/EschatiaLabs/reevesagents/issues/835)) ([0dd9cb6](https://github.com/EschatiaLabs/reevesagents/commit/0dd9cb6af54d7b4a19928f594f4f02abca54b029))
* **providers:** add Amp and Auggie as launchable providers ([#774](https://github.com/EschatiaLabs/reevesagents/issues/774)) ([26ce798](https://github.com/EschatiaLabs/reevesagents/commit/26ce798ef6b98c5f266a0e2118bd9c9553dc5291)), closes [#766](https://github.com/EschatiaLabs/reevesagents/issues/766)
* **tools:** add Firebase CLI to the helper tools ([#781](https://github.com/EschatiaLabs/reevesagents/issues/781)) ([6a31ecf](https://github.com/EschatiaLabs/reevesagents/commit/6a31ecfce524976cde67a5678389d459f1a86830))


### Bug Fixes

* **amp:** require a model when effort is set ([#791](https://github.com/EschatiaLabs/reevesagents/issues/791)) ([25e914c](https://github.com/EschatiaLabs/reevesagents/commit/25e914c776cae39a633a957df0d4301a53331bb9))
* **attention:** detect Claude Code command approval prompts ([#820](https://github.com/EschatiaLabs/reevesagents/issues/820)) ([ed90248](https://github.com/EschatiaLabs/reevesagents/commit/ed902484db90a9eda7b4424dfc2eb2205071ec14))
* **cli:** refuse an empty run id in agents ([#782](https://github.com/EschatiaLabs/reevesagents/issues/782)) ([8e6682e](https://github.com/EschatiaLabs/reevesagents/commit/8e6682e581c4f64f8a56f9d8d256ff3608cd1f66))
* **cli:** return exit code 1 on partial MCP attach failures ([#814](https://github.com/EschatiaLabs/reevesagents/issues/814)) ([0336270](https://github.com/EschatiaLabs/reevesagents/commit/03362700a9257dad1c3a1e68bb2164fbd55f9189))
* **core:** verify qwen startup input before pressing enter ([#773](https://github.com/EschatiaLabs/reevesagents/issues/773)) ([354556d](https://github.com/EschatiaLabs/reevesagents/commit/354556d00db1bb345de8939c072a80e80ca17022))
* **doctor:** include native Windows in unsupported-platform warning ([#778](https://github.com/EschatiaLabs/reevesagents/issues/778)) ([51993fd](https://github.com/EschatiaLabs/reevesagents/commit/51993fdb80cd04070d96dbf1746c3b71a8750d42)), closes [#777](https://github.com/EschatiaLabs/reevesagents/issues/777)
* **i18n:** insert placeholder values literally, without $-pattern expansion ([#815](https://github.com/EschatiaLabs/reevesagents/issues/815)) ([25b1b91](https://github.com/EschatiaLabs/reevesagents/commit/25b1b914caeb73d387721e70008d97582e62bfb8))
* **i18n:** translate Windows winmux reinstall hint ([#834](https://github.com/EschatiaLabs/reevesagents/issues/834)) ([4a783c3](https://github.com/EschatiaLabs/reevesagents/commit/4a783c3832bd0c22560522d0100388b69f5341d8))
* **mcp:** use OpenCode MCP commands without rewriting its config ([#772](https://github.com/EschatiaLabs/reevesagents/issues/772)) ([b9b9936](https://github.com/EschatiaLabs/reevesagents/commit/b9b993652753268914ce014aa2815c92f6b5cc8c))
* **notifications:** keep the first event appended after a torn line ([#810](https://github.com/EschatiaLabs/reevesagents/issues/810)) ([b1dcfc3](https://github.com/EschatiaLabs/reevesagents/commit/b1dcfc38d55f4a0e43152b5153fa5931ecfa2dd7))
* **plan:** accept star and plus markers in top-level task lists ([#807](https://github.com/EschatiaLabs/reevesagents/issues/807)) ([32292d7](https://github.com/EschatiaLabs/reevesagents/commit/32292d709680a6181835d1f36321bd7b4caa20d3))
* **plan:** ignore fenced Markdown code blocks when parsing plan documents ([#821](https://github.com/EschatiaLabs/reevesagents/issues/821)) ([0ee6574](https://github.com/EschatiaLabs/reevesagents/commit/0ee6574e3710126ac4c725ea45d172249393e51f))
* **presets:** resolve and delete presets by stored name ([#768](https://github.com/EschatiaLabs/reevesagents/issues/768)) ([a42ea1a](https://github.com/EschatiaLabs/reevesagents/commit/a42ea1a68e09ff6e6e3cb81c2401aa8d5d01748e))
* **webui:** use winmux wording in disabled reasons and bridge errors on native Windows ([#790](https://github.com/EschatiaLabs/reevesagents/issues/790)) ([12030f1](https://github.com/EschatiaLabs/reevesagents/commit/12030f1fe56db720f166e7b077fa96d9c22b0527))
* **winmux:** link window at target index and close replaced orphan pane ([#767](https://github.com/EschatiaLabs/reevesagents/issues/767)) ([a3ac4d0](https://github.com/EschatiaLabs/reevesagents/commit/a3ac4d0da8d6d1412e948b2bdaf5050b7038db29))
* **win:** preserve live runs owned by other MCP sessions ([#780](https://github.com/EschatiaLabs/reevesagents/issues/780)) ([6590dbd](https://github.com/EschatiaLabs/reevesagents/commit/6590dbd6416b88a3238208a644181bbcd3c9abde)), closes [#776](https://github.com/EschatiaLabs/reevesagents/issues/776)

## [2.12.1](https://github.com/EschatiaLabs/reevesagents/compare/v2.12.0...v2.12.1) (2026-12-27)


### Bug Fixes

* **tui:** keep extra agents on separate review rows ([#758](https://github.com/EschatiaLabs/reevesagents/issues/758)) ([0869697](https://github.com/EschatiaLabs/reevesagents/commit/086969752fa0efc70400cfac0ac25523504668ea))
* **winmux:** accept paste-buffer -p and bracket only when enabled ([#762](https://github.com/EschatiaLabs/reevesagents/issues/762)) ([d8cd087](https://github.com/EschatiaLabs/reevesagents/commit/d8cd0875e70ce7e279dff176570369eab03de49b))

## [2.12.0](https://github.com/EschatiaLabs/reevesagents/compare/v2.11.0...v2.12.0) (2026-12-26)


### Features

* **cli:** add --json output option to save-preset ([#677](https://github.com/EschatiaLabs/reevesagents/issues/677)) ([2acacb0](https://github.com/EschatiaLabs/reevesagents/commit/2acacb02525821d779b1801690891fbf4c8ce55f))
* **cli:** add --json output to attach and detach ([#690](https://github.com/EschatiaLabs/reevesagents/issues/690)) ([f0d8856](https://github.com/EschatiaLabs/reevesagents/commit/f0d8856091291f24b84076e61cfc758fe6a33c91))
* **cli:** add --json output to delete, delete-run, delete-history, and delete-preset ([#614](https://github.com/EschatiaLabs/reevesagents/issues/614)) ([473b709](https://github.com/EschatiaLabs/reevesagents/commit/473b7097b4df5918a27d17c5320a04019ec7fd26))
* **cli:** add --json to native Windows attach and detach ([#667](https://github.com/EschatiaLabs/reevesagents/issues/667)) ([997bac4](https://github.com/EschatiaLabs/reevesagents/commit/997bac43fd60792356ff5da7cb40b7810ffb667d)), closes [#636](https://github.com/EschatiaLabs/reevesagents/issues/636)
* **cli:** add --kind and --severity filters to notifications list ([#638](https://github.com/EschatiaLabs/reevesagents/issues/638)) ([69c495d](https://github.com/EschatiaLabs/reevesagents/commit/69c495dc45e91e5f1155b156f2f40b93fa057302))
* **cli:** filter approvals by risk ([#622](https://github.com/EschatiaLabs/reevesagents/issues/622)) ([#628](https://github.com/EschatiaLabs/reevesagents/issues/628)) ([df2e3e2](https://github.com/EschatiaLabs/reevesagents/commit/df2e3e2ad4205eccc08c0b2e835dd77818e40fe2))
* **cli:** parse quoted groups in extra launch flags ([#664](https://github.com/EschatiaLabs/reevesagents/issues/664)) ([bebfbca](https://github.com/EschatiaLabs/reevesagents/commit/bebfbcac52019417adf5cc0fa0094f978fc5a266))
* **cli:** wait --run blocks until every agent in a run is idle ([#332](https://github.com/EschatiaLabs/reevesagents/issues/332)) ([83c4576](https://github.com/EschatiaLabs/reevesagents/commit/83c4576fa5135fb4f1beafb68421bec06dac8145))
* **flow:** hold automated Codex dispatches at a usage reserve ([#569](https://github.com/EschatiaLabs/reevesagents/issues/569)) ([e23d6a9](https://github.com/EschatiaLabs/reevesagents/commit/e23d6a94c33f1dd1489d3296af13ddc6e57df6a1))
* **mcp:** filter list_approvals by risk ([#700](https://github.com/EschatiaLabs/reevesagents/issues/700)) ([457d2a9](https://github.com/EschatiaLabs/reevesagents/commit/457d2a93f5ef1317b88626eaf92eae38194cb728)), closes [#685](https://github.com/EschatiaLabs/reevesagents/issues/685)
* **mcp:** filter list_history by status and limit ([#695](https://github.com/EschatiaLabs/reevesagents/issues/695)) ([1adf0b0](https://github.com/EschatiaLabs/reevesagents/commit/1adf0b000473aec9c5b79c1a9a63c690c164f539))
* **mcp:** filter list_notifications by kind and severity ([#694](https://github.com/EschatiaLabs/reevesagents/issues/694)) ([c73ff43](https://github.com/EschatiaLabs/reevesagents/commit/c73ff43f0e074da5b01f8c6e80c6f97ce0416846))
* **presets:** add optional description field to TUI and Web UI save flows ([#747](https://github.com/EschatiaLabs/reevesagents/issues/747)) ([7d81c2a](https://github.com/EschatiaLabs/reevesagents/commit/7d81c2adb03ee11e9a7d8ce4a06282092e37103d)), closes [#740](https://github.com/EschatiaLabs/reevesagents/issues/740)
* **web:** Add agent keyboard shortcuts ([#669](https://github.com/EschatiaLabs/reevesagents/issues/669)) ([d1864ad](https://github.com/EschatiaLabs/reevesagents/commit/d1864adefee5aa3d43fde970c5cb3c5bebd7b081))
* **web:** filter notifications by kind and severity ([#743](https://github.com/EschatiaLabs/reevesagents/issues/743)) ([8ed7766](https://github.com/EschatiaLabs/reevesagents/commit/8ed7766f83050f89d4c72da0bd315c2451ebe3ad)), closes [#741](https://github.com/EschatiaLabs/reevesagents/issues/741)
* **winmux:** show the window list while attached ([#656](https://github.com/EschatiaLabs/reevesagents/issues/656)) ([95a4d79](https://github.com/EschatiaLabs/reevesagents/commit/95a4d79074b1e93544944a01ca2ec79ce44375d6))


### Bug Fixes

* **cli:** accept unique run id prefixes in delete-run ([#613](https://github.com/EschatiaLabs/reevesagents/issues/613)) ([173068c](https://github.com/EschatiaLabs/reevesagents/commit/173068c196d0ee2814ee55f6a2b98235be0feaca))
* **cli:** fail peek --json with exit 1 when pane output cannot be read ([#731](https://github.com/EschatiaLabs/reevesagents/issues/731)) ([755a88e](https://github.com/EschatiaLabs/reevesagents/commit/755a88e765354f398ef63ff3598c97611f63e3bf))
* **cli:** handle flow incident command errors as normal CLI failures ([#678](https://github.com/EschatiaLabs/reevesagents/issues/678)) ([65898d2](https://github.com/EschatiaLabs/reevesagents/commit/65898d2655ea70cd0de6f786e011f2a8d2bb3d0f))
* **cli:** honor --json when setting a config value ([#693](https://github.com/EschatiaLabs/reevesagents/issues/693)) ([334cebb](https://github.com/EschatiaLabs/reevesagents/commit/334cebb030ddbfcd0a81e8fe9828b9c0faa76c5c)), closes [#689](https://github.com/EschatiaLabs/reevesagents/issues/689)
* **cli:** refuse empty run, agent, approval and history ids ([#713](https://github.com/EschatiaLabs/reevesagents/issues/713)) ([cc6a7b5](https://github.com/EschatiaLabs/reevesagents/commit/cc6a7b568e748e2097d3550959bc9d4a2192c102))
* **cli:** run onboarding for setup --attach --json ([#623](https://github.com/EschatiaLabs/reevesagents/issues/623)) ([#629](https://github.com/EschatiaLabs/reevesagents/issues/629)) ([b3da451](https://github.com/EschatiaLabs/reevesagents/commit/b3da4519c3b59998a731568eac266c6f72bb7e40))
* **cli:** set exit code 1 before JSON return in skills install and remove ([#679](https://github.com/EschatiaLabs/reevesagents/issues/679)) ([8220c04](https://github.com/EschatiaLabs/reevesagents/commit/8220c04d60c31b69861a5b5ab56c874a00727d43))
* **core:** apply start-preset --cwd to inherited agent directories ([#732](https://github.com/EschatiaLabs/reevesagents/issues/732)) ([674105a](https://github.com/EschatiaLabs/reevesagents/commit/674105a0beac7f2d0fe45d0904547c315c641e20))
* **core:** drop the tilde when a notification shortens a home path ([#716](https://github.com/EschatiaLabs/reevesagents/issues/716)) ([5a97fec](https://github.com/EschatiaLabs/reevesagents/commit/5a97fec03bb902898f4994ef44cbd6073a97d1e0))
* **core:** keep words that contain sk- when redacting secrets ([#714](https://github.com/EschatiaLabs/reevesagents/issues/714)) ([a157006](https://github.com/EschatiaLabs/reevesagents/commit/a1570062fee92f4937deeae9bcb4b6dafcfdbfc6))
* **core:** persist absolute working directories ([#702](https://github.com/EschatiaLabs/reevesagents/issues/702)) ([c2e7ed7](https://github.com/EschatiaLabs/reevesagents/commit/c2e7ed7d38d6bf78fce4ad96b34f57e212112f28))
* **core:** warn once when an existing config file is ignored ([#633](https://github.com/EschatiaLabs/reevesagents/issues/633)) ([#639](https://github.com/EschatiaLabs/reevesagents/issues/639)) ([62b1004](https://github.com/EschatiaLabs/reevesagents/commit/62b10049e9626a74aa57df112d69e20f6e18bee2))
* **deps:** update es-toolkit for a security advisory ([#748](https://github.com/EschatiaLabs/reevesagents/issues/748)) ([ed37374](https://github.com/EschatiaLabs/reevesagents/commit/ed37374d8e018d02fd30a4352737c9e86009323e))
* **flow:** accept plan filenames starting with two dots ([#651](https://github.com/EschatiaLabs/reevesagents/issues/651)) ([b831f2e](https://github.com/EschatiaLabs/reevesagents/commit/b831f2ec41e150e5524bdbe2262f88a798fb66d8))
* **flow:** keep a stale escalation ticket from requeueing its item ([#719](https://github.com/EschatiaLabs/reevesagents/issues/719)) ([c4493a9](https://github.com/EschatiaLabs/reevesagents/commit/c4493a938896b41386dc834372aba01b94619e32))
* **flow:** pass indented review findings to the dev ([#717](https://github.com/EschatiaLabs/reevesagents/issues/717)) ([4d4ab54](https://github.com/EschatiaLabs/reevesagents/commit/4d4ab5442ce2b8d5e6b1ba285e5dad95952cd4ce))
* **flow:** read the next tick for +03 zones and hosts up over a year ([#715](https://github.com/EschatiaLabs/reevesagents/issues/715)) ([5a4e349](https://github.com/EschatiaLabs/reevesagents/commit/5a4e349e320a25ffcc740fd80fdce75db492458c))
* **flow:** refuse to queue a block on an orphaned flow over MCP ([#721](https://github.com/EschatiaLabs/reevesagents/issues/721)) ([3b61af7](https://github.com/EschatiaLabs/reevesagents/commit/3b61af79395d06bac13fd63eee1c91b8a65607dc))
* **i18n:** translate agent detail and output hints ([#668](https://github.com/EschatiaLabs/reevesagents/issues/668)) ([6060317](https://github.com/EschatiaLabs/reevesagents/commit/6060317765167188752db6c24463c0ff96e6acfd))
* **i18n:** translate fallback labels across non-English locales ([#708](https://github.com/EschatiaLabs/reevesagents/issues/708)) ([49c31ca](https://github.com/EschatiaLabs/reevesagents/commit/49c31caf48f18406a051aa034488e48e6baa9c11))
* **i18n:** translate fixed failure messages in the TUI and Web UI ([#616](https://github.com/EschatiaLabs/reevesagents/issues/616)) ([c5bec9a](https://github.com/EschatiaLabs/reevesagents/commit/c5bec9a4ce78103718c564113fd52b066893774c))
* **i18n:** translate the Codex flow reserve setting ([#691](https://github.com/EschatiaLabs/reevesagents/issues/691)) ([3dbd25b](https://github.com/EschatiaLabs/reevesagents/commit/3dbd25b953f685842ac132ce7fdd71b298f6b132))
* **mcp:** keep a Kimi Code mcp.json that can't be parsed ([#701](https://github.com/EschatiaLabs/reevesagents/issues/701)) ([2f2760d](https://github.com/EschatiaLabs/reevesagents/commit/2f2760d63b29d216fd06ac8a259174b7ee0b6d62))
* **mcp:** make single-host attach idempotent ([#749](https://github.com/EschatiaLabs/reevesagents/issues/749)) ([#753](https://github.com/EschatiaLabs/reevesagents/issues/753)) ([763bb7b](https://github.com/EschatiaLabs/reevesagents/commit/763bb7b8ffa015ffd50739670903803c2a2841c2))
* **mcp:** match the full server name in host status ([#703](https://github.com/EschatiaLabs/reevesagents/issues/703)) ([1064d79](https://github.com/EschatiaLabs/reevesagents/commit/1064d79f852898000dbe0c50e1927028578d5e35))
* **mcp:** name winmux in MCP guidance on native Windows ([#737](https://github.com/EschatiaLabs/reevesagents/issues/737)) ([225a382](https://github.com/EschatiaLabs/reevesagents/commit/225a38218d4b65fe35a307694ebc3de49c1a47a9))
* **mcp:** return agent_id and run_id from every spawn ([#706](https://github.com/EschatiaLabs/reevesagents/issues/706)) ([d84ef52](https://github.com/EschatiaLabs/reevesagents/commit/d84ef5207a5265eb24f073fffadef715d584a8a0))
* **plan:** clear the block reason when an item is moved by hand ([#718](https://github.com/EschatiaLabs/reevesagents/issues/718)) ([1e99bce](https://github.com/EschatiaLabs/reevesagents/commit/1e99bceeca9de843af8104c9a6c52932edd8d9ef))
* **providers:** launch Rovo with the Rovo CLI ([#680](https://github.com/EschatiaLabs/reevesagents/issues/680)) ([cb3ad81](https://github.com/EschatiaLabs/reevesagents/commit/cb3ad811c1dd5e443c58fcbded366610421e7b80))
* restore git index when plan mark commit fails ([#652](https://github.com/EschatiaLabs/reevesagents/issues/652)) ([b50e5f9](https://github.com/EschatiaLabs/reevesagents/commit/b50e5f9e1e594543c96edae71871f8afdac91979))
* roll back failed multi-agent additions ([#654](https://github.com/EschatiaLabs/reevesagents/issues/654)) ([cc02806](https://github.com/EschatiaLabs/reevesagents/commit/cc02806f235e1d62263ab5f368feb9b21915c451))
* **tui:** clear the current run once it moves to history ([#707](https://github.com/EschatiaLabs/reevesagents/issues/707)) ([d33e6e6](https://github.com/EschatiaLabs/reevesagents/commit/d33e6e6b7cf4698d5cdf1e44e99e90dd2490d2a7))
* **tui:** complete the Reference pages and commands ([#604](https://github.com/EschatiaLabs/reevesagents/issues/604)) ([bad2609](https://github.com/EschatiaLabs/reevesagents/commit/bad26097308f53d222981f81ed56973bbff982e5))
* **tui:** localize agent counts in Run and Presets ([#603](https://github.com/EschatiaLabs/reevesagents/issues/603)) ([3d02480](https://github.com/EschatiaLabs/reevesagents/commit/3d02480526f2a1186a2d1896cd5d04c660774b58))
* **tui:** localize agent task statuses and preserve task notes ([#642](https://github.com/EschatiaLabs/reevesagents/issues/642)) ([b9f27a6](https://github.com/EschatiaLabs/reevesagents/commit/b9f27a65e5dc30b8ff0df9d1f5f5277f3644bfaa))
* **tui:** move one page per key press in Run Output and Agent Output ([#683](https://github.com/EschatiaLabs/reevesagents/issues/683)) ([cc71997](https://github.com/EschatiaLabs/reevesagents/commit/cc71997e357b5ebad5a28dd866ebc7360b656f8f))
* **tui:** refresh agent state on open detail screens ([#640](https://github.com/EschatiaLabs/reevesagents/issues/640)) ([b5a894a](https://github.com/EschatiaLabs/reevesagents/commit/b5a894a0930406c8d4d0f1a16c6c6b9215f046cf)), closes [#634](https://github.com/EschatiaLabs/reevesagents/issues/634)
* **tui:** show an unconfirmed dispatch in the run's flow section ([#722](https://github.com/EschatiaLabs/reevesagents/issues/722)) ([a3a9a1e](https://github.com/EschatiaLabs/reevesagents/commit/a3a9a1e2e09d13253825bc87b1a217d927f04fb7))
* **tui:** translate the shared pagination label ([#684](https://github.com/EschatiaLabs/reevesagents/issues/684)) ([555264e](https://github.com/EschatiaLabs/reevesagents/commit/555264eac5107943c5aaf08bef6987e5b27445df))
* **tui:** use winmux wording on native Windows ([#653](https://github.com/EschatiaLabs/reevesagents/issues/653)) ([e19b4fe](https://github.com/EschatiaLabs/reevesagents/commit/e19b4fe496bf5dd82857a1d836c955e9927bf7a7))
* **web:** show the oldest pending approval on an agent tile ([#720](https://github.com/EschatiaLabs/reevesagents/issues/720)) ([cfe56b3](https://github.com/EschatiaLabs/reevesagents/commit/cfe56b388e422f279b800fa4ad9ee1f1568d5c2d))
* **webui:** allow omitted default HTTP port 80 in origin guard ([#711](https://github.com/EschatiaLabs/reevesagents/issues/711)) ([835e274](https://github.com/EschatiaLabs/reevesagents/commit/835e27423b3832ebcd132cec5c3a55eb702b56e6))
* **webui:** preserve Unicode letters in agent monograms ([#730](https://github.com/EschatiaLabs/reevesagents/issues/730)) ([f434600](https://github.com/EschatiaLabs/reevesagents/commit/f434600b84facffaae4f805195884dbd94f9b8e0))
* **webui:** translate the Codex usage hold on run cards ([#738](https://github.com/EschatiaLabs/reevesagents/issues/738)) ([87b5679](https://github.com/EschatiaLabs/reevesagents/commit/87b5679f5ce99e88a76c3b100b8d49fa5a7b1ed1))
* **webui:** verify selected MCP tool set after attach-all ([#698](https://github.com/EschatiaLabs/reevesagents/issues/698)) ([a94ebf0](https://github.com/EschatiaLabs/reevesagents/commit/a94ebf0db3a722ebf9a35c0aa6c0c16c02e9a89d))
* **win:** check provider CLI compatibility in doctor ([#655](https://github.com/EschatiaLabs/reevesagents/issues/655)) ([25d97b7](https://github.com/EschatiaLabs/reevesagents/commit/25d97b7394be828847dae191a5857d13dd932f72))
* **win:** exit nonzero when attach and setup find no host CLI ([#630](https://github.com/EschatiaLabs/reevesagents/issues/630)) ([c5462c3](https://github.com/EschatiaLabs/reevesagents/commit/c5462c372943287af89f513eb894b6bb0e87b854))
* **winmux:** decrement session_attached on clean attach socket end/close ([#637](https://github.com/EschatiaLabs/reevesagents/issues/637)) ([918f1bd](https://github.com/EschatiaLabs/reevesagents/commit/918f1bdf6ad0f863cac847ebc9e2693ae40261bd))
* **winmux:** forward stdout resize events while attached ([#582](https://github.com/EschatiaLabs/reevesagents/issues/582)) ([6606648](https://github.com/EschatiaLabs/reevesagents/commit/66066480a77db57c1da5ad2fa15b244dd8626aed))
* **win:** prefer a runnable shim when where lists several matches ([#734](https://github.com/EschatiaLabs/reevesagents/issues/734)) ([4766a73](https://github.com/EschatiaLabs/reevesagents/commit/4766a73e464c4769086941e3a79ebb3c7eaf93c1))
* **win:** render agent output through a terminal grid ([#712](https://github.com/EschatiaLabs/reevesagents/issues/712)) ([cb0862a](https://github.com/EschatiaLabs/reevesagents/commit/cb0862a29a0951b7a300111dd459a9b4c9794b8b))

## [2.11.0](https://github.com/EschatiaLabs/reevesagents/compare/v2.10.0...v2.11.0) (2026-12-22)


### Features

* **cli:** add --json output to send, key, and interrupt ([#599](https://github.com/EschatiaLabs/reevesagents/issues/599)) ([d2a2e9a](https://github.com/EschatiaLabs/reevesagents/commit/d2a2e9a4af1cfadfac475617f59e6981ab0aadfe))
* **cli:** add --json to stop and kill ([#567](https://github.com/EschatiaLabs/reevesagents/issues/567)) ([9666e78](https://github.com/EschatiaLabs/reevesagents/commit/9666e782cb643b509b5dabb206a080cc823088d3))
* **cli:** add --status and --limit options to `reevesagents history` ([#583](https://github.com/EschatiaLabs/reevesagents/issues/583)) ([676e5bf](https://github.com/EschatiaLabs/reevesagents/commit/676e5bff86a3b4f0d24f40ed5713e7972f2da62b)), closes [#536](https://github.com/EschatiaLabs/reevesagents/issues/536)
* **cli:** add --status and --provider filters to `reevesagents agents` ([#561](https://github.com/EschatiaLabs/reevesagents/issues/561)) ([4d9ab76](https://github.com/EschatiaLabs/reevesagents/commit/4d9ab768ca08810dd49e0392b4d120af2b4c18c5)), closes [#545](https://github.com/EschatiaLabs/reevesagents/issues/545)
* **cli:** filter approvals by run and status ([#586](https://github.com/EschatiaLabs/reevesagents/issues/586)) ([f0006f9](https://github.com/EschatiaLabs/reevesagents/commit/f0006f9313d8c0a286dc7d27f085a32ac4d09a9f))
* **cli:** filter providers by availability ([#576](https://github.com/EschatiaLabs/reevesagents/issues/576)) ([#578](https://github.com/EschatiaLabs/reevesagents/issues/578)) ([defe6c5](https://github.com/EschatiaLabs/reevesagents/commit/defe6c532d2e38a4d19529c213068c4162c67b78))
* **cli:** filter runs by status and name ([#575](https://github.com/EschatiaLabs/reevesagents/issues/575)) ([#577](https://github.com/EschatiaLabs/reevesagents/issues/577)) ([b8e070a](https://github.com/EschatiaLabs/reevesagents/commit/b8e070aea43fe99a66120ea1e51088f2b7199ede))
* **cli:** show the configuration of one saved preset ([#585](https://github.com/EschatiaLabs/reevesagents/issues/585)) ([6557f81](https://github.com/EschatiaLabs/reevesagents/commit/6557f81aa2615ff43ddaf152af3df8b4bf93418b))
* **cli:** show which agents wait on a human in agents ([#645](https://github.com/EschatiaLabs/reevesagents/issues/645)) ([f0a3cc8](https://github.com/EschatiaLabs/reevesagents/commit/f0a3cc892a3cb4d98b4a0b4f384d485bb02ea0ed))
* **cli:** show which providers honor --effort and --auth-mode ([#584](https://github.com/EschatiaLabs/reevesagents/issues/584)) ([9f841f9](https://github.com/EschatiaLabs/reevesagents/commit/9f841f9fedb887d9c3fb7d17f991dc0130febecf)), closes [#538](https://github.com/EschatiaLabs/reevesagents/issues/538)
* **web:** check archived tmux terminals before opening them from History ([#568](https://github.com/EschatiaLabs/reevesagents/issues/568)) ([82e57e3](https://github.com/EschatiaLabs/reevesagents/commit/82e57e31eb7e29b7894aaaeb72687862565dbef2))


### Bug Fixes

* **cli:** accept provider aliases in attach and detach ([#532](https://github.com/EschatiaLabs/reevesagents/issues/532)) ([#573](https://github.com/EschatiaLabs/reevesagents/issues/573)) ([79be067](https://github.com/EschatiaLabs/reevesagents/commit/79be067d22bd3bbe6511a01b70ed04f69400d934))
* **cli:** default wait --lines to peek_lines and update MCP guide ([#589](https://github.com/EschatiaLabs/reevesagents/issues/589)) ([40a63b6](https://github.com/EschatiaLabs/reevesagents/commit/40a63b67d569e48cc9b315749707a2e8ce04b9e7))
* **cli:** include the failure reason in wait --json output ([#597](https://github.com/EschatiaLabs/reevesagents/issues/597)) ([77b0b2b](https://github.com/EschatiaLabs/reevesagents/commit/77b0b2b04612dc02f15288c29bf6a57bece8b99d))
* **cli:** match notification runs by id prefix or name ([#587](https://github.com/EschatiaLabs/reevesagents/issues/587)) ([af3ecc6](https://github.com/EschatiaLabs/reevesagents/commit/af3ecc6d5117de8d60b895cc653b2dd1736842ba))
* **cli:** report command failures without a fatal prefix ([#560](https://github.com/EschatiaLabs/reevesagents/issues/560)) ([c8d2f19](https://github.com/EschatiaLabs/reevesagents/commit/c8d2f19baaaaf0c6fe5cfb8b70266b84a0ef0b51))
* **cli:** show winmux guidance in setup on native Windows ([#571](https://github.com/EschatiaLabs/reevesagents/issues/571)) ([50f09d8](https://github.com/EschatiaLabs/reevesagents/commit/50f09d847a3f1f36b9999b3b4791cd394d07b771))
* **i18n:** translate the remaining TUI and Config labels ([#644](https://github.com/EschatiaLabs/reevesagents/issues/644)) ([73b8a30](https://github.com/EschatiaLabs/reevesagents/commit/73b8a30738d906af08da21f259689891a1d6f732))
* **mcp:** accept provider aliases in the spawn tool ([#580](https://github.com/EschatiaLabs/reevesagents/issues/580)) ([c090d02](https://github.com/EschatiaLabs/reevesagents/commit/c090d02cbd3c3a3c0b6f68555c71565287375a0e)), closes [#526](https://github.com/EschatiaLabs/reevesagents/issues/526)
* **mcp:** respect XDG_CONFIG_HOME for OpenCode config ([#590](https://github.com/EschatiaLabs/reevesagents/issues/590)) ([7ac7dc9](https://github.com/EschatiaLabs/reevesagents/commit/7ac7dc91d327cd3c27b465eba8c434d310d37f39))
* **mcp:** update stop tool description to reference history tools ([#579](https://github.com/EschatiaLabs/reevesagents/issues/579)) ([0766126](https://github.com/EschatiaLabs/reevesagents/commit/07661261cfa2995daeeeb8a3c0c5e9294fbe7734))
* **presets:** sort saved presets by normalized name ([#598](https://github.com/EschatiaLabs/reevesagents/issues/598)) ([bbcb13c](https://github.com/EschatiaLabs/reevesagents/commit/bbcb13c52c54229bab2584ad4c98388b625fae2e))
* record effort and auth_mode only when supported by provider ([#564](https://github.com/EschatiaLabs/reevesagents/issues/564)) ([c3df992](https://github.com/EschatiaLabs/reevesagents/commit/c3df992d3a66d3681c4149175b4b5152163e8ffa))
* **tui:** localize agent counts and pagination in Run History ([#591](https://github.com/EschatiaLabs/reevesagents/issues/591)) ([bbb5296](https://github.com/EschatiaLabs/reevesagents/commit/bbb5296b1aca97c7b41c781db4a1105cdac66496))
* **tui:** localize the terminal resize message ([#574](https://github.com/EschatiaLabs/reevesagents/issues/574)) ([e290ff4](https://github.com/EschatiaLabs/reevesagents/commit/e290ff49d7ff9e054758bec83e9dec97227b9a60))
* **tui:** translate the crash fallback in every locale ([#600](https://github.com/EschatiaLabs/reevesagents/issues/600)) ([6e747bd](https://github.com/EschatiaLabs/reevesagents/commit/6e747bd6ddeb5b4c883e8795d5132826d9b82532)), closes [#596](https://github.com/EschatiaLabs/reevesagents/issues/596)
* **tui:** translate the default status bar key legend ([#602](https://github.com/EschatiaLabs/reevesagents/issues/602)) ([13d5e87](https://github.com/EschatiaLabs/reevesagents/commit/13d5e875d964a8c71b7953b40dcb450ae416c01e))
* **web:** translate doctor check statuses ([#588](https://github.com/EschatiaLabs/reevesagents/issues/588)) ([6a2b96e](https://github.com/EschatiaLabs/reevesagents/commit/6a2b96e65679c0e987add10de50fd12914efb69c))
* **webui:** stop the port fallback at 65535 ([#523](https://github.com/EschatiaLabs/reevesagents/issues/523)) ([62797c8](https://github.com/EschatiaLabs/reevesagents/commit/62797c8855dcff19dd9110c954bf599e8a75f5f7)), closes [#515](https://github.com/EschatiaLabs/reevesagents/issues/515)

## [2.10.0](https://github.com/EschatiaLabs/reevesagents/compare/v2.9.1...v2.10.0) (2026-12-19)


### Features

* **activity:** detect Kimi Code fullscreen busy and idle panes ([#511](https://github.com/EschatiaLabs/reevesagents/issues/511)) ([5f4c8a4](https://github.com/EschatiaLabs/reevesagents/commit/5f4c8a49f6680e0365b286f5090acda2b3e428ec))


### Bug Fixes

* **cli:** describe flow incidents subcommands ([#522](https://github.com/EschatiaLabs/reevesagents/issues/522)) ([a18e7d3](https://github.com/EschatiaLabs/reevesagents/commit/a18e7d31406ae77ffd554db07e41ba072a24a40b))
* **webui:** reject empty number fields in config dialog ([#521](https://github.com/EschatiaLabs/reevesagents/issues/521)) ([02ec1e8](https://github.com/EschatiaLabs/reevesagents/commit/02ec1e818f078484fb678fbed603728ccc231082))

## [2.9.1](https://github.com/EschatiaLabs/reevesagents/compare/v2.9.0...v2.9.1) (2026-12-19)


### Bug Fixes

* **cli:** report duplicate run names and agent nicknames ([#491](https://github.com/EschatiaLabs/reevesagents/issues/491)) ([ce181b9](https://github.com/EschatiaLabs/reevesagents/commit/ce181b9f9a3a512559fede30bfb2862cf5f4b844))
* **cli:** route unknown commands to Commander ([#493](https://github.com/EschatiaLabs/reevesagents/issues/493)) ([9055b31](https://github.com/EschatiaLabs/reevesagents/commit/9055b31e067dd1babc9b33f939d75daa82aa33d3))
* **i18n:** use the informal Turkish imperative in the winmux hint ([#509](https://github.com/EschatiaLabs/reevesagents/issues/509)) ([0e2ff3c](https://github.com/EschatiaLabs/reevesagents/commit/0e2ff3c89b972fdb3912e6af7e2fb2c1f31c8c43))
* **mcp:** list the server under the EschatiaLabs namespace ([#510](https://github.com/EschatiaLabs/reevesagents/issues/510)) ([3e3fc4b](https://github.com/EschatiaLabs/reevesagents/commit/3e3fc4b5e4feedae3fb1a340327f3e7c44d96f4b))
* **runtime:** enforce max_agents in startRun and spawnWorker ([#505](https://github.com/EschatiaLabs/reevesagents/issues/505)) ([f8835de](https://github.com/EschatiaLabs/reevesagents/commit/f8835def4264f04e4873c0c0ac9363d28ba8faa9))
* **tui:** poll output on the configured peek interval ([#468](https://github.com/EschatiaLabs/reevesagents/issues/468)) ([dfd3d64](https://github.com/EschatiaLabs/reevesagents/commit/dfd3d643af4e7b735c0238e02c647a4e1288029a))
* **tui:** show winmux guidance in Setup on native Windows ([#507](https://github.com/EschatiaLabs/reevesagents/issues/507)) ([902d191](https://github.com/EschatiaLabs/reevesagents/commit/902d191fd1362aa7d1f118cb763908b286915bb1))
* **web:** reject JSON arrays before marking notifications read ([#492](https://github.com/EschatiaLabs/reevesagents/issues/492)) ([dc34161](https://github.com/EschatiaLabs/reevesagents/commit/dc341618bcd7780e10b0abb5b0aa570243452c10))
* **web:** respect saved permissions when opening launch dialogs ([#474](https://github.com/EschatiaLabs/reevesagents/issues/474)) ([01523e6](https://github.com/EschatiaLabs/reevesagents/commit/01523e610abd15173345318f61ed30ef84ca857f))

## [2.9.0](https://github.com/EschatiaLabs/reevesagents/compare/v2.8.0...v2.9.0) (2026-12-14)


### Features

* **activity:** detect Claude Code busy and idle panes ([#403](https://github.com/EschatiaLabs/reevesagents/issues/403)) ([4f869fe](https://github.com/EschatiaLabs/reevesagents/commit/4f869fe6042204327ee1608b0222604d7592463a))
* **mcp:** advertise every editable config field in set_config ([#387](https://github.com/EschatiaLabs/reevesagents/issues/387)) ([4251dbc](https://github.com/EschatiaLabs/reevesagents/commit/4251dbcc693e7758f5b62e64eeab11980ece3be0)), closes [#376](https://github.com/EschatiaLabs/reevesagents/issues/376)
* **mcp:** support Grok Build as a user-scoped host ([#402](https://github.com/EschatiaLabs/reevesagents/issues/402)) ([7ac3a47](https://github.com/EschatiaLabs/reevesagents/commit/7ac3a475b0c006f4a5afed8f9b801e1d386d6bf3))
* **notifications:** add the before cursor to the CLI and MCP ([#386](https://github.com/EschatiaLabs/reevesagents/issues/386)) ([c3a84b3](https://github.com/EschatiaLabs/reevesagents/commit/c3a84b3fdac634e454c4a7acbc40bade65a2356f)), closes [#375](https://github.com/EschatiaLabs/reevesagents/issues/375)
* **providers:** add Oh My Hermes with manual initial delivery ([#356](https://github.com/EschatiaLabs/reevesagents/issues/356)) ([0f25ad8](https://github.com/EschatiaLabs/reevesagents/commit/0f25ad82ea1ee1f7e918810077f9e75da60f6cad))


### Bug Fixes

* **cli:** accept full ids and unique prefixes in delete-history ([#400](https://github.com/EschatiaLabs/reevesagents/issues/400)) ([0e8f3e0](https://github.com/EschatiaLabs/reevesagents/commit/0e8f3e0f07378d0334848a637dc8c7dde186dd74))
* **cli:** accept the short id approvals prints in approve and deny ([#421](https://github.com/EschatiaLabs/reevesagents/issues/421)) ([fbdaadb](https://github.com/EschatiaLabs/reevesagents/commit/fbdaadb540e50d3a6b48c33ee9898aae4dace834))
* **cli:** keep colons in the model part of agent specs ([#379](https://github.com/EschatiaLabs/reevesagents/issues/379)) ([7d5ea3e](https://github.com/EschatiaLabs/reevesagents/commit/7d5ea3e12a74bfcb8ea2160199cf6aff2a07ffe9)), closes [#367](https://github.com/EschatiaLabs/reevesagents/issues/367)
* **cli:** keep tmux connection errors off the terminal in runs and reap ([#422](https://github.com/EschatiaLabs/reevesagents/issues/422)) ([7657cdb](https://github.com/EschatiaLabs/reevesagents/commit/7657cdb78e36a0a1fdda9122e0e63eebcfb14b98))
* **cli:** print usage for reevesagents help instead of launching the TUI ([#423](https://github.com/EschatiaLabs/reevesagents/issues/423)) ([dc9c6a8](https://github.com/EschatiaLabs/reevesagents/commit/dc9c6a81bde444d9411f98e9fc61a7b2492cec04))
* **cli:** reject invalid flow logs --tail and flow notes --round values ([#351](https://github.com/EschatiaLabs/reevesagents/issues/351)) ([72a2615](https://github.com/EschatiaLabs/reevesagents/commit/72a26156cbcfc310a5a3e11777b3df88cb63c54f)), closes [#340](https://github.com/EschatiaLabs/reevesagents/issues/340)
* **cli:** reject invalid numeric options in flow start ([#352](https://github.com/EschatiaLabs/reevesagents/issues/352)) ([cf9a868](https://github.com/EschatiaLabs/reevesagents/commit/cf9a86892f2ee0608075209bfb2177e408ab1fdd)), closes [#341](https://github.com/EschatiaLabs/reevesagents/issues/341)
* **cli:** route -h and -V to commander instead of the TUI ([#438](https://github.com/EschatiaLabs/reevesagents/issues/438)) ([ef37b24](https://github.com/EschatiaLabs/reevesagents/commit/ef37b24540594cec287bfcbbd7163ae4ece15b4f))
* **config:** ignore fractional numeric values in mergeDefaults ([#427](https://github.com/EschatiaLabs/reevesagents/issues/427)) ([0ece827](https://github.com/EschatiaLabs/reevesagents/commit/0ece82789c52b91b9ea1f3a93d8edf8139dc07ff))
* **core:** expand ~\project working directories on Windows ([#436](https://github.com/EschatiaLabs/reevesagents/issues/436)) ([857eadb](https://github.com/EschatiaLabs/reevesagents/commit/857eadb469464248ff205773007ece417f2bf7d3)), closes [#434](https://github.com/EschatiaLabs/reevesagents/issues/434)
* **core:** keep the newest agents in the unread notification summary ([#439](https://github.com/EschatiaLabs/reevesagents/issues/439)) ([6eed4b5](https://github.com/EschatiaLabs/reevesagents/commit/6eed4b5ae574f14d3911b045f46801bcce1c220d))
* **core:** preserve live runs during cleanup on another tmux server ([#472](https://github.com/EschatiaLabs/reevesagents/issues/472)) ([5cf3588](https://github.com/EschatiaLabs/reevesagents/commit/5cf3588313b95146fc1585a756821663977b5802))
* **doctor:** require search permission in directory checks ([#440](https://github.com/EschatiaLabs/reevesagents/issues/440)) ([5791ed1](https://github.com/EschatiaLabs/reevesagents/commit/5791ed12101dcf914ed2c1edb67635a2c2c97a62))
* honor the configured output count in peek and MCP read ([#425](https://github.com/EschatiaLabs/reevesagents/issues/425)) ([ed3ac7d](https://github.com/EschatiaLabs/reevesagents/commit/ed3ac7d1a5fd0e743e154e5a2fe195da8eb42716))
* honor the flow start total round limit ([#426](https://github.com/EschatiaLabs/reevesagents/issues/426)) ([afd74b9](https://github.com/EschatiaLabs/reevesagents/commit/afd74b95e31530c51ab0232a14a43f0864c8c22c))
* **mcp:** exclude missing plan items from flow_plan waiting lists ([#452](https://github.com/EschatiaLabs/reevesagents/issues/452)) ([44a3b93](https://github.com/EschatiaLabs/reevesagents/commit/44a3b93ecbb2c10ab730b7a3fc83af8c220e4846))
* **mcp:** leave task text and inbox out of start_preset results ([#388](https://github.com/EschatiaLabs/reevesagents/issues/388)) ([cf668b7](https://github.com/EschatiaLabs/reevesagents/commit/cf668b7c46516ed38f9567f8d9d358fa194268bf)), closes [#369](https://github.com/EschatiaLabs/reevesagents/issues/369)
* **mcp:** reject invalid lines values in read tool ([#389](https://github.com/EschatiaLabs/reevesagents/issues/389)) ([b6995a2](https://github.com/EschatiaLabs/reevesagents/commit/b6995a27afed1df4aa4b157b023d8fcaf6cd2ae4)), closes [#368](https://github.com/EschatiaLabs/reevesagents/issues/368)
* **mcp:** reject invalid numeric fields in `flow_start` ([#380](https://github.com/EschatiaLabs/reevesagents/issues/380)) ([c2be7b6](https://github.com/EschatiaLabs/reevesagents/commit/c2be7b698b2c0f027605e3192705cf929b8ff222)), closes [#374](https://github.com/EschatiaLabs/reevesagents/issues/374)
* **mcp:** reject unknown risk and status values in approval tools ([#453](https://github.com/EschatiaLabs/reevesagents/issues/453)) ([e4c6926](https://github.com/EschatiaLabs/reevesagents/commit/e4c692684fe796bd9c36a5ce9d794afcd0150e97))
* **mcp:** report a disabled OpenCode entry as detached ([#437](https://github.com/EschatiaLabs/reevesagents/issues/437)) ([d4c486a](https://github.com/EschatiaLabs/reevesagents/commit/d4c486a56f325ce15b09095d928a8b1fccb20843)), closes [#433](https://github.com/EschatiaLabs/reevesagents/issues/433)
* **plan:** exit with code 3 on conflicts in --json mode ([#451](https://github.com/EschatiaLabs/reevesagents/issues/451)) ([208cab4](https://github.com/EschatiaLabs/reevesagents/commit/208cab474a1e45f7c3a542a221251447ff72ef99))
* **plan:** treat missing plan items as incomplete ([#455](https://github.com/EschatiaLabs/reevesagents/issues/455)) ([3908a1c](https://github.com/EschatiaLabs/reevesagents/commit/3908a1caffa2bc252431e82e06d00a626c078778))
* **plan:** use node:path helpers for path containment checks ([#442](https://github.com/EschatiaLabs/reevesagents/issues/442)) ([27a2983](https://github.com/EschatiaLabs/reevesagents/commit/27a298367b06c131c4522a8451cfc77aa8cbab7b))
* **presets:** leave ended agents out of presets saved from a run ([#457](https://github.com/EschatiaLabs/reevesagents/issues/457)) ([5e923b6](https://github.com/EschatiaLabs/reevesagents/commit/5e923b679301bbab18d32d19ae6c6c5a900c3eab))
* **runtime:** use dispatch_confirm_seconds config in sendWhenIdle ([#428](https://github.com/EschatiaLabs/reevesagents/issues/428)) ([a1889d8](https://github.com/EschatiaLabs/reevesagents/commit/a1889d8ee002f5e2f024509156d1b29b4ba4d124))
* **spec:** give non-ASCII markdown headings distinct ids ([#466](https://github.com/EschatiaLabs/reevesagents/issues/466)) ([6f3f94d](https://github.com/EschatiaLabs/reevesagents/commit/6f3f94de0a11b6efecc9b338f9fb26938beb3f50))
* **tick-status:** reject impossible calendar dates in systemd timestamps ([#441](https://github.com/EschatiaLabs/reevesagents/issues/441)) ([be365b9](https://github.com/EschatiaLabs/reevesagents/commit/be365b9a8354731ba2cb18e252715aadc44f5e8c))
* **web:** attach terminal viewers to the tmux socket that created them ([#471](https://github.com/EschatiaLabs/reevesagents/issues/471)) ([28df44b](https://github.com/EschatiaLabs/reevesagents/commit/28df44b62448246a1f0f0179da66700273f7cbe6))
* **webui:** answer 400 instead of 500 for malformed query strings ([#461](https://github.com/EschatiaLabs/reevesagents/issues/461)) ([d73507a](https://github.com/EschatiaLabs/reevesagents/commit/d73507ad81c85a1c91eb48e963adb7526da4907d))

## [2.8.0](https://github.com/mertkayacs/reevesagents/compare/v2.7.0...v2.8.0) (2026-12-07)


### Features

* **cli:** add --compact to peek ([#322](https://github.com/mertkayacs/reevesagents/issues/322)) ([#333](https://github.com/mertkayacs/reevesagents/issues/333)) ([57a6e0c](https://github.com/mertkayacs/reevesagents/commit/57a6e0ced33f6735fed0ba083042997e78b446f9))
* **cli:** add --json to approve and deny ([#343](https://github.com/mertkayacs/reevesagents/issues/343)) ([#354](https://github.com/mertkayacs/reevesagents/issues/354)) ([5de5858](https://github.com/mertkayacs/reevesagents/commit/5de5858375b1fce2305e16823bf0debb775374de))
* **cli:** add --json to start-preset ([#342](https://github.com/mertkayacs/reevesagents/issues/342)) ([#353](https://github.com/mertkayacs/reevesagents/issues/353)) ([64e1dd5](https://github.com/mertkayacs/reevesagents/commit/64e1dd572d32994a3923e3521083370a4e5205c5))
* **cli:** add --json to the flow incidents commands ([#325](https://github.com/mertkayacs/reevesagents/issues/325)) ([#327](https://github.com/mertkayacs/reevesagents/issues/327)) ([120796a](https://github.com/mertkayacs/reevesagents/commit/120796aff74f099e46ad1ff89c8f4b365501e0d5))
* **mcp:** add read-only list_notifications tool ([#312](https://github.com/mertkayacs/reevesagents/issues/312)) ([c69a7f9](https://github.com/mertkayacs/reevesagents/commit/c69a7f9d58e1f45601e3ae47ee5c35264222caa7))
* **mcp:** add release_round action to flow_control ([#345](https://github.com/mertkayacs/reevesagents/issues/345)) ([#355](https://github.com/mertkayacs/reevesagents/issues/355)) ([b265a39](https://github.com/mertkayacs/reevesagents/commit/b265a3960c65370abcaf5a0810eaa53600b8a943))
* **mcp:** shorten five long tool descriptions and add a size budget test ([#263](https://github.com/mertkayacs/reevesagents/issues/263)) ([ba1f2a1](https://github.com/mertkayacs/reevesagents/commit/ba1f2a19a67280309004fb7c877474938602b69b))
* **tui:** show non-default effort and auth mode in agent detail ([#321](https://github.com/mertkayacs/reevesagents/issues/321)) ([#334](https://github.com/mertkayacs/reevesagents/issues/334)) ([2a1a026](https://github.com/mertkayacs/reevesagents/commit/2a1a026750cb901319921427d7321e756eaae9a4))
* **tui:** show the unread notification count on the Runs screen ([#324](https://github.com/mertkayacs/reevesagents/issues/324)) ([#328](https://github.com/mertkayacs/reevesagents/issues/328)) ([5065e1c](https://github.com/mertkayacs/reevesagents/commit/5065e1c6fb3e9c78fcd2d65390dcd23604627c4f))


### Bug Fixes

* **cli:** reject invalid notifications list --limit values ([#326](https://github.com/mertkayacs/reevesagents/issues/326)) ([48f9070](https://github.com/mertkayacs/reevesagents/commit/48f907043fcd33a4111865768ff4f37f7447450d))
* **cli:** reject invalid notifications read --seq values ([#274](https://github.com/mertkayacs/reevesagents/issues/274)) ([#285](https://github.com/mertkayacs/reevesagents/issues/285)) ([07873a7](https://github.com/mertkayacs/reevesagents/commit/07873a7a285d1b835368b6d4f85f000087d41910))
* **cli:** show agent effort and auth mode ([#339](https://github.com/mertkayacs/reevesagents/issues/339)) ([5622579](https://github.com/mertkayacs/reevesagents/commit/5622579b864cb087aab6dee6c5b3beccaeef7357))
* **config:** reject hex, exponent and empty values for integer fields ([#346](https://github.com/mertkayacs/reevesagents/issues/346)) ([#349](https://github.com/mertkayacs/reevesagents/issues/349)) ([96481a8](https://github.com/mertkayacs/reevesagents/commit/96481a8cdabcbe2ec4d05fe3bee13c2c026e3f6a))
* **web:** reject invalid `--port` values  Closes [#319](https://github.com/mertkayacs/reevesagents/issues/319)  Validates that `--port` is a complete positive integer 1-65535. Rejects values like `80a`, `nope`, `1.5`, `0`, `70000` with a clear error before the web extras check and before any server starts. ([#329](https://github.com/mertkayacs/reevesagents/issues/329)) ([7e23274](https://github.com/mertkayacs/reevesagents/commit/7e23274046eb48f34553a440e67ba6289871c32c))

## [2.7.0](https://github.com/mertkayacs/reevesagents/compare/v2.6.0...v2.7.0) (2026-12-05)


### Features

* **mcp:** keep saved prompts out of list_presets by default ([#276](https://github.com/mertkayacs/reevesagents/issues/276)) ([#292](https://github.com/mertkayacs/reevesagents/issues/292)) ([2638411](https://github.com/mertkayacs/reevesagents/commit/2638411880725578da960dbfb52efaaf7da5ae49))
* **web:** allow choosing full or core MCP tool set in dialog ([#314](https://github.com/mertkayacs/reevesagents/issues/314)) ([46e27ac](https://github.com/mertkayacs/reevesagents/commit/46e27ac984e559e0be1df9de8f8e7c45e59af8e9))
* **web:** show non-default effort and api-key auth on agent cards ([#313](https://github.com/mertkayacs/reevesagents/issues/313)) ([1ffeeb8](https://github.com/mertkayacs/reevesagents/commit/1ffeeb8a1c546407195fe5c05f67799ad9d777ff))


### Bug Fixes

* **cli:** reject partial numbers in wait --timeout/--lines and peek -n ([#308](https://github.com/mertkayacs/reevesagents/issues/308)) ([9c16ea0](https://github.com/mertkayacs/reevesagents/commit/9c16ea0c3c5047158816e4283d5ca78d23abbd98)), closes [#301](https://github.com/mertkayacs/reevesagents/issues/301)

## [2.6.0](https://github.com/mertkayacs/reevesagents/compare/v2.5.0...v2.6.0) (2026-12-05)


### Features

* **cli:** let attach persist the core MCP tool set ([#277](https://github.com/mertkayacs/reevesagents/issues/277)) ([#297](https://github.com/mertkayacs/reevesagents/issues/297)) ([d00303e](https://github.com/mertkayacs/reevesagents/commit/d00303ee2bd4eb66b6b977b03cf297ef2bd7eb3a))
* **cli:** show provider aliases in providers output ([#271](https://github.com/mertkayacs/reevesagents/issues/271)) ([#293](https://github.com/mertkayacs/reevesagents/issues/293)) ([71de65e](https://github.com/mertkayacs/reevesagents/commit/71de65e38d22ed3efb72102425ae4bad73d34614))
* **flow:** store a per-flow review prompt template ([#295](https://github.com/mertkayacs/reevesagents/issues/295)) ([29a6df8](https://github.com/mertkayacs/reevesagents/commit/29a6df83f133358de48ab5a485635f57f751e042))
* **mcp:** optional compact mode for read ([#261](https://github.com/mertkayacs/reevesagents/issues/261)) ([c374174](https://github.com/mertkayacs/reevesagents/commit/c3741743b5239adcfb3e82bce93d9d982c515f7c))
* **mcp:** read answers unchanged when the output has not changed ([#265](https://github.com/mertkayacs/reevesagents/issues/265)) ([3a4030d](https://github.com/mertkayacs/reevesagents/commit/3a4030d0cde21d1adb06ba3efe9aebf5aa531991))
* **web:** page the Logs dialog with a before cursor and Load older ([#296](https://github.com/mertkayacs/reevesagents/issues/296)) ([2502878](https://github.com/mertkayacs/reevesagents/commit/2502878a2861cf6529a8dae10e6f51ee8efbe896))


### Bug Fixes

* **cli:** describe provider compatibility checks in spawn help ([#286](https://github.com/mertkayacs/reevesagents/issues/286)) ([c26c069](https://github.com/mertkayacs/reevesagents/commit/c26c06964dd38a6d4b06e4cf5ff9ed5065ca49c5))
* **cli:** report the full unread count in `notifications list` ([#290](https://github.com/mertkayacs/reevesagents/issues/290)) ([5abe4ef](https://github.com/mertkayacs/reevesagents/commit/5abe4ef1dde146b0ada034a86f5710a022196bd8)), closes [#275](https://github.com/mertkayacs/reevesagents/issues/275)
* **presets:** preserve auth mode and effort when saving a run as a preset ([#278](https://github.com/mertkayacs/reevesagents/issues/278)) ([#291](https://github.com/mertkayacs/reevesagents/issues/291)) ([f6719bf](https://github.com/mertkayacs/reevesagents/commit/f6719bf79fcffbbfb0f5c956ac14c3c55063d402))

## [2.5.0](https://github.com/mertkayacs/reevesagents/compare/v2.4.1...v2.5.0) (2026-12-04)


### Features

* **api:** export spawnWorker, sendText, sendKey and interrupt from the package root ([#259](https://github.com/mertkayacs/reevesagents/issues/259)) ([52e983d](https://github.com/mertkayacs/reevesagents/commit/52e983ded3ad91e91e3dd51b9ad0e04ab7fd209f))
* **cli:** add reevesagents wait &lt;agent-id&gt; ([#267](https://github.com/mertkayacs/reevesagents/issues/267)) ([533a6b1](https://github.com/mertkayacs/reevesagents/commit/533a6b1c9ab3722296d8028c58fb6fe46ea7cda4)), closes [#248](https://github.com/mertkayacs/reevesagents/issues/248)
* **mcp:** leave task text and inbox out of list and spawn results ([#260](https://github.com/mertkayacs/reevesagents/issues/260)) ([4acdfa5](https://github.com/mertkayacs/reevesagents/commit/4acdfa5ff9ce03a6ea1807c398cc9d7e13a0df60))
* **mcp:** opt-in core tool set for the MCP server ([#266](https://github.com/mertkayacs/reevesagents/issues/266)) ([430b531](https://github.com/mertkayacs/reevesagents/commit/430b531006c8452faef5f225f1822a7a87dbfcb9)), closes [#244](https://github.com/mertkayacs/reevesagents/issues/244)
* **models:** discover antigravity and codex models at runtime ([#239](https://github.com/mertkayacs/reevesagents/issues/239)) ([02b5541](https://github.com/mertkayacs/reevesagents/commit/02b5541a92a424687eacae31e5fee1b74636140d)), closes [#229](https://github.com/mertkayacs/reevesagents/issues/229)


### Bug Fixes

* **deps:** pin cross-spawn to 7.1.2 ([#257](https://github.com/mertkayacs/reevesagents/issues/257)) ([8f97482](https://github.com/mertkayacs/reevesagents/commit/8f97482c12106d68e8d8a91509f90ea0a0a42282))
* **runtime:** respect requested line count in read output ([#268](https://github.com/mertkayacs/reevesagents/issues/268)) ([d8b8979](https://github.com/mertkayacs/reevesagents/commit/d8b89796d7709370c6739fb038eed59b622f0bb5))

## [2.4.1](https://github.com/mertkayacs/reevesagents/compare/v2.4.0...v2.4.1) (2026-11-30)


### Bug Fixes

* **deps:** update dependency @lydell/node-pty to v1.2.0-beta.18 ([#224](https://github.com/mertkayacs/reevesagents/issues/224)) ([a88cb6a](https://github.com/mertkayacs/reevesagents/commit/a88cb6a492fc2e6b5cf2d8784113b1500bfd0d7f))
* **reaper:** only sweep orphan sessions tagged with this registry ([#218](https://github.com/mertkayacs/reevesagents/issues/218)) ([#226](https://github.com/mertkayacs/reevesagents/issues/226)) ([24fbf3a](https://github.com/mertkayacs/reevesagents/commit/24fbf3a635d660ca403790620c037df4b85f33bc))

## [2.4.0](https://github.com/mertkayacs/reevesagents/compare/v2.3.0...v2.4.0) (2026-11-26)


### Features

* **providers:** add Google Antigravity CLI (agy) provider and MCP host ([#217](https://github.com/mertkayacs/reevesagents/issues/217)) ([abeede6](https://github.com/mertkayacs/reevesagents/commit/abeede67a361a1feb83d66b17b3469063337c439))

## [2.3.0](https://github.com/mertkayacs/reevesagents/compare/v2.2.1...v2.3.0) (2026-11-16)


### Features

* **flow:** show which task each agent is on, derived on read ([#200](https://github.com/mertkayacs/reevesagents/issues/200)) ([c9e7bb9](https://github.com/mertkayacs/reevesagents/commit/c9e7bb902d8cc820f4feba1936b09706589858bd))
* **web:** show agents waiting on a human in the Web UI ([#178](https://github.com/mertkayacs/reevesagents/issues/178)) ([97cb2cc](https://github.com/mertkayacs/reevesagents/commit/97cb2cc55966b71defd2e5944618d43ff9e9e326))


### Bug Fixes

* **i18n:** one term per language for the flow and its queue ([#201](https://github.com/mertkayacs/reevesagents/issues/201)) ([21ee11f](https://github.com/mertkayacs/reevesagents/commit/21ee11fd0fb5563a258b7dd7e2191e0155ee2b81))

## [2.2.1](https://github.com/mertkayacs/reevesagents/compare/v2.2.0...v2.2.1) (2026-11-15)


### Bug Fixes

* **activity:** read a Hermes composer that carries a profile name ([#199](https://github.com/mertkayacs/reevesagents/issues/199)) ([54b0d80](https://github.com/mertkayacs/reevesagents/commit/54b0d801cc2c0e964030bca5acbd1ff7cc294495))
* **deps:** override minimatch to 11.0.5 for the globparts DoS advisory ([#193](https://github.com/mertkayacs/reevesagents/issues/193)) ([ef1a0c9](https://github.com/mertkayacs/reevesagents/commit/ef1a0c9985114bd9f17c911c89bf59a7a50167a4))
* **flow:** treat flow_done as a completion, not an unknown hold ([#202](https://github.com/mertkayacs/reevesagents/issues/202)) ([eca5bb1](https://github.com/mertkayacs/reevesagents/commit/eca5bb1024e04a81b823c74b2f3b62a9699492a7))

## [2.2.0](https://github.com/mertkayacs/reevesagents/compare/v2.1.0...v2.2.0) (2026-11-07)


### Features

* **flow:** add persistent dev-review-fix workflows and plan tracking ([#187](https://github.com/mertkayacs/reevesagents/issues/187)) ([c8dea20](https://github.com/mertkayacs/reevesagents/commit/c8dea20a06cd879396b9d4b36a330726cb457906))


### Bug Fixes

* **core:** preserve unknown tmux probe results ([#191](https://github.com/mertkayacs/reevesagents/issues/191)) ([a611576](https://github.com/mertkayacs/reevesagents/commit/a611576d6bcf50940bf4279f614b47f73b853f62))

## [2.1.0](https://github.com/mertkayacs/reevesagents/compare/v2.0.0...v2.1.0) (2026-10-25)


### Features

* **windows:** run natively on Windows via winmux, a tmux-compatible ConPTY multiplexer ([#172](https://github.com/mertkayacs/reevesagents/issues/172)) ([58946a0](https://github.com/mertkayacs/reevesagents/commit/58946a0e3694e96dc8b30c3ff46d53916de6e4f0))

## [2.0.0](https://github.com/mertkayacs/reevesagents/compare/v1.9.1...v2.0.0) (2026-10-17)


### ⚠ BREAKING CHANGES

* reevesagents now needs Node.js 22.12 or later. Node 20 reached end of life in April 2026, and commander 15 and ink 8 no longer support it.

### Features

* require Node.js 22.12 or later ([#165](https://github.com/mertkayacs/reevesagents/issues/165)) ([30a8e22](https://github.com/mertkayacs/reevesagents/commit/30a8e22a755439836e09841304fcaa7a137e862c))


### Bug Fixes

* **deps:** update dependency commander to v15 ([#160](https://github.com/mertkayacs/reevesagents/issues/160)) ([492352f](https://github.com/mertkayacs/reevesagents/commit/492352fc564d5524b124a9bfcd6518008af012fd))
* **deps:** update dependency ink to v8 ([#161](https://github.com/mertkayacs/reevesagents/issues/161)) ([4647f15](https://github.com/mertkayacs/reevesagents/commit/4647f15ba7f0ea139ddb77d50f68354a462ddba2))

## [1.9.1](https://github.com/mertkayacs/reevesagents/compare/v1.9.0...v1.9.1) (2026-10-17)


### Bug Fixes

* **tools:** report Perplexity as signed out when no API key is set ([#147](https://github.com/mertkayacs/reevesagents/issues/147)) ([6205228](https://github.com/mertkayacs/reevesagents/commit/6205228cb57bad4607608d9cfd5b78fac44cec21))

## [1.9.0](https://github.com/mertkayacs/reevesagents/compare/v1.8.2...v1.9.0) (2026-10-16)


### Features

* **providers:** add 16 agent CLIs, a tools catalogue and provider icons ([#144](https://github.com/mertkayacs/reevesagents/issues/144)) ([ee7c3f5](https://github.com/mertkayacs/reevesagents/commit/ee7c3f5849e3208838cb71a282522a280f6812ba))

## [1.8.2](https://github.com/mertkayacs/reevesagents/compare/v1.8.1...v1.8.2) (2026-10-10)


### Bug Fixes

* **skill:** ask before skipping permissions and treat worker output as data ([#131](https://github.com/mertkayacs/reevesagents/issues/131)) ([91d1e3d](https://github.com/mertkayacs/reevesagents/commit/91d1e3da3bb5a9ce31cd4621a2e9ffd56ad27885))

## [1.8.1](https://github.com/mertkayacs/reevesagents/compare/v1.8.0...v1.8.1) (2026-10-09)


### Bug Fixes

* **docs:** repair links to removed README sections and ship the current README to npm ([#126](https://github.com/mertkayacs/reevesagents/issues/126)) ([63db4e6](https://github.com/mertkayacs/reevesagents/commit/63db4e602806c4bafa65d725e11ce740391b8bb4))

## [1.8.0](https://github.com/mertkayacs/reevesagents/compare/v1.7.7...v1.8.0) (2026-10-09)


### Features

* **mcp:** publish to the official MCP registry ([#120](https://github.com/mertkayacs/reevesagents/issues/120)) ([f3f5e03](https://github.com/mertkayacs/reevesagents/commit/f3f5e0385f17a42ec13b7eaaaa99b3af0335c1e9))
* **plugin:** ship a Claude Code plugin and marketplace in the repository ([#122](https://github.com/mertkayacs/reevesagents/issues/122)) ([93e0e9c](https://github.com/mertkayacs/reevesagents/commit/93e0e9c582e0d1654a93423daff6fb94705cae68))

## [1.7.7](https://github.com/mertkayacs/reevesagents/compare/v1.7.6...v1.7.7) (2026-09-23)


### Bug Fixes

* **deps:** override qs to 6.16.0 for DoS and array-limit advisories ([#101](https://github.com/mertkayacs/reevesagents/issues/101)) ([e0af28f](https://github.com/mertkayacs/reevesagents/commit/e0af28fefee01f36999d452ed22add5d8ed3e3c0))
* **deps:** update dependency @lydell/node-pty to v1.2.0-beta.14 ([#61](https://github.com/mertkayacs/reevesagents/issues/61)) ([73efdab](https://github.com/mertkayacs/reevesagents/commit/73efdabacb5558f30e18a544e3234371252b37bb))
* **deps:** update dependency @lydell/node-pty to v1.2.0-beta.15 ([#67](https://github.com/mertkayacs/reevesagents/issues/67)) ([1a85242](https://github.com/mertkayacs/reevesagents/commit/1a85242c392a7e17d976cda33c130ea24d31015e))

## [1.7.6](https://github.com/mertkayacs/reevesagents/compare/v1.7.5...v1.7.6) (2026-08-06)


### Bug Fixes

* **deps:** override ip-address to 10.4.0 for SSRF advisories ([57609ac](https://github.com/mertkayacs/reevesagents/commit/57609acf74884f635a8f6c767974e3356f88917a))
* **deps:** patch ip-address SSRF alerts; docs(readme): lean header polish ([7eef1af](https://github.com/mertkayacs/reevesagents/commit/7eef1af1c0fdd8bac8164b1c207ff78f9588f34a))

## [1.7.5](https://github.com/mertkayacs/reevesagents/compare/v1.7.4...v1.7.5) (2026-08-06)


### Bug Fixes

* **core:** kill tmux sessions and pane processes before their records disappear ([6ec0460](https://github.com/mertkayacs/reevesagents/commit/6ec046004abc7dcb4730c3308f0d31a143e10a8a)), closes [#48](https://github.com/mertkayacs/reevesagents/issues/48) [#49](https://github.com/mertkayacs/reevesagents/issues/49) [#50](https://github.com/mertkayacs/reevesagents/issues/50) [#51](https://github.com/mertkayacs/reevesagents/issues/51) [#52](https://github.com/mertkayacs/reevesagents/issues/52)
* **core:** stop leaking tmux sessions and agent processes across the run lifecycle ([cf185d8](https://github.com/mertkayacs/reevesagents/commit/cf185d884ea41f763536b49ecbac4f7c82e44bc1))
* **win:** sync shared types with the unix catalog (pane_pid) ([1913273](https://github.com/mertkayacs/reevesagents/commit/19132738b93b5dc64e65b1ff5c732e3bc22dd318))


### Performance Improvements

* **core:** batch sweep probes into one server-wide tmux enumeration ([7d3f26a](https://github.com/mertkayacs/reevesagents/commit/7d3f26a0fa7bdb85ffcfa6680d47ec311e080eeb)), closes [#53](https://github.com/mertkayacs/reevesagents/issues/53)

## [1.7.4](https://github.com/mertkayacs/reevesagents/compare/v1.7.3...v1.7.4) (2026-07-31)


### Bug Fixes

* **release:** clear audit advisories before release ([691394a](https://github.com/mertkayacs/reevesagents/commit/691394a480485ce7470fdd56fdf990b51d2679e4)), closes [#40](https://github.com/mertkayacs/reevesagents/issues/40)

## [1.7.3](https://github.com/mertkayacs/reevesagents/compare/v1.7.2...v1.7.3) (2026-07-27)


### Miscellaneous Chores

* cut 1.7.3 to validate the release pipeline ([dd77be2](https://github.com/mertkayacs/reevesagents/commit/dd77be2a53dd25e81f85f86b7a8e03154e9fc627))

## [1.7.2](https://github.com/mertkayacs/reevesagents/compare/v1.7.1...v1.7.2) (2026-07-27)


### Bug Fixes

* **mcp:** recognize Kimi Code as a host instead of reporting it detached ([#20](https://github.com/mertkayacs/reevesagents/issues/20)) ([d932fcb](https://github.com/mertkayacs/reevesagents/commit/d932fcbd8f1c6fab44b8e870f9f874a21721d192)), closes [#19](https://github.com/mertkayacs/reevesagents/issues/19)

## [1.7.1](https://github.com/mertkayacs/reevesagents/compare/v1.7.0...v1.7.1) (2026-07-26)


### Bug Fixes

* **runtime:** verify tmux ids belong to their run session before targeting them ([#18](https://github.com/mertkayacs/reevesagents/issues/18)) ([c6e9e08](https://github.com/mertkayacs/reevesagents/commit/c6e9e089fdea40297870ee75165c58209423a09e)), closes [#17](https://github.com/mertkayacs/reevesagents/issues/17)

# [1.7.0](https://github.com/mertkayacs/reevesagents/compare/v1.6.2...v1.7.0) (2026-07-26)


### Features

* **mcp:** one-command setup with OpenCode auto-attach and accurate status ([#16](https://github.com/mertkayacs/reevesagents/issues/16)) ([3998259](https://github.com/mertkayacs/reevesagents/commit/3998259178b9d5c837740da2c14e228aeddafdba)), closes [#15](https://github.com/mertkayacs/reevesagents/issues/15)

## [1.6.2](https://github.com/mertkayacs/reevesagents/compare/v1.6.1...v1.6.2) (2026-07-25)


### Bug Fixes

* **skills:** make SKILL.md frontmatter valid YAML ([3096541](https://github.com/mertkayacs/reevesagents/commit/309654120a5841077a68faef73ed0b7c54370185))

## [1.6.1](https://github.com/mertkayacs/reevesagents/compare/v1.6.0...v1.6.1) (2026-07-25)


### Bug Fixes

* republish as 1.6.1 and sync reevesagents-win ([8125062](https://github.com/mertkayacs/reevesagents/commit/81250624b155dad3a9f64eeab0978aff249ecaf1)), closes [11/#12](https://github.com/mertkayacs/reevesagents/issues/12)

# [1.6.0](https://github.com/mertkayacs/reevesagents/compare/v1.5.0...v1.6.0) (2026-07-25)


### Bug Fixes

* **cli:** harden bare-launch tmux targeting and non-tty handling ([c7e0eef](https://github.com/mertkayacs/reevesagents/commit/c7e0eef65a8f91f474e6a75c69f2ec3df937f49f)), closes [#11](https://github.com/mertkayacs/reevesagents/issues/11)
* **runs:** return not-found on corrupt or missing run and agent json ([f2ae30e](https://github.com/mertkayacs/reevesagents/commit/f2ae30e1bd493fda0d7927eacd16a7dcd17de1f6)), closes [#11](https://github.com/mertkayacs/reevesagents/issues/11)
* **runtime:** use exact/append tmux targets for the reeves anchor ([41328bc](https://github.com/mertkayacs/reevesagents/commit/41328bc96390302a7dc22f932d2a64eb2c51d8de)), closes [#12](https://github.com/mertkayacs/reevesagents/issues/12)


### Features

* auto-reap zombie agents, raise agent cap to 100, and ship an installable skill ([c32edec](https://github.com/mertkayacs/reevesagents/commit/c32edec718c88ddb3cefcb08275429a4e21fe1ff))
* **onboarding:** one connect flow, sharper MCP text, post-install nudge ([c83abc0](https://github.com/mertkayacs/reevesagents/commit/c83abc011f04f9cbbcff0006503776b5a284091b))
* **providers:** refresh model catalogs for updated CLIs and add Codex effort ([7c1b4fa](https://github.com/mertkayacs/reevesagents/commit/7c1b4fa6ad28412d98f0c8a85f454a8404a62a1d))

# [1.5.0](https://github.com/mertkayacs/reevesagents/compare/v1.4.0...v1.5.0) (2026-07-11)


### Bug Fixes

* address remaining review notes across CLI, TUI, and web ([b7753c0](https://github.com/mertkayacs/reevesagents/commit/b7753c060e8ab05e6b50650d15a8a008f1c9b4f8)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)
* **cli:** set failure exit codes and add attach --force ([a68c247](https://github.com/mertkayacs/reevesagents/commit/a68c24782f8fb2b1311fcbaf4a03cd4d9baf17c9)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)
* **win:** guard .cmd launchers, add setup --json, shorten status probe ([6273ea7](https://github.com/mertkayacs/reevesagents/commit/6273ea7eae7d72916edf7a1b45cedcc5a4aedfee)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)
* **win:** protect live runs in the verifier and fix cmd.exe quoting ([52dc275](https://github.com/mertkayacs/reevesagents/commit/52dc27536c8a1e6d92cf1275d3bf99356fbf6d9c)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)


### Features

* **cli:** add a setup command and shared onboarding core ([79dd470](https://github.com/mertkayacs/reevesagents/commit/79dd470bbaf0f4aa9598a889ecb8f7d5025b4d6b)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)
* **mcp:** add connect-time instructions and a getting-started guide ([341c8e6](https://github.com/mertkayacs/reevesagents/commit/341c8e689b6a13057edcd8274e442bc1a71e6f5b)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)
* **mcp:** resolve an absolute launcher and verify attach ([2315e8e](https://github.com/mertkayacs/reevesagents/commit/2315e8e494d61036f7659db82ac55d35d44fadde)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)
* **tui:** add a first-run setup wizard ([1895611](https://github.com/mertkayacs/reevesagents/commit/18956117e6af36dbd1055ed984b3cbb589f5387b)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)
* **web:** add a first-visit getting-started popup ([c3d909b](https://github.com/mertkayacs/reevesagents/commit/c3d909b4456052cc4398b82bf74213dc8b9af220)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)
* **win:** add reevesagents-win, an MCP-only Windows-native package ([58dba05](https://github.com/mertkayacs/reevesagents/commit/58dba05fad8c23cf27a5ab77d97c8fd8f097468f)), closes [#8](https://github.com/mertkayacs/reevesagents/issues/8)

# [1.4.0](https://github.com/mertkayacs/reevesagents/compare/v1.3.2...v1.4.0) (2026-07-05)


### Features

* **cli:** add an `add` command to grow a workspace one agent at a time ([07f9cde](https://github.com/mertkayacs/reevesagents/commit/07f9cdedb3b33f742f209a2f1453f5af5a5d69e4))
* **spawn:** pass extra launch flags through to the provider CLI ([011f923](https://github.com/mertkayacs/reevesagents/commit/011f9233578158d1399e2580154de56f5d17bc8c))

## [1.3.2](https://github.com/mertkayacs/reevesagents/compare/v1.3.1...v1.3.2) (2026-07-02)


### Bug Fixes

* **providers:** show auth-mode and effort pickers only where they apply ([43fc16d](https://github.com/mertkayacs/reevesagents/commit/43fc16dae8e4544c6a40218956e3bee7cfafeb96))

## [1.3.1](https://github.com/mertkayacs/reevesagents/compare/v1.3.0...v1.3.1) (2026-06-26)


### Bug Fixes

* **i18n:** Turkish consistency (Effort->Çaba; action hint eylem->işlem) ([6be8bac](https://github.com/mertkayacs/reevesagents/commit/6be8baccbc2b0b5ae3a7af62c00b8f6c181bc947))
* **i18n:** word-by-word correctness audit of all 9 languages ([a9ee6a8](https://github.com/mertkayacs/reevesagents/commit/a9ee6a878c27b8ac352c89923ccc58cedbebade7))
* **tui:** size columns and borders by display width, not code units ([f008ffc](https://github.com/mertkayacs/reevesagents/commit/f008ffc82725de4d975b958ff3a350ca08b275a2))
* **tui:** use the compact Settings layout until the body fits the full view ([2bd5a95](https://github.com/mertkayacs/reevesagents/commit/2bd5a95ac97571a0a180f02f5eda6fc2396251aa))
* **web:** make agent cards readable and dialogs robust at all sizes ([2a8ed4d](https://github.com/mertkayacs/reevesagents/commit/2a8ed4d18d113c942895f9c0016d1fec4a484c47))


### Features

* **cli:** ease fresh-agent friction in spawn ([840c25a](https://github.com/mertkayacs/reevesagents/commit/840c25a9a91e8aa8ed60fa6d0e8bf7f022e068c0))
* **i18n:** localize dynamic TUI strings (agent counts, pagination, status context) ([4fe24e3](https://github.com/mertkayacs/reevesagents/commit/4fe24e375b3a8e45237adf9f091e245a19293aa5))
* **i18n:** localize the Config editor field labels ([e24d85e](https://github.com/mertkayacs/reevesagents/commit/e24d85e590a723fcbb2526d4469c260d36e6a95d))
* **i18n:** localize the remaining TUI dialog, doctor, and run-view strings ([aa6c7cf](https://github.com/mertkayacs/reevesagents/commit/aa6c7cf711ba29890f1119940b21db05b0dec8c7))
* **i18n:** wire localization for the web Doctor/About/Config/Presets dialogs and Auth/Effort fields ([34810f2](https://github.com/mertkayacs/reevesagents/commit/34810f27b8d4b8f47cd0f168e0cc68920deeea09))

# [1.3.0](https://github.com/mertkayacs/reevesagents/compare/v0.7.0...v1.3.0) (2026-06-23)


### Bug Fixes

* address critical-review findings across web, i18n, and docs ([0ca9718](https://github.com/mertkayacs/reevesagents/commit/0ca9718166efa7aa0849dd62fbda0c55af51664b))
* clamp the read tool line count to a positive value ([10c3a28](https://github.com/mertkayacs/reevesagents/commit/10c3a28d87b1b5886850667796f3e0a9793f16a5))
* **cli:** resolve bin symlink before entrypoint check ([33d0ee4](https://github.com/mertkayacs/reevesagents/commit/33d0ee490ac61123c1791ae72c48e3bfba86483e))
* correct run-head detection, session reuse, and head-run lifecycle ([5c904cf](https://github.com/mertkayacs/reevesagents/commit/5c904cf74446e666ddf18100b74b123f55de56d0))
* guard the read line count and blank run names ([01a6918](https://github.com/mertkayacs/reevesagents/commit/01a6918b292189a0ca97d40952504ac8adf49670))
* make attach-all idempotent for already-attached hosts ([226e1aa](https://github.com/mertkayacs/reevesagents/commit/226e1aa5f579a998d52cd7d3de4c5ab1e84955f6))
* redact approvals before returning them from the store ([d8ef7e2](https://github.com/mertkayacs/reevesagents/commit/d8ef7e2dc39c523777469517dda4cbbe615aa707))
* return an error when read targets a missing agent ([b75b798](https://github.com/mertkayacs/reevesagents/commit/b75b79855cd479eb2cdb9f11aab2ea1e07297180))
* **scripts:** correct render-mascot brand paths after the tui/ move ([b1c3854](https://github.com/mertkayacs/reevesagents/commit/b1c3854a1d579fed258209511326a230718acde1))
* tighten MCP attach detection and surface CLI errors ([1c5e2d0](https://github.com/mertkayacs/reevesagents/commit/1c5e2d0506a4b97ddb0c3a33a80a0df26592984e))


### Features

* add Agent Control to the Web UI as a first-class feature ([f97da03](https://github.com/mertkayacs/reevesagents/commit/f97da03f88bdd1c73101bbda5e22b6b50174c7d6))
* add lean agent control MCP server ([eafd520](https://github.com/mertkayacs/reevesagents/commit/eafd5201677dfcd95a37ef89be348f4f820a7208))
* add MCP installer engine for attaching to host CLIs ([e74bd7c](https://github.com/mertkayacs/reevesagents/commit/e74bd7cd8968bbdaecf4eb4da09cb868f1a2d669))
* add reevesagents mcp subcommand ([f9e6b46](https://github.com/mertkayacs/reevesagents/commit/f9e6b46c2c00b1f16f4ff640010d4b1e6fd3cc66))
* add Russian as the tenth UI language ([c949a57](https://github.com/mertkayacs/reevesagents/commit/c949a57802507c4e3cd52a8a38eadfd8389a27dd))
* add the Agent Control TUI screen to attach the MCP to host CLIs ([3c52cb4](https://github.com/mertkayacs/reevesagents/commit/3c52cb45d99707aab0bd35d92939bcfe51284e78))
* cap agents per run on MCP spawn (max_agents) ([9ac5f43](https://github.com/mertkayacs/reevesagents/commit/9ac5f43f8f00735bd711fe7ebaa19d3fdb00df94))
* **cli:** agents, config, and preset commands + spawn auth/effort ([a14a752](https://github.com/mertkayacs/reevesagents/commit/a14a752a7a6d4a0467785910622c1bfa7b3827d5))
* **cli:** bring the CLI to parity with the TUI and Web UI ([ce549d9](https://github.com/mertkayacs/reevesagents/commit/ce549d94c5050863dae83508419b0df40c464f4f))
* **core:** config-edit + preset save/spawn domain helpers ([80e0080](https://github.com/mertkayacs/reevesagents/commit/80e0080cfe387af46aa487cfa8df0a5d1fe99169))
* **i18n:** complete all 10 languages and restructure into per-language files ([c79aa7f](https://github.com/mertkayacs/reevesagents/commit/c79aa7fbaabb211e2c9ee90ace24486acc26a9b1))
* **i18n:** German translations for the newer screens ([35bf4ae](https://github.com/mertkayacs/reevesagents/commit/35bf4aed36dd82beb3f809760144db68301c9afb))
* make the host CLI the head of an MCP session's run ([faa92b9](https://github.com/mertkayacs/reevesagents/commit/faa92b9b09c90d7dc58ae6c16f3586e779adfb5e))
* **mcp:** add an open tool and make every tool description self-explanatory ([8a5733b](https://github.com/mertkayacs/reevesagents/commit/8a5733b03ec77ac83305dbd232851dcc6409ccdf))
* **mcp:** add delete tools and spawn permission controls ([a29934d](https://github.com/mertkayacs/reevesagents/commit/a29934d003288f7755776dd176ab1e831db5a060))
* **mcp:** config, preset, host, and doctor tools ([4f50d35](https://github.com/mertkayacs/reevesagents/commit/4f50d35e68884d5bac65495c18cb90172086326b))
* **mcp:** expose provider and model catalog over the agent-control MCP ([93ea9aa](https://github.com/mertkayacs/reevesagents/commit/93ea9aa4d7034053c966555bb4baebf1cea40bb5))
* **parity:** approvals in TUI and web, plus Doctor, About, and agent prompt in web ([a7d322d](https://github.com/mertkayacs/reevesagents/commit/a7d322da58be78ca08fd44ea10f597587d9d41a6))
* **tui:** config editor + presets screen + wizard auth picker ([953aea8](https://github.com/mertkayacs/reevesagents/commit/953aea8c5056063191bd07eee7d0ee3e54e4b973))
* **tui:** set auth mode and effort when adding an agent to a live run ([b0aa43e](https://github.com/mertkayacs/reevesagents/commit/b0aa43e3bf985e08ece54eda57f788b0e00bb455))
* **web:** config + presets panels and auth/effort selectors ([96a342d](https://github.com/mertkayacs/reevesagents/commit/96a342d4d39ad8e8e9620f4194155c4441cbed84))

Entries before `0.9.0` describe internal development milestones from the reorganized pre-release history. The first public prerelease is `0.9.0`.

## 1.2.0 - Language And Web UX Polish

### Added
- Added TUI and Web language switching with English, German, French, Spanish, Portuguese, Italian, Turkish, Simplified Chinese, and Arabic.
- Added separate Web actions for New Run and New Agent with provider model and permission mode selection.
- Added shared TUI/Web history for archived ended and stale runs.
- Added the animated Web duck mark as the top-left brand asset.
- Added contributor branch policy, issue templates, pull request template, and security policy.

### Changed
- Runs pages now keep active runs separate from history.
- Web beta uses direct click-to-open agent selection without drag-and-drop behavior.
- TUI pages are more responsive in narrow terminals and keep loaded pages scrollable with arrow keys.
- Visible UI copy now uses agent wording for user-facing run controls.

## Pre-1.2.0 - Web UI Workbench Polish

### Changed
- Refined the Web beta into a compact agent workbench with richer agent cards, improved stage framing, and better responsive behavior.
- Prepared the root package, CLI smoke expectations, README, and release docs for the release candidate.

## 0.9.0 - Initial Public Prerelease

### Added
- Public prerelease package metadata, README, release readiness notes, and verification docs.
- Release checks for typecheck, lint, unit tests, build, CLI smoke, and package packing.
- Spawner mode as the default low-permission multi-agent run path.
- PRE-BETA orchestrator test package kept outside the default install path.
- Install surface policy for npm, pnpm, one-off runners, GitHub release tarballs, Homebrew, and source.

### Changed
- Set the package, CLI, README, and Credits page version to `0.9.0`.
- Cleaned up the main TUI pages with sectioned Runs, Run, Agents, and Detail layouts.
- Reorganized the changelog around versioned internal milestones.
- Clarified docs and TUI copy so the main app is spawner-first and orchestration is PRE-BETA test code.

## 0.8.0 - Verification And Release Docs

### Added
- `pnpm verify` for portable local verification.
- CLI smoke tests with isolated temp state.
- Real tmux and provider smoke scripts for release validation.
- Release readiness, testing, and project handoff docs.

## 0.7.0 - Run Management Polish

### Added
- Persistent Welcome main menu with Current Run, Runs, Doctor, Settings, Reference, Credits, and Quit.
- Runs dashboard with automatic cleanup of ended and stale runs.
- Run hub, agent list, output pages, add-agent flow, and stop-run confirmation.

### Changed
- Moved each run to its own tmux session while keeping the local registry as the source of truth.
- Renamed visible TUI actions from Open CLI to Open Agent.

## 0.6.0 - TUI Redesign

### Added
- Ink-based TUI frame, header, rows, sections, status bar, pagination, dialogs, and responsive layout helpers.
- Dark ReevesAgents visual system with provider colors and terminal-friendly wordmark/mascot rendering.
- New Run wizard with basics, first agent, additional agents, review, and starting steps.

### Removed
- Legacy slash-command and hidden-help interaction patterns.
- Old multi-pane frame model in favor of visible menu pages.

## 0.5.0 - CLI Operator Surface

### Added
- `reevesagents spawn`, `runs`, `open`, `peek`, `stop`, `kill`, and `doctor`.
- JSON output support for scripts and human operator workflows.
- Destructive command gates with `--yes` or `ALLOW_DESTRUCTIVE=1`.

## 0.4.0 - Run Inspection Prototype

### Added
- Prototype commands for run discovery, lifecycle, tmux window control, and diagnostics.
- Early status tracking for agent windows.
- Pane output peeking for local inspection.

## 0.3.0 - Tmux Runtime

### Added
- Runtime support for starting runs, spawning agents, opening agent windows, peeking output, closing agents, and stopping runs.
- Provider launch helpers for Claude Code, Codex CLI, OpenCode CLI, and Hermes.
- Optional startup prompt paste for newly opened provider agents.

## 0.2.0 - Local State

### Added
- Local JSON registry under `~/.reeves`.
- Run, agent, inbox, config, and preset state.
- State redaction and isolated registry support for tests and smoke runs.

## 0.1.0 - Project Scaffold

### Added
- TypeScript Node package with pnpm, tsup, Vitest, ESLint, and Ink.
- Initial CLI and programmatic package entry points.
- Apache-2.0 license and repository metadata.
