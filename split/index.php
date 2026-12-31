<?php
define('SPLIT_LIB', 1);
require __DIR__ . '/api.php';
header('Content-Type: text/html; charset=utf-8');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
$title = "Quinn's Trip Split"; $desc = 'Tap what you had. The math does itself.';
try {
  $d = readGroup(is_string($_GET['g'] ?? null) ? $_GET['g'] : '');
  $title = $d['name']; $desc = 'Tap to join. All it takes is your name and number.';
  foreach ($d['receipts'] as $r) if ($r['id'] === ($_GET['r'] ?? '')) { $title = $r['store'] . ', $' . number_format(total($r) / 100, 2); $desc = $r['even'] ? 'See your part.' : 'Tap what you had.'; }
} catch (Throwable $e) {}
$h = fn($s) => htmlspecialchars($s, ENT_QUOTES);
$v = fn($f) => $f . '?v=' . filemtime(__DIR__ . '/' . $f);
?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= $h($title) ?></title>
<meta name="description" content="<?= $h($desc) ?>">
<meta property="og:title" content="<?= $h($title) ?>">
<meta property="og:description" content="<?= $h($desc) ?>">
<meta property="og:image" content="https://<?= $h($_SERVER['HTTP_HOST'] ?? 'moiremedia.co') ?>/split/preview-wave.png">
<meta name="robots" content="noindex, nofollow">
<meta name="format-detection" content="telephone=no">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Trip Split">
<meta name="theme-color" content="#FFE14D">
<link rel="apple-touch-icon" href="icon.png">
<link rel="icon" href="icon.png">
<link rel="stylesheet" href="<?= $v('app.css') ?>">
</head>
<body>
<main id="app"></main>
<div id="sheet" hidden></div>
<div id="toast" role="status" aria-live="polite"></div>
<noscript>Turn on JavaScript to split receipts.</noscript>
<script type="module" src="<?= $v('app.js') ?>"></script>
</body>
</html>
