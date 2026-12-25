package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.BudgetCreateRequest;
import com.expensemanagement.backend.DTO.request.BudgetUpdateRequest;
import com.expensemanagement.backend.DTO.response.BudgetResponse;
import com.expensemanagement.backend.DTO.response.BudgetUsageResponse;
import com.expensemanagement.backend.entity.Budget;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.exception.DuplicateResourceException;
import com.expensemanagement.backend.exception.ForbiddenException;
import com.expensemanagement.backend.repository.BudgetRepository;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.WalletRepository;
import com.expensemanagement.backend.entity.Wallet;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BudgetServiceTest {

    @Mock
    private BudgetRepository budgetRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private TransactionRepository transactionRepository;

    @Mock
    private WalletRepository walletRepository;

    @InjectMocks
    private BudgetService budgetService;

    @BeforeEach
    void setUp() {
        lenient().when(budgetRepository.save(any(Budget.class))).thenAnswer(invocation -> {
            Budget budget = invocation.getArgument(0);
            if (budget.getBudgetId() == null) {
                budget.setBudgetId(21L);
            }
            return budget;
        });
    }

    @Test
    void createBudget_createsBudgetForOwnedExpenseCategory() {
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryType("EXPENSE").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));
        when(budgetRepository.existsOverlappingBudget(
                7L, 11L, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31)
        )).thenReturn(false);

        BudgetResponse result = budgetService.createBudget(7L, validRequest());

        ArgumentCaptor<Budget> captor = ArgumentCaptor.forClass(Budget.class);
        verify(budgetRepository).save(captor.capture());
        assertThat(captor.getValue().getUserId()).isEqualTo(7L);
        assertThat(captor.getValue().getCategoryId()).isEqualTo(11L);
        assertThat(captor.getValue().getBudgetAmount()).isEqualByComparingTo("3000000");
        assertThat(result.getBudgetId()).isEqualTo(21L);
    }

    @Test
    void createBudget_acceptsSharedExpenseCategory() {
        Category category = Category.builder()
                .categoryId(11L).categoryType("EXPENSE").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));

        BudgetResponse result = budgetService.createBudget(7L, validRequest());

        assertThat(result.getUserId()).isEqualTo(7L);
        verify(budgetRepository).save(any(Budget.class));
    }

    @Test
    void createBudget_rejectsAnotherUsersCategory() {
        Category category = Category.builder()
                .categoryId(11L).userId(8L).categoryType("EXPENSE").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));

        assertThatThrownBy(() -> budgetService.createBudget(7L, validRequest()))
                .isInstanceOf(ForbiddenException.class);
        verify(budgetRepository, never()).save(any(Budget.class));
    }

    @Test
    void createBudget_rejectsIncomeCategory() {
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryType("INCOME").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));

        assertThatThrownBy(() -> budgetService.createBudget(7L, validRequest()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("chi tiêu");
    }

    @Test
    void createBudget_rejectsInvalidPeriod() {
        BudgetCreateRequest invalidPeriod = validRequest();
        invalidPeriod.setStartDate(LocalDate.of(2026, 2, 1));
        invalidPeriod.setEndDate(LocalDate.of(2026, 1, 1));

        assertThatThrownBy(() -> budgetService.createBudget(7L, invalidPeriod))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Ngày kết thúc");
    }

    @Test
    void createBudget_rejectsOverlappingPeriod() {
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryType("EXPENSE").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));
        when(budgetRepository.existsOverlappingBudget(
                7L, 11L, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31)
        )).thenReturn(true);

        assertThatThrownBy(() -> budgetService.createBudget(7L, validRequest()))
                .isInstanceOf(DuplicateResourceException.class);
        verify(budgetRepository, never()).save(any(Budget.class));
    }

    @Test
    void updateBudget_updatesOwnedBudgetAndExcludesItFromOverlapCheck() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .budgetAmount(new BigDecimal("2000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .build();
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryType("EXPENSE").isActive(true).build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));
        when(budgetRepository.existsOverlappingBudgetExcludingId(
                7L, 11L, 21L, LocalDate.of(2026, 2, 1), LocalDate.of(2026, 2, 28)
        )).thenReturn(false);

        BudgetResponse result = budgetService.updateBudget(7L, 21L, BudgetUpdateRequest.builder()
                .categoryId(11L)
                .budgetAmount(new BigDecimal("3500000"))
                .startDate(LocalDate.of(2026, 2, 1))
                .endDate(LocalDate.of(2026, 2, 28))
                .build());

        assertThat(budget.getBudgetAmount()).isEqualByComparingTo("3500000");
        assertThat(budget.getStartDate()).isEqualTo(LocalDate.of(2026, 2, 1));
        assertThat(result.getBudgetId()).isEqualTo(21L);
        verify(budgetRepository).save(budget);
    }

    @Test
    void updateBudget_rejectsBudgetOwnedByAnotherUser() {
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> budgetService.updateBudget(7L, 21L, BudgetUpdateRequest.builder()
                .categoryId(11L)
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .build()))
                .isInstanceOf(com.expensemanagement.backend.exception.ResourceNotFoundException.class);
        verify(categoryRepository, never()).findByCategoryIdAndIsActiveTrue(anyLong());
        verify(budgetRepository, never()).save(any(Budget.class));
    }

    @Test
    void updateBudget_rejectsAnotherUsersCategory() {
        Budget budget = Budget.builder().budgetId(21L).userId(7L).categoryId(11L).build();
        Category category = Category.builder()
                .categoryId(12L).userId(8L).categoryType("EXPENSE").isActive(true).build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(12L)).thenReturn(Optional.of(category));

        assertThatThrownBy(() -> budgetService.updateBudget(7L, 21L, BudgetUpdateRequest.builder()
                .categoryId(12L)
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .build()))
                .isInstanceOf(ForbiddenException.class);
        verify(budgetRepository, never()).save(any(Budget.class));
    }

    @Test
    void updateBudget_rejectsOverlappingPeriodWithExistingBudget() {
        Budget budget = Budget.builder().budgetId(21L).userId(7L).categoryId(11L).build();
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryType("EXPENSE").isActive(true).build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));
        when(budgetRepository.existsOverlappingBudgetExcludingId(
                7L, 11L, 21L, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31)
        )).thenReturn(true);

        assertThatThrownBy(() -> budgetService.updateBudget(7L, 21L, BudgetUpdateRequest.builder()
                .categoryId(11L)
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .build()))
                .isInstanceOf(DuplicateResourceException.class);
        verify(budgetRepository, never()).save(any(Budget.class));
    }

    @Test
    void getBudgetUsage_calculatesActualRemainingAndPercentage() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .isActive(true)
                .build();
        Wallet wallet = Wallet.builder().walletId(5L).userId(7L).build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(walletRepository.findByUserId(7L)).thenReturn(List.of(wallet));
        when(transactionRepository.sumExpensesForBudget(
                List.of(5L),
                11L,
                LocalDate.of(2026, 1, 1).atStartOfDay(),
                LocalDate.of(2026, 1, 31).atTime(LocalTime.MAX)
        )).thenReturn(new BigDecimal("250000"));

        BudgetUsageResponse result = budgetService.getBudgetUsage(7L, 21L);

        assertThat(result.getActualExpense()).isEqualByComparingTo("250000");
        assertThat(result.getRemainingAmount()).isEqualByComparingTo("750000");
        assertThat(result.getUsagePercentage()).isEqualByComparingTo("25.00");
    }

    @Test
    void getBudgetUsage_returnsZeroWhenUserHasNoWallet() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .isActive(true)
                .build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(walletRepository.findByUserId(7L)).thenReturn(List.of());

        BudgetUsageResponse result = budgetService.getBudgetUsage(7L, 21L);

        assertThat(result.getActualExpense()).isEqualByComparingTo("0");
        assertThat(result.getRemainingAmount()).isEqualByComparingTo("1000000");
        assertThat(result.getUsagePercentage()).isEqualByComparingTo("0");
        verify(transactionRepository, never()).sumExpensesForBudget(
                anyList(), anyLong(), any(), any()
        );
    }

    @Test
    void getBudgetUsage_returnsNearLimitWarningAtConfiguredThreshold() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .isActive(true)
                .build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(walletRepository.findByUserId(7L)).thenReturn(List.of(
                Wallet.builder().walletId(5L).userId(7L).build()
        ));
        when(transactionRepository.sumExpensesForBudget(
                List.of(5L),
                11L,
                LocalDate.of(2026, 1, 1).atStartOfDay(),
                LocalDate.of(2026, 1, 31).atTime(LocalTime.MAX)
        )).thenReturn(new BigDecimal("850000"));

        BudgetUsageResponse result = budgetService.getBudgetUsage(7L, 21L);

        assertThat(result.getWarningStatus()).isEqualTo("NEAR_LIMIT");
        assertThat(result.getWarningThreshold()).isEqualByComparingTo("80");
    }

    @Test
    void getBudgetUsage_returnsNearLimitWarningAtExactlyOneHundredPercent() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .isActive(true)
                .build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(walletRepository.findByUserId(7L)).thenReturn(List.of(
                Wallet.builder().walletId(5L).userId(7L).build()
        ));
        when(transactionRepository.sumExpensesForBudget(
                List.of(5L),
                11L,
                LocalDate.of(2026, 1, 1).atStartOfDay(),
                LocalDate.of(2026, 1, 31).atTime(LocalTime.MAX)
        )).thenReturn(new BigDecimal("1000000"));

        BudgetUsageResponse result = budgetService.getBudgetUsage(7L, 21L);

        assertThat(result.getWarningStatus()).isEqualTo("NEAR_LIMIT");
        assertThat(result.getWarningThreshold()).isEqualByComparingTo("80");
        assertThat(result.getRemainingAmount()).isEqualByComparingTo("0");
    }

    @Test
    void getBudgetUsage_returnsExceededWarningAboveLimit() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .isActive(true)
                .build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(walletRepository.findByUserId(7L)).thenReturn(List.of(
                Wallet.builder().walletId(5L).userId(7L).build()
        ));
        when(transactionRepository.sumExpensesForBudget(
                List.of(5L),
                11L,
                LocalDate.of(2026, 1, 1).atStartOfDay(),
                LocalDate.of(2026, 1, 31).atTime(LocalTime.MAX)
        )).thenReturn(new BigDecimal("1100000"));

        BudgetUsageResponse result = budgetService.getBudgetUsage(7L, 21L);

        assertThat(result.getWarningStatus()).isEqualTo("EXCEEDED");
        assertThat(result.getWarningThreshold()).isEqualByComparingTo("100");
        assertThat(result.getRemainingAmount()).isEqualByComparingTo("-100000");
    }

    @Test
    void getBudgetUsage_marksSmallOverageAsExceededEvenWhenDisplayedPercentageRoundsToOneHundred() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .budgetAmount(new BigDecimal("10000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .isActive(true)
                .build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(walletRepository.findByUserId(7L)).thenReturn(List.of(
                Wallet.builder().walletId(5L).userId(7L).build()
        ));
        when(transactionRepository.sumExpensesForBudget(
                List.of(5L), 11L,
                LocalDate.of(2026, 1, 1).atStartOfDay(),
                LocalDate.of(2026, 1, 31).atTime(LocalTime.MAX)
        )).thenReturn(new BigDecimal("10000400"));

        BudgetUsageResponse result = budgetService.getBudgetUsage(7L, 21L);

        assertThat(result.getUsagePercentage()).isEqualByComparingTo("100.00");
        assertThat(result.getRemainingAmount()).isEqualByComparingTo("-400");
        assertThat(result.getWarningStatus()).isEqualTo("EXCEEDED");
    }

    @Test
    void getBudgetAlerts_returnsEachWarningOnlyOncePerBudget() {
        Budget nearBudget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .isActive(true)
                .build();
        Budget normalBudget = Budget.builder()
                .budgetId(22L).userId(7L).categoryId(12L)
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 2, 1))
                .endDate(LocalDate.of(2026, 2, 28))
                .isActive(true)
                .build();
        when(budgetRepository.findByUserIdOrderByStartDateDesc(7L))
                .thenReturn(List.of(nearBudget, normalBudget));
        when(walletRepository.findByUserId(7L)).thenReturn(List.of(
                Wallet.builder().walletId(5L).userId(7L).build()
        ));
        when(transactionRepository.sumExpensesForBudget(
                List.of(5L), 11L,
                LocalDate.of(2026, 1, 1).atStartOfDay(),
                LocalDate.of(2026, 1, 31).atTime(LocalTime.MAX)
        )).thenReturn(new BigDecimal("850000"));
        when(transactionRepository.sumExpensesForBudget(
                List.of(5L), 12L,
                LocalDate.of(2026, 2, 1).atStartOfDay(),
                LocalDate.of(2026, 2, 28).atTime(LocalTime.MAX)
        )).thenReturn(new BigDecimal("100000"));

        List<BudgetUsageResponse> result = budgetService.getBudgetAlerts(7L);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getBudgetId()).isEqualTo(21L);
        assertThat(result.get(0).getWarningStatus()).isEqualTo("NEAR_LIMIT");
    }

    @Test
    void updateBudgetStatus_stopsOwnedBudgetWithoutDeletingIt() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L).isActive(true).build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));

        BudgetResponse result = budgetService.updateBudgetStatus(7L, 21L, false);

        assertThat(budget.getIsActive()).isFalse();
        assertThat(result.getIsActive()).isFalse();
        verify(budgetRepository).save(budget);
    }

    @Test
    void updateBudgetStatus_rejectsReactivationWhenAnotherActiveBudgetOverlaps() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L)
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .isActive(false)
                .build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));
        when(budgetRepository.existsOverlappingBudgetExcludingId(
                7L, 11L, 21L, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31)
        )).thenReturn(true);

        assertThatThrownBy(() -> budgetService.updateBudgetStatus(7L, 21L, true))
                .isInstanceOf(DuplicateResourceException.class)
                .hasMessageContaining("Không thể kích hoạt ngân sách");
        assertThat(budget.getIsActive()).isFalse();
        verify(budgetRepository, never()).save(any(Budget.class));
    }

    @Test
    void updateBudgetStatus_rejectsBudgetOwnedByAnotherUser() {
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> budgetService.updateBudgetStatus(7L, 21L, false))
                .isInstanceOf(com.expensemanagement.backend.exception.ResourceNotFoundException.class);
        verify(budgetRepository, never()).save(any(Budget.class));
    }

    @Test
    void deleteBudget_deletesOwnedBudgetWithoutRemovingTransactions() {
        Budget budget = Budget.builder()
                .budgetId(21L).userId(7L).categoryId(11L).isActive(true).build();
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.of(budget));

        budgetService.deleteBudget(7L, 21L);

        verify(budgetRepository).delete(budget);
    }

    @Test
    void deleteBudget_rejectsBudgetOwnedByAnotherUser() {
        when(budgetRepository.findByBudgetIdAndUserId(21L, 7L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> budgetService.deleteBudget(7L, 21L))
                .isInstanceOf(com.expensemanagement.backend.exception.ResourceNotFoundException.class);
        verify(budgetRepository, never()).delete(any(Budget.class));
    }
    private BudgetCreateRequest validRequest() {
        return BudgetCreateRequest.builder()
                .categoryId(11L)
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .build();
    }
}
