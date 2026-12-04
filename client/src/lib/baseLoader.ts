export type BasePageRow = { payload: string };

export type FetchBasePage = (offset: number, limit: number) => Promise<BasePageRow[]>;

/**
 * Busca uma base paginada com concorrência limitada.
 * O servidor mantém páginas de até 1.000 linhas; executar várias páginas
 * simultaneamente evita que o dashboard pareça travado quando a base cresce.
 */
export async function carregarBasePaginada(
  rowCount: number,
  fetchPage: FetchBasePage,
  options: { pageSize?: number; concorrencia?: number; onProgress?: (carregadas: number, total: number) => void } = {},
): Promise<BasePageRow[]> {
  const pageSize = Math.min(Math.max(options.pageSize ?? 1000, 1), 1000);
  const concorrencia = Math.min(Math.max(options.concorrencia ?? 6, 1), 12);
  const offsets = Array.from({ length: Math.ceil(rowCount / pageSize) }, (_, index) => index * pageSize);
  const paginas: BasePageRow[][] = Array.from({ length: offsets.length });
  let proximaPagina = 0;
  let carregadas = 0;

  const worker = async () => {
    while (true) {
      const indice = proximaPagina++;
      if (indice >= offsets.length) return;
      paginas[indice] = await fetchPage(offsets[indice], pageSize);
      carregadas += paginas[indice].length;
      options.onProgress?.(Math.min(carregadas, rowCount), rowCount);
    }
  };

  await Promise.all(Array.from({ length: Math.min(concorrencia, offsets.length || 1) }, worker));
  return paginas.flat();
}
