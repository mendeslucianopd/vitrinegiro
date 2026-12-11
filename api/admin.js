import { senhaOk, temBlob, lerCatalogo, gravarCatalogo, apagarArquivos, novoId, ehDoBlob, MAX_MB } from './_comum.js';

const corta = (v, n) => String(v ?? '').trim().slice(0, n);
const espera = ms => new Promise(r => setTimeout(r, ms));

/* POST /api/admin : ações da área dos colaboradores. Toda chamada leva a senha. */
export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, erro: 'Método não permitido.' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};

  if (!process.env.SENHA_EQUIPE) return res.status(500).json({ ok: false, erro: 'Falta configurar a senha da equipe (variável SENHA_EQUIPE na Vercel).' });
  if (!senhaOk(b.senha)) { await espera(700); return res.status(401).json({ ok: false, erro: 'Senha incorreta.' }); }

  try {
    if (b.acao === 'verificar') return res.json({ ok: true, max_mb: MAX_MB, armazenamento: temBlob() });

    if (b.acao === 'listar_admin') {
      const { itens } = await lerCatalogo();
      return res.json({ ok: true, itens });
    }

    if (!temBlob()) return res.status(500).json({ ok: false, erro: 'Falta conectar o armazenamento (Vercel Blob) ao projeto. Sem ele não dá para salvar.' });

    const { itens, versoes } = await lerCatalogo();
    const campos = r => {
      r.titulo = corta(b.titulo, 120); r.categoria = corta(b.categoria, 60); r.marca = corta(b.marca, 80);
      r.tags = corta(b.tags, 300); r.nota = corta(b.nota, 800); r.quem = corta(b.quem, 60);
    };

    if (b.acao === 'adicionar') {
      if (!ehDoBlob(b.video_url)) return res.status(400).json({ ok: false, erro: 'O vídeo não chegou ao armazenamento. Tente enviar de novo.' });
      const r = { id: novoId(), video: b.video_url, capa: ehDoBlob(b.capa_url) ? b.capa_url : '', destaque: false, criado_em: new Date().toISOString() };
      campos(r);
      itens.unshift(r);
      await gravarCatalogo(itens, versoes);
      return res.json({ ok: true, item: r });
    }

    const r = itens.find(x => x.id === b.id);
    if (!r) return res.status(404).json({ ok: false, erro: 'Vídeo não encontrado. Atualize a página.' });

    if (b.acao === 'editar') {
      const lixo = [];
      campos(r);
      if (b.video_url) {
        if (!ehDoBlob(b.video_url)) return res.status(400).json({ ok: false, erro: 'O vídeo novo não chegou ao armazenamento.' });
        lixo.push(r.video); r.video = b.video_url;
      }
      if (b.capa_url) {
        if (!ehDoBlob(b.capa_url)) return res.status(400).json({ ok: false, erro: 'A capa nova não chegou ao armazenamento.' });
        lixo.push(r.capa); r.capa = b.capa_url;
      }
      await gravarCatalogo(itens, versoes);
      await apagarArquivos(lixo);
      return res.json({ ok: true, item: r });
    }

    if (b.acao === 'remover') {
      await gravarCatalogo(itens.filter(x => x.id !== r.id), versoes);
      await apagarArquivos([r.video, r.capa]);
      return res.json({ ok: true });
    }

    if (b.acao === 'destacar') {
      const on = !!b.on && b.on !== '0';
      itens.forEach(x => { x.destaque = on && x.id === r.id; });
      await gravarCatalogo(itens, versoes);
      return res.json({ ok: true });
    }

    return res.status(400).json({ ok: false, erro: 'Ação desconhecida.' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ ok: false, erro: 'Erro no servidor: ' + (e.message || 'tente de novo.') });
  }
}
