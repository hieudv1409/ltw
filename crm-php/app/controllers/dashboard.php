<?php
// Xác nhận session hợp lệ trước khi dựng giao diện CRM.
require_once dirname(__DIR__) . '/bootstrap.php';
$user = require_login();

// Tải khung dashboard và ghép HTML của tất cả các tab vào vị trí mẫu.
$template = file_get_contents(dirname(__DIR__, 2) . '/views/layouts/dashboard.html');
if ($template === false) {
    http_response_code(500);
    exit('Không thể tải giao diện.');
}

$tabViews = '';
foreach (glob(dirname(__DIR__, 2) . '/views/tabs/*.html') as $tabView) {
    $html = file_get_contents($tabView);
    if ($html === false) {
        http_response_code(500);
        exit('Không thể tải giao diện của một tab.');
    }
    $tabViews .= $html . PHP_EOL;
}

// Thay token mẫu bằng thông tin tài khoản đã escape và CSRF token.
$template = strtr($template, [
    '{{CSRF_TOKEN}}' => e(csrf_token()),
    '{{USER_ID}}' => (string) (int) $user['id'],
    '{{USER_ROLE}}' => e($user['role']),
    '{{USER_ROLE_LABEL}}' => is_admin() ? 'Quản trị viên' : 'Nhân viên',
    '{{USER_INITIAL}}' => e(mb_substr($user['name'], 0, 1)),
    '{{USER_NAME}}' => e($user['name']),
    '{{TAB_VIEWS}}' => $tabViews,
]);

// Gửi trang dashboard hoàn chỉnh cho trình duyệt.
header('Content-Type: text/html; charset=utf-8');
echo $template;
