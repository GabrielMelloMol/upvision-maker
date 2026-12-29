# Desenvolvimento

Guia técnico do UpVision Maker: como rodar, arquitetura, modelos prontos e publicação de versões.

## Rodar o projeto

Requisitos: Node 22+, Rust estável, e no Windows o WebView2 (já vem no Windows 10/11).

```bash
npm install
npm run tauri dev     # abre o app
npm test              # testes (Vitest)
npm run lint          # ESLint
npm run typecheck     # TypeScript
npm run e2e           # testes de ponta a ponta (Playwright, no navegador, com o Tauri simulado)
npm run build         # tipos + build do front
(cd src-tauri && cargo test && cargo clippy -- -D warnings)   # parte em Rust
npx knip              # código, exports e dependências sem uso (config em knip.json)
```

Antes de cada commit rode tudo acima (testes, lint, tipos, build, E2E do que mudou, cargo). O E2E sobe o Vite numa porta livre a cada execução (`E2E_PORT` fixa uma porta e reaproveita um servidor já aberto nela), então duas pastas podem rodar ao mesmo tempo. APIs externas (Anthropic, sites) são simuladas nos testes: nada vai para a rede.

Os dados de desenvolvimento ficam em `~/Library/Application Support/com.upvision.maker/upvision.db` (Mac) ou `%APPDATA%\com.upvision.maker\upvision.db` (Windows).

## Arquitetura

| Pasta | O que tem |
|---|---|
| `src/pages/` | Telas de gestão: calculadora (`calculator/`), produtos, pedidos, orçamentos, clientes, financeiro, preferências. |
| `src/tools/` | Ferramentas 3D e de arquivo: chaveiro, medalha, litofania, cortador, Imagem → SVG, QR, Pedir à IA (`askai/`) e os Modelos prontos (`models/`). |
| `src/tools/models/` | Modelos prontos: `catalog/` (um arquivo por categoria com as definições), `defs.ts` (registro único `MODELS`), `fields.ts` (tipos e construtores de campos), mapas por id (`variants.ts`, `batch.ts`, `emoji.ts`), camadas livres e gizmo. |
| `src/geometry/` | Geometria com manifold-3d (WASM): texto, extrusão, 3MF/STL, cortes. `geometry/models/` tem um gerador por modelo pronto, puro e testado. |
| `src/domain/` | Regras sem interface: cálculo de preço, taxas de canais, estoque, pedidos. |
| `src/db/` | SQLite local: migrações, repositórios e backup. |
| `src/ai/` | Pedir à IA: chamada ao Claude (SDK oficial, streaming, cache, contagem de tokens), imagens de referência e o OpenSCAD em WASM. |
| `src/vectorize/` | Imagem → SVG num worker (vtracer). |
| `src/ui/` e `src/styles/` | Componentes base e estilos (`tokens.css`; `features.css` é global, uma classe base por arquivo). |
| `src-tauri/` | Parte em Rust: janela, backup, projeto do Bambu Studio, diagnóstico. |
| `tests/e2e/` | Playwright: um arquivo por fluxo. |

## Como adicionar um modelo pronto

1. **Gerador** em `src/geometry/models/<modelo>.ts`: tipo dos parâmetros, `DEFAULT_…` e `build…(ctx, p): ModelOutput`. Use `ctx.text` para textos, `ctx.art` para o desenho enviado e os ajudantes de `common.ts` (`slab`, `backing`, `placeIn`…). Dado obrigatório faltando: lance `MissingInput` (a prévia fica vazia com a mensagem). Devolva `models` (uma parte por cor), `warnings`, `pauses` (pausas no 3MF) e, se houver textos/QR que a pessoa possa mover, `elements`.
2. **Teste** em `src/geometry/models/<modelo>.test.ts` com medidas de verdade (tamanho, volume, peças sem sobrepor, nada abaixo da mesa). Teste pesado leva `{ timeout: 30_000 }`.
3. **Definição** no arquivo da categoria em `src/tools/models/catalog/` (`plates`, `keychains`, `party`, `home…`, `kitchen`): `id` único, `category`, `label`, `blurb`, ícone do lucide, `defaults` e `sections` com os campos (`text`, `num`, `color`, `bool`, `choice`, `font`). A posição no arquivo é a posição na galeria.
4. **Opcional**: variações e coleções em `variants.ts`, campos do lote em `batch.ts`, seletor de emoji em `emoji.ts` (sempre por `id`).
5. **E2E** em `tests/e2e/<modelo>.e2e.ts`: abrir pela busca, gerar a prévia e salvar o 3MF.
6. Tipos genéricos de produto: nada de copiar nomes, desenhos ou visual de terceiros nem personagens licenciados.

## Gerador guiado (padrão para as outras ferramentas)

A caixa organizadora (#204) é o primeiro gerador guiado; um modelo adota o padrão só com dados no `ModelDef` (`src/tools/models/fields.ts`), sem mexer em `Models.tsx`:

- **`guide`**: `presets` ("Comece pelo uso": chips que aplicam um `patch` de campos num passo do desfazer; `PresetBar`) e `help` (`use`, `avoid`, `tips`, `faq`; `GeneratorHelp` monta o "Como usar" e a tabela de faixas e padrões a partir dos campos, então não repita números na prosa).
- **`slider: true`** nos campos `num` que ganham deslizante junto da caixa de número (`NumField`), e **`hint`** (texto ou função dos valores) com a frase de ajuda embaixo; a unidade vem sempre no rótulo.
- **`views`** no `ModelOutput`: abas da prévia (`ViewTabs`; padrão `closed` se existir, senão a primeira). O arquivo exportado continua sendo `models` (as peças na mesa), nunca a vista; em lote as vistas são ignoradas.
- **`derive(changed, value, params)`**: campos que acompanham outro (o material muda a folga); devolve só o que muda e entra no mesmo passo do desfazer.
- Campos próprios da caixa: `dividerMap` (mapa 2D ao vivo, `organizer/DividerMap`) e `strips` (editor faixa por faixa, `organizer/StripEditor`); os dois leem as funções puras de `geometry/models/organizer`.

Teste um gerador novo com um `ModelDef` falso (veja `src/tools/models/guideModels.test.tsx`) em vez de depender do catálogo.

## Publicar uma versão

1. Crie o repositório `GabrielMelloMol/upvision-maker` no GitHub (o endpoint do updater em `src-tauri/tauri.conf.json` aponta para ele).
2. Em *Settings → Environments*, crie o ambiente `release` (só tags `v*`, com revisor obrigatório) e, dentro dele, o segredo (#341):
   - `TAURI_SIGNING_PRIVATE_KEY`: conteúdo de `~/.tauri/upvision-maker.key`. Nunca o crie como segredo do repositório: qualquer workflow o leria.

   Em *Settings → Secrets → Actions*, crie:
   - `FEEDBACK_URL`, `FEEDBACK_TOKEN` e `FEEDBACK_WHATSAPP` (opcionais): para onde vai o "Sugerir ferramenta". Veja o passo a passo em [`services/feedback-worker/README.md`](../services/feedback-worker/README.md). Sem eles, o app oferece só "Copiar texto" (e WhatsApp, se o número estiver definido). Para testar localmente, crie `.env.local` com as mesmas variáveis prefixadas com `VITE_` (arquivo ignorado pelo git).
3. Suba a versão em `package.json`, `src-tauri/tauri.conf.json` e `src-tauri/Cargo.toml`, faça commit e `git tag v0.2.0 && git push --tags`.
4. O workflow `release` espera a aprovação do revisor (na página da execução, *Review deployments*) e então gera um *draft* com `.msi`, `.exe`, `.dmg` universal e `latest.json`. Revise e publique: os apps instalados se atualizam sozinhos.

**Guarde uma cópia da chave privada (`~/.tauri/upvision-maker.key`) num cofre de senhas.** Sem ela não dá para publicar atualizações para quem já instalou.

## Celular e dois computadores (grátis, sem servidor)

- **Dois computadores:** em Preferências, escolha para o backup automático uma pasta do OneDrive/Google Drive/Dropbox e ligue **Dois computadores** nos dois. Um computador de cada vez: o outro mostra "Em uso no computador…".
- **Celular:** em Preferências → **Celular na rede de casa**, ligue e leia o QR com a câmera do celular (mesmo Wi-Fi). Na primeira vez, o **Windows** pergunta se o app pode usar a rede: marque **Redes privadas** e clique em **Permitir acesso**. O **macOS** pergunta se aceita conexões de entrada: **Permitir**. O acesso desliga sozinho ao fechar o app.

## Pedir à IA (opcional, pago por uso)

A ferramenta usa a API da Anthropic com a **chave da própria usuária** (Preferências → Inteligência artificial). A chave fica só no banco local, fora do backup. O modelo padrão é o Claude Sonnet 5; cada pedido mostra tokens e custo estimado, e o custo do próximo pedido (com as imagens de referência, se houver) é contado antes de enviar. O código OpenSCAD gerado roda localmente (OpenSCAD em WASM, dentro de um worker).

