import { list, put, del } from '@vercel/blob';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { INICIAIS } from './_iniciais.js';

/* Senha da área dos colaboradores. Para trocar, altere aqui e suba este arquivo de novo. */
export const SENHA_EQUIPE = 'giro123';
process.env.SENHA_EQUIPE = SENHA_EQUIPE;

export const MAX_MB = 300;
const PREFIXO = 'catalogo/';
const GUARDAR_VERSOES = 3;

export const temBlob = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
export const novoId = () => randomBytes(8).toString('hex');

/* Compara a senha sem vazar tempo de resposta */
export function senhaOk(s){
  const certa = process.env.SENHA_EQUIPE || '';
  if (!certa || typeof s !== 'string' || !s) return false;
  const a = createHash('sha256').update(s).digest(), b = createHash('sha256').update(certa).digest();
  return timingSafeEqual(a, b);
}

/* Endereço de arquivo aceito: semente em /videos ou arquivo do Blob desta loja */
export const ehDoBlob = u => /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/(videos|capas)\/[A-Za-z0-9._-]+$/.test(String(u || ''));
export const ehSemente = u => /^\/videos\/[a-z0-9-]+\.(mp4|jpg)$/.test(String(u || ''));
export const midiaOk = u => ehDoBlob(u) || ehSemente(u);

/* O catálogo é um JSON versionado: cada gravação cria um arquivo novo com nome único,
   então nunca há cache velho. A leitura pega o mais recente. */
export async function lerCatalogo(){
  if (!temBlob()) return { itens: INICIAIS.map(x => ({...x})), versoes: [] };
  const versoes = [];
  let cursor;
  do {
    const r = await list({ prefix: PREFIXO, limit: 1000, cursor });
    versoes.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  if (!versoes.length) return { itens: INICIAIS.map(x => ({...x})), versoes };
  versoes.sort((a, b) => a.pathname < b.pathname ? 1 : -1);
  const resp = await fetch(versoes[0].url, { cache: 'no-store' });
  if (!resp.ok) throw new Error('Não foi possível ler o catálogo (' + resp.status + ').');
  const d = await resp.json();
  return { itens: Array.isArray(d.itens) ? d.itens : [], versoes };
}

export async function gravarCatalogo(itens, versoesAntigas){
  const nome = PREFIXO + String(Date.now()).padStart(15, '0') + '-' + randomBytes(4).toString('hex') + '.json';
  await put(nome, JSON.stringify({ itens, gravado_em: new Date().toISOString() }), {
    access: 'public', contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 31536000
  });
  const sobra = (versoesAntigas || []).slice(GUARDAR_VERSOES - 1).map(b => b.url);
  if (sobra.length) await del(sobra).catch(() => {});
}

export async function apagarArquivos(urls){
  const doBlob = urls.filter(ehDoBlob);
  if (doBlob.length) await del(doBlob).catch(() => {});
}

export const publico = it => {
  const { quem, ...resto } = it;
  return resto;
};
