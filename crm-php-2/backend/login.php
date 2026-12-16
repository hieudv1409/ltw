<?php
require_once __DIR__ . '/app/bootstrap.php';
if (current_user()) {
    header('Location: index.php');
    exit;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!hash_equals(csrf_token(), $_POST['csrf'] ?? '')) {
        $error = 'Phiên đăng nhập không hợp lệ.';
    } else {
        try {
            $stmt = db()->prepare('SELECT id,name,email,password,role FROM users WHERE email=?');
            $stmt->execute([trim($_POST['email'] ?? '')]);
            $user = $stmt->fetch();
            if ($user && password_verify($_POST['password'] ?? '', $user['password'])) {
                session_regenerate_id(true);
                unset($user['password']);
                $_SESSION['user'] = $user;
                header('Location: index.php');
                exit;
            }
            $error = 'Email hoặc mật khẩu chưa chính xác. Tài khoản mẫu dùng mật khẩu: password';
        } catch (PDOException $exception) {
            $error = 'Không kết nối được database ketnoi_crm. Hãy bật MySQL trong XAMPP và import database/database.sql trong phpMyAdmin.';
        }
    }
}

$template = file_get_contents(dirname(__DIR__) . '/frontend/login.html');
if ($template === false) {
    http_response_code(500);
    exit('Không thể tải giao diện đăng nhập.');
}

header('Content-Type: text/html; charset=utf-8');
echo strtr($template, [
    '{{CSRF_TOKEN}}' => e(csrf_token()),
    '{{ERROR_CLASS}}' => $error === '' ? 'd-none' : '',
    '{{LOGIN_ERROR}}' => e($error),
]);
