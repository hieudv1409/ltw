<?php
// Xóa session đăng nhập hiện tại rồi quay lại điểm vào để hiển thị trang đăng nhập.
require dirname(__DIR__) . '/bootstrap.php';
$_SESSION = [];
session_destroy();
header('Location: index.php');
exit;
