// Copia a saída do Vite (public/) para dist/public.
// - A Vercel serve os arquivos estáticos a partir de public/ na raiz.
// - O servidor Node em produção (npm start) e a publicação do Manus usam dist/public.
// Assim um único build atende aos dois destinos.
import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";

const origem = path.resolve("public");
const destino = path.resolve("dist", "public");

if (!existsSync(path.join(origem, "index.html"))) {
  console.error(`[copy-static] Build do Vite não encontrado em ${origem}.`);
  process.exit(1);
}
rmSync(destino, { recursive: true, force: true });
cpSync(origem, destino, { recursive: true });
console.log(`[copy-static] Arquivos estáticos copiados para ${destino}`);
