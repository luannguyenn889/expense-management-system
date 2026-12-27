package com.expensemanagement.backend.integration;

import com.expensemanagement.backend.DTO.request.TransactionCreateRequest;
import com.expensemanagement.backend.entity.Budget;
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
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * [CNTT46-83] Kiểm thử đối chiếu mức sử dụng ngân sách và cảnh báo ngưỡng với dữ liệu giao dịch thật trong CSDL (CNTT46-69, CNTT46-70, CNTT46-85).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BudgetUsageAndAlertIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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
    private Category foodCat;
    private Category transportCat;
    private Category salaryCat;

    @BeforeEach
    void setUp() {
        budgetRepository.deleteAll();
        transactionRepository.deleteAll();
        categoryRepository.deleteAll();
        walletRepository.deleteAll();
        userRepository.deleteAll();

        userA = userRepository.save(User.builder()
                .username("usage_user_a")
                .fullName("Nguyễn Văn A")
                .email("usage_a@example.com")
                .passwordHash("$2a$10$dummy")
                .role("USER")
                .build());
        userNoWallet = userRepository.save(User.builder()
                .username("usage_no_wallet")
                .fullName("Người dùng chưa có ví")
                .email("usage_nowallet@example.com")
                .passwordHash("$2a$10$dummy")
                .role("USER")
                .build());

        tokenA = jwtTokenProvider.generateToken(userA.getUserId());
        tokenNoWallet = jwtTokenProvider.generateToken(userNoWallet.getUserId());

        walletCash = walletRepository.save(Wallet.builder()
                .userId(userA.getUserId()).walletName("Ví Tiền Mặt").walletType("CASH")
                .balance(new BigDecimal("20000000.00")).isActive(true).build());
        walletBank = walletRepository.save(Wallet.builder()
                .userId(userA.getUserId()).walletName("Ví Ngân Hàng").walletType("BANK")
                .balance(new BigDecimal("20000000.00")).isActive(true).build());
        walletInactive = walletRepository.save(Wallet.builder()
                .userId(userA.getUserId()).walletName("Ví Đã Tạm Ngưng").walletType("CASH")
                .balance(new BigDecimal("5000000.00")).isActive(false).build());

        foodCat = categoryRepository.save(Category.builder()
                .userId(null).categoryName("Ăn uống").categoryType("EXPENSE").isActive(true).build());
        transportCat = categoryRepository.save(Category.builder()
                .userId(userA.getUserId()).categoryName("Di chuyển").categoryType("EXPENSE").isActive(true).build());
        salaryCat = categoryRepository.save(Category.builder()
                .userId(userA.getUserId()).categoryName("Lương").categoryType("INCOME").isActive(true).build());
    }

    private Budget createBudget(Long userId, Long catId, String amount, LocalDate start, LocalDate end, boolean active) {
        return budgetRepository.save(Budget.builder()
                .userId(userId)
                .categoryId(catId)
                .budgetAmount(new BigDecimal(amount))
                .startDate(start)
                .endDate(end)
                .isActive(active)
                .build());
    }

    private void saveTx(Long walletId, Long destWalletId, Long catId, String type, String amount, LocalDateTime date) {
        transactionRepository.save(Transaction.builder()
                .walletId(walletId)
                .destinationWalletId(destWalletId)
                .categoryId(catId)
                .transactionType(type)
                .amount(new BigDecimal(amount))
                .transactionDate(date)
                .note("Test tx")
                .build());
    }

    @Test
    @DisplayName("TC_BU_01: Ngân sách chưa có giao dịch -> actualExpense=0, remaining=budgetAmount, usage=0%, status=NORMAL")
    void tcBu01_budgetUsage_noTransactions_shouldBeZeroAndNormal() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "2000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actualExpense").value(0.00))
                .andExpect(jsonPath("$.data.remainingAmount").value(2000000.00))
                .andExpect(jsonPath("$.data.usagePercentage").value(0.00))
                .andExpect(jsonPath("$.data.warningStatus").value("NORMAL"));
    }

    @Test
    @DisplayName("TC_BU_02: Cộng dồn giao dịch EXPENSE trên nhiều ví của cùng user trong kỳ -> Tính đúng actual, remaining, %")
    void tcBu02_budgetUsage_aggregatesExpensesAcrossMultipleWallets() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "2000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "400000",
                LocalDateTime.of(2026, 12, 5, 10, 0));
        saveTx(walletBank.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "600000",
                LocalDateTime.of(2026, 12, 12, 19, 30));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actualExpense").value(1000000.00))
                .andExpect(jsonPath("$.data.remainingAmount").value(1000000.00))
                .andExpect(jsonPath("$.data.usagePercentage").value(50.00))
                .andExpect(jsonPath("$.data.warningStatus").value("NORMAL"));
    }

    @Test
    @DisplayName("TC_BU_03: Chỉ tính giao dịch EXPENSE đúng danh mục; loại trừ INCOME, TRANSFER và danh mục khác")
    void tcBu03_budgetUsage_excludesIncomeTransferAndOtherCategories() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "300000",
                LocalDateTime.of(2026, 12, 5, 10, 0));
        saveTx(walletCash.getWalletId(), null, transportCat.getCategoryId(), "EXPENSE", "500000",
                LocalDateTime.of(2026, 12, 6, 10, 0));
        saveTx(walletCash.getWalletId(), null, salaryCat.getCategoryId(), "INCOME", "8000000",
                LocalDateTime.of(2026, 12, 7, 10, 0));
        saveTx(walletCash.getWalletId(), walletBank.getWalletId(), null, "TRANSFER", "2000000",
                LocalDateTime.of(2026, 12, 8, 10, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actualExpense").value(300000.00))
                .andExpect(jsonPath("$.data.remainingAmount").value(700000.00))
                .andExpect(jsonPath("$.data.usagePercentage").value(30.00));
    }

    @Test
    @DisplayName("TC_BU_04: Kiểm tra chính xác biên ngày đầu kỳ (00:00:00) và cuối kỳ (23:59:59); loại giao dịch ngoài kỳ")
    void tcBu04_budgetUsage_includesBoundaryDatesAndExcludesOutsideDates() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        // Ngoài kỳ trước
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "900000",
                LocalDateTime.of(2026, 11, 30, 23, 59, 59));
        // Đúng biên đầu kỳ
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "200000",
                LocalDateTime.of(2026, 12, 1, 0, 0, 0));
        // Đúng biên cuối kỳ
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "300000",
                LocalDateTime.of(2026, 12, 31, 23, 59, 59));
        // Ngoài kỳ sau
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "900000",
                LocalDateTime.of(2027, 1, 1, 0, 0, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actualExpense").value(500000.00))
                .andExpect(jsonPath("$.data.usagePercentage").value(50.00));
    }

    @Test
    @DisplayName("TC_BU_05: Giao dịch thuộc ví đã tạm ngừng (isActive=false) vẫn được tính vào lịch sử chi tiêu của ngân sách")
    void tcBu05_budgetUsage_includesHistoryFromInactiveWallet() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        saveTx(walletInactive.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "400000",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actualExpense").value(400000.00));
    }

    @Test
    @DisplayName("TC_BU_06: Người dùng chưa có ví nào -> actualExpense=0, remaining=budgetAmount, không lỗi SQL IN rỗng")
    void tcBu06_budgetUsage_userWithoutWallets_shouldReturnZeroSafely() throws Exception {
        Budget b = createBudget(userNoWallet.getUserId(), foodCat.getCategoryId(), "1500000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenNoWallet))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actualExpense").value(0.00))
                .andExpect(jsonPath("$.data.remainingAmount").value(1500000.00))
                .andExpect(jsonPath("$.data.warningStatus").value("NORMAL"));
    }

    @Test
    @DisplayName("TC_BU_07: Ngưỡng dưới cảnh báo (79.99%) -> warningStatus=NORMAL")
    void tcBu07_warningStatus_below80Percent_shouldBeNormal() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "799900",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.usagePercentage").value(79.99))
                .andExpect(jsonPath("$.data.warningStatus").value("NORMAL"));
    }

    @Test
    @DisplayName("TC_BU_08: Ngưỡng chạm đúng 80.00% -> warningStatus=NEAR_LIMIT, warningThreshold=80")
    void tcBu08_warningStatus_atExact80Percent_shouldBeNearLimit() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "800000",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.usagePercentage").value(80.00))
                .andExpect(jsonPath("$.data.warningStatus").value("NEAR_LIMIT"))
                .andExpect(jsonPath("$.data.warningThreshold").value(80));
    }

    @Test
    @DisplayName("TC_BU_09: Ngưỡng chạm đúng 100.00% (chưa vượt hạn mức) -> warningStatus=NEAR_LIMIT, remainingAmount=0")
    void tcBu09_warningStatus_atExact100Percent_shouldBeNearLimit() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "1000000",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.usagePercentage").value(100.00))
                .andExpect(jsonPath("$.data.remainingAmount").value(0.00))
                .andExpect(jsonPath("$.data.warningStatus").value("NEAR_LIMIT"));
    }

    @Test
    @DisplayName("TC_BU_10: Vượt hạn mức rõ ràng (> 100%) -> warningStatus=EXCEEDED, remainingAmount âm, warningThreshold=100")
    void tcBu10_warningStatus_above100Percent_shouldBeExceeded() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "1250000",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.usagePercentage").value(125.00))
                .andExpect(jsonPath("$.data.remainingAmount").value(-250000.00))
                .andExpect(jsonPath("$.data.warningStatus").value("EXCEEDED"))
                .andExpect(jsonPath("$.data.warningThreshold").value(100));
    }

    @Test
    @DisplayName("TC_BU_11: [BUG-02] Chi tiêu vượt hạn mức một khoản nhỏ (10.000.400 / 10.000.000 -> còn lại -400 đ) -> Phải báo EXCEEDED")
    void tcBu11_warningStatus_smallOverspendRoundingEdge_shouldBeExceeded() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "10000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "10000400",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.remainingAmount").value(-400.00))
                .andExpect(jsonPath("$.data.warningStatus").value("EXCEEDED"));
    }

    @Test
    @DisplayName("TC_BU_12: GET /api/v1/budgets trả về danh sách sắp xếp theo startDate giảm dần kèm đầy đủ mức sử dụng")
    void tcBu12_getAllBudgetUsage_shouldSortByStartDateDesc() throws Exception {
        Budget older = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), true);
        Budget newer = createBudget(userA.getUserId(), transportCat.getCategoryId(), "2000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        mockMvc.perform(get("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].budgetId").value(newer.getBudgetId()))
                .andExpect(jsonPath("$.data[1].budgetId").value(older.getBudgetId()));
    }

    @Test
    @DisplayName("TC_BU_13: GET /api/v1/budgets/alerts chỉ trả ngân sách đang hoạt động đạt NEAR_LIMIT hoặc EXCEEDED")
    void tcBu13_getBudgetAlerts_shouldReturnOnlyActiveNearOrExceededBudgets() throws Exception {
        Budget normalBudget = createBudget(userA.getUserId(), foodCat.getCategoryId(), "2000000",
                LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), true);
        Budget nearBudget = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);
        Budget exceededBudget = createBudget(userA.getUserId(), transportCat.getCategoryId(), "500000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "500000",
                LocalDateTime.of(2026, 11, 15, 10, 0));
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "850000",
                LocalDateTime.of(2026, 12, 15, 10, 0));
        saveTx(walletCash.getWalletId(), null, transportCat.getCategoryId(), "EXPENSE", "600000",
                LocalDateTime.of(2026, 12, 16, 10, 0));

        mockMvc.perform(get("/api/v1/budgets/alerts")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[?(@.budgetId == " + normalBudget.getBudgetId() + ")]", hasSize(0)))
                .andExpect(jsonPath("$.data[?(@.budgetId == " + nearBudget.getBudgetId() + ")].warningStatus").value("NEAR_LIMIT"))
                .andExpect(jsonPath("$.data[?(@.budgetId == " + exceededBudget.getBudgetId() + ")].warningStatus").value("EXCEEDED"));
    }

    @Test
    @DisplayName("TC_BU_14: Ngân sách đã tạm ngừng (isActive=false) dù chi > 100% vẫn KHÔNG xuất hiện trong /alerts")
    void tcBu14_getBudgetAlerts_excludesInactiveBudgets() throws Exception {
        createBudget(userA.getUserId(), foodCat.getCategoryId(), "500000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), false);
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "900000",
                LocalDateTime.of(2026, 12, 15, 10, 0));

        mockMvc.perform(get("/api/v1/budgets/alerts")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    @DisplayName("TC_BU_15: Gọi GET /api/v1/budgets/alerts nhiều lần liên tiếp không phát sinh cảnh báo trùng lặp")
    void tcBu15_getBudgetAlerts_idempotentNoDuplicateAlerts() throws Exception {
        createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "900000",
                LocalDateTime.of(2026, 12, 15, 10, 0));

        for (int i = 0; i < 3; i++) {
            mockMvc.perform(get("/api/v1/budgets/alerts")
                            .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data", hasSize(1)));
        }
    }

    @Test
    @DisplayName("TC_BU_16: Luồng tích hợp API tạo giao dịch chi (CNTT46-85) -> Cập nhật số dư ví & chuyển trạng thái cảnh báo từ NORMAL -> NEAR_LIMIT -> EXCEEDED")
    void tcBu16_createExpenseTransactionApi_updatesBudgetUsageAndAlertsDynamically() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "1000000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);

        // Giao dịch 1: 850.000 -> NEAR_LIMIT
        TransactionCreateRequest tx1 = TransactionCreateRequest.builder()
                .walletId(walletCash.getWalletId())
                .categoryId(foodCat.getCategoryId())
                .transactionType("EXPENSE")
                .amount(new BigDecimal("850000"))
                .transactionDate(LocalDateTime.of(2026, 12, 10, 12, 0))
                .note("Siêu thị")
                .build();

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tx1)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actualExpense").value(850000.00))
                .andExpect(jsonPath("$.data.warningStatus").value("NEAR_LIMIT"));

        // Giao dịch 2: 300.000 -> tổng 1.150.000 -> EXCEEDED
        TransactionCreateRequest tx2 = TransactionCreateRequest.builder()
                .walletId(walletCash.getWalletId())
                .categoryId(foodCat.getCategoryId())
                .transactionType("EXPENSE")
                .amount(new BigDecimal("300000"))
                .transactionDate(LocalDateTime.of(2026, 12, 12, 19, 0))
                .note("Tiệc cuối tuần")
                .build();

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tx2)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actualExpense").value(1150000.00))
                .andExpect(jsonPath("$.data.remainingAmount").value(-150000.00))
                .andExpect(jsonPath("$.data.warningStatus").value("EXCEEDED"));
    }

    @Test
    @DisplayName("TC_BU_17: Làm tròn phần trăm sử dụng HALF_UP chính xác tới 2 chữ số thập phân (1/3 -> 33.33%)")
    void tcBu17_budgetUsage_percentageRoundingHalfUp() throws Exception {
        Budget b = createBudget(userA.getUserId(), foodCat.getCategoryId(), "300000",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), true);
        saveTx(walletCash.getWalletId(), null, foodCat.getCategoryId(), "EXPENSE", "100000",
                LocalDateTime.of(2026, 12, 10, 12, 0));

        mockMvc.perform(get("/api/v1/budgets/{id}/usage", b.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.usagePercentage").value(33.33));
    }

    @Test
    @DisplayName("TC_BU_18: Xem mức sử dụng ngân sách không tồn tại -> 404 Not Found")
    void tcBu18_getBudgetUsage_nonExistentBudget_shouldReturn404() throws Exception {
        mockMvc.perform(get("/api/v1/budgets/{id}/usage", 999999L)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
    }
}
