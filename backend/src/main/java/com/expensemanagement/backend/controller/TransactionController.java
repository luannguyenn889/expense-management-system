package com.expensemanagement.backend.controller;

import com.expensemanagement.backend.DTO.request.TransactionCreateRequest;
import com.expensemanagement.backend.DTO.request.TransactionFilterRequest;
import com.expensemanagement.backend.DTO.request.TransactionUpdateRequest;
import com.expensemanagement.backend.DTO.request.WalletDepositRequest;
import com.expensemanagement.backend.DTO.request.WalletTransferRequest;
import com.expensemanagement.backend.DTO.response.ApiResponse;
import com.expensemanagement.backend.DTO.response.CategorySummaryDTO;
import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;
import com.expensemanagement.backend.DTO.response.IncomeExpenseComparisonDTO;
import com.expensemanagement.backend.DTO.response.TransactionPageResponse;
import com.expensemanagement.backend.DTO.response.TransactionResponse;
import com.expensemanagement.backend.DTO.response.WalletTransferResponse;
import com.expensemanagement.backend.service.TransactionQueryService;
import com.expensemanagement.backend.service.TransactionService;
import com.expensemanagement.backend.util.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/v1/transactions")
public class TransactionController {

    private final TransactionService transactionService;
    private final TransactionQueryService transactionQueryService;

    public TransactionController(
            TransactionService transactionService,
            TransactionQueryService transactionQueryService
    ) {
        this.transactionService = transactionService;
        this.transactionQueryService = transactionQueryService;
    }

    /**
     * [CNTT46-85] Tạo giao dịch Thu nhập hoặc Chi tiêu theo ví và danh mục.
     */
    @PostMapping
    public ResponseEntity<ApiResponse<TransactionResponse>> createTransaction(
            @Valid @RequestBody TransactionCreateRequest request
    ) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        TransactionResponse response = transactionService.createTransaction(currentUserId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo giao dịch thành công", response));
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

    /**
     * [CNTT46-60] Xem lịch sử và lọc giao dịch theo ví, danh mục, loại, thời gian, từ khóa.
     */
    @GetMapping
    public ResponseEntity<ApiResponse<TransactionPageResponse>> getTransactionHistory(
            @RequestParam(required = false) Long walletId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String transactionType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime toDate,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        TransactionFilterRequest filter = TransactionFilterRequest.builder()
                .walletId(walletId)
                .categoryId(categoryId)
                .transactionType(transactionType)
                .fromDate(fromDate)
                .toDate(toDate)
                .keyword(keyword)
                .page(page)
                .size(size)
                .build();
        TransactionPageResponse response = transactionService.getTransactionHistory(currentUserId, filter);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /**
     * [CNTT46-60] Xem chi tiết một giao dịch.
     */
    @GetMapping("/{transactionId}")
    public ResponseEntity<ApiResponse<TransactionResponse>> getTransactionById(
            @PathVariable Long transactionId
    ) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        TransactionResponse response = transactionService.getTransactionById(currentUserId, transactionId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /**
     * [CNTT46-61] Tổng hợp dữ liệu tài chính chuẩn bị cho tích hợp AI ở Sprint 3.
     */
    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<FinancialSummaryDTO>> getFinancialSummary(
            @RequestParam(required = false) Long walletId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime toDate
    ) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        FinancialSummaryDTO summary = transactionQueryService.getFinancialSummary(
                currentUserId,
                walletId,
                fromDate,
                toDate
        );
        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    /**
     * [CNTT46-72] Thống kê chi tiêu theo danh mục và kỳ tháng/quý/năm.
     */
    @GetMapping("/category-stats")
    public ResponseEntity<ApiResponse<List<CategorySummaryDTO>>> getCategoryStats(
            @RequestParam(required = false) Long walletId,
            @RequestParam(defaultValue = "MONTH") String period,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer quarter
    ) {
        List<CategorySummaryDTO> stats = transactionQueryService.getCategoryExpenseStats(
                SecurityUtils.getCurrentUserId(),
                walletId,
                period,
                year,
                month,
                quarter
        );
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    /**
     * [CNTT46-73] So sánh thu chi kỳ hiện tại với kỳ trước.
     */
    @GetMapping("/comparison")
    public ResponseEntity<ApiResponse<IncomeExpenseComparisonDTO>> compareIncomeExpense(
            @RequestParam(required = false) Long walletId,
            @RequestParam(defaultValue = "MONTH") String period,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer quarter
    ) {
        IncomeExpenseComparisonDTO comparison = transactionQueryService.getIncomeExpenseComparison(
                SecurityUtils.getCurrentUserId(),
                walletId,
                period,
                year,
                month,
                quarter
        );
        return ResponseEntity.ok(ApiResponse.success(comparison));
    }
}
