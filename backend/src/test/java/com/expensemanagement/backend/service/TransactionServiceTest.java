package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.WalletTransferRequest;
import com.expensemanagement.backend.DTO.response.WalletTransferResponse;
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

import java.math.BigDecimal;
import java.time.LocalDateTime;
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
}
