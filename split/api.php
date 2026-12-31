<?php
// Group receipt splitter: one JSON file per group, kept outside the public web folder.
// The group link holds a long random id. That id is the only key to the group.
declare(strict_types=1);
const START_KEY_HASH = '143e6c8bb563e2d163c5c9417aa1e65024085f32e673372dffec07f63e1a0786';
const COLORS = ['#FFE14D','#FFA9DA','#93D8FF','#A6EC8A','#FFB56B','#CDB5FF','#7FE9D0','#FF9C8F','#D6EE4F','#DCC9A8','#B8C4FF','#F3C6C6'];

header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

class Oops extends Exception {}

function dataDir(): string {
  $d = getenv('SPLIT_DATA') ?: dirname(rtrim((string)($_SERVER['DOCUMENT_ROOT'] ?? ''), '/')) . '/split-data';
  if (!is_dir($d) && !@mkdir($d, 0700, true) && !is_dir($d)) throw new Oops('Storage is not available.', 500);
  return $d;
}
function randId(int $len): string {
  $a = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; $s = '';
  for ($i = 0; $i < $len; $i++) $s .= $a[random_int(0, strlen($a) - 1)];
  return $s;
}
function groupFile(string $g): string {
  if (!preg_match('/^[0-9A-Za-z]{20,40}$/', $g)) throw new Oops('This link is not complete. Ask for it again.', 404);
  return dataDir() . '/' . hash('sha256', $g);
}
function readGroup(string $g): array {
  $f = groupFile($g) . '.json';
  if (!is_file($f)) throw new Oops('This group does not exist.', 404);
  $d = json_decode((string)file_get_contents($f), true, 64, JSON_THROW_ON_ERROR);
  if ($d['name'] === 'Friends' && $d['created'] < 1798752192) $d['name'] = "Quinn's Trip Split";   // the first group, renamed
  return $d;
}
function saveGroup(string $g, array $d): void {
  $f = groupFile($g) . '.json'; $t = $f . '.' . bin2hex(random_bytes(4));
  $j = json_encode($d, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
  if (file_put_contents($t, $j) !== strlen($j) || !rename($t, $f)) { @unlink($t); throw new Oops('Could not save. Try again.', 500); }
}
/** Read, change and save a group while nobody else can. */
function change(string $g, callable $fn) {
  $base = groupFile($g);
  if (!is_file($base . '.json')) throw new Oops('This group does not exist.', 404);
  $l = fopen($base . '.lock', 'c');
  if (!$l || !flock($l, LOCK_EX)) throw new Oops('Busy. Try again.', 503);
  try { $d = readGroup($g); $out = $fn($d); $d['rev']++; saveGroup($g, $d); return [$d, $out]; }
  finally { flock($l, LOCK_UN); fclose($l); }
}
function str($v, int $max): string {
  $s = is_string($v) ? trim((string)preg_replace('/[\p{C}\s]+/u', ' ', $v)) : '';
  return mb_substr($s, 0, $max);
}
function cents($v, int $min = 0): int {
  if (!is_int($v) || $v < $min || $v > 5000000) throw new Oops('One of the amounts is not right.', 400);
  return $v;
}
function phone($v): string {
  $p = preg_replace('/[^\d+]/', '', is_string($v) ? $v : '');
  $digits = preg_replace('/\D/', '', $p);
  if ($p !== '' && $p[0] !== '+' && strlen($digits) === 10) $digits = '1' . $digits;
  if (strlen($digits) < 10 || strlen($digits) > 15) throw new Oops('That phone number looks too short.', 400);
  return '+' . $digits;
}
function handle($v): string { $s = ltrim(str($v, 40), '@$'); return preg_match('/^[\w.-]*$/', $s) ? $s : ''; }
function meIndex(array $d): int {
  $t = (string)($_SERVER['HTTP_X_ME'] ?? '');
  if ($t !== '') { $h = hash('sha256', $t); foreach ($d['members'] as $i => $m) if (in_array($h, $m['tokens'], true)) return $i; }
  throw new Oops('Join the group first.', 401);
}
function view(array $d, string $me): array {
  foreach ($d['members'] as &$m) unset($m['tokens']);
  $d['me'] = $me; return $d;
}
function &receipt(array &$d, $id): array {
  foreach ($d['receipts'] as &$r) if ($r['id'] === $id) return $r;
  throw new Oops('That receipt is gone.', 404);
}
function memberIds(array $d): array { return array_column($d['members'], 'id'); }
function total(array $r): int { return array_sum(array_column($r['items'], 'cents')) + $r['tax'] + $r['tip'] + $r['other']; }
function fillReceipt(array $d, array $in, ?array $old = null): array {
  $ids = memberIds($d);
  if (!in_array($in['payer'] ?? null, $ids, true)) throw new Oops('Pick who paid.', 400);
  $items = []; $before = [];
  foreach ($old['items'] ?? [] as $i) $before[$i['id']] = $i;
  if (!is_array($in['items'] ?? null) || !$in['items'] || count($in['items']) > 150) throw new Oops('Add at least one item.', 400);
  $even = !empty($in['even']);
  $people = array_values(array_intersect($ids, is_array($in['people'] ?? null) ? $in['people'] : []));
  if ($even && !$people) throw new Oops('Pick who is splitting it.', 400);
  foreach ($in['items'] as $i) {
    $id = is_string($i['id'] ?? null) && isset($before[$i['id']]) ? $i['id'] : randId(8);
    $name = str($i['name'] ?? '', 60);
    $items[] = ['id' => $id, 'name' => $name === '' ? 'Item' : $name, 'cents' => cents($i['cents'] ?? null),
      'who' => $even ? $people : (empty($old['even']) ? ($before[$id]['who'] ?? []) : [])]
      + (!$even && empty($old['even']) && !empty($before[$id]['all']) ? ['all' => true] : []);
  }
  $date = is_string($in['date'] ?? null) && preg_match('/^\d{4}-\d\d-\d\d$/', $in['date']) ? $in['date'] : gmdate('Y-m-d');
  $r = ['store' => str($in['store'] ?? '', 50) ?: 'Receipt', 'date' => $date, 'payer' => $in['payer'], 'items' => $items,
    'tax' => cents($in['tax'] ?? 0), 'tip' => cents($in['tip'] ?? 0), 'other' => cents($in['other'] ?? 0, -5000000), 'even' => $even, 'plain' => $even && !empty($in['plain']), 'all' => $even && !empty($in['all'])];
  if (total($r) <= 0) throw new Oops('The total has to be more than zero.', 400);
  if (array_sum(array_column($items, 'cents')) <= 0) throw new Oops('Add a price to at least one item.', 400);
  return $r;
}
/** A receipt counts once every item belongs to someone and everyone has finished picking. */
function settleState(array $d, array &$r, bool $force = false): void {
  foreach ($r['items'] as $i) if (!$i['who'] && $i['cents'] > 0) { $r['final'] = 0; return; }
  if ($r['even'] || $force || !array_diff(memberIds($d), $r['done'])) { if (!$r['final']) $r['final'] = time(); }
  else $r['final'] = 0;
}
function openReceipt(array $r): void { if ($r['final']) throw new Oops('This receipt is already closed.', 409); }
function mine(array $r, string $me): void {
  if ($r['payer'] !== $me && $r['by'] !== $me) throw new Oops('Only the person who paid or added it can do that.', 403);
}
function newGroup(string $name): string {
  $g = randId(24);
  saveGroup($g, ['name' => $name ?: 'Our group', 'created' => time(), 'rev' => 1, 'members' => [], 'receipts' => [], 'payments' => []]);
  return $g;
}

function handleRequest(): array {
  $g = is_string($_GET['g'] ?? null) ? $_GET['g'] : '';
  if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && isset($_GET['photo'])) {
    $d = readGroup($g); meIndex($d); $r = receipt($d, $_GET['photo']);
    $f = groupFile($g) . '-' . $r['id'] . '.jpg';
    if (!is_file($f)) throw new Oops('No photo.', 404);
    header('Content-Type: image/jpeg'); header('Content-Length: ' . filesize($f)); readfile($f); exit;
  }
  if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') throw new Oops('Not found.', 404);
  if (isset($_GET['putphoto'])) {
    $raw = (string)file_get_contents('php://input', false, null, 0, 6000001);
    if (strlen($raw) > 6000000) throw new Oops('That photo is too big.', 413);
    $s = @getimagesizefromstring($raw);
    if (!$s || $s[2] !== IMAGETYPE_JPEG) throw new Oops('That photo could not be saved.', 400);
    [$d] = change($g, function (&$d) use ($g, $raw) {
      $me = $d['members'][meIndex($d)]['id']; $r = &receipt($d, $_GET['putphoto']); mine($r, $me);
      if (file_put_contents(groupFile($g) . '-' . $r['id'] . '.jpg', $raw) !== strlen($raw)) throw new Oops('Could not save the photo.', 500);
      $r['photo'] = true;
    });
    return view($d, $d['members'][meIndex($d)]['id']);
  }
  $in = json_decode((string)file_get_contents('php://input', false, null, 0, 200000), true);
  if (!is_array($in)) throw new Oops('Bad request.', 400);
  $op = $in['op'] ?? '';

  if ($op === 'create') {
    if (!hash_equals(START_KEY_HASH, hash('sha256', is_string($in['key'] ?? null) ? $in['key'] : ''))) meIndex(readGroup($g));
    return ['g' => newGroup(str($in['name'] ?? '', 30))];
  }
  // How long reading a receipt took: seconds and phone system only, no names, groups or receipts. Read back with the start key.
  if ($op === 'timing') {
    meIndex(readGroup($g)); $f = dataDir() . '/timing.log'; $n = fn($v) => is_int($v) ? min(max($v, 0), 9999999) : 0;
    if (@filesize($f) < 200000) file_put_contents($f, json_encode(['at' => gmdate('c'), 'ms' => array_map($n, array_slice(is_array($in['ms'] ?? null) ? array_values($in['ms']) : [], 0, 4)), 'all' => $n($in['all'] ?? 0), 'n' => $n($in['n'] ?? 0), 'fresh' => !empty($in['fresh']), 'os' => str($in['os'] ?? '', 30)]) . "\n", FILE_APPEND | LOCK_EX);
    return ['ok' => true];
  }
  if ($op === 'timings') {
    if (!hash_equals(START_KEY_HASH, hash('sha256', is_string($in['key'] ?? null) ? $in['key'] : ''))) throw new Oops('Not found.', 404);
    return ['log' => array_map('json_decode', array_slice(@file(dataDir() . '/timing.log') ?: [], -50))];
  }
  if ($op === 'peek') {
    $d = readGroup($g);
    return ['name' => $d['name'], 'names' => array_map(fn($m) => ['name' => $m['name'], 'color' => $m['color']], $d['members'])];
  }
  if ($op === 'join') {
    $name = str($in['name'] ?? '', 24); if ($name === '') throw new Oops('Type your name.', 400);
    $ph = phone($in['phone'] ?? ''); $token = bin2hex(random_bytes(24));
    [$d, $me] = change($g, function (&$d) use ($name, $ph, $token) {
      foreach ($d['members'] as &$m) if ($m['phone'] === $ph) {          // same number: same person on another phone
        $m['tokens'] = array_slice([...$m['tokens'], hash('sha256', $token)], -8); return $m['id'];
      }
      unset($m);
      if (count($d['members']) >= 40) throw new Oops('This group is full.', 409);
      $id = randId(8);
      $d['members'][] = ['id' => $id, 'name' => $name, 'phone' => $ph, 'color' => COLORS[count($d['members']) % count(COLORS)], 'venmo' => '', 'cash' => '', 'tokens' => [hash('sha256', $token)]];
      // Anything split with everyone includes whoever joins later. Payments already made stay as they are; the balances show the difference.
      foreach ($d['receipts'] as &$r) foreach ($r['items'] as &$i) if (!empty($r['all']) || !empty($i['all'])) $i['who'][] = $id;
      unset($r, $i);
      return $id;
    });
    return ['token' => $token, 'state' => view($d, $me)];
  }
  if ($op === 'state') {
    $d = readGroup($g); $me = $d['members'][meIndex($d)]['id'];
    return ($in['rev'] ?? 0) === $d['rev'] ? ['same' => true] : view($d, $me);
  }
  [$d, $out] = change($g, function (&$d) use ($op, $in, $g) {
    $mi = meIndex($d); $me = $d['members'][$mi]['id'];
    switch ($op) {
      case 'group': $n = str($in['name'] ?? '', 30); if ($n !== '') $d['name'] = $n; return null;
      case 'profile':
        $m = &$d['members'][$mi]; $n = str($in['name'] ?? '', 24); if ($n !== '') $m['name'] = $n;
        $m['venmo'] = handle($in['venmo'] ?? ''); $m['cash'] = handle($in['cash'] ?? ''); return null;
      case 'add':
        if (count($d['receipts']) >= 300) throw new Oops('This group has too many receipts.', 409);
        $r = fillReceipt($d, $in) + ['id' => randId(10), 'by' => $me, 'photo' => false, 'done' => [], 'final' => 0, 'at' => time()];
        settleState($d, $r); $d['receipts'][] = $r; return $r['id'];
      case 'edit':
        $r = &receipt($d, $in['r'] ?? ''); mine($r, $me);
        foreach ($d['payments'] as $p) if ($p['r'] === $r['id']) throw new Oops('Someone already paid for this one, so it can\'t be changed.', 409);
        $r = array_merge($r, fillReceipt($d, $in, $r)); $r['final'] = 0; $r['done'] = $r['even'] ? $r['done'] : []; settleState($d, $r); return $r['id'];
      case 'remove':
        $r = receipt($d, $in['r'] ?? ''); mine($r, $me);
        foreach ($d['payments'] as $p) if ($p['r'] === $r['id']) throw new Oops('Someone already paid for this one, so it can\'t be deleted.', 409);
        $d['receipts'] = array_values(array_filter($d['receipts'], fn($x) => $x['id'] !== $r['id']));
        @unlink(groupFile($g) . '-' . $r['id'] . '.jpg'); return null;
      case 'claim':
        $r = &receipt($d, $in['r'] ?? ''); openReceipt($r);
        foreach ($r['items'] as &$i) if ($i['id'] === ($in['i'] ?? '')) {
          $i['who'] = array_values(array_diff($i['who'], [$me])); if (!empty($in['on'])) $i['who'][] = $me;
          $r['done'] = array_values(array_diff($r['done'], [$me])); return null;
        }
        throw new Oops('That item is gone.', 404);
      case 'everyone':
        $r = &receipt($d, $in['r'] ?? ''); openReceipt($r);
        foreach ($r['items'] as &$i) if ($i['id'] === ($in['i'] ?? '')) {
          $i['all'] = !empty($in['on']); $i['who'] = $i['all'] ? memberIds($d) : [];
          $r['done'] = array_values(array_diff($r['done'], [$me])); return null;
        }
        throw new Oops('That item is gone.', 404);
      case 'out':   // step out of, or back into, everything split with everyone on a finished receipt
        $r = &receipt($d, $in['r'] ?? ''); $any = false;
        foreach ($d['payments'] as $p) if ($p['r'] === $r['id'] && $p['from'] === $me) throw new Oops('You already paid for this one. Undo that first in Settle up.', 409);
        foreach ($r['items'] as &$i) if (!empty($r['all']) || !empty($i['all'])) {
          $rest = array_values(array_diff($i['who'], [$me])); if (!empty($in['on']) && !$rest) throw new Oops("You're the only one left on it.", 409);
          $i['who'] = !empty($in['on']) ? $rest : [...$rest, $me]; $any = true;
        }
        if (!$any) throw new Oops('Nothing here is split with everyone.', 409); return null;
      case 'done':
        $r = &receipt($d, $in['r'] ?? ''); openReceipt($r);
        $r['done'] = array_values(array_diff($r['done'], [$me])); if (!empty($in['on'])) $r['done'][] = $me;
        settleState($d, $r); return null;
      case 'close':
        $r = &receipt($d, $in['r'] ?? ''); openReceipt($r); mine($r, $me);
        $some = []; foreach ($r['items'] as $i) $some = [...$some, ...$i['who']];
        $all = array_values(array_filter(memberIds($d), fn($m) => in_array($m, $some, true) || !in_array($m, $r['done'], true)));
        $mode = $in['mode'] ?? '';
        foreach ($r['items'] as &$i) if (!$i['who'] && $i['cents'] > 0) {
          if ($mode === 'me') $i['who'] = [$me]; elseif ($mode === 'split') $i['who'] = $all ?: [$me]; else throw new Oops('Some items are still unclaimed.', 409);
        }
        unset($i); settleState($d, $r, true); return null;
      case 'reopen':
        $r = &receipt($d, $in['r'] ?? ''); mine($r, $me);
        if ($r['even']) throw new Oops('This one is split evenly. Edit it instead.', 409);
        foreach ($d['payments'] as $p) if ($p['r'] === $r['id']) throw new Oops('Someone already paid for this one.', 409);
        $r['final'] = 0; $r['done'] = []; return null;
      case 'pay':
        $to = $in['to'] ?? ''; if (!in_array($to, memberIds($d), true) || $to === $me) throw new Oops('Pick who you paid.', 400);
        $rid = null;
        if (!empty($in['r'])) { $r = receipt($d, $in['r']); if (!$r['final'] || $r['payer'] !== $to) throw new Oops('This receipt is not ready to pay.', 409); $rid = $r['id'];
          foreach ($d['payments'] as $p) if ($p['r'] === $rid && $p['from'] === $me) throw new Oops('You already marked this one paid.', 409); }
        $d['payments'][] = ['id' => randId(8), 'from' => $me, 'to' => $to, 'cents' => cents($in['cents'] ?? null, 1), 'r' => $rid, 'at' => time()]; return null;
      case 'unpay':
        foreach ($d['payments'] as $k => $p) if ($p['id'] === ($in['id'] ?? '') && ($p['from'] === $me || $p['to'] === $me)) { array_splice($d['payments'], $k, 1); return null; }
        throw new Oops('That payment is gone.', 404);
    }
    throw new Oops('Not found.', 404);
  });
  return view($d, $d['members'][meIndex($d)]['id']) + ['made' => $out];
}

if (!defined('SPLIT_LIB')) {
  header('Content-Type: application/json; charset=utf-8');
  try { $out = handleRequest(); }
  catch (Oops $e) { http_response_code($e->getCode()); $out = ['error' => $e->getMessage()]; }
  catch (Throwable $e) { error_log((string)$e); http_response_code(500); $out = ['error' => 'Something went wrong. Try again.']; }
  echo json_encode($out, JSON_UNESCAPED_UNICODE);
}
