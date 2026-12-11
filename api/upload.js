import { handleUpload } from '@vercel/blob/client';
import { senhaOk, MAX_MB } from './_comum.js';

/* POST /api/upload : libera o envio direto do navegador para o Vercel Blob.
   O vídeo não passa pela função (que tem limite de 4,5 MB); só a autorização passa por aqui. */
const TIPOS = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v', 'image/jpeg', 'image/png', 'image/webp'];

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(500).json({ error: 'Falta o token de gravação do Blob (BLOB_READ_WRITE_TOKEN). Reconecte o Blob ao projeto marcando a opção de token de leitura e gravação.' });
  try {
    const resposta = await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!senhaOk(clientPayload)) throw new Error('Senha incorreta.');
        if (!/^(videos|capas)\/[a-z0-9-]+\.(mp4|mov|webm|m4v|jpg|jpeg|png|webp)$/.test(pathname)) throw new Error('Nome de arquivo inválido.');
        return { allowedContentTypes: TIPOS, maximumSizeInBytes: MAX_MB * 1048576, addRandomSuffix: true, cacheControlMaxAge: 31536000 };
      }
    });
    return res.status(200).json(resposta);
  } catch (e) {
    return res.status(400).json({ error: e.message || 'Envio recusado.' });
  }
}
