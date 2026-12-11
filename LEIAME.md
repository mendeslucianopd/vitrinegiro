# Vitrine de Referências Giro na Vercel

## O que tem nesta pasta

* index.html: a vitrine pública, a página que as clientes veem.
* colaboradores/: a área da equipe, com senha, para enviar, editar, destacar e remover vídeos.
* videos/: os 4 vídeos já cadastrados (Majo Magalhães, Solliné, NICA e GIAON) com as capas. Eles aparecem na vitrine assim que o site sobe.
* api/: as funções da Vercel que guardam o catálogo e liberam o envio de vídeos.
* fonts/: coloque aqui os arquivos da At Aero (AtAero-Regular.woff2, AtAero-Medium.woff2 e AtAero-Bold.woff2). Sem eles a página usa a fonte reserva.

## Passo a passo na Vercel

1. Suba a pasta para um repositório no GitHub (pode arrastar os arquivos no site do GitHub) e importe o repositório na Vercel em Add New, Project. Na tela de importação, deixe Framework Preset como Other e não mexa no comando de build.
2. No projeto, abra Storage, Create Storage, Blob. Escolha acesso Public (não dá para mudar depois). Na conexão com o projeto, marque a opção Add a read-write token env var to this connection e deixe o prefixo das variáveis em branco. Sem esse token o envio de vídeos não funciona. Confira em Settings, Environment Variables se apareceu BLOB_READ_WRITE_TOKEN.
3. Em Settings, Environment Variables, crie SENHA_EQUIPE com a senha que a equipe vai usar para entrar na área dos colaboradores.
4. Faça um novo deploy (Deployments, Redeploy) para as variáveis valerem.

Depois disso:

* Vitrine: https://SEU-PROJETO.vercel.app
* Área dos colaboradores: https://SEU-PROJETO.vercel.app/colaboradores/

## Como funciona

* Os vídeos enviados pela área dos colaboradores vão direto do navegador para o Vercel Blob, com barra de progresso, até 300 MB por arquivo.
* O catálogo (títulos, notas, destaque) também fica no Blob. Na primeira alteração, os 4 vídeos iniciais são copiados para ele e seguem editáveis e removíveis como qualquer outro.
* A vitrine pública atualiza em até 1 minuto depois de cada alteração.
* O nome de quem enviou aparece só na área dos colaboradores, nunca na vitrine.

## Limites do plano gratuito (Hobby) da Vercel

O Blob gratuito tem franquia mensal de armazenamento e de transferência. Cada vídeo assistido conta na transferência, então vídeos leves rendem mais visualizações. Prefira exportar em MP4 (H.264), vertical, em 720 x 1280 ou 1080 x 1920. Se a franquia acabar, a Vercel avisa no painel do projeto.
