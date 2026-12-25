package com.expensemanagement.backend.integration;

import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.entity.Transaction;
import com.expensemanagement.backend.entity.User;
import com.expensemanagement.backend.entity.Wallet;
import com.expensemanagement.backend.repository.BudgetRepository;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.UserRepository;
import com.expensemanagement.backend.repository.WalletRepository;
import com.expensemanagement.backend.util.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * [CNTT46-83] Kiểm thử tích hợp API & CSDL cho Thống kê tổng quan tài chính,
 * Chi tiêu theo danh mục/kỳ và So sánh thu chi kỳ hiện tại - kỳ trước (CNTT46-71, CNTT46-72, CNTT46-73).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StatisticsAndComparisonIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WalletRepository walletRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private BudgetRepository budgetRepository;

    private User userA;
    private User userNoWallet;
    private String tokenA;
    private String tokenNoWallet;
    private Wallet walletCash;
    private Wallet walletBank;
    private Wallet walletInactive;
    private Category salaryCat;
    private Category foodCat;
    private Category rentCat;
    private Category travelCat;

    @BeforeEach
    void setUp() {
        budgetRepository.deleteAll();
        transactionRepository.deleteAll();
        categoryRepository.deleteAll();
        walletRepository.deleteAll();
        userRepository.deleteAll();

        userA = userRepository.save(User.builder()
                .username("stats_user_a").fullName("Người dùng Thống kê")
                .email("stats_a@example.com").passwordHash("$2a$10$dummy").role("USER").build());
        userNoWallet = userRepository.save(User.builder()
                .username("stats_empty").fullName("Người dùng rỗng")
                .email("stats_empty@example.com").passwordHash("$2a$10$dummy").role("USER").build());

        tokenA = jwtTokenProvider.generateToken(userA.getUserId());
        tokenNoWallet = jwtTokenProvider.generateToken(userNoWallet.getUserId());

        walletCash = walletRepository.save(Wallet.builder()
                .userId(userA.getUserId()).walletName("Tiền mặt").walletType("CASH")
                .balance(new BigDecimal("3000000.00")).isActive(true).build());
        walletBank = walletRepository.save(Wallet.builder()
                .userId(userA.getUserId()).walletName("Ngân hàng").walletType("BANK")
                .balance(new BigDecimal("7000000.00")).isActive(true).build());
        walletInactive = walletRepository.save(Wallet.builder()
                .userId(userA.getUserId()).walletName("Ví cũ").walletType("CASH")
                .balance(new BigDecimal("2500000.00")).isActive(false).build());

        salaryCat = categoryRepository.save(Category.builder()
                .userId(null).categoryName("Lương").categoryType("INCOME").isActive(true).build());
        foodCat = categoryRepository.save(Category.builder()
                .userId(null).categoryName("Ăn uống").categoryType("EXPENSE").isActive(true).build());
        rentCat = categoryRepository.save(Category.builder()
                .userId(userA.getUserId()).categoryName("Nhà ở").categoryType("EXPENSE").isActive(true).build());
        travelCat = categoryRepository.save(Category.builder()
                .userId(userA.getUserId()).categoryName("Di chuyển").categoryType("EXPENSE").isActive(true).build());
    }

    private void saveTx(Long walletId, Long destWalletId, Long catId, String type, String amount, LocalDateTime date) {
        transactionRepository.save(Transaction.builder()
                .walletId(walletId)
                .destinationWalletId(destWalletId)
                .categoryId(catId)
                .transactionType(type)
                .amount(new BigDecimal(amount))
                .transactionDate(date)
                .note("Stats tx")
                .build());
    }

    // ==================== CNTT46-71: /api/v1/transactions/summary ====================

    @Test
    @DisplayName("TC_ST_01: Tổng quan toàn bộ ví -> Tính đúng tổng thu, tổng chi, số dư ròng, tổng số dư ví active và loại trừ TRANSFER")
    void tcSt01_summary_allWallets_shouldCalculateTotalsAndExcludeTransfer() throws Exception {
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "10000000",
                LocalDateTime.of(2026, 12, 5, 9, 0));
        saveTx(walletBank.getWalletId(), null, rentCat.getCategoryId(), "EXPENSE", "4000000",
                LocalDateTime.of(2026, 12, 6, 10, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "1000000",
                LocalDateTime.of(2026, 12, 7, 12, 0));
        saveTx(walletBank.getWalletId(), walletCash.getWalletId(), null, "TRANSFER", "2000000",
                LocalDateTime.of(2026, 12, 8, 15, 0));

        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalIncome").value(10000000.00))
                .andExpect(jsonPath("$.data.totalExpense").value(5000000.00))
                .andExpect(jsonPath("$.data.netBalance").value(5000000.00))
                .andExpect(jsonPath("$.data.totalWalletBalance").value(10000000.00))
                .andExpect(jsonPath("$.data.transactionCount").value(3))
                .andExpect(jsonPath("$.data.categoryBreakdown", hasSize(3)));
    }

    @Test
    @DisplayName("TC_ST_02: Tổng quan lọc theo walletId cụ thể -> Chỉ cộng giao dịch và số dư của ví đó")
    void tcSt02_summary_filteredByWalletId_shouldAggregateSingleWallet() throws Exception {
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "500000",
                LocalDateTime.of(2026, 12, 5, 9, 0));
        saveTx(walletBank.getWalletId(), null, rentCat.getCategoryId(), "EXPENSE", "4000000",
                LocalDateTime.of(2026, 12, 6, 10, 0));

        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("walletId", walletCash.getWalletId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalExpense").value(500000.00))
                .andExpect(jsonPath("$.data.totalWalletBalance").value(3000000.00))
                .andExpect(jsonPath("$.data.transactionCount").value(1));
    }

    @Test
    @DisplayName("TC_ST_03: Tổng quan lọc đúng biên fromDate và toDate -> Bao gồm giao dịch tại biên, loại ngoài biên")
    void tcSt03_summary_dateRangeBoundaries_shouldIncludeExactBounds() throws Exception {
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "100000",
                LocalDateTime.of(2026, 11, 30, 23, 59, 59));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "250000",
                LocalDateTime.of(2026, 12, 1, 0, 0, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "350000",
                LocalDateTime.of(2026, 12, 15, 23, 59, 59));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "900000",
                LocalDateTime.of(2026, 12, 16, 0, 0, 0));

        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("fromDate", "2026-12-01T00:00:00")
                        .param("toDate", "2026-12-15T23:59:59"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalExpense").value(600000.00))
                .andExpect(jsonPath("$.data.transactionCount").value(2));
    }

    @Test
    @DisplayName("TC_ST_04: Tổng quan khi kỳ không có giao dịch -> Trả về 0 và categoryBreakdown rỗng, vẫn giữ totalWalletBalance")
    void tcSt04_summary_emptyPeriod_shouldReturnZeros() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("fromDate", "2025-01-01T00:00:00")
                        .param("toDate", "2025-01-31T23:59:59"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalIncome").value(0))
                .andExpect(jsonPath("$.data.totalExpense").value(0))
                .andExpect(jsonPath("$.data.netBalance").value(0))
                .andExpect(jsonPath("$.data.totalWalletBalance").value(10000000.00))
                .andExpect(jsonPath("$.data.transactionCount").value(0))
                .andExpect(jsonPath("$.data.categoryBreakdown", hasSize(0)));
    }

    @Test
    @DisplayName("TC_ST_05: Tổng quan khi người dùng chưa có ví -> Trả về tất cả số liệu = 0 an toàn")
    void tcSt05_summary_userWithNoWallets_shouldReturnZeros() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenNoWallet))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalIncome").value(0))
                .andExpect(jsonPath("$.data.totalExpense").value(0))
                .andExpect(jsonPath("$.data.totalWalletBalance").value(0))
                .andExpect(jsonPath("$.data.transactionCount").value(0));
    }

    @Test
    @DisplayName("TC_ST_06: Tổng quan khi fromDate sau toDate -> 400 Bad Request")
    void tcSt06_summary_fromDateAfterToDate_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("fromDate", "2026-12-20T00:00:00")
                        .param("toDate", "2026-12-01T00:00:00"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("Thời gian bắt đầu")));
    }

    @Test
    @DisplayName("TC_ST_07: Tổng quan lọc ví không tồn tại -> 404 Not Found")
    void tcSt07_summary_nonExistentWallet_shouldReturn404() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("walletId", "999999"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("TC_ST_08: Ví đã tạm ngừng vẫn được tính lịch sử chi tiêu nhưng KHÔNG cộng vào totalWalletBalance")
    void tcSt08_summary_inactiveWalletHistoryIncludedBalanceExcluded() throws Exception {
        saveTx(walletInactive.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "300000",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("walletId", walletInactive.getWalletId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalExpense").value(300000.00))
                .andExpect(jsonPath("$.data.totalWalletBalance").value(0));
    }

    // ==================== CNTT46-72: /api/v1/transactions/category-stats ====================

    @Test
    @DisplayName("TC_ST_09: Thống kê chi theo danh mục kỳ MONTH -> Sắp xếp giảm dần, tính đúng % và loại INCOME/TRANSFER")
    void tcSt09_categoryStats_monthPeriod_shouldSortDescAndCalculatePercentages() throws Exception {
        saveTx(walletCash.getWalletId(), null, rentCat.getCategoryId(), "EXPENSE", "3000000",
                LocalDateTime.of(2026, 12, 2, 10, 0));
        saveTx(walletBank.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "1000000",
                LocalDateTime.of(2026, 12, 5, 12, 0));
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "15000000",
                LocalDateTime.of(2026, 12, 1, 9, 0));
        saveTx(walletBank.getWalletId(), walletCash.getWalletId(), null, "TRANSFER", "2000000",
                LocalDateTime.of(2026, 12, 3, 9, 0));
        // Tháng khác -> loại trừ
        saveTx(walletCash.getWalletId(), null, travelCat.getCategoryId(), "EXPENSE", "900000",
                LocalDateTime.of(2026, 11, 20, 9, 0));

        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].categoryName").value("Nhà ở"))
                .andExpect(jsonPath("$.data[0].totalAmount").value(3000000.00))
                .andExpect(jsonPath("$.data[0].percentage").value(75.00))
                .andExpect(jsonPath("$.data[1].categoryName").value("Ăn uống"))
                .andExpect(jsonPath("$.data[1].totalAmount").value(1000000.00))
                .andExpect(jsonPath("$.data[1].percentage").value(25.00));
    }

    @Test
    @DisplayName("TC_ST_10: Thống kê chi theo danh mục kỳ QUARTER (Q4: tháng 10-12) -> Cộng đủ 3 tháng trong quý")
    void tcSt10_categoryStats_quarterPeriod_shouldAggregateThreeMonths() throws Exception {
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "500000",
                LocalDateTime.of(2026, 10, 1, 0, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "700000",
                LocalDateTime.of(2026, 12, 31, 23, 59, 59));
        // Q3 -> loại trừ
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "999999",
                LocalDateTime.of(2026, 9, 30, 23, 59, 59));

        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "QUARTER")
                        .param("year", "2026")
                        .param("quarter", "4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].totalAmount").value(1200000.00))
                .andExpect(jsonPath("$.data[0].transactionCount").value(2))
                .andExpect(jsonPath("$.data[0].percentage").value(100.00));
    }

    @Test
    @DisplayName("TC_ST_11: Thống kê chi theo danh mục kỳ YEAR -> Cộng đủ 12 tháng trong năm và loại năm khác")
    void tcSt11_categoryStats_yearPeriod_shouldAggregateFullYear() throws Exception {
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "1000000",
                LocalDateTime.of(2026, 1, 1, 0, 0));
        saveTx(walletCash.getWalletId(), null, travelCat.getCategoryId(), "EXPENSE", "1000000",
                LocalDateTime.of(2026, 12, 31, 23, 59));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "5000000",
                LocalDateTime.of(2025, 12, 31, 23, 59));

        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "YEAR")
                        .param("year", "2026"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].percentage").value(50.00))
                .andExpect(jsonPath("$.data[1].percentage").value(50.00));
    }

    @Test
    @DisplayName("TC_ST_12: Thống kê danh mục lọc theo walletId cụ thể -> Chỉ tính chi tiêu của ví được chọn")
    void tcSt12_categoryStats_filteredByWalletId() throws Exception {
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "200000",
                LocalDateTime.of(2026, 12, 10, 12, 0));
        saveTx(walletBank.getWalletId(), null, rentCat.getCategoryId(), "EXPENSE", "4000000",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("walletId", walletCash.getWalletId().toString())
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].categoryName").value("Ăn uống"))
                .andExpect(jsonPath("$.data[0].percentage").value(100.00));
    }

    @Test
    @DisplayName("TC_ST_13: Thống kê danh mục kỳ rỗng (tháng 2 năm nhuận 2024 hoặc năm không có dữ liệu) -> Trả mảng rỗng []")
    void tcSt13_categoryStats_emptyPeriod_shouldReturnEmptyArray() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2024")
                        .param("month", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    @DisplayName("TC_ST_14: Thống kê danh mục với tham số period/month/quarter/year không hợp lệ -> 400 Bad Request")
    void tcSt14_categoryStats_invalidPeriodParams_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "WEEK"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "13"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "QUARTER")
                        .param("year", "2026")
                        .param("quarter", "5"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "YEAR")
                        .param("year", "0"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("TC_ST_15: [BUG-04] Người dùng chưa có ví nhưng truyền tham số period=INVALID / month=13 vào category-stats -> Phải trả 400 Bad Request")
    void tcSt15_categoryStats_invalidPeriodForUserWithoutWallets_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/category-stats")
                        .header("Authorization", "Bearer " + tokenNoWallet)
                        .param("period", "INVALID_PERIOD")
                        .param("month", "13"))
                .andExpect(status().isBadRequest());
    }

    // ==================== CNTT46-73: /api/v1/transactions/comparison ====================

    @Test
    @DisplayName("TC_ST_16: So sánh thu chi theo MONTH (tháng 12 vs tháng 11) -> Tính đúng chênh lệch và % tăng giảm")
    void tcSt16_comparison_monthPeriod_shouldComputeDifferencesAndPercentages() throws Exception {
        // Tháng 11: Thu 10M, Chi 4M -> Net +6M
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "10000000",
                LocalDateTime.of(2026, 11, 5, 9, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "4000000",
                LocalDateTime.of(2026, 11, 15, 12, 0));

        // Tháng 12: Thu 12M (+20%), Chi 5M (+25%) -> Net +7M (+16.67%)
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "12000000",
                LocalDateTime.of(2026, 12, 5, 9, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "5000000",
                LocalDateTime.of(2026, 12, 15, 12, 0));

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentIncome").value(12000000.00))
                .andExpect(jsonPath("$.data.previousIncome").value(10000000.00))
                .andExpect(jsonPath("$.data.incomeDifference").value(2000000.00))
                .andExpect(jsonPath("$.data.incomeChangePercentage").value(20.00))
                .andExpect(jsonPath("$.data.currentExpense").value(5000000.00))
                .andExpect(jsonPath("$.data.previousExpense").value(4000000.00))
                .andExpect(jsonPath("$.data.expenseDifference").value(1000000.00))
                .andExpect(jsonPath("$.data.expenseChangePercentage").value(25.00))
                .andExpect(jsonPath("$.data.currentNet").value(7000000.00))
                .andExpect(jsonPath("$.data.previousNet").value(6000000.00))
                .andExpect(jsonPath("$.data.netDifference").value(1000000.00))
                .andExpect(jsonPath("$.data.netChangePercentage").value(16.67));
    }

    @Test
    @DisplayName("TC_ST_17: So sánh MONTH chuyển giao năm (Tháng 1/2026 vs Tháng 12/2025)")
    void tcSt17_comparison_januaryCrossYearBoundary() throws Exception {
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "2000000",
                LocalDateTime.of(2025, 12, 20, 12, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "1500000",
                LocalDateTime.of(2026, 1, 10, 12, 0));

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.previousExpense").value(2000000.00))
                .andExpect(jsonPath("$.data.currentExpense").value(1500000.00))
                .andExpect(jsonPath("$.data.expenseDifference").value(-500000.00))
                .andExpect(jsonPath("$.data.expenseChangePercentage").value(-25.00));
    }

    @Test
    @DisplayName("TC_ST_18: So sánh QUARTER chuyển giao năm (Q1/2026 vs Q4/2025)")
    void tcSt18_comparison_q1CrossYearBoundary() throws Exception {
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "20000000",
                LocalDateTime.of(2025, 10, 15, 9, 0));
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "30000000",
                LocalDateTime.of(2026, 3, 15, 9, 0));

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "QUARTER")
                        .param("year", "2026")
                        .param("quarter", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.previousIncome").value(20000000.00))
                .andExpect(jsonPath("$.data.currentIncome").value(30000000.00))
                .andExpect(jsonPath("$.data.incomeChangePercentage").value(50.00));
    }

    @Test
    @DisplayName("TC_ST_19: So sánh YEAR (2026 vs 2025) lọc theo ví cụ thể")
    void tcSt19_comparison_yearPeriodWithWalletFilter() throws Exception {
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "4000000",
                LocalDateTime.of(2025, 6, 15, 12, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "6000000",
                LocalDateTime.of(2026, 6, 15, 12, 0));
        // Ví khác -> không ảnh hưởng
        saveTx(walletBank.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "9000000",
                LocalDateTime.of(2026, 6, 15, 12, 0));

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("walletId", walletCash.getWalletId().toString())
                        .param("period", "YEAR")
                        .param("year", "2026"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.previousExpense").value(4000000.00))
                .andExpect(jsonPath("$.data.currentExpense").value(6000000.00))
                .andExpect(jsonPath("$.data.expenseChangePercentage").value(50.00));
    }

    @Test
    @DisplayName("TC_ST_20: So sánh khi kỳ trước bằng 0 (không có dữ liệu) -> Không lỗi chia cho 0, % trả về 0.00")
    void tcSt20_comparison_previousPeriodZero_shouldAvoidDivisionByZero() throws Exception {
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "5000000",
                LocalDateTime.of(2026, 12, 5, 9, 0));

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentIncome").value(5000000.00))
                .andExpect(jsonPath("$.data.previousIncome").value(0.00))
                .andExpect(jsonPath("$.data.incomeChangePercentage").value(0.00));
    }

    @Test
    @DisplayName("TC_ST_21: So sánh khi cả kỳ hiện tại và kỳ trước đều rỗng -> Tất cả giá trị = 0.00")
    void tcSt21_comparison_bothPeriodsEmpty_shouldReturnAllZeros() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2024")
                        .param("month", "6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentIncome").value(0.00))
                .andExpect(jsonPath("$.data.currentExpense").value(0.00))
                .andExpect(jsonPath("$.data.previousIncome").value(0.00))
                .andExpect(jsonPath("$.data.previousExpense").value(0.00))
                .andExpect(jsonPath("$.data.netDifference").value(0.00))
                .andExpect(jsonPath("$.data.netChangePercentage").value(0.00));
    }

    @Test
    @DisplayName("TC_ST_22: [BUG-03] So sánh khi kỳ trước có số dư ròng âm (-1.000.000) và kỳ này cải thiện lên dương (+1.000.000) -> netChangePercentage phải dương (+200.00%)")
    void tcSt22_comparison_negativePreviousNetImprovingToPositive_shouldShowPositivePercentage() throws Exception {
        // Tháng 11: Thu 1M, Chi 2M -> previousNet = -1M
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "1000000",
                LocalDateTime.of(2026, 11, 5, 9, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "2000000",
                LocalDateTime.of(2026, 11, 10, 12, 0));

        // Tháng 12: Thu 2M, Chi 1M -> currentNet = +1M (netDifference = +2M)
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "2000000",
                LocalDateTime.of(2026, 12, 5, 9, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "1000000",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.previousNet").value(-1000000.00))
                .andExpect(jsonPath("$.data.currentNet").value(1000000.00))
                .andExpect(jsonPath("$.data.netDifference").value(2000000.00))
                .andExpect(jsonPath("$.data.netChangePercentage").value(200.00));
    }

    @Test
    @DisplayName("TC_ST_23: So sánh khi kỳ hiện tại giảm xuống 0 so với kỳ trước > 0 -> Chênh lệch âm và -100.00%")
    void tcSt23_comparison_currentZeroPreviousPositive_shouldBeMinus100Percent() throws Exception {
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "1500000",
                LocalDateTime.of(2026, 11, 10, 12, 0));

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentExpense").value(0.00))
                .andExpect(jsonPath("$.data.previousExpense").value(1500000.00))
                .andExpect(jsonPath("$.data.expenseDifference").value(-1500000.00))
                .andExpect(jsonPath("$.data.expenseChangePercentage").value(-100.00));
    }

    @Test
    @DisplayName("TC_ST_24: So sánh thu chi loại trừ hoàn toàn giao dịch TRANSFER nội bộ")
    void tcSt24_comparison_excludesTransferTransactions() throws Exception {
        saveTx(walletBank.getWalletId(), walletCash.getWalletId(), null, "TRANSFER", "5000000",
                LocalDateTime.of(2026, 12, 10, 10, 0));

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("year", "2026")
                        .param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentIncome").value(0.00))
                .andExpect(jsonPath("$.data.currentExpense").value(0.00));
    }

    @Test
    @DisplayName("TC_ST_25: So sánh với tham số period/month/quarter sai -> 400 Bad Request (kể cả khi user chưa có ví)")
    void tcSt25_comparison_invalidPeriodParams_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenNoWallet)
                        .param("period", "INVALID"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/transactions/comparison")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("period", "MONTH")
                        .param("month", "0"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("TC_ST_26: [BUG-05] Truyền query param fromDate sai định dạng tới /summary -> Phải trả 400 Bad Request, không trả 500 và không lộ lỗi nội bộ")
    void tcSt26_summary_invalidDateFormatQueryParam_shouldReturn400WithoutInternalLeak() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/summary")
                        .header("Authorization", "Bearer " + tokenA)
                        .param("fromDate", "not-a-valid-datetime"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(not(containsString("LocalDateTime"))));
    }
}
