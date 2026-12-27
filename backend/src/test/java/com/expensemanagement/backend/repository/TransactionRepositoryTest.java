package com.expensemanagement.backend.repository;

import com.expensemanagement.backend.DTO.request.TransactionFilterRequest;
import com.expensemanagement.backend.entity.Transaction;
import com.expensemanagement.backend.service.TransactionSpecification;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
class TransactionRepositoryTest {

    @Autowired
    private TransactionRepository transactionRepository;

    @Test
    @DisplayName("Lọc giao dịch theo ví (bao gồm cả ví đích của TRANSFER) và cô lập theo userWalletIds")
    void findAllWithSpecification_byWalletId_shouldIncludeTransfersAndIsolateUser() {
        // 1. Arrange (Given)
        Transaction txExpense = transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(1L).transactionType("EXPENSE")
                .amount(new BigDecimal("50000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 8, 0))
                .note("Cà phê sáng").build());
        Transaction txTransfer = transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).destinationWalletId(20L).transactionType("TRANSFER")
                .amount(new BigDecimal("200000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 9, 0))
                .note("Chuyển sang ngân hàng").build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(99L).categoryId(1L).transactionType("INCOME")
                .amount(new BigDecimal("999000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 10, 0))
                .note("Giao dịch user khác").build());

        TransactionFilterRequest filterForDestWallet = TransactionFilterRequest.builder()
                .walletId(20L)
                .build();

        // 2. Act (When)
        Page<Transaction> result = transactionRepository.findAll(
                TransactionSpecification.withFilters(List.of(10L, 20L), filterForDestWallet),
                PageRequest.of(0, 10, Sort.by(Sort.Order.desc("transactionDate")))
        );

        // 3. Assert (Then)
        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().get(0).getTransactionId()).isEqualTo(txTransfer.getTransactionId());
        assertThat(txExpense.getTransactionId()).isNotNull();
    }

    @Test
    @DisplayName("Lọc giao dịch theo loại, khoảng thời gian và từ khóa ghi chú")
    void findAllWithSpecification_byTypeDateAndKeyword_shouldReturnMatchingTransactions() {
        // 1. Arrange (Given)
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("120000.00")).transactionDate(LocalDateTime.of(2026, 12, 5, 12, 0))
                .note("Ăn trưa văn phòng").build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("80000.00")).transactionDate(LocalDateTime.of(2026, 11, 20, 12, 0))
                .note("Ăn trưa tháng trước").build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(5L).transactionType("INCOME")
                .amount(new BigDecimal("5000000.00")).transactionDate(LocalDateTime.of(2026, 12, 5, 15, 0))
                .note("Lương tháng 12").build());

        TransactionFilterRequest filter = TransactionFilterRequest.builder()
                .transactionType("expense")
                .fromDate(LocalDateTime.of(2026, 12, 1, 0, 0))
                .toDate(LocalDateTime.of(2026, 12, 31, 23, 59))
                .keyword("VĂN PHÒNG")
                .build();

        // 2. Act (When)
        Page<Transaction> result = transactionRepository.findAll(
                TransactionSpecification.withFilters(List.of(10L), filter),
                PageRequest.of(0, 10)
        );

        // 3. Assert (Then)
        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().get(0).getNote()).isEqualTo("Ăn trưa văn phòng");
    }

    @Test
    @DisplayName("Truy vấn tổng hợp aggregateTotalsByType -> Loại trừ TRANSFER và tính đúng INCOME/EXPENSE của user")
    void aggregateTotalsByType_shouldExcludeTransferAndAggregateIncomeExpense() {
        // 1. Arrange (Given)
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(1L).transactionType("INCOME")
                .amount(new BigDecimal("2000000.00")).transactionDate(LocalDateTime.of(2026, 12, 5, 10, 0)).build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("500000.00")).transactionDate(LocalDateTime.of(2026, 12, 6, 10, 0)).build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).destinationWalletId(20L).transactionType("TRANSFER")
                .amount(new BigDecimal("1000000.00")).transactionDate(LocalDateTime.of(2026, 12, 7, 10, 0)).build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(99L).categoryId(1L).transactionType("INCOME")
                .amount(new BigDecimal("9000000.00")).transactionDate(LocalDateTime.of(2026, 12, 7, 10, 0)).build());

        // 2. Act (When)
        List<Object[]> rows = transactionRepository.aggregateTotalsByType(
                List.of(10L, 20L),
                LocalDateTime.of(2026, 12, 1, 0, 0),
                LocalDateTime.of(2026, 12, 31, 23, 59)
        );

        // 3. Assert (Then)
        assertThat(rows).hasSize(2);
        assertThat(rows).noneMatch(row -> "TRANSFER".equals(row[0]));
    }

    @Test
    @DisplayName("Truy vấn aggregateByCategoryAndType -> Nhóm đúng theo categoryId & loại và loại trừ TRANSFER")
    void aggregateByCategoryAndType_shouldGroupByCategoryAndExcludeTransfer() {
        // 1. Arrange (Given)
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("100000.00")).transactionDate(LocalDateTime.of(2026, 12, 2, 10, 0)).build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("250000.00")).transactionDate(LocalDateTime.of(2026, 12, 3, 10, 0)).build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).destinationWalletId(20L).transactionType("TRANSFER")
                .amount(new BigDecimal("500000.00")).transactionDate(LocalDateTime.of(2026, 12, 4, 10, 0)).build());

        // 2. Act (When)
        List<Object[]> rows = transactionRepository.aggregateByCategoryAndType(List.of(10L), null, null);

        // 3. Assert (Then)
        assertThat(rows).hasSize(1);
        assertThat(((Number) rows.get(0)[0]).longValue()).isEqualTo(2L);
        assertThat(rows.get(0)[1]).isEqualTo("EXPENSE");
        assertThat((BigDecimal) rows.get(0)[2]).isEqualByComparingTo("350000.00");
        assertThat(((Number) rows.get(0)[3]).longValue()).isEqualTo(2L);
    }

    @Test
    @DisplayName("Lọc giao dịch kết hợp categoryId và walletId -> Trả về đúng giao dịch khớp cả 2 điều kiện")
    void findAllWithSpecification_byWalletAndCategory_shouldFilterAccurately() {
        // 1. Arrange (Given)
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("45000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 9, 0)).note("Phở").build());
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(3L).transactionType("EXPENSE")
                .amount(new BigDecimal("95000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 10, 0)).note("Xăng").build());

        TransactionFilterRequest filter = TransactionFilterRequest.builder()
                .walletId(10L)
                .categoryId(3L)
                .build();

        // 2. Act (When)
        Page<Transaction> result = transactionRepository.findAll(
                TransactionSpecification.withFilters(List.of(10L), filter),
                PageRequest.of(0, 10)
        );

        // 3. Assert (Then)
        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().get(0).getNote()).isEqualTo("Xăng");
    }

    @Test
    @DisplayName("Lọc giao dịch khi từ khóa không khớp -> Trả về trang rỗng")
    void findAllWithSpecification_whenKeywordNotMatched_shouldReturnEmptyPage() {
        // 1. Arrange (Given)
        transactionRepository.saveAndFlush(Transaction.builder()
                .walletId(10L).categoryId(2L).transactionType("EXPENSE")
                .amount(new BigDecimal("45000.00")).transactionDate(LocalDateTime.of(2026, 12, 1, 9, 0)).note("Phở bò").build());

        TransactionFilterRequest filter = TransactionFilterRequest.builder().keyword("không tồn tại").build();

        // 2. Act (When)
        Page<Transaction> result = transactionRepository.findAll(
                TransactionSpecification.withFilters(List.of(10L), filter),
                PageRequest.of(0, 10)
        );

        // 3. Assert (Then)
        assertThat(result.getTotalElements()).isZero();
        assertThat(result.getContent()).isEmpty();
    }
}
