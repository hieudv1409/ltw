<?php
// Nạp các hàm chung, bắt buộc người dùng đăng nhập và xác thực CSRF cho request ghi dữ liệu.
require dirname(__DIR__) . '/bootstrap.php';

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

// Đọc và loại khoảng trắng ở dữ liệu POST theo một cách thống nhất.
function input(string $key, string $default = ''): string
{
    return trim((string) ($_POST[$key] ?? $default));
}

// Gom các route chức năng từ app/api để tra cứu bằng action của request.
$routes = [];
foreach (glob(dirname(__DIR__) . '/api/*.php') as $module) {
    $routes = array_merge($routes, require $module);
}

// Chọn route, gọi xử lý với kết nối database và tài khoản hiện tại; chuyển lỗi PDO thành JSON.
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
