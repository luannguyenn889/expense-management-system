package com.expensemanagement.backend.controller;

import com.expensemanagement.backend.DTO.request.TransactionUpdateRequest;
import com.expensemanagement.backend.DTO.request.WalletDepositRequest;
import com.expensemanagement.backend.DTO.request.WalletTransferRequest;
import com.expensemanagement.backend.DTO.response.ApiResponse;
import com.expensemanagement.backend.DTO.response.TransactionResponse;
import com.expensemanagement.backend.DTO.response.WalletTransferResponse;
import com.expensemanagement.backend.service.TransactionService;
import com.expensemanagement.backend.util.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/transactions")
public class TransactionController {

    private final TransactionService transactionService;

    public TransactionController(TransactionService transactionService) {
        this.transactionService = transactionService;
    }

    /**
     * [CNTT46-57] Thực hiện chuyển tiền giữa các ví của người dùng hiện tại.
     */
    @PostMapping("/transfer")
    public ResponseEntity<ApiResponse<WalletTransferResponse>> transferBetweenWallets(
            @Valid @RequestBody WalletTransferRequest request
    ) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        WalletTransferResponse response = transactionService.transferBetweenWallets(currentUserId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Chuyển tiền giữa các ví thành công", response));
    }

    /**
     * [CNTT46-58] Nạp thêm tiền vào ví của người dùng hiện tại.
     */
    @PostMapping("/deposit")
    public ResponseEntity<ApiResponse<TransactionResponse>> depositToWallet(
            @Valid @RequestBody WalletDepositRequest request
    ) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        TransactionResponse response = transactionService.depositToWallet(currentUserId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Nạp tiền vào ví thành công", response));
    }

    /**
     * [CNTT46-59] Chỉnh sửa thông tin giao dịch và cập nhật số dư ví tương ứng.
     */
    @PutMapping("/{transactionId}")
    public ResponseEntity<ApiResponse<TransactionResponse>> updateTransaction(
            @PathVariable Long transactionId,
            @Valid @RequestBody TransactionUpdateRequest request
    ) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        TransactionResponse response = transactionService.updateTransaction(currentUserId, transactionId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
