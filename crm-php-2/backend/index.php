<?php
require __DIR__ . '/app/bootstrap.php';

$user = current_user();
if (!$user) {
    require __DIR__ . '/login.php';
    exit;
}

require_login();
$projectRoot = dirname(__DIR__);
$pages = [
    'dashboard' => 'dashboard.html',
    'customers' => 'customer.html',
    'opportunities' => 'opportunities.html',
    'appointments' => 'appointment.html',
    'activities' => 'activities.html',
];
$page = $_GET['page'] ?? 'dashboard';
if (!is_string($page) || !isset($pages[$page])) {
    http_response_code(404);
    exit('Không tìm thấy trang.');
}

$template = file_get_contents($projectRoot . '/frontend/' . $pages[$page]);
if ($template === false) {
    http_response_code(500);
    exit('Không thể tải giao diện.');
}

header('Content-Type: text/html; charset=utf-8');
echo strtr($template, [
    '{{CSRF_TOKEN}}' => e(csrf_token()),
    '{{USER_ID}}' => (string) (int) $user['id'],
    '{{USER_ROLE}}' => e($user['role']),
    '{{USER_ROLE_LABEL}}' => is_admin() ? 'Quản trị viên' : 'Nhân viên',
    '{{USER_INITIAL}}' => e(mb_substr($user['name'], 0, 1)),
    '{{USER_NAME}}' => e($user['name']),
]);
