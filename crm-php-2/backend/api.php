<?php
require __DIR__ . '/app/bootstrap.php';

$me = require_login();
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!$token || !hash_equals(csrf_token(), $token)) {
        json_response([
            'ok' => false,
            'message' => 'Phiên đã hết hạn, hãy tải lại trang.',
        ], 419);
    }
}

function input(string $key, string $default = ''): string
{
    return trim((string) ($_POST[$key] ?? $default));
}

$routes = [];
foreach (glob(__DIR__ . '/app/api/*.php') as $module) {
    $routes = array_merge($routes, require $module);
}

$action = $_GET['action'] ?? $_POST['action'] ?? '';
if (!isset($routes[$action])) {
    json_response(['ok' => false, 'message' => 'Thao tác không tồn tại.'], 404);
}

try {
    $routes[$action](db(), $me);
} catch (PDOException $exception) {
    json_response([
        'ok' => false,
        'message' => 'Không thể lưu dữ liệu. Vui lòng kiểm tra email trùng hoặc dữ liệu nhập.',
    ], 400);
}
