<?php
declare(strict_types=1);
// Khởi tạo session và đặt múi giờ dùng chung cho toàn bộ ứng dụng.
session_start();
date_default_timezone_set('Asia/Bangkok');

// Cấu hình kết nối MySQL; thay các giá trị này theo môi trường cài đặt.
const DB_HOST = '127.0.0.1';
const DB_NAME = 'ketnoi_crm';
const DB_USER = 'root';
const DB_PASS = '';

// Tạo kết nối PDO một lần và tái sử dụng trong suốt request hiện tại.
function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    }

    return $pdo;
}

// Escape dữ liệu trước khi chèn vào HTML để tránh diễn giải thành markup.
function e(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

// Trả về thông tin tài khoản đang lưu trong session, hoặc null nếu chưa đăng nhập.
function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

// Chặn request chưa đăng nhập và trả thông tin tài khoản nếu hợp lệ.
function require_login(): array {
    $user = current_user();

    if (!$user) {
        http_response_code(401);
        exit('Vui lòng đăng nhập.');
    }

    return $user;
}

// Kiểm tra vai trò của tài khoản hiện tại.
function is_admin(): bool
{
    return (current_user()['role'] ?? '') === 'admin';
}

// Đọc tham số phân trang và chỉ cho phép các kích thước trang được hỗ trợ.
function pagination_params(int $defaultPerPage): array
{
    $page = max(1, (int) ($_GET['page'] ?? 1));
    $requestedPerPage = $_GET['per_page'] ?? null;
    $allowedPerPage = [10, 25, 50, 100];
    $perPage = $requestedPerPage === null
        ? $defaultPerPage
        : (int) $requestedPerPage;

    if ($requestedPerPage !== null && !in_array($perPage, $allowedPerPage, true)) {
        $perPage = 10;
    }

    return [$page, $perPage];
}

// Chạy truy vấn đếm và truy vấn dữ liệu với cùng bộ lọc, rồi trả kết quả phân trang.
function paginated_query(
    PDO $pdo,
    string $countSql,
    string $dataSql,
    array $params,
    int $defaultPerPage
): array {
    $count = $pdo->prepare($countSql);
    $count->execute($params);
    $total = (int) $count->fetchColumn();
    [$page, $perPage] = pagination_params($defaultPerPage);
    $page = min($page, max(1, (int) ceil($total / $perPage)));
    $offset = ($page - 1) * $perPage;

    $stmt = $pdo->prepare($dataSql);
    foreach ($params as $index => $param) {
        $stmt->bindValue($index + 1, $param);
    }
    $stmt->bindValue(count($params) + 1, $perPage, PDO::PARAM_INT);
    $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
    $stmt->execute();

    return [
        'data' => $stmt->fetchAll(),
        'total' => $total,
        'page' => $page,
        'per_page' => $perPage,
    ];
}

// Tạo hoặc lấy token CSRF gắn với session hiện tại.
function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf'];
}

// Trả JSON cùng mã HTTP rồi kết thúc request.
function json_response(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
