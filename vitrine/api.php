<?php
/**
 * Vitrine de Referências Giro · API
 *
 * GET  api.php?acao=listar            pública, usada pela vitrine (sem o nome de quem cadastrou)
 * POST acao=verificar|listar_admin|adicionar|editar|remover|destacar   exige a senha de config.php
 */
declare(strict_types=1);
require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const PASTA_VIDEOS = __DIR__ . '/videos';
const PASTA_DADOS  = __DIR__ . '/dados';
const ARQ_DADOS    = PASTA_DADOS . '/referencias.php';   /* .php: se aberto direto no navegador, não mostra nada */
const GUARDA       = "<?php http_response_code(404); exit; ?>\n";
const TIPOS_VIDEO  = ['video/mp4' => 'mp4', 'video/quicktime' => 'mov', 'video/webm' => 'webm', 'video/x-m4v' => 'm4v'];
const TIPOS_CAPA   = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
const MAX_CAPA_MB  = 5;

function resposta(array $d, int $status = 200): void {
    http_response_code($status);
    echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function erro(string $msg, int $status = 400): void { resposta(['ok' => false, 'erro' => $msg], $status); }

function texto(string $campo, int $max): string {
    $v = trim((string)($_POST[$campo] ?? ''));
    $v = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v) ?? '';
    return mb_substr($v, 0, $max);
}

/* Lê e grava o catálogo com trava de arquivo, para dois envios ao mesmo tempo não se atropelarem */
function comCatalogo(callable $fn) {
    if (!is_dir(PASTA_DADOS)) mkdir(PASTA_DADOS, 0755, true);
    $h = fopen(ARQ_DADOS, 'c+');
    if (!$h) erro('Não foi possível abrir o catálogo.', 500);
    flock($h, LOCK_EX);
    $itens = decodificar((string)stream_get_contents($h));
    [$itens, $retorno, $gravar] = $fn($itens);
    if ($gravar) {
        ftruncate($h, 0); rewind($h);
        fwrite($h, GUARDA . json_encode(array_values($itens), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
        fflush($h);
    }
    flock($h, LOCK_UN); fclose($h);
    return $retorno;
}
function lerCatalogo(): array {
    if (!is_file(ARQ_DADOS)) return [];
    return decodificar((string)file_get_contents(ARQ_DADOS));
}
function decodificar(string $bruto): array {
    if (str_starts_with($bruto, '<?php')) $bruto = substr($bruto, strpos($bruto, "\n") + 1);
    return $bruto !== '' ? (json_decode($bruto, true) ?: []) : [];
}

function salvarArquivo(string $campo, array $tipos, int $maxMb, bool $obrigatorio): ?string {
    if (empty($_FILES[$campo]) || ($_FILES[$campo]['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        if ($obrigatorio) erro('Arquivo não enviado.');
        return null;
    }
    $f = $_FILES[$campo];
    if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE) erro('Arquivo maior que o limite do servidor.');
    if ($f['error'] !== UPLOAD_ERR_OK) erro('Falha no envio do arquivo (código ' . $f['error'] . ').');
    if ($f['size'] > $maxMb * 1024 * 1024) erro("Arquivo maior que {$maxMb} MB.");
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    if (!isset($tipos[$mime])) erro('Formato não aceito (' . $mime . ').');
    if (!is_dir(PASTA_VIDEOS)) mkdir(PASTA_VIDEOS, 0755, true);
    $nome = bin2hex(random_bytes(12)) . '.' . $tipos[$mime];
    if (!move_uploaded_file($f['tmp_name'], PASTA_VIDEOS . '/' . $nome)) erro('Não foi possível salvar o arquivo.', 500);
    return 'videos/' . $nome;
}
function apagarArquivo(?string $rel): void {
    if (!$rel || !preg_match('#^videos/[a-f0-9]{24}\.(mp4|mov|webm|m4v|jpg|png|webp)$#', $rel)) return;
    $p = __DIR__ . '/' . $rel;
    if (is_file($p)) unlink($p);
}
function publico(array $r): array { unset($r['quem']); return $r; }

/* ---------- leitura pública ---------- */
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (($_GET['acao'] ?? '') !== 'listar') erro('Ação desconhecida.', 404);
    $itens = array_map('publico', lerCatalogo());
    usort($itens, fn($a, $b) => strcmp($b['criado_em'] ?? '', $a['criado_em'] ?? ''));
    resposta(['ok' => true, 'itens' => $itens]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') erro('Método não permitido.', 405);

/* ---------- daqui para baixo, só com senha ---------- */
if (!defined('SENHA') || SENHA === '' || SENHA === 'troque-esta-senha') erro('Defina a senha da equipe em config.php.', 500);
if (!hash_equals(SENHA, (string)($_POST['senha'] ?? ''))) { sleep(1); erro('Senha incorreta.', 401); }

$acao = (string)($_POST['acao'] ?? '');

if ($acao === 'verificar') resposta(['ok' => true, 'max_mb' => MAX_VIDEO_MB]);

if ($acao === 'listar_admin') {
    $itens = lerCatalogo();
    usort($itens, fn($a, $b) => strcmp($b['criado_em'] ?? '', $a['criado_em'] ?? ''));
    resposta(['ok' => true, 'itens' => $itens]);
}

$campos = fn() => [
    'titulo'    => texto('titulo', 90),
    'categoria' => texto('categoria', 60),
    'marca'     => texto('marca', 60),
    'tags'      => texto('tags', 200),
    'nota'      => texto('nota', 400),
    'quem'      => texto('quem', 60),
];

if ($acao === 'adicionar') {
    $video = salvarArquivo('video', TIPOS_VIDEO, MAX_VIDEO_MB, true);
    $capa  = salvarArquivo('capa', TIPOS_CAPA, MAX_CAPA_MB, false);
    $item = ['id' => bin2hex(random_bytes(8)), 'criado_em' => gmdate('c'), 'video' => $video, 'capa' => $capa ?? ''] + $campos();
    comCatalogo(function ($itens) use ($item) { $itens[] = $item; return [$itens, null, true]; });
    resposta(['ok' => true, 'item' => $item]);
}

if ($acao === 'destacar') {
    $id = (string)($_POST['id'] ?? '');
    if (!preg_match('/^[a-f0-9]{16}$/', $id)) erro('Referência inválida.');
    $on = ($_POST['on'] ?? '') === '1';
    comCatalogo(function ($itens) use ($id, $on) {
        foreach ($itens as &$it) $it['destaque'] = $on && $it['id'] === $id;
        return [$itens, null, true];
    });
    resposta(['ok' => true]);
}

if ($acao === 'editar' || $acao === 'remover') {
    $id = (string)($_POST['id'] ?? '');
    if (!preg_match('/^[a-f0-9]{16}$/', $id)) erro('Referência inválida.');
}

if ($acao === 'editar') {
    $novoVideo = salvarArquivo('video', TIPOS_VIDEO, MAX_VIDEO_MB, false);
    $novaCapa  = salvarArquivo('capa', TIPOS_CAPA, MAX_CAPA_MB, false);
    $dados = $campos();
    $velhos = comCatalogo(function ($itens) use ($id, $dados, $novoVideo, $novaCapa) {
        foreach ($itens as &$it) {
            if ($it['id'] !== $id) continue;
            $velhos = [];
            if ($novoVideo) { $velhos[] = $it['video']; $it['video'] = $novoVideo; }
            if ($novaCapa)  { $velhos[] = $it['capa'];  $it['capa']  = $novaCapa; }
            if ($dados['quem'] === '') unset($dados['quem']);
            $it = array_merge($it, $dados);
            return [$itens, $velhos, true];
        }
        return [$itens, false, false];
    });
    if ($velhos === false) { apagarArquivo($novoVideo); apagarArquivo($novaCapa); erro('Referência não encontrada.', 404); }
    foreach ($velhos as $v) apagarArquivo($v);
    resposta(['ok' => true]);
}

if ($acao === 'remover') {
    $removido = comCatalogo(function ($itens) use ($id) {
        foreach ($itens as $i => $it) if ($it['id'] === $id) { unset($itens[$i]); return [$itens, $it, true]; }
        return [$itens, null, false];
    });
    if (!$removido) erro('Referência não encontrada.', 404);
    apagarArquivo($removido['video'] ?? null); apagarArquivo($removido['capa'] ?? null);
    resposta(['ok' => true]);
}

erro('Ação desconhecida.', 404);
