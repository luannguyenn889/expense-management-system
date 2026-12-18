package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.TransactionCreateRequest;
import com.expensemanagement.backend.DTO.request.TransactionFilterRequest;
import com.expensemanagement.backend.DTO.request.TransactionUpdateRequest;
import com.expensemanagement.backend.DTO.request.WalletDepositRequest;
import com.expensemanagement.backend.DTO.request.WalletTransferRequest;
import com.expensemanagement.backend.DTO.response.TransactionPageResponse;
import com.expensemanagement.backend.DTO.response.TransactionResponse;
import com.expensemanagement.backend.DTO.response.WalletTransferResponse;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.entity.Transaction;
import com.expensemanagement.backend.entity.Wallet;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.WalletRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TransactionServiceTest {

    @Mock
    private TransactionRepository transactionRepository;

    @Mock
    private WalletRepository walletRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @InjectMocks
    private TransactionService transactionService;

    @Test
    @DisplayName("Chuyển tiền giữa hai ví hợp lệ -> Trừ ví nguồn, cộng ví đích và lưu giao dịch TRANSFER")
    void transferBetweenWallets_withValidData_shouldUpdateBalancesAndSaveTransaction() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet sourceWallet = Wallet.builder()
                .walletId(10L)
                .userId(userId)
                .walletName("Ví Tiền Mặt")
                .balance(new BigDecimal("1000000.00"))
                .isActive(true)
                .build();
        Wallet destinationWallet = Wallet.builder()
                .walletId(20L)
                .userId(userId)
                .walletName("Ví Ngân Hàng")
                .balance(new BigDecimal("250000.00"))
                .isActive(true)
                .build();

        LocalDateTime txTime = LocalDateTime.of(2026, 12, 1, 10, 30);
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("300000.00"))
                .transactionDate(txTime)
                .note("  Chuyển sang tiết kiệm  ")
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(sourceWallet));
        when(walletRepository.findById(20L)).thenReturn(Optional.of(destinationWallet));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(invocation -> {
            Transaction tx = invocation.getArgument(0);
            tx.setTransactionId(99L);
            return tx;
        });

        // 2. Act (When)
        WalletTransferResponse response = transactionService.transferBetweenWallets(userId, request);

        // 3. Assert (Then)
        assertThat(response).isNotNull();
        assertThat(response.getSourceWalletBalance()).isEqualByComparingTo("700000.00");
        assertThat(response.getDestinationWalletBalance()).isEqualByComparingTo("550000.00");
        assertThat(response.getTransaction().getTransactionId()).isEqualTo(99L);
        assertThat(response.getTransaction().getTransactionType()).isEqualTo("TRANSFER");
        assertThat(response.getTransaction().getWalletName()).isEqualTo("Ví Tiền Mặt");
        assertThat(response.getTransaction().getDestinationWalletName()).isEqualTo("Ví Ngân Hàng");
        assertThat(response.getTransaction().getNote()).isEqualTo("Chuyển sang tiết kiệm");

        ArgumentCaptor<Transaction> txCaptor = ArgumentCaptor.forClass(Transaction.class);
        verify(transactionRepository, times(1)).save(txCaptor.capture());
        Transaction saved = txCaptor.getValue();
        assertThat(saved.getWalletId()).isEqualTo(10L);
        assertThat(saved.getDestinationWalletId()).isEqualTo(20L);
        assertThat(saved.getCategoryId()).isNull();
        assertThat(saved.getTransactionDate()).isEqualTo(txTime);
        verify(walletRepository, times(2)).save(any(Wallet.class));
    }

    @Test
    @DisplayName("Chuyển tiền khi chưa đăng nhập (userId null) -> Ném UnauthorizedException")
    void transferBetweenWallets_whenUserIdIsNull_shouldThrowUnauthorizedException() {
        // 1. Arrange (Given)
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("100000.00"))
                .build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(null, request))
                .isInstanceOf(UnauthorizedException.class);
        verifyNoInteractions(walletRepository, transactionRepository);
    }

    @Test
    @DisplayName("Chuyển tiền vào chính ví nguồn -> Ném IllegalArgumentException")
    void transferBetweenWallets_whenSameWallet_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(10L)
                .amount(new BigDecimal("100000.00"))
                .build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("cùng một ví");
        verifyNoInteractions(walletRepository, transactionRepository);
    }

    @Test
    @DisplayName("Chuyển tiền với số tiền <= 0 -> Ném IllegalArgumentException")
    void transferBetweenWallets_whenAmountNonPositive_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(BigDecimal.ZERO)
                .build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("lớn hơn 0");
    }

    @Test
    @DisplayName("Chuyển tiền khi ví nguồn không tồn tại -> Ném ResourceNotFoundException")
    void transferBetweenWallets_whenSourceWalletNotFound_shouldThrowResourceNotFoundException() {
        // 1. Arrange (Given)
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("100000.00"))
                .build();
        when(walletRepository.findById(10L)).thenReturn(Optional.empty());

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Ví nguồn");
    }

    @Test
    @DisplayName("Chuyển tiền khi ví đích thuộc user khác -> Ném UnauthorizedException")
    void transferBetweenWallets_whenDestinationWalletNotOwned_shouldThrowUnauthorizedException() {
        // 1. Arrange (Given)
        Wallet sourceWallet = Wallet.builder()
                .walletId(10L).userId(1L).walletName("Nguồn").balance(new BigDecimal("500000.00")).isActive(true).build();
        Wallet destWallet = Wallet.builder()
                .walletId(20L).userId(2L).walletName("Đích").balance(BigDecimal.ZERO).isActive(true).build();
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("100000.00"))
                .build();
        when(walletRepository.findById(10L)).thenReturn(Optional.of(sourceWallet));
        when(walletRepository.findById(20L)).thenReturn(Optional.of(destWallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(UnauthorizedException.class);
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Chuyển tiền khi ví nguồn hoặc ví đích đã ngừng hoạt động -> Ném IllegalArgumentException")
    void transferBetweenWallets_whenWalletInactive_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Wallet sourceWallet = Wallet.builder()
                .walletId(10L).userId(1L).walletName("Nguồn").balance(new BigDecimal("500000.00")).isActive(false).build();
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("100000.00"))
                .build();
        when(walletRepository.findById(10L)).thenReturn(Optional.of(sourceWallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("ngừng hoạt động");
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Chuyển tiền khi số dư ví nguồn không đủ -> Ném IllegalArgumentException")
    void transferBetweenWallets_whenInsufficientBalance_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Wallet sourceWallet = Wallet.builder()
                .walletId(10L).userId(1L).walletName("Nguồn").balance(new BigDecimal("50000.00")).isActive(true).build();
        Wallet destWallet = Wallet.builder()
                .walletId(20L).userId(1L).walletName("Đích").balance(BigDecimal.ZERO).isActive(true).build();
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("100000.00"))
                .build();
        when(walletRepository.findById(10L)).thenReturn(Optional.of(sourceWallet));
        when(walletRepository.findById(20L)).thenReturn(Optional.of(destWallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Số dư ví nguồn không đủ");
        verify(walletRepository, never()).save(any());
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Chuyển tiền làm ví đích vượt hạn mức tối đa -> Ném IllegalArgumentException")
    void transferBetweenWallets_whenDestinationExceedsMaxBalance_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Wallet sourceWallet = Wallet.builder()
                .walletId(10L).userId(1L).walletName("Nguồn").balance(new BigDecimal("500.00")).isActive(true).build();
        Wallet destWallet = Wallet.builder()
                .walletId(20L).userId(1L).walletName("Đích").balance(TransactionService.MAX_BALANCE).isActive(true).build();
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L)
                .destinationWalletId(20L)
                .amount(new BigDecimal("100.00"))
                .build();
        when(walletRepository.findById(10L)).thenReturn(Optional.of(sourceWallet));
        when(walletRepository.findById(20L)).thenReturn(Optional.of(destWallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("vượt quá");
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Nạp tiền vào ví không truyền categoryId -> Dùng danh mục mặc định 'Nạp tiền' và tăng số dư")
    void depositToWallet_withoutCategoryId_shouldUseDefaultDepositCategoryAndIncreaseBalance() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L)
                .userId(userId)
                .walletName("Ví Chính")
                .balance(new BigDecimal("200000.00"))
                .isActive(true)
                .build();
        Category defaultCategory = Category.builder()
                .categoryId(5L)
                .userId(null)
                .categoryName("Nạp tiền")
                .categoryType("INCOME")
                .isActive(true)
                .build();
        WalletDepositRequest request = WalletDepositRequest.builder()
                .walletId(10L)
                .amount(new BigDecimal("500000.00"))
                .note("Nạp lương tháng 12")
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findFirstByUserIdIsNullAndCategoryNameIgnoreCaseAndCategoryTypeAndIsActiveTrue("Nạp tiền", "INCOME"))
                .thenReturn(Optional.of(defaultCategory));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(invocation -> {
            Transaction tx = invocation.getArgument(0);
            tx.setTransactionId(101L);
            return tx;
        });

        // 2. Act (When)
        TransactionResponse response = transactionService.depositToWallet(userId, request);

        // 3. Assert (Then)
        assertThat(response.getTransactionId()).isEqualTo(101L);
        assertThat(response.getTransactionType()).isEqualTo("INCOME");
        assertThat(response.getCategoryId()).isEqualTo(5L);
        assertThat(response.getCategoryName()).isEqualTo("Nạp tiền");
        assertThat(response.getAmount()).isEqualByComparingTo("500000.00");
        assertThat(wallet.getBalance()).isEqualByComparingTo("700000.00");
        verify(walletRepository, times(1)).save(wallet);
    }

    @Test
    @DisplayName("Nạp tiền với categoryId loại EXPENSE -> Ném IllegalArgumentException")
    void depositToWallet_withExpenseCategory_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(userId).walletName("Ví Chính").balance(BigDecimal.ZERO).isActive(true).build();
        Category expenseCategory = Category.builder()
                .categoryId(8L).userId(userId).categoryName("Ăn uống").categoryType("EXPENSE").isActive(true).build();
        WalletDepositRequest request = WalletDepositRequest.builder()
                .walletId(10L)
                .amount(new BigDecimal("100000.00"))
                .categoryId(8L)
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(8L)).thenReturn(Optional.of(expenseCategory));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.depositToWallet(userId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Loại danh mục không phù hợp");
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Nạp tiền vào ví đã ngừng hoạt động -> Ném IllegalArgumentException")
    void depositToWallet_whenWalletInactive_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(1L).walletName("Ví Cũ").balance(BigDecimal.ZERO).isActive(false).build();
        WalletDepositRequest request = WalletDepositRequest.builder()
                .walletId(10L)
                .amount(new BigDecimal("100000.00"))
                .build();
        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.depositToWallet(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("ngừng hoạt động");
    }

    @Test
    @DisplayName("Nạp tiền vào ví của user khác -> Ném UnauthorizedException")
    void depositToWallet_whenWalletNotOwned_shouldThrowUnauthorizedException() {
        // 1. Arrange (Given)
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(2L).walletName("Ví Người Khác").balance(BigDecimal.ZERO).isActive(true).build();
        WalletDepositRequest request = WalletDepositRequest.builder()
                .walletId(10L)
                .amount(new BigDecimal("100000.00"))
                .build();
        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.depositToWallet(1L, request))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    @DisplayName("Nạp tiền làm vượt hạn mức tối đa ví -> Ném IllegalArgumentException")
    void depositToWallet_whenExceedsMaxBalance_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(userId).walletName("Ví Chính").balance(TransactionService.MAX_BALANCE).isActive(true).build();
        Category defaultCategory = Category.builder()
                .categoryId(5L).userId(null).categoryName("Nạp tiền").categoryType("INCOME").isActive(true).build();
        WalletDepositRequest request = WalletDepositRequest.builder()
                .walletId(10L)
                .amount(new BigDecimal("100.00"))
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findFirstByUserIdIsNullAndCategoryNameIgnoreCaseAndCategoryTypeAndIsActiveTrue("Nạp tiền", "INCOME"))
                .thenReturn(Optional.of(defaultCategory));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.depositToWallet(userId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("vượt quá");
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Sửa giao dịch EXPENSE tăng số tiền -> Trừ thêm phần chênh lệch từ ví")
    void updateTransaction_expenseIncreaseAmount_shouldRecalculateWalletBalance() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(userId).walletName("Ví Chính").balance(new BigDecimal("500000.00")).isActive(true).build();
        Transaction existing = Transaction.builder()
                .transactionId(70L).walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("100000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 9, 0)).note("Cũ").build();
        Category newCategory = Category.builder()
                .categoryId(3L).userId(userId).categoryName("Mua sắm").categoryType("EXPENSE").isActive(true).build();
        TransactionUpdateRequest request = TransactionUpdateRequest.builder()
                .amount(new BigDecimal("250000.00"))
                .categoryId(3L)
                .note("Mua đồ mới")
                .build();

        when(transactionRepository.findById(70L)).thenReturn(Optional.of(existing));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(3L)).thenReturn(Optional.of(newCategory));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> inv.getArgument(0));

        // 2. Act (When)
        TransactionResponse response = transactionService.updateTransaction(userId, 70L, request);

        // 3. Assert (Then)
        // 500k + 100k - 250k = 350k
        assertThat(wallet.getBalance()).isEqualByComparingTo("350000.00");
        assertThat(response.getAmount()).isEqualByComparingTo("250000.00");
        assertThat(response.getCategoryId()).isEqualTo(3L);
        assertThat(response.getCategoryName()).isEqualTo("Mua sắm");
        assertThat(response.getNote()).isEqualTo("Mua đồ mới");
    }

    @Test
    @DisplayName("Sửa giao dịch INCOME giảm số tiền -> Hoàn tác đúng số dư ví")
    void updateTransaction_incomeDecreaseAmount_shouldRecalculateWalletBalance() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(userId).walletName("Ví Chính").balance(new BigDecimal("800000.00")).isActive(true).build();
        Transaction existing = Transaction.builder()
                .transactionId(71L).walletId(10L).categoryId(5L).transactionType("INCOME")
                .amount(new BigDecimal("500000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 9, 0)).note("Thưởng").build();
        Category existingCategory = Category.builder()
                .categoryId(5L).userId(null).categoryName("Lương").categoryType("INCOME").isActive(true).build();
        TransactionUpdateRequest request = TransactionUpdateRequest.builder()
                .amount(new BigDecimal("300000.00"))
                .note("Điều chỉnh thưởng")
                .build();

        when(transactionRepository.findById(71L)).thenReturn(Optional.of(existing));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findById(5L)).thenReturn(Optional.of(existingCategory));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> inv.getArgument(0));

        // 2. Act (When)
        TransactionResponse response = transactionService.updateTransaction(userId, 71L, request);

        // 3. Assert (Then)
        // 800k - 500k + 300k = 600k
        assertThat(wallet.getBalance()).isEqualByComparingTo("600000.00");
        assertThat(response.getAmount()).isEqualByComparingTo("300000.00");
        assertThat(response.getCategoryName()).isEqualTo("Lương");
    }

    @Test
    @DisplayName("Sửa giao dịch TRANSFER -> Cập nhật số dư cả ví nguồn và ví đích")
    void updateTransaction_transfer_shouldRecalculateBothWallets() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet source = Wallet.builder()
                .walletId(10L).userId(userId).walletName("Nguồn").balance(new BigDecimal("700000.00")).isActive(true).build();
        Wallet dest = Wallet.builder()
                .walletId(20L).userId(userId).walletName("Đích").balance(new BigDecimal("500000.00")).isActive(true).build();
        Transaction existing = Transaction.builder()
                .transactionId(72L).walletId(10L).destinationWalletId(20L).transactionType("TRANSFER")
                .amount(new BigDecimal("300000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 9, 0)).build();
        TransactionUpdateRequest request = TransactionUpdateRequest.builder()
                .amount(new BigDecimal("400000.00"))
                .note("Sửa chuyển tiền")
                .build();

        when(transactionRepository.findById(72L)).thenReturn(Optional.of(existing));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(source));
        when(walletRepository.findById(20L)).thenReturn(Optional.of(dest));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> inv.getArgument(0));

        // 2. Act (When)
        TransactionResponse response = transactionService.updateTransaction(userId, 72L, request);

        // 3. Assert (Then)
        // source: 700 + 300 - 400 = 600; dest: 500 - 300 + 400 = 600
        assertThat(source.getBalance()).isEqualByComparingTo("600000.00");
        assertThat(dest.getBalance()).isEqualByComparingTo("600000.00");
        assertThat(response.getDestinationWalletName()).isEqualTo("Đích");
    }

    @Test
    @DisplayName("Sửa giao dịch EXPENSE làm âm số dư ví -> Ném IllegalArgumentException")
    void updateTransaction_whenNewExpenseExceedsBalance_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(userId).walletName("Ví Chính").balance(new BigDecimal("100000.00")).isActive(true).build();
        Transaction existing = Transaction.builder()
                .transactionId(73L).walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("50000.00")).build();
        TransactionUpdateRequest request = TransactionUpdateRequest.builder()
                .amount(new BigDecimal("200000.00"))
                .build();

        when(transactionRepository.findById(73L)).thenReturn(Optional.of(existing));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.updateTransaction(userId, 73L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Số dư ví không đủ");
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Sửa giao dịch của người dùng khác -> Ném UnauthorizedException")
    void updateTransaction_whenNotOwner_shouldThrowUnauthorizedException() {
        // 1. Arrange (Given)
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(2L).walletName("Ví Khác").balance(new BigDecimal("100000.00")).isActive(true).build();
        Transaction existing = Transaction.builder()
                .transactionId(74L).walletId(10L).transactionType("EXPENSE").amount(new BigDecimal("50000.00")).build();
        TransactionUpdateRequest request = TransactionUpdateRequest.builder()
                .amount(new BigDecimal("60000.00"))
                .build();

        when(transactionRepository.findById(74L)).thenReturn(Optional.of(existing));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.updateTransaction(1L, 74L, request))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    @DisplayName("Sửa giao dịch không tồn tại -> Ném ResourceNotFoundException")
    void updateTransaction_whenNotFound_shouldThrowResourceNotFoundException() {
        // 1. Arrange (Given)
        when(transactionRepository.findById(999L)).thenReturn(Optional.empty());
        TransactionUpdateRequest request = TransactionUpdateRequest.builder()
                .amount(new BigDecimal("10000.00"))
                .build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.updateTransaction(1L, 999L, request))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("Xem lịch sử giao dịch -> Map đúng tên ví nguồn, ví đích và tên danh mục")
    @SuppressWarnings("unchecked")
    void getTransactionHistory_withUserWallets_shouldReturnMappedPageResponse() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet1 = Wallet.builder().walletId(10L).userId(userId).walletName("Ví Tiền Mặt").isActive(true).build();
        Wallet wallet2 = Wallet.builder().walletId(20L).userId(userId).walletName("Ví Ngân Hàng").isActive(false).build();
        Category category = Category.builder().categoryId(3L).categoryName("Ăn uống").categoryType("EXPENSE").build();

        Transaction tx1 = Transaction.builder()
                .transactionId(100L).walletId(10L).categoryId(3L).transactionType("EXPENSE")
                .amount(new BigDecimal("50000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 12, 0)).note("Cơm trưa").build();
        Transaction tx2 = Transaction.builder()
                .transactionId(101L).walletId(10L).destinationWalletId(20L).transactionType("TRANSFER")
                .amount(new BigDecimal("200000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 11, 0)).note("Chuyển ví").build();

        when(walletRepository.findByUserId(userId)).thenReturn(List.of(wallet1, wallet2));
        when(transactionRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(tx1, tx2)));
        when(categoryRepository.findAllById(any())).thenReturn(List.of(category));

        TransactionFilterRequest filter = TransactionFilterRequest.builder().page(0).size(10).build();

        // 2. Act (When)
        TransactionPageResponse response = transactionService.getTransactionHistory(userId, filter);

        // 3. Assert (Then)
        assertThat(response.getTotalElements()).isEqualTo(2);
        assertThat(response.getItems()).hasSize(2);
        assertThat(response.getItems().get(0).getWalletName()).isEqualTo("Ví Tiền Mặt");
        assertThat(response.getItems().get(0).getCategoryName()).isEqualTo("Ăn uống");
        assertThat(response.getItems().get(1).getDestinationWalletName()).isEqualTo("Ví Ngân Hàng");
    }

    @Test
    @DisplayName("Lọc lịch sử giao dịch khi fromDate sau toDate -> Ném IllegalArgumentException")
    void getTransactionHistory_whenFromDateAfterToDate_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        TransactionFilterRequest filter = TransactionFilterRequest.builder()
                .fromDate(LocalDateTime.of(2026, 12, 10, 0, 0))
                .toDate(LocalDateTime.of(2026, 12, 1, 0, 0))
                .build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.getTransactionHistory(1L, filter))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Thời gian bắt đầu");
    }

    @Test
    @DisplayName("Lọc lịch sử giao dịch theo ví của user khác -> Ném UnauthorizedException")
    void getTransactionHistory_whenFilterWalletBelongsToAnotherUser_shouldThrowUnauthorizedException() {
        // 1. Arrange (Given)
        Wallet myWallet = Wallet.builder().walletId(10L).userId(1L).walletName("Ví Tôi").build();
        Wallet otherWallet = Wallet.builder().walletId(99L).userId(2L).walletName("Ví Khác").build();
        when(walletRepository.findByUserId(1L)).thenReturn(List.of(myWallet));
        when(walletRepository.findById(99L)).thenReturn(Optional.of(otherWallet));

        TransactionFilterRequest filter = TransactionFilterRequest.builder().walletId(99L).build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.getTransactionHistory(1L, filter))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    @DisplayName("Lọc lịch sử với transactionType không hợp lệ -> Ném IllegalArgumentException")
    void getTransactionHistory_withInvalidTransactionType_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        TransactionFilterRequest filter = TransactionFilterRequest.builder().transactionType("UNKNOWN").build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.getTransactionHistory(1L, filter))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Loại giao dịch không hợp lệ");
    }

    @Test
    @DisplayName("Chuyển tiền khi ghi chú rỗng và không truyền ngày -> Tự gán ghi chú mặc định và ngày hiện tại")
    void transferBetweenWallets_whenNoteBlankAndDateNull_shouldUseDefaults() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet source = Wallet.builder().walletId(10L).userId(userId).walletName("Nguồn").balance(new BigDecimal("500000.00")).isActive(true).build();
        Wallet dest = Wallet.builder().walletId(20L).userId(userId).walletName("Đích").balance(BigDecimal.ZERO).isActive(true).build();
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L).destinationWalletId(20L).amount(new BigDecimal("100000.00")).note("   ").build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(source));
        when(walletRepository.findById(20L)).thenReturn(Optional.of(dest));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> inv.getArgument(0));

        // 2. Act (When)
        WalletTransferResponse response = transactionService.transferBetweenWallets(userId, request);

        // 3. Assert (Then)
        assertThat(response.getTransaction().getNote()).isEqualTo("Chuyển tiền giữa các ví");
        assertThat(response.getTransaction().getTransactionDate()).isNotNull();
    }

    @Test
    @DisplayName("Chuyển tiền khi ví nguồn thuộc user khác -> Ném UnauthorizedException")
    void transferBetweenWallets_whenSourceWalletNotOwned_shouldThrowUnauthorizedException() {
        // 1. Arrange (Given)
        Wallet source = Wallet.builder().walletId(10L).userId(99L).walletName("Nguồn").balance(new BigDecimal("500000.00")).isActive(true).build();
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L).destinationWalletId(20L).amount(new BigDecimal("100000.00")).build();
        when(walletRepository.findById(10L)).thenReturn(Optional.of(source));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    @DisplayName("Chuyển tiền khi ví đích đã ngừng hoạt động -> Ném IllegalArgumentException")
    void transferBetweenWallets_whenDestinationWalletInactive_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Wallet source = Wallet.builder().walletId(10L).userId(1L).walletName("Nguồn").balance(new BigDecimal("500000.00")).isActive(true).build();
        Wallet dest = Wallet.builder().walletId(20L).userId(1L).walletName("Đích").balance(BigDecimal.ZERO).isActive(false).build();
        WalletTransferRequest request = WalletTransferRequest.builder()
                .sourceWalletId(10L).destinationWalletId(20L).amount(new BigDecimal("100000.00")).build();
        when(walletRepository.findById(10L)).thenReturn(Optional.of(source));
        when(walletRepository.findById(20L)).thenReturn(Optional.of(dest));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.transferBetweenWallets(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Ví đích đã ngừng hoạt động");
    }

    @Test
    @DisplayName("Nạp tiền khi chưa có danh mục mặc định 'Nạp tiền' -> Tự khởi tạo danh mục dùng chung mới")
    void depositToWallet_whenDefaultCategoryMissing_shouldCreateDefaultCategory() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder().walletId(10L).userId(userId).walletName("Ví Chính").balance(BigDecimal.ZERO).isActive(true).build();
        Category createdDefault = Category.builder().categoryId(88L).userId(null).categoryName("Nạp tiền").categoryType("INCOME").isActive(true).build();
        WalletDepositRequest request = WalletDepositRequest.builder().walletId(10L).amount(new BigDecimal("150000.00")).build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findFirstByUserIdIsNullAndCategoryNameIgnoreCaseAndCategoryTypeAndIsActiveTrue("Nạp tiền", "INCOME"))
                .thenReturn(Optional.empty());
        when(categoryRepository.save(any(Category.class))).thenReturn(createdDefault);
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> inv.getArgument(0));

        // 2. Act (When)
        TransactionResponse response = transactionService.depositToWallet(userId, request);

        // 3. Assert (Then)
        assertThat(response.getCategoryId()).isEqualTo(88L);
        assertThat(response.getCategoryName()).isEqualTo("Nạp tiền");
        assertThat(response.getNote()).isEqualTo("Nạp tiền vào ví");
        verify(categoryRepository, times(1)).save(any(Category.class));
    }

    @Test
    @DisplayName("Nạp tiền với categoryId INCOME cá nhân hợp lệ -> Lưu đúng categoryId và tăng số dư")
    void depositToWallet_withValidCustomIncomeCategory_shouldSucceed() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder().walletId(10L).userId(userId).walletName("Ví Chính").balance(new BigDecimal("100000.00")).isActive(true).build();
        Category salaryCategory = Category.builder().categoryId(12L).userId(userId).categoryName("Lương").categoryType("INCOME").isActive(true).build();
        WalletDepositRequest request = WalletDepositRequest.builder()
                .walletId(10L).amount(new BigDecimal("900000.00")).categoryId(12L).note("Nhận lương").build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(12L)).thenReturn(Optional.of(salaryCategory));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> inv.getArgument(0));

        // 2. Act (When)
        TransactionResponse response = transactionService.depositToWallet(userId, request);

        // 3. Assert (Then)
        assertThat(wallet.getBalance()).isEqualByComparingTo("1000000.00");
        assertThat(response.getCategoryId()).isEqualTo(12L);
        assertThat(response.getCategoryName()).isEqualTo("Lương");
    }

    @Test
    @DisplayName("Sửa giao dịch khi ví gắn với giao dịch đã ngừng hoạt động -> Ném IllegalArgumentException")
    void updateTransaction_whenWalletInactive_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Wallet inactiveWallet = Wallet.builder().walletId(10L).userId(1L).walletName("Ví Cũ").balance(new BigDecimal("100000.00")).isActive(false).build();
        Transaction existing = Transaction.builder().transactionId(75L).walletId(10L).transactionType("EXPENSE").amount(new BigDecimal("20000.00")).build();
        TransactionUpdateRequest request = TransactionUpdateRequest.builder().amount(new BigDecimal("30000.00")).build();

        when(transactionRepository.findById(75L)).thenReturn(Optional.of(existing));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(inactiveWallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.updateTransaction(1L, 75L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("ngừng hoạt động");
    }

    @Test
    @DisplayName("Sửa giao dịch EXPENSE nhưng chọn danh mục INCOME -> Ném IllegalArgumentException")
    void updateTransaction_whenCategoryTypeMismatch_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder().walletId(10L).userId(userId).walletName("Ví Chính").balance(new BigDecimal("500000.00")).isActive(true).build();
        Transaction existing = Transaction.builder().transactionId(76L).walletId(10L).categoryId(2L).transactionType("EXPENSE").amount(new BigDecimal("50000.00")).build();
        Category incomeCategory = Category.builder().categoryId(9L).userId(userId).categoryName("Lương").categoryType("INCOME").isActive(true).build();
        TransactionUpdateRequest request = TransactionUpdateRequest.builder().amount(new BigDecimal("60000.00")).categoryId(9L).build();

        when(transactionRepository.findById(76L)).thenReturn(Optional.of(existing));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(9L)).thenReturn(Optional.of(incomeCategory));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.updateTransaction(userId, 76L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Loại danh mục không phù hợp");
    }

    @Test
    @DisplayName("Xem chi tiết giao dịch hợp lệ -> Trả về đầy đủ thông tin ví nguồn, ví đích và danh mục")
    void getTransactionById_whenValidOwner_shouldReturnTransactionResponse() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet source = Wallet.builder().walletId(10L).userId(userId).walletName("Ví Nguồn").build();
        Wallet dest = Wallet.builder().walletId(20L).userId(userId).walletName("Ví Đích").build();
        Transaction tx = Transaction.builder()
                .transactionId(80L).walletId(10L).destinationWalletId(20L).transactionType("TRANSFER")
                .amount(new BigDecimal("100000.00")).note("Chi tiết").build();

        when(transactionRepository.findById(80L)).thenReturn(Optional.of(tx));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(source));
        when(walletRepository.findById(20L)).thenReturn(Optional.of(dest));

        // 2. Act (When)
        TransactionResponse response = transactionService.getTransactionById(userId, 80L);

        // 3. Assert (Then)
        assertThat(response.getTransactionId()).isEqualTo(80L);
        assertThat(response.getWalletName()).isEqualTo("Ví Nguồn");
        assertThat(response.getDestinationWalletName()).isEqualTo("Ví Đích");
    }

    @Test
    @DisplayName("Xem chi tiết giao dịch của user khác -> Ném UnauthorizedException")
    void getTransactionById_whenNotOwner_shouldThrowUnauthorizedException() {
        // 1. Arrange (Given)
        Wallet otherWallet = Wallet.builder().walletId(10L).userId(2L).walletName("Ví Khác").build();
        Transaction tx = Transaction.builder().transactionId(81L).walletId(10L).transactionType("EXPENSE").amount(new BigDecimal("50000.00")).build();

        when(transactionRepository.findById(81L)).thenReturn(Optional.of(tx));
        when(walletRepository.findById(10L)).thenReturn(Optional.of(otherWallet));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> transactionService.getTransactionById(1L, 81L))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    @DisplayName("[CNTT46-85] Tạo giao dịch EXPENSE hợp lệ -> Trừ số dư ví và lưu giao dịch")
    void createTransaction_withValidExpense_shouldDeductBalanceAndSave() {
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L)
                .userId(userId)
                .walletName("Ví Tiền Mặt")
                .balance(new BigDecimal("500000.00"))
                .isActive(true)
                .build();
        Category category = Category.builder()
                .categoryId(3L)
                .userId(userId)
                .categoryName("Ăn sáng")
                .categoryType("EXPENSE")
                .isActive(true)
                .build();
        LocalDateTime txTime = LocalDateTime.of(2026, 12, 18, 7, 30);
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(3L)
                .transactionType("expense")
                .amount(new BigDecimal("45000.00"))
                .transactionDate(txTime)
                .note("  Phở bò  ")
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(3L)).thenReturn(Optional.of(category));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> {
            Transaction tx = inv.getArgument(0);
            tx.setTransactionId(201L);
            return tx;
        });

        TransactionResponse response = transactionService.createTransaction(userId, request);

        assertThat(wallet.getBalance()).isEqualByComparingTo("455000.00");
        assertThat(response.getTransactionId()).isEqualTo(201L);
        assertThat(response.getTransactionType()).isEqualTo("EXPENSE");
        assertThat(response.getCategoryName()).isEqualTo("Ăn sáng");
        assertThat(response.getNote()).isEqualTo("Phở bò");
    }

    @Test
    @DisplayName("[CNTT46-85] Tạo giao dịch INCOME hợp lệ -> Cộng số dư ví và lưu giao dịch")
    void createTransaction_withValidIncome_shouldIncreaseBalanceAndSave() {
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L)
                .userId(userId)
                .walletName("Ví Ngân Hàng")
                .balance(new BigDecimal("1000000.00"))
                .isActive(true)
                .build();
        Category category = Category.builder()
                .categoryId(5L)
                .userId(null)
                .categoryName("Lương")
                .categoryType("INCOME")
                .isActive(true)
                .build();
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(5L)
                .transactionType("INCOME")
                .amount(new BigDecimal("2500000.00"))
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(5L)).thenReturn(Optional.of(category));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> {
            Transaction tx = inv.getArgument(0);
            tx.setTransactionId(202L);
            return tx;
        });

        TransactionResponse response = transactionService.createTransaction(userId, request);

        assertThat(wallet.getBalance()).isEqualByComparingTo("3500000.00");
        assertThat(response.getTransactionId()).isEqualTo(202L);
        assertThat(response.getTransactionType()).isEqualTo("INCOME");
        assertThat(response.getCategoryName()).isEqualTo("Lương");
    }

    @Test
    @DisplayName("[CNTT46-85] Chi tiêu vượt quá số dư ví -> Ném IllegalArgumentException và không lưu")
    void createTransaction_whenExpenseExceedsBalance_shouldThrowIllegalArgumentException() {
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L)
                .userId(userId)
                .walletName("Ví Tiền Mặt")
                .balance(new BigDecimal("30000.00"))
                .isActive(true)
                .build();
        Category category = Category.builder()
                .categoryId(3L)
                .userId(userId)
                .categoryName("Ăn sáng")
                .categoryType("EXPENSE")
                .isActive(true)
                .build();
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(3L)
                .transactionType("EXPENSE")
                .amount(new BigDecimal("50000.00"))
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(3L)).thenReturn(Optional.of(category));

        assertThatThrownBy(() -> transactionService.createTransaction(userId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Số dư ví không đủ");
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("[CNTT46-85] Danh mục không khớp loại giao dịch -> Ném IllegalArgumentException")
    void createTransaction_whenCategoryTypeMismatch_shouldThrowIllegalArgumentException() {
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L)
                .userId(userId)
                .walletName("Ví Tiền Mặt")
                .balance(new BigDecimal("500000.00"))
                .isActive(true)
                .build();
        Category incomeCategory = Category.builder()
                .categoryId(5L)
                .userId(userId)
                .categoryName("Lương")
                .categoryType("INCOME")
                .isActive(true)
                .build();
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(5L)
                .transactionType("EXPENSE")
                .amount(new BigDecimal("50000.00"))
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(5L)).thenReturn(Optional.of(incomeCategory));

        assertThatThrownBy(() -> transactionService.createTransaction(userId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Loại danh mục không phù hợp");
    }

    @Test
    @DisplayName("[CNTT46-85] Truyền transactionType không hợp lệ (TRANSFER) -> Ném IllegalArgumentException")
    void createTransaction_withInvalidType_shouldThrowIllegalArgumentException() {
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(3L)
                .transactionType("TRANSFER")
                .amount(new BigDecimal("50000.00"))
                .build();

        assertThatThrownBy(() -> transactionService.createTransaction(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("INCOME hoặc EXPENSE");
    }

    @Test
    @DisplayName("[CNTT46-85] Tạo giao dịch trên ví đã ngừng hoạt động -> Ném IllegalArgumentException")
    void createTransaction_withInactiveWallet_shouldThrowIllegalArgumentException() {
        Long userId = 1L;
        Wallet inactiveWallet = Wallet.builder()
                .walletId(10L)
                .userId(userId)
                .walletName("Ví Cũ")
                .balance(new BigDecimal("500000.00"))
                .isActive(false)
                .build();
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(3L)
                .transactionType("EXPENSE")
                .amount(new BigDecimal("50000.00"))
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(inactiveWallet));

        assertThatThrownBy(() -> transactionService.createTransaction(userId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("ngừng hoạt động");
    }

    @Test
    @DisplayName("[CNTT46-85] Giao dịch INCOME làm số dư vượt MAX_BALANCE -> Ném IllegalArgumentException")
    void createTransaction_whenIncomeExceedsMaxBalance_shouldThrowIllegalArgumentException() {
        Long userId = 1L;
        Wallet wallet = Wallet.builder()
                .walletId(10L)
                .userId(userId)
                .walletName("Ví Lớn")
                .balance(TransactionService.MAX_BALANCE)
                .isActive(true)
                .build();
        Category incomeCategory = Category.builder()
                .categoryId(5L)
                .userId(userId)
                .categoryName("Thưởng")
                .categoryType("INCOME")
                .isActive(true)
                .build();
        TransactionCreateRequest request = TransactionCreateRequest.builder()
                .walletId(10L)
                .categoryId(5L)
                .transactionType("INCOME")
                .amount(new BigDecimal("1000.00"))
                .build();

        when(walletRepository.findById(10L)).thenReturn(Optional.of(wallet));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(5L)).thenReturn(Optional.of(incomeCategory));

        assertThatThrownBy(() -> transactionService.createTransaction(userId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không được vượt quá");
        verify(transactionRepository, never()).save(any());
    }
}
