import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

/*
 * A chave que assina as atualizações mora no ambiente `release` do GitHub, que só abre para tags v* e com aprovação
 * (#341). Um job sem `environment: release` só a alcançaria se ela voltasse a ser segredo do repositório inteiro.
 */
const dir = resolve(__dirname, "../../.github/workflows");

test("a chave de assinatura só aparece no release.yml, em job com environment: release (#341)", () => {
  // Cada bloco é uma chave do YAML na margem (env, on…) ou com 2 espaços (os jobs)
  const withKey = readdirSync(dir).flatMap((file) =>
    readFileSync(resolve(dir, file), "utf8")
      .split(/^(?: {2})?(?=[\w-]+:)/m)
      .filter((block) => /TAURI_SIGNING_PRIVATE_KEY/i.test(block))
      .map((block) => ({ file, job: block.split(":")[0], protected: /^ {4}environment: release\s*$/m.test(block) })),
  );
  expect(withKey).toEqual([{ file: "release.yml", job: "build", protected: true }]);
});
