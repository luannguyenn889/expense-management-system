package com.expensemanagement.backend.controller;

import com.expensemanagement.backend.DTO.request.TransactionCreateRequest;
import com.expensemanagement.backend.DTO.request.TransactionFilterRequest;
import com.expensemanagement.backend.DTO.request.TransactionUpdateRequest;
import com.expensemanagement.backend.DTO.request.WalletDepositRequest;
import com.expensemanagement.backend.DTO.request.WalletTransferRequest;
import com.expensemanagement.backend.DTO.response.CategorySummaryDTO;
import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;
import com.expensemanagement.backend.DTO.response.TransactionPageResponse;
import com.expensemanagement.backend.DTO.response.TransactionResponse;
import com.expensemanagement.backend.DTO.response.WalletTransferResponse;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.service.TransactionQueryService;
import com.expensemanagement.backend.service.TransactionService;
import com.expensemanagement.backend.util.JwtTokenProvider;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TransactionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockitoBean
    private TransactionService transactionService;

    @MockitoBean
    private TransactionQueryService transactionQueryService;

    @Test
    @DisplayName("POST /api/v1/transactions/transfer hợp lệ kèm JWT -> Trả về HTTP 201 Created")
    void transferBetweenWallets_withValidRequestAndToken_shouldReturn201Created() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("250000.00"))
                .note("Chuyển tiền test")
                .build();

        TransactionResponse txResponse = TransactionResponse.builder()
                .transactionId(100L)
                .walletId(10L)
                .walletName("Ví Tiền Mặt")
                .destinationWalletId(20L)
                .destinationWalletName("Ví Ngân Hàng")
                .transactionType("TRANSFER")
                .amount(new BigDecimal("250000.00"))
                .note("Chuyển tiền test")
                .build();

        WalletTransferResponse mockResponse = WalletTransferResponse.builder()
                .transaction(txResponse)
                .sourceWalletId(10L)
                .sourceWalletName("Ví Tiền Mặt")
                .sourceWalletBalance(new BigDecimal("750000.00"))
                .destinationWalletId(20L)
                .destinationWalletName("Ví Ngân Hàng")
                .destinationWalletBalance(new BigDecimal("500000.00"))
                .build();

        when(transactionService.transferBetweenWallets(eq(userId), any(WalletTransferRequest.class)))
                .thenReturn(mockResponse);

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/transactions/transfer")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(201))
                .andExpect(jsonPath("$.data.sourceWalletBalance").value(750000.00))
                .andExpect(jsonPath("$.data.destinationWalletBalance").value(500000.00))
                .andExpect(jsonPath("$.data.transaction.transactionType").value("TRANSFER"));
    }

    @Test
    @DisplayName("POST /api/v1/transactions/transfer thiếu JWT -> Trả về HTTP 403 Forbidden")
    void transferBetweenWallets_withoutToken_shouldReturnForbidden() throws Exception {
        // 1. Arrange (Given)
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("100000.00"))
                .build();

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/transactions/transfer")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("POST /api/v1/transactions/transfer dữ liệu không hợp lệ (amount <= 0) -> Trả về HTTP 400 Bad Request")
    void transferBetweenWallets_withInvalidAmount_shouldReturn400BadRequest() throws Exception {
        // 1. Arrange (Given)
        String token = jwtTokenProvider.generateToken(1L);
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(BigDecimal.ZERO)
                .build();

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/transactions/transfer")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    @DisplayName("POST /api/v1/transactions/transfer không tìm thấy ví -> Trả về HTTP 404 Not Found")
    void transferBetweenWallets_whenWalletNotFound_shouldReturn404NotFound() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(999L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("100000.00"))
                .build();

        when(transactionService.transferBetweenWallets(eq(userId), any(WalletTransferRequest.class)))
                .thenThrow(new ResourceNotFoundException("Ví nguồn không tồn tại"));

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/transactions/transfer")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(404));
    }

    @Test
    @DisplayName("POST /api/v1/transactions/deposit hợp lệ kèm JWT -> Trả về HTTP 201 Created")
    void depositToWallet_withValidRequestAndToken_shouldReturn201Created() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        WalletDepositRequest request = WalletDepositRequest.builder()
                .walletId(10L)
                .amount(new BigDecimal("350000.00"))
                .note("Nạp tiền test")
                .build();

        TransactionResponse mockResponse = TransactionResponse.builder()
                .transactionId(105L)
                .walletId(10L)
                .walletName("Ví Chính")
                .categoryId(5L)
                .categoryName("Nạp tiền")
                .transactionType("INCOME")
                .amount(new BigDecimal("350000.00"))
                .note("Nạp tiền test")
                .build();

        when(transactionService.depositToWallet(eq(userId), any(WalletDepositRequest.class)))
                .thenReturn(mockResponse);

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/transactions/deposit")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(201))
                .andExpect(jsonPath("$.data.transactionId").value(105))
                .andExpect(jsonPath("$.data.transactionType").value("INCOME"))
                .andExpect(jsonPath("$.data.categoryName").value("Nạp tiền"));
    }

    @Test
    @DisplayName("POST /api/v1/transactions/deposit thiếu walletId -> Trả về HTTP 400 Bad Request")
    void depositToWallet_withoutWalletId_shouldReturn400BadRequest() throws Exception {
        // 1. Arrange (Given)
        String token = jwtTokenProvider.generateToken(1L);
        WalletDepositRequest request = WalletDepositRequest.builder()
                .amount(new BigDecimal("100000.00"))
                .build();

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/transactions/deposit")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    @DisplayName("PUT /api/v1/transactions/{id} hợp lệ kèm JWT -> Trả về HTTP 200 OK")
    void updateTransaction_withValidRequestAndToken_shouldReturn200Ok() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        TransactionUpdateRequest request = TransactionUpdateRequest.builder()
                .amount(new BigDecimal("180000.00"))
                .categoryId(3L)
                .note("Đã sửa")
                .build();

        TransactionResponse mockResponse = TransactionResponse.builder()
                .transactionId(70L)
                .walletId(10L)
                .walletName("Ví Chính")
                .categoryId(3L)
                .categoryName("Mua sắm")
                .transactionType("EXPENSE")
                .amount(new BigDecimal("180000.00"))
                .note("Đã sửa")
                .build();

        when(transactionService.updateTransaction(eq(userId), eq(70L), any(TransactionUpdateRequest.class)))
                .thenReturn(mockResponse);

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(put("/api/v1/transactions/70")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.transactionId").value(70))
                .andExpect(jsonPath("$.data.amount").value(180000.00))
                .andExpect(jsonPath("$.data.note").value("Đã sửa"));
    }

    @Test
    @DisplayName("PUT /api/v1/transactions/{id} số tiền không hợp lệ -> Trả về HTTP 400 Bad Request")
    void updateTransaction_withInvalidAmount_shouldReturn400BadRequest() throws Exception {
        // 1. Arrange (Given)
        String token = jwtTokenProvider.generateToken(1L);
        TransactionUpdateRequest request = TransactionUpdateRequest.builder()
                .amount(new BigDecimal("-5000.00"))
                .build();

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(put("/api/v1/transactions/70")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    @DisplayName("GET /api/v1/transactions kèm filter hợp lệ -> Trả về HTTP 200 OK và danh sách phân trang")
    void getTransactionHistory_withValidFilters_shouldReturn200Ok() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        TransactionResponse item = TransactionResponse.builder()
                .transactionId(100L)
                .walletId(10L)
                .walletName("Ví Tiền Mặt")
                .categoryName("Ăn uống")
                .transactionType("EXPENSE")
                .amount(new BigDecimal("50000.00"))
                .note("Cà phê")
                .build();
        TransactionPageResponse mockPage = TransactionPageResponse.builder()
                .items(List.of(item))
                .page(0)
                .size(20)
                .totalElements(1)
                .totalPages(1)
                .build();

        when(transactionService.getTransactionHistory(eq(userId), any(TransactionFilterRequest.class)))
                .thenReturn(mockPage);

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(get("/api/v1/transactions")
                        .header("Authorization", "Bearer " + token)
                        .param("walletId", "10")
                        .param("transactionType", "EXPENSE")
                        .param("keyword", "cà phê"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.items[0].transactionId").value(100))
                .andExpect(jsonPath("$.data.items[0].walletName").value("Ví Tiền Mặt"));
    }

    @Test
    @DisplayName("GET /api/v1/transactions/{id} hợp lệ -> Trả về HTTP 200 OK")
    void getTransactionById_withValidId_shouldReturn200Ok() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        TransactionResponse item = TransactionResponse.builder()
                .transactionId(100L)
                .walletId(10L)
                .walletName("Ví Tiền Mặt")
                .transactionType("INCOME")
                .amount(new BigDecimal("100000.00"))
                .build();

        when(transactionService.getTransactionById(userId, 100L)).thenReturn(item);

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(get("/api/v1/transactions/100")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.transactionId").value(100));
    }

    @Test
    @DisplayName("GET /api/v1/transactions/summary hợp lệ -> Trả về HTTP 200 OK và FinancialSummaryDTO")
    void getFinancialSummary_withValidToken_shouldReturn200Ok() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        FinancialSummaryDTO summary = FinancialSummaryDTO.builder()
                .userId(userId)
                .totalIncome(new BigDecimal("10000000.00"))
                .totalExpense(new BigDecimal("4000000.00"))
                .netBalance(new BigDecimal("6000000.00"))
                .totalWalletBalance(new BigDecimal("6000000.00"))
                .transactionCount(5L)
                .categoryBreakdown(List.of(
                        CategorySummaryDTO.builder()
                                .categoryId(2L)
                                .categoryName("Ăn uống")
                                .categoryType("EXPENSE")
                                .totalAmount(new BigDecimal("4000000.00"))
                                .percentage(new BigDecimal("100.00"))
                                .transactionCount(5L)
                                .build()
                ))
                .build();

        when(transactionQueryService.getFinancialSummary(eq(userId), any(), any(), any())).thenReturn(summary);

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.totalIncome").value(10000000.00))
                .andExpect(jsonPath("$.data.totalExpense").value(4000000.00))
                .andExpect(jsonPath("$.data.netBalance").value(6000000.00))
                .andExpect(jsonPath("$.data.categoryBreakdown[0].categoryName").value("Ăn uống"));
    }

    @Test
    @DisplayName("GET /api/v1/transactions với transactionType sai -> Trả về HTTP 400 Bad Request")
    void getTransactionHistory_withInvalidType_shouldReturn400BadRequest() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        when(transactionService.getTransactionHistory(eq(userId), any(TransactionFilterRequest.class)))
                .thenThrow(new IllegalArgumentException("Loại giao dịch không hợp lệ"));

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(get("/api/v1/transactions")
                        .header("Authorization", "Bearer " + token)
                        .param("transactionType", "INVALID"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    @DisplayName("GET /api/v1/transactions/{id} không tồn tại -> Trả về HTTP 404 Not Found")
    void getTransactionById_whenNotFound_shouldReturn404NotFound() throws Exception {
        // 1. Arrange (Given)
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        when(transactionService.getTransactionById(userId, 999L))
                .thenThrow(new ResourceNotFoundException("Giao dịch không tồn tại"));

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(get("/api/v1/transactions/999")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(404));
    }

    @Test
    @DisplayName("GET /api/v1/transactions/summary thiếu JWT -> Trả về HTTP 403 Forbidden")
    void getFinancialSummary_withoutToken_shouldReturnForbidden() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/summary"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("[CNTT46-85] POST /api/v1/transactions hợp lệ kèm JWT -> Trả về HTTP 201 Created")
    void createTransaction_withValidRequestAndToken_shouldReturn201Created() throws Exception {
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(3L)
                .transactionType("EXPENSE")
                .amount(new BigDecimal("45000.00"))
                .note("Ăn sáng")
                .build();

        TransactionResponse mockResponse = TransactionResponse.builder()
                .transactionId(201L)
                .walletId(10L)
                .walletName("Ví Tiền Mặt")
                .categoryId(3L)
                .categoryName("Ăn sáng")
                .transactionType("EXPENSE")
                .amount(new BigDecimal("45000.00"))
                .note("Ăn sáng")
                .build();

        when(transactionService.createTransaction(eq(userId), any(TransactionCreateRequest.class)))
                .thenReturn(mockResponse);

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(201))
                .andExpect(jsonPath("$.data.transactionId").value(201))
                .andExpect(jsonPath("$.data.transactionType").value("EXPENSE"))
                .andExpect(jsonPath("$.data.categoryName").value("Ăn sáng"))
                .andExpect(jsonPath("$.data.amount").value(45000.00));
    }

    @Test
    @DisplayName("[CNTT46-85] POST /api/v1/transactions sai loại hoặc thiếu danh mục -> Trả về HTTP 400 Bad Request")
    void createTransaction_withInvalidPayload_shouldReturn400BadRequest() throws Exception {
        Long userId = 1L;
        String token = jwtTokenProvider.generateToken(userId);
        TransactionCreateRequest invalidRequest = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(null)
                .transactionType("TRANSFER")
                .amount(new BigDecimal("45000.00"))
                .build();

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    @DisplayName("[CNTT46-85] POST /api/v1/transactions thiếu JWT -> Trả về HTTP 403 Forbidden")
    void createTransaction_withoutToken_shouldReturnForbidden() throws Exception {
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(3L)
                .transactionType("EXPENSE")
                .amount(new BigDecimal("45000.00"))
                .build();

        mockMvc.perform(post("/api/v1/transactions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }
}
