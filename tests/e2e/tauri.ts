import { test as base, expect, type Page } from "@playwright/test";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { adoptStrays, runBatch } from "../../src/db/testDb";
import type { Stmt } from "../../src/db/types";

/**
 * Mock do IPC do Tauri para rodar o app no Vite puro.
 * Mesmo formato do `mockIPC` de @tauri-apps/api/mocks, mas o handler roda no Node:
 * SQL vai para um SQLite em memória (node:sqlite) e os arquivos "salvos" ficam em `files`.
 */
export type TauriMock = {
  db: DatabaseSync;
  /** Caminho → conteúdo gravado pelo app (write_file / write_text_file). */
  files: Map<string, Buffer>;
  /** Arquivos que o diálogo "Abrir" pode devolver (read_text_file lê daqui também). */
  nextOpen: string | null;
  /** Resposta do diálogo "Salvar como": null simula cancelar. Default: /saida/<nome sugerido>. */
  savePath: ((defaultPath: string) => string | null) | null;
  /** Resposta de ask()/confirm(). */
  askAnswer: boolean;
  calls: string[];
  /** Tema pedido à janela (#152): null = Automático. */
  theme?: string | null;
  /** Zoom pedido ao webview (Tamanho do texto, #144). */
  zoom?: number;
  /** Resposta do updater (latest.json): null = sem atualização. */
  update: { rid: number; currentVersion: string; version: string; date: null; body: null; rawJson: object } | null;
  /** Resposta da API de releases do GitHub (interceptada; null = sem internet). */
  releases: unknown[] | null;
  /** Links abertos pelo app (opener). */
  opened: string[];
  /** Linhas gravadas no registro de diagnóstico (log_append). */
  log: string[];
  /** Backups automáticos "no disco": pasta → (nome → conteúdo). */
  autoBackups: Map<string, Map<string, string>>;
  /** Acesso do celular na rede de casa (lan.rs, #16). */
  lan: { running: boolean; url: string; code: string; phones: number; locked: boolean };
  /** Quem escuta cada evento do Rust (para o teste disparar). */
  listeners?: { event: string; handler: number }[];
  /** Resposta do comando window_style (material nativo). */
  windowStyle: { effect: "mica" | "sidebar" | "none"; overlayTitlebar: boolean };
  /** Fatiadores "instalados" (slicer.rs, #160) e o que o app mandou abrir neles. */
  slicers: { id: string; name: string; path: string }[];
  slicerOpened: { name: string; slicer: string; model: Buffer }[];
  /** Cofre de senhas do sistema (a chave da IA, B26): fora do banco e do backup. */
  keychain: Map<string, string>;
};

const INIT = () => {
  // tour guiado (#158) desligado nos testes; o teste do tour liga com "[]"
  try {
    if (localStorage.getItem("upvision:tours") === null) localStorage.setItem("upvision:tours", '["*"]');
  } catch {
    // about:blank: sem localStorage
  }
  const b64 = (u: Uint8Array) => {
    let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  let nextId = 1;
  const w = window as unknown as Record<string, unknown>;
  w.__TAURI_INTERNALS__ = {
    invoke: async (cmd: string, args: unknown, options?: { headers?: Record<string, string> }) => {
      const payload = args instanceof Uint8Array ? { __bytes: b64(args) } : (args ?? null);
      const r = (await (w.__tauriInvoke as (c: string, a: unknown, h: unknown) => Promise<{ ok?: unknown; err?: string }>)(cmd, payload, options?.headers ?? null));
      if (r.err !== undefined) throw r.err;
      return r.ok;
    },
    transformCallback: (cb: (d: unknown) => void) => {
      const id = nextId++;
      w[`_${id}`] = cb;
      return id;
    },
    unregisterCallback: (id: number) => delete w[`_${id}`],
    convertFileSrc: (p: string) => p,
    metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
  };
};

type ApplyStockArgs = {
  movements: { kind: "filament" | "material" | "product"; id: number; delta: number }[];
  order: { orderId: number; expectApplied: boolean; setApplied: boolean; status: string; note: string; appliedPlan: string | null; deliveredAt: string | null; delete?: boolean } | null;
};

/** Mesmo contrato do comando Rust (src-tauri/src/stock.rs), numa transação do node:sqlite. */
function applyStock(m: TauriMock, { movements, order }: ApplyStockArgs): null {
  const col = { filament: ["filaments", "stockG"], material: ["materials", "stock"], product: ["products", "stock"] } as const;
  m.db.exec("BEGIN");
  try {
    if (order) {
      const row = m.db.prepare("SELECT stockApplied FROM orders WHERE id = ?").get(order.orderId) as { stockApplied: number } | undefined;
      if (!row) throw "Pedido não encontrado.";
      if ((row.stockApplied !== 0) !== order.expectApplied) throw "O estoque deste pedido já foi atualizado por outra ação.";
    }
    for (const mv of movements) {
      const [t, c] = col[mv.kind];
      if (m.db.prepare(`UPDATE ${t} SET ${c} = ${c} + ? WHERE id = ?`).run(mv.delta, mv.id).changes === 0) throw `Item de estoque não encontrado (${t} #${mv.id}).`;
    }
    if (order?.delete) for (const t of ["order_items WHERE orderId", "order_history WHERE orderId", "orders WHERE id"]) m.db.prepare(`DELETE FROM ${t} = ?`).run(order.orderId);
    else if (order) {
      m.db.prepare("UPDATE orders SET stockApplied = ?, status = ?, appliedPlan = ?, deliveredAt = ? WHERE id = ?").run(order.setApplied ? 1 : 0, order.status, order.appliedPlan, order.deliveredAt, order.orderId);
      m.db.prepare("INSERT INTO order_history (orderId, status, note, at) VALUES (?, ?, ?, datetime('now'))").run(order.orderId, order.status, order.note);
    }
    m.db.exec("COMMIT");
  } catch (e) {
    m.db.exec("ROLLBACK");
    throw e;
  }
  return null;
}

function handler(m: TauriMock, cmd: string, a: Record<string, unknown> | null, headers: Record<string, string> | null): unknown {
  const args = a ?? {};
  const params = (args.values as SQLInputValue[] | undefined) ?? [];
  switch (cmd) {
    case "apply_stock":
      return applyStock(m, args as unknown as ApplyStockArgs);
    case "plugin:window|show":
    case "reveal_window":
      return null;
    case "plugin:sql|load":
      return args.db;
    case "plugin:sql|select":
      return m.db.prepare(String(args.query)).all(...params);
    case "plugin:sql|execute": {
      const r = m.db.prepare(String(args.query)).run(...params);
      return [Number(r.changes), Number(r.lastInsertRowid)];
    }
    case "sql_batch":
      runBatch(m.db, args.statements as Stmt[]);
      return null;
    case "plugin:dialog|save": {
      const opts = (args.options ?? {}) as { defaultPath?: string };
      const name = opts.defaultPath ?? "arquivo";
      return m.savePath ? m.savePath(name) : `/saida/${name}`;
    }
    case "plugin:dialog|open":
      return m.nextOpen;
    case "plugin:dialog|message": {
      const custom = (args.buttons as { OkCancelCustom?: [string, string] } | undefined)?.OkCancelCustom;
      return custom ? custom[m.askAnswer ? 0 : 1] : m.askAnswer ? "Yes" : "No";
    }
    case "plugin:fs|write_file":
    case "plugin:fs|write_text_file": {
      const path = decodeURIComponent(headers?.path ?? "");
      m.files.set(path, Buffer.from(String(args.__bytes ?? ""), "base64"));
      return null;
    }
    case "plugin:fs|read_text_file": {
      const f = m.files.get(String(args.path));
      if (!f) throw new Error(`arquivo não existe: ${args.path}`);
      return [...f]; // o plugin decodifica bytes → texto
    }
    case "plugin:fs|mkdir":
      return null;
    case "plugin:path|resolve_directory":
      return "/dados-app";
    case "plugin:path|join":
      return (args.paths as string[]).join("/");
    case "plugin:app|version":
      return "0.2.0";
    case "plugin:updater|check":
      return m.update;
    case "window_style":
      return m.windowStyle;
    case "plugin:event|listen":
      // guarda quem escuta cada evento, para o teste disparar eventos do Rust (ex.: printer-report)
      (m.listeners ??= []).push({ event: String(args.event), handler: Number(args.handler) });
      return 1;
    case "plugin:event|unlisten":
      return null;
    case "log_append":
      m.log.push(String(args.line));
      return null;
    case "log_read":
      return m.log.length ? `${m.log.join("\n")}\n` : "";
    case "backup_default_dir":
      return "/dados-app/backups/auto";
    case "backup_write": {
      const dir = String(args.dir ?? "");
      const folder = m.autoBackups.get(dir) ?? new Map<string, string>();
      const name = `upvision-auto-${args.stamp}.json`;
      for (const k of [...folder.keys()]) if (k.startsWith(`upvision-auto-${String(args.stamp).slice(0, 10)}`)) folder.delete(k);
      folder.set(name, String(args.json));
      const autos = [...folder.keys()].filter((k) => k.startsWith("upvision-auto-"));
      const keep = autos.sort().reverse().slice(0, Math.max(2, Number(args.keep)));
      for (const k of autos) if (!keep.includes(k)) folder.delete(k);
      m.autoBackups.set(dir, folder);
      return { name, path: `${dir || "/dados-app/backups/auto"}/${name}`, bytes: String(args.json).length };
    }
    case "backup_safety_write": {
      const dir = String(args.dir ?? "");
      const folder = m.autoBackups.get(dir) ?? new Map<string, string>();
      const name = `upvision-antes-${args.stamp}.json`;
      folder.set(name, String(args.json));
      m.autoBackups.set(dir, folder);
      return { name, path: `${dir || "/dados-app/backups/auto"}/${name}`, bytes: String(args.json).length };
    }
    case "backup_export":
      m.files.set(String(args.path), Buffer.from(String(args.json)));
      return null;
    case "backup_list":
      return [...(m.autoBackups.get(String(args.dir ?? "")) ?? new Map<string, string>()).entries()]
        .filter(([name]) => /^upvision-(auto|conflito|antes)-/.test(name))
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([name, json]) => ({ name, path: `${args.dir || "/dados-app/backups/auto"}/${name}`, bytes: json.length }));
    case "sync_read":
      return m.autoBackups.get(String(args.dir ?? ""))?.get(args.kind === "lock" ? "upvision-sync.lock" : "upvision-sync.json") ?? null;
    case "sync_write":
    case "sync_conflict": {
      const dir = String(args.dir ?? "");
      const folder = m.autoBackups.get(dir) ?? new Map<string, string>();
      const name = cmd === "sync_conflict" ? `upvision-conflito-${args.stamp}.json` : args.kind === "lock" ? "upvision-sync.lock" : "upvision-sync.json";
      folder.set(name, String(args.json));
      m.autoBackups.set(dir, folder);
      return cmd === "sync_conflict" ? { name, path: `${dir}/${name}`, bytes: String(args.json).length } : null;
    }
    case "sync_adopt_strays":
      return adoptStrays(m.autoBackups.get(String(args.dir ?? "")) ?? new Map(), String(args.stamp));
    case "sync_remove":
      m.autoBackups.get(String(args.dir ?? ""))?.delete(args.kind === "lock" ? "upvision-sync.lock" : "upvision-sync.json");
      return null;
    case "secret_vault_available":
      return true;
    case "secret_get":
      return m.keychain.get(String(args.name)) ?? null;
    case "secret_set":
      m.keychain.set(String(args.name), String(args.value));
      return null;
    case "secret_delete":
      m.keychain.delete(String(args.name));
      return null;
    case "slicers_installed":
      return m.slicers;
    case "open_in_slicer": {
      // o 3MF vai como bytes crus e o resto em cabeçalhos (M21)
      const name = decodeURIComponent(headers?.["x-name"] ?? "");
      m.slicerOpened.push({ name, slicer: headers?.["x-slicer"] ?? "", model: Buffer.from(String(args.__bytes ?? ""), "base64") });
      return `/dados/abrir-no-fatiador/${name}.3mf`;
    }
    case "lan_status":
      return m.lan;
    case "lan_start":
      m.lan = { running: true, url: "http://192.168.0.10:51234/", code: "123456", phones: 0, locked: false };
      return m.lan;
    case "lan_stop":
      m.lan = { running: false, url: "", code: "", phones: 0, locked: false };
      return null;
    case "lan_disconnect_all":
      m.lan = { ...m.lan, phones: 0, code: "654321" };
      return m.lan;
    case "printer_discover":
      return [{ ip: "192.168.68.59", serial: "03900D611528416", model: "N2S", name: "A1 combo" }];
    case "printer_watch":
      return "b".repeat(64);
    case "printer_unwatch":
      return null;
    case "mcp_start":
      return { running: true, url: "http://127.0.0.1:47821/mcp" };
    case "mcp_stop":
      return null;
    case "device_name":
      return "ESTE-PC";
    case "backup_read": {
      const json = m.autoBackups.get(String(args.dir ?? ""))?.get(String(args.name));
      if (json === undefined) throw new Error("backup não encontrado");
      return json;
    }
    case "plugin:window|set_theme":
      m.theme = (args.value as string | null) ?? null;
      return null;
    case "plugin:webview|set_webview_zoom":
      m.zoom = Number(args.value);
      return null;
    case "plugin:opener|open_url":
      m.opened.push(String(args.url));
      return null;
    default:
      throw new Error(`comando Tauri sem mock: ${cmd}`);
  }
}

/** Instala o mock do IPC numa página (o fixture `tauri` faz isso sozinho; o teste de desempenho usa em páginas próprias). */
export async function installTauriMock(page: Page): Promise<TauriMock> {
  const m: TauriMock = { db: new DatabaseSync(":memory:"), files: new Map(), nextOpen: null, savePath: null, askAnswer: true, calls: [], opened: [], log: [], update: null, releases: [], autoBackups: new Map(), lan: { running: false, url: "", code: "", phones: 0, locked: false }, windowStyle: { effect: "none", overlayTitlebar: false }, slicers: [], slicerOpened: [], keychain: new Map() };
  await page.exposeFunction("__tauriInvoke", (cmd: string, a: Record<string, unknown> | null, h: Record<string, string> | null) => {
    m.calls.push(cmd);
    try {
      return { ok: handler(m, cmd, a, h) };
    } catch (e) {
      return { err: e instanceof Error ? e.message : String(e) };
    }
  });
  await page.addInitScript(INIT);
  await page.route("https://api.github.com/**", (route) =>
    m.releases === null ? route.abort("internetdisconnected") : route.fulfill({ json: m.releases, headers: { "access-control-allow-origin": "*" } }),
  );
  return m;
}

export const test = base.extend<{ tauri: TauriMock }>({
  // auto: o mock do IPC entra mesmo em testes que não pedem `tauri` (sem ele o app nem abre)
  tauri: [async ({ page }, provide) => {
    const m = await installTauriMock(page);
    await provide(m);
    m.db.close();
  }, { auto: true }],
});

export { expect };

/** Abre o app (fecha a apresentação de primeiro uso, a menos que `keepOnboarding`). */
export async function openApp(page: Page, { keepOnboarding = false } = {}) {
  await page.goto("/");
  // 1º teste de cada worker: o Vite ainda compila o app do zero (lento com a máquina em carga)
  await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeVisible({ timeout: 60_000 });
  const welcome = page.getByRole("dialog", { name: "Boas-vindas ao UpVision Maker" });
  await expect(welcome).toBeVisible({ timeout: 60_000 }); // a apresentação é um chunk próprio: também compila no 1º teste
  if (!keepOnboarding) {
    await welcome.getByRole("button", { name: "Agora não" }).click();
    await expect(welcome).toBeHidden();
  }
}

/** Toast (ok = status, erro = alert) com o texto. */
/** Espera as transições de cor assentarem (depois de trocar o tema): o axe mede a cor do momento, e no meio da transição ela é uma mistura. */
export async function settleColors(page: Page) {
  await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
  });
}

export const toastWith = (page: Page, text: string) => page.locator(".toast", { hasText: text });

/** Abre uma seção das Preferências (#179) pela lista da esquerda. */
export async function prefsSection(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Seções das Preferências" }).getByRole("button", { name }).click();
}

export async function go(page: Page, label: string | RegExp) {
  // a barra lateral (#139) só mostra as seções e as telas da seção aberta; o resto se abre pela busca (⌘K)
  const direct = page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: label });
  if (await direct.count()) return direct.first().click();
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Buscar" });
  await palette.getByRole("combobox").fill(typeof label === "string" ? label : label.source.replace(/[\\^$]/g, ""));
  await palette.getByRole("option", { name: label }).first().click();
}

/**
 * Abre um assunto da Criar (#332): o quadro da vitrine (que abre primeiro) ou, já dentro de um assunto, o chip da categoria.
 * Ex.: topic(page, "Cozinha"), topic(page, "Ferramentas"), topic(page, "Ver tudo").
 */
export async function topic(page: Page, name: string) {
  const chips = page.getByRole("group", { name: "Categoria" });
  if (await chips.isVisible()) return chips.getByRole("button", { name, exact: true }).click();
  await page.locator(".create-topics button", { has: page.locator("strong", { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) }).click();
}

/**
 * Abre um modelo pronto pela Criar (#250): busca, e clica no cartão cujo título combina com `name`.
 * Sem a busca à vista (está num editor ou noutra tela), volta para a Criar antes.
 */
export async function pickModel(page: Page, search: string, name: string | RegExp, { exact = false } = {}) {
  const box = page.getByRole("searchbox", { name: "O que você quer criar?" });
  if (!(await page.getByRole("heading", { name: "Criar", level: 1 }).isVisible())) await go(page, "Criar"); // o Início também tem uma busca com o mesmo nome
  await box.fill(search);
  const title = typeof name === "string" ? (exact ? new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) : name) : name;
  await page.locator(".create-products a").filter({ has: page.locator("strong").filter({ hasText: title }) }).first().click();
  // o editor (um chunk à parte) montou: o modelo, ou a ferramenta onde o modelo virou aba (Shadowbox → Litofania)
  await page.locator("[data-model]").or(page.locator("main h1").filter({ hasNotText: /^(Criar|Modelos prontos)$/ })).first().waitFor();
}

/** Abre um produto (cartão de família ou ferramenta) da Criar pelo nome; volta para a Criar se ela não está à vista. */
export async function openProduct(page: Page, name: string | RegExp) {
  const title = typeof name === "string" ? new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) : name;
  const card = page.locator(".create-products a").filter({ has: page.locator("strong").filter({ hasText: title }) }).first();
  if (!(await card.isVisible())) await go(page, "Criar");
  await card.click();
}
