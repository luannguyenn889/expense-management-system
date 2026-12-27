package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.response.CategorySummaryDTO;
import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;
import com.expensemanagement.backend.DTO.response.IncomeExpenseComparisonDTO;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.entity.Wallet;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.WalletRepository;
import com.expensemanagement.backend.service.impl.TransactionQueryServiceImpl;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TransactionQueryServiceTest {

    @Mock
    private TransactionRepository transactionRepository;

    @Mock
    private WalletRepository walletRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @InjectMocks
    private TransactionQueryServiceImpl transactionQueryService;

    @Test
    @DisplayName("Tổng hợp tài chính khi user chưa có ví -> Trả về 0 và danh sách breakdown rỗng")
    void getFinancialSummary_whenUserHasNoWallets_shouldReturnZeros() {
        // 1. Arrange (Given)
        when(walletRepository.findByUserId(1L)).thenReturn(List.of());

        // 2. Act (When)
        FinancialSummaryDTO result = transactionQueryService.getFinancialSummary(1L, null, null);

        // 3. Assert (Then)
        assertThat(result.getUserId()).isEqualTo(1L);
        assertThat(result.getTotalIncome()).isEqualByComparingTo("0");
        assertThat(result.getTotalExpense()).isEqualByComparingTo("0");
        assertThat(result.getNetBalance()).isEqualByComparingTo("0");
        assertThat(result.getTotalWalletBalance()).isEqualByComparingTo("0");
        assertThat(result.getTransactionCount()).isZero();
        assertThat(result.getCategoryBreakdown()).isEmpty();
        verifyNoInteractions(transactionRepository);
    }

    @Test
    @DisplayName("Tổng hợp tài chính có cả INCOME, EXPENSE và nhiều danh mục -> Tính đúng netBalance, totalWalletBalance và tỷ lệ %")
    void getFinancialSummary_withIncomeAndExpense_shouldCalculateTotalsAndBreakdown() {
        // 1. Arrange (Given)
        Long userId = 1L;
        LocalDateTime from = LocalDateTime.of(2026, 12, 1, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 12, 31, 23, 59);

        Wallet activeWallet = Wallet.builder().walletId(10L).userId(userId).balance(new BigDecimal("1500000.00")).isActive(true).build();
        Wallet inactiveWallet = Wallet.builder().walletId(11L).userId(userId).balance(new BigDecimal("500000.00")).isActive(false).build();

        when(walletRepository.findByUserId(userId)).thenReturn(List.of(activeWallet, inactiveWallet));

        List<Long> walletIds = List.of(10L, 11L);
        when(transactionRepository.aggregateTotalsByType(walletIds, from, to)).thenReturn(List.of(
                new Object[]{"INCOME", new BigDecimal("10000000.00"), 2L},
                new Object[]{"EXPENSE", new BigDecimal("4000000.00"), 3L}
        ));
        when(transactionRepository.aggregateByCategoryAndType(walletIds, from, to)).thenReturn(List.of(
                new Object[]{1L, "INCOME", new BigDecimal("10000000.00"), 2L},
                new Object[]{2L, "EXPENSE", new BigDecimal("3000000.00"), 2L},
                new Object[]{3L, "EXPENSE", new BigDecimal("1000000.00"), 1L}
        ));
        when(categoryRepository.findAllById(Set.of(1L, 2L, 3L))).thenReturn(List.of(
                Category.builder().categoryId(1L).categoryName("Lương").categoryType("INCOME").build(),
                Category.builder().categoryId(2L).categoryName("Ăn uống").categoryType("EXPENSE").build(),
                Category.builder().categoryId(3L).categoryName("Di chuyển").categoryType("EXPENSE").build()
        ));

        // 2. Act (When)
        FinancialSummaryDTO summary = transactionQueryService.getFinancialSummary(userId, from, to);

        // 3. Assert (Then)
        assertThat(summary.getTotalIncome()).isEqualByComparingTo("10000000.00");
        assertThat(summary.getTotalExpense()).isEqualByComparingTo("4000000.00");
        assertThat(summary.getNetBalance()).isEqualByComparingTo("6000000.00");
        assertThat(summary.getTotalWalletBalance()).isEqualByComparingTo("1500000.00");
        assertThat(summary.getTransactionCount()).isEqualTo(5L);
        assertThat(summary.getCategoryBreakdown()).hasSize(3);
        assertThat(summary.getCategoryBreakdown().get(0).getCategoryName()).isEqualTo("Lương");
        assertThat(summary.getCategoryBreakdown().get(0).getPercentage()).isEqualByComparingTo("100.00");
        assertThat(summary.getCategoryBreakdown().get(1).getCategoryName()).isEqualTo("Ăn uống");
        assertThat(summary.getCategoryBreakdown().get(1).getPercentage()).isEqualByComparingTo("75.00");
        assertThat(summary.getCategoryBreakdown().get(2).getPercentage()).isEqualByComparingTo("25.00");
    }

    @Test
    @DisplayName("getTopExpenseCategories với limit -> Chỉ lấy danh mục EXPENSE theo thứ tự giảm dần và đúng giới hạn")
    void getTopExpenseCategories_withLimit_shouldReturnOnlyTopExpenses() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder().walletId(10L).userId(userId).balance(new BigDecimal("1000000.00")).isActive(true).build();
        when(walletRepository.findByUserId(userId)).thenReturn(List.of(wallet));
        when(transactionRepository.aggregateTotalsByType(eq(List.of(10L)), any(), any())).thenReturn(List.of(
                new Object[]{"INCOME", new BigDecimal("5000000.00"), 1L},
                new Object[]{"EXPENSE", new BigDecimal("3000000.00"), 3L}
        ));
        when(transactionRepository.aggregateByCategoryAndType(eq(List.of(10L)), any(), any())).thenReturn(List.of(
                new Object[]{1L, "INCOME", new BigDecimal("5000000.00"), 1L},
                new Object[]{2L, "EXPENSE", new BigDecimal("2000000.00"), 2L},
                new Object[]{3L, "EXPENSE", new BigDecimal("1000000.00"), 1L}
        ));
        when(categoryRepository.findAllById(Set.of(1L, 2L, 3L))).thenReturn(List.of(
                Category.builder().categoryId(1L).categoryName("Lương").categoryType("INCOME").build(),
                Category.builder().categoryId(2L).categoryName("Nhà ở").categoryType("EXPENSE").build(),
                Category.builder().categoryId(3L).categoryName("Ăn uống").categoryType("EXPENSE").build()
        ));

        // 2. Act (When)
        List<CategorySummaryDTO> top1 = transactionQueryService.getTopExpenseCategories(userId, null, null, 1);

        // 3. Assert (Then)
        assertThat(top1).hasSize(1);
        assertThat(top1.get(0).getCategoryName()).isEqualTo("Nhà ở");
        assertThat(top1.get(0).getCategoryType()).isEqualTo("EXPENSE");
    }

    @Test
    @DisplayName("Truy vấn tổng hợp khi userId null -> Ném UnauthorizedException")
    void getFinancialSummary_whenUserIdNull_shouldThrowUnauthorizedException() {
        assertThatThrownBy(() -> transactionQueryService.getFinancialSummary(null, null, null))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    @DisplayName("Truy vấn tổng hợp khi fromDate sau toDate -> Ném IllegalArgumentException")
    void getFinancialSummary_whenFromDateAfterToDate_shouldThrowIllegalArgumentException() {
        LocalDateTime from = LocalDateTime.of(2026, 12, 10, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 12, 1, 0, 0);

        assertThatThrownBy(() -> transactionQueryService.getFinancialSummary(1L, from, to))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Thời gian bắt đầu");
    }

    @Test
    @DisplayName("getTopExpenseCategories với limit <= 0 -> Ném IllegalArgumentException")
    void getTopExpenseCategories_whenLimitNonPositive_shouldThrowIllegalArgumentException() {
        assertThatThrownBy(() -> transactionQueryService.getTopExpenseCategories(1L, null, null, 0))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("lớn hơn 0");
    }

    @Test
    @DisplayName("Tổng hợp tài chính khi chỉ có ví đã ngừng hoạt động -> Vẫn tính lịch sử giao dịch và totalWalletBalance = 0")
    void getFinancialSummary_whenOnlyInactiveWallets_shouldIncludeHistoryAndZeroActiveBalance() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet inactiveWallet = Wallet.builder().walletId(10L).userId(userId).balance(new BigDecimal("900000.00")).isActive(false).build();
        when(walletRepository.findByUserId(userId)).thenReturn(List.of(inactiveWallet));
        when(transactionRepository.aggregateTotalsByType(eq(List.of(10L)), any(), any())).thenReturn(List.<Object[]>of(
                new Object[]{"EXPENSE", new BigDecimal("250000.00"), 1L}
        ));
        when(transactionRepository.aggregateByCategoryAndType(eq(List.of(10L)), any(), any())).thenReturn(List.<Object[]>of(
                new Object[]{2L, "EXPENSE", new BigDecimal("250000.00"), 1L}
        ));
        when(categoryRepository.findAllById(Set.of(2L))).thenReturn(List.of(
                Category.builder().categoryId(2L).categoryName("Ăn uống").categoryType("EXPENSE").build()
        ));

        // 2. Act (When)
        FinancialSummaryDTO summary = transactionQueryService.getFinancialSummary(userId, null, null);

        // 3. Assert (Then)
        assertThat(summary.getTotalWalletBalance()).isEqualByComparingTo("0");
        assertThat(summary.getTotalExpense()).isEqualByComparingTo("250000.00");
        assertThat(summary.getNetBalance()).isEqualByComparingTo("-250000.00");
    }

    @Test
    @DisplayName("Tổng hợp tài chính khi danh mục null hoặc không tìm thấy -> Fallback tên an toàn")
    void getFinancialSummary_whenCategoryMissingOrNull_shouldUseFallbackCategoryNames() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder().walletId(10L).userId(userId).balance(new BigDecimal("100000.00")).isActive(true).build();
        when(walletRepository.findByUserId(userId)).thenReturn(List.of(wallet));
        when(transactionRepository.aggregateTotalsByType(eq(List.of(10L)), any(), any())).thenReturn(List.<Object[]>of(
                new Object[]{"EXPENSE", new BigDecimal("300000.00"), 2L}
        ));
        when(transactionRepository.aggregateByCategoryAndType(eq(List.of(10L)), any(), any())).thenReturn(List.<Object[]>of(
                new Object[]{null, "EXPENSE", new BigDecimal("200000.00"), 1L},
                new Object[]{99L, "EXPENSE", new BigDecimal("100000.00"), 1L}
        ));
        when(categoryRepository.findAllById(Set.of(99L))).thenReturn(List.of());

        // 2. Act (When)
        FinancialSummaryDTO summary = transactionQueryService.getFinancialSummary(userId, null, null);

        // 3. Assert (Then)
        assertThat(summary.getCategoryBreakdown()).hasSize(2);
        assertThat(summary.getCategoryBreakdown().get(0).getCategoryName()).isEqualTo("Không phân loại");
        assertThat(summary.getCategoryBreakdown().get(1).getCategoryName()).isEqualTo("Danh mục #99");
    }

    @Test
    @DisplayName("Tổng hợp tài chính khi chưa có giao dịch nào trên ví hiện có -> Trả về 0 an toàn không lỗi chia 0")
    void getFinancialSummary_whenWalletHasNoTransactions_shouldReturnZeroTotals() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder().walletId(10L).userId(userId).balance(new BigDecimal("500000.00")).isActive(true).build();
        when(walletRepository.findByUserId(userId)).thenReturn(List.of(wallet));
        when(transactionRepository.aggregateTotalsByType(eq(List.of(10L)), any(), any())).thenReturn(List.of());
        when(transactionRepository.aggregateByCategoryAndType(eq(List.of(10L)), any(), any())).thenReturn(List.of());

        // 2. Act (When)
        FinancialSummaryDTO summary = transactionQueryService.getFinancialSummary(userId, null, null);

        // 3. Assert (Then)
        assertThat(summary.getTotalWalletBalance()).isEqualByComparingTo("500000.00");
        assertThat(summary.getTotalIncome()).isEqualByComparingTo("0");
        assertThat(summary.getTotalExpense()).isEqualByComparingTo("0");
        assertThat(summary.getCategoryBreakdown()).isEmpty();
    }

    @Test
    @DisplayName("getTopExpenseCategories khi limit lớn hơn số danh mục chi -> Trả về toàn bộ danh mục chi hiện có")
    void getTopExpenseCategories_whenLimitExceedsCount_shouldReturnAllExpenses() {
        // 1. Arrange (Given)
        Long userId = 1L;
        Wallet wallet = Wallet.builder().walletId(10L).userId(userId).balance(new BigDecimal("500000.00")).isActive(true).build();
        when(walletRepository.findByUserId(userId)).thenReturn(List.of(wallet));
        when(transactionRepository.aggregateTotalsByType(eq(List.of(10L)), any(), any())).thenReturn(List.<Object[]>of(
                new Object[]{"EXPENSE", new BigDecimal("100000.00"), 1L}
        ));
        when(transactionRepository.aggregateByCategoryAndType(eq(List.of(10L)), any(), any())).thenReturn(List.<Object[]>of(
                new Object[]{2L, "EXPENSE", new BigDecimal("100000.00"), 1L}
        ));
        when(categoryRepository.findAllById(Set.of(2L))).thenReturn(List.of(
                Category.builder().categoryId(2L).categoryName("Ăn uống").categoryType("EXPENSE").build()
        ));

        // 2. Act (When)
        List<CategorySummaryDTO> result = transactionQueryService.getTopExpenseCategories(userId, null, null, 10);

        // 3. Assert (Then)
        assertThat(result).hasSize(1);
        assertThat(result.get(0).getCategoryName()).isEqualTo("Ăn uống");
    }

    @Test
    @DisplayName("CNTT46-71: Lọc tổng quan theo ví thuộc user -> Chỉ tổng hợp ví được chọn")
    void getFinancialSummary_whenWalletIdBelongsToUser_shouldAggregateSelectedWallet() {
        Long userId = 1L;
        LocalDateTime from = LocalDateTime.of(2026, 12, 1, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 12, 31, 23, 59);
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(userId).balance(new BigDecimal("500000"))
                .isActive(true).build();
        when(walletRepository.findByWalletIdAndUserId(10L, userId)).thenReturn(Optional.of(wallet));
        when(transactionRepository.aggregateTotalsByType(List.of(10L), from, to)).thenReturn(List.of(
                new Object[]{"INCOME", new BigDecimal("800000"), 1L},
                new Object[]{"EXPENSE", new BigDecimal("300000"), 2L}
        ));
        when(transactionRepository.aggregateByCategoryAndType(List.of(10L), from, to)).thenReturn(List.of());

        FinancialSummaryDTO result = transactionQueryService.getFinancialSummary(userId, 10L, from, to);

        assertThat(result.getTotalIncome()).isEqualByComparingTo("800000");
        assertThat(result.getTotalExpense()).isEqualByComparingTo("300000");
        assertThat(result.getNetBalance()).isEqualByComparingTo("500000");
        assertThat(result.getTotalWalletBalance()).isEqualByComparingTo("500000");
        assertThat(result.getTransactionCount()).isEqualTo(3L);
    }

    @Test
    @DisplayName("CNTT46-71: Ví không thuộc user -> Không cho phép truy cập")
    void getFinancialSummary_whenWalletDoesNotBelongToUser_shouldThrowNotFound() {
        when(walletRepository.findByWalletIdAndUserId(10L, 1L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> transactionQueryService.getFinancialSummary(1L, 10L, null, null))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("ví");
        verifyNoInteractions(transactionRepository);
    }

    @Test
    @DisplayName("CNTT46-71: Ví có filter nhưng không có giao dịch -> Trả về tổng bằng 0")
    void getFinancialSummary_whenSelectedWalletHasNoTransactions_shouldReturnZeros() {
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(1L).balance(new BigDecimal("200000"))
                .isActive(true).build();
        when(walletRepository.findByWalletIdAndUserId(10L, 1L)).thenReturn(Optional.of(wallet));
        when(transactionRepository.aggregateTotalsByType(List.of(10L), null, null)).thenReturn(List.of());
        when(transactionRepository.aggregateByCategoryAndType(List.of(10L), null, null)).thenReturn(List.of());

        FinancialSummaryDTO result = transactionQueryService.getFinancialSummary(1L, 10L, null, null);

        assertThat(result.getTotalIncome()).isEqualByComparingTo("0");
        assertThat(result.getTotalExpense()).isEqualByComparingTo("0");
        assertThat(result.getNetBalance()).isEqualByComparingTo("0");
        assertThat(result.getCategoryBreakdown()).isEmpty();
    }

    @Test
    @DisplayName("CNTT46-72: Thống kê chi theo tháng -> Tổng hợp và tính phần trăm danh mục")
    void getCategoryExpenseStats_whenMonthPeriod_shouldAggregateExpenses() {
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(1L).balance(new BigDecimal("500000"))
                .isActive(true).build();
        LocalDateTime from = LocalDateTime.of(2026, 12, 1, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 12, 31, 23, 59, 59, 999999999);
        when(walletRepository.findByUserId(1L)).thenReturn(List.of(wallet));
        when(transactionRepository.aggregateByCategoryAndType(List.of(10L), from, to)).thenReturn(List.of(
                new Object[]{2L, "EXPENSE", new BigDecimal("750000"), 3L},
                new Object[]{3L, "EXPENSE", new BigDecimal("250000"), 1L}
        ));
        when(categoryRepository.findAllById(Set.of(2L, 3L))).thenReturn(List.of(
                Category.builder().categoryId(2L).categoryName("Ăn uống").categoryType("EXPENSE").build(),
                Category.builder().categoryId(3L).categoryName("Di chuyển").categoryType("EXPENSE").build()
        ));

        List<CategorySummaryDTO> result = transactionQueryService.getCategoryExpenseStats(
                1L, null, "MONTH", 2026, 12, null
        );

        assertThat(result).hasSize(2);
        assertThat(result.get(0).getCategoryName()).isEqualTo("Ăn uống");
        assertThat(result.get(0).getPercentage()).isEqualByComparingTo("75.00");
        assertThat(result.get(1).getPercentage()).isEqualByComparingTo("25.00");
    }

    @Test
    @DisplayName("CNTT46-72: Kỳ rỗng hoặc không có ví -> Trả danh sách rỗng")
    void getCategoryExpenseStats_whenEmptyPeriod_shouldReturnEmptyList() {
        when(walletRepository.findByUserId(1L)).thenReturn(List.of());
        List<CategorySummaryDTO> result = transactionQueryService.getCategoryExpenseStats(
                1L, null, "QUARTER", 2026, null, 4
        );
        assertThat(result).isEmpty();
        verifyNoInteractions(transactionRepository);
    }

    @Test
    @DisplayName("CNTT46-72: User chưa có ví vẫn phải bị từ chối khi tham số kỳ không hợp lệ")
    void getCategoryExpenseStats_whenNoWalletAndInvalidMonth_shouldRejectParametersFirst() {
        assertThatThrownBy(() -> transactionQueryService.getCategoryExpenseStats(
                1L, null, "MONTH", 2026, 13, null
        ))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Tháng phải nằm trong khoảng");
        verifyNoInteractions(walletRepository, transactionRepository);
    }

    @Test
    @DisplayName("CNTT46-72: Ví không thuộc user -> Ném ResourceNotFoundException")
    void getCategoryExpenseStats_whenWalletNotOwned_shouldThrowNotFound() {
        when(walletRepository.findByWalletIdAndUserId(10L, 1L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> transactionQueryService.getCategoryExpenseStats(
                1L, 10L, "YEAR", 2026, null, null
        ))
                .isInstanceOf(ResourceNotFoundException.class);
        verifyNoInteractions(transactionRepository);
    }

    @Test
    @DisplayName("CNTT46-73: So sánh tháng hiện tại với kỳ trước -> Tính chênh lệch và phần trăm")
    void getIncomeExpenseComparison_whenPreviousPeriodHasData_shouldCalculateChanges() {
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(1L).balance(new BigDecimal("500000"))
                .isActive(true).build();
        LocalDateTime currentFrom = LocalDateTime.of(2026, 12, 1, 0, 0);
        LocalDateTime currentTo = LocalDateTime.of(2026, 12, 31, 23, 59, 59, 999999999);
        LocalDateTime previousFrom = LocalDateTime.of(2026, 11, 1, 0, 0);
        LocalDateTime previousTo = LocalDateTime.of(2026, 11, 30, 23, 59, 59, 999999999);

        when(walletRepository.findByUserId(1L)).thenReturn(List.of(wallet));
        when(transactionRepository.aggregateTotalsByType(List.of(10L), currentFrom, currentTo))
                .thenReturn(List.of(
                        new Object[]{"INCOME", new BigDecimal("1200000"), 2L},
                        new Object[]{"EXPENSE", new BigDecimal("700000"), 4L}
                ));
        when(transactionRepository.aggregateTotalsByType(List.of(10L), previousFrom, previousTo))
                .thenReturn(List.of(
                        new Object[]{"INCOME", new BigDecimal("1000000"), 2L},
                        new Object[]{"EXPENSE", new BigDecimal("500000"), 3L}
                ));

        IncomeExpenseComparisonDTO result = transactionQueryService.getIncomeExpenseComparison(
                1L, null, "MONTH", 2026, 12, null
        );

        assertThat(result.getCurrentNet()).isEqualByComparingTo("500000");
        assertThat(result.getPreviousNet()).isEqualByComparingTo("500000");
        assertThat(result.getIncomeDifference()).isEqualByComparingTo("200000");
        assertThat(result.getExpenseDifference()).isEqualByComparingTo("200000");
        assertThat(result.getIncomeChangePercentage()).isEqualByComparingTo("20.00");
        assertThat(result.getExpenseChangePercentage()).isEqualByComparingTo("40.00");
        assertThat(result.getNetChangePercentage()).isEqualByComparingTo("0.00");
    }

    @Test
    @DisplayName("CNTT46-73: Số dư ròng cải thiện từ âm sang dương phải có phần trăm tăng dương")
    void getIncomeExpenseComparison_whenPreviousNetIsNegative_shouldCalculatePositiveChange() {
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(1L).balance(new BigDecimal("500000"))
                .isActive(true).build();
        LocalDateTime currentFrom = LocalDateTime.of(2026, 12, 1, 0, 0);
        LocalDateTime currentTo = LocalDateTime.of(2026, 12, 31, 23, 59, 59, 999999999);
        LocalDateTime previousFrom = LocalDateTime.of(2026, 11, 1, 0, 0);
        LocalDateTime previousTo = LocalDateTime.of(2026, 11, 30, 23, 59, 59, 999999999);

        when(walletRepository.findByUserId(1L)).thenReturn(List.of(wallet));
        when(transactionRepository.aggregateTotalsByType(List.of(10L), currentFrom, currentTo))
                .thenReturn(List.of(
                        new Object[]{"INCOME", new BigDecimal("2000000"), 1L},
                        new Object[]{"EXPENSE", new BigDecimal("1000000"), 1L}
                ));
        when(transactionRepository.aggregateTotalsByType(List.of(10L), previousFrom, previousTo))
                .thenReturn(List.of(
                        new Object[]{"INCOME", new BigDecimal("1000000"), 1L},
                        new Object[]{"EXPENSE", new BigDecimal("2000000"), 1L}
                ));

        IncomeExpenseComparisonDTO result = transactionQueryService.getIncomeExpenseComparison(
                1L, null, "MONTH", 2026, 12, null
        );

        assertThat(result.getPreviousNet()).isEqualByComparingTo("-1000000");
        assertThat(result.getCurrentNet()).isEqualByComparingTo("1000000");
        assertThat(result.getNetDifference()).isEqualByComparingTo("2000000");
        assertThat(result.getNetChangePercentage()).isEqualByComparingTo("200.00");
    }

    @Test
    @DisplayName("CNTT46-73: Kỳ trước bằng 0 -> Không chia cho 0 và phần trăm trả về 0")
    void getIncomeExpenseComparison_whenPreviousPeriodIsZero_shouldAvoidDivisionByZero() {
        Wallet wallet = Wallet.builder()
                .walletId(10L).userId(1L).balance(new BigDecimal("500000"))
                .isActive(true).build();
        LocalDateTime currentFrom = LocalDateTime.of(2026, 12, 1, 0, 0);
        LocalDateTime currentTo = LocalDateTime.of(2026, 12, 31, 23, 59, 59, 999999999);
        LocalDateTime previousFrom = LocalDateTime.of(2026, 11, 1, 0, 0);
        LocalDateTime previousTo = LocalDateTime.of(2026, 11, 30, 23, 59, 59, 999999999);

        when(walletRepository.findByUserId(1L)).thenReturn(List.of(wallet));
        when(transactionRepository.aggregateTotalsByType(List.of(10L), currentFrom, currentTo))
                .thenReturn(List.<Object[]>of(new Object[]{"INCOME", new BigDecimal("300000"), 1L}));
        when(transactionRepository.aggregateTotalsByType(List.of(10L), previousFrom, previousTo))
                .thenReturn(List.<Object[]>of());

        IncomeExpenseComparisonDTO result = transactionQueryService.getIncomeExpenseComparison(
                1L, null, "MONTH", 2026, 12, null
        );

        assertThat(result.getCurrentIncome()).isEqualByComparingTo("300000");
        assertThat(result.getPreviousIncome()).isEqualByComparingTo("0");
        assertThat(result.getIncomeChangePercentage()).isEqualByComparingTo("0");
        assertThat(result.getExpenseChangePercentage()).isEqualByComparingTo("0");
    }

    @Test
    @DisplayName("CNTT46-73: Ví không thuộc user -> Không cho phép truy cập so sánh")
    void getIncomeExpenseComparison_whenWalletNotOwned_shouldThrowNotFound() {
        when(walletRepository.findByWalletIdAndUserId(10L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> transactionQueryService.getIncomeExpenseComparison(
                1L, 10L, "YEAR", 2026, null, null
        ))
                .isInstanceOf(ResourceNotFoundException.class);
        verifyNoInteractions(transactionRepository);
    }
}
