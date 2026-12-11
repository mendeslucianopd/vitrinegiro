import { lerCatalogo, publico, midiaOk } from './_comum.js';

/* GET /api/catalogo : lista pública da vitrine (sem o nome de quem enviou) */
export default async function handler(req, res){
  if (req.method !== 'GET') return res.status(405).json({ ok: false, erro: 'Método não permitido.' });
  try {
    const { itens } = await lerCatalogo();
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ ok: true, itens: itens.filter(i => midiaOk(i.video)).map(publico) });
  } catch (e) {
    console.error(e);
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).json({ ok: false, erro: 'Catálogo indisponível.', itens: [] });
  }
}
