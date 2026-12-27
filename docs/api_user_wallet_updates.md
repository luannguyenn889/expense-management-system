# API cập nhật người dùng và ví

Các endpoint dưới đây yêu cầu JWT Bearer hợp lệ. User và ví được xác định từ người dùng trong token; API không nhận `userId` từ request body.

## Cập nhật thông tin người dùng

`PUT /api/v1/users/me`

```json
{
  "username": "nguyenvana",
  "fullName": "Nguyễn Văn A"
}
```

Thành công trả về `200` cùng `UserResponse`. Username được chuẩn hóa chữ thường; username đã được người khác sử dụng trả về `409`.

## Đổi mật khẩu

`POST /api/v1/users/me/change-password`

```json
{
  "currentPassword": "mat-khau-hien-tai",
  "newPassword": "mat-khau-moi",
  "confirmPassword": "mat-khau-moi"
}
```

Mật khẩu mới phải dài 8–72 ký tự. Mật khẩu hiện tại sai hoặc xác nhận không khớp trả về `400`; mật khẩu lưu trong cơ sở dữ liệu luôn được mã hóa bằng `PasswordEncoder`.

## Chỉnh sửa thông tin ví

`PUT /api/v1/wallets/{walletId}`

```json
{
  "walletName": "Ví tiết kiệm",
  "walletType": "BANK_ACCOUNT"
}
```

`walletName` là bắt buộc; có thể bỏ `walletType` để giữ nguyên loại ví. Số dư không được thay đổi qua endpoint này. Chỉ chủ sở hữu mới có thể sửa ví; trùng tên và loại ví khác trong cùng tài khoản trả về `409`.

## Cập nhật trạng thái ví

`PATCH /api/v1/wallets/{walletId}`

Ngừng sử dụng:

```json
{
  "isActive": false
}
```

Kích hoạt lại bằng cách gửi:

```json
{
  "isActive": true
}
```

Cả hai thao tác giữ nguyên dữ liệu và trả về `WalletResponse` với trạng thái mới. Danh sách ví trả về cả ví đang hoạt động lẫn đã ngừng sử dụng, sắp xếp theo thời gian tạo giảm dần. Ví thuộc tài khoản khác hoặc không tồn tại trả về `404`.
