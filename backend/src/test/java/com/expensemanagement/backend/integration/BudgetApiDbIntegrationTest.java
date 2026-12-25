package com.expensemanagement.backend.integration;

import com.expensemanagement.backend.DTO.request.BudgetCreateRequest;
import com.expensemanagement.backend.DTO.request.BudgetStatusUpdateRequest;
import com.expensemanagement.backend.DTO.request.BudgetUpdateRequest;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * [CNTT46-83] Kiểm thử tích hợp API & CSDL cho CRUD Ngân sách (CNTT46-66, CNTT46-67, CNTT46-68).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BudgetApiDbIntegrationTest {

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
    private User userB;
    private String tokenA;
    private Category sharedExpenseCat;
    private Category privateExpenseCatA;
    private Category privateExpenseCatB;
    private Category incomeCatA;
    private Category inactiveExpenseCatA;
    private Wallet walletA;

    @BeforeEach
    void setUp() {
        budgetRepository.deleteAll();
        transactionRepository.deleteAll();
        categoryRepository.deleteAll();
        walletRepository.deleteAll();
        userRepository.deleteAll();

        userA = userRepository.save(User.builder()
                .username("budget_user_a")
                .fullName("Người dùng A")
                .email("budget_a@example.com")
                .passwordHash("$2a$10$dummyhashA")
                .role("USER")
                .build());
        userB = userRepository.save(User.builder()
                .username("budget_user_b")
                .fullName("Người dùng B")
                .email("budget_b@example.com")
                .passwordHash("$2a$10$dummyhashB")
                .role("USER")
                .build());

        tokenA = jwtTokenProvider.generateToken(userA.getUserId());

        sharedExpenseCat = categoryRepository.save(Category.builder()
                .userId(null)
                .categoryName("Ăn uống")
                .categoryType("EXPENSE")
                .isActive(true)
                .build());
        privateExpenseCatA = categoryRepository.save(Category.builder()
                .userId(userA.getUserId())
                .categoryName("Giải trí A")
                .categoryType("EXPENSE")
                .isActive(true)
                .build());
        privateExpenseCatB = categoryRepository.save(Category.builder()
                .userId(userB.getUserId())
                .categoryName("Mua sắm B")
                .categoryType("EXPENSE")
                .isActive(true)
                .build());
        incomeCatA = categoryRepository.save(Category.builder()
                .userId(userA.getUserId())
                .categoryName("Lương tháng")
                .categoryType("INCOME")
                .isActive(true)
                .build());
        inactiveExpenseCatA = categoryRepository.save(Category.builder()
                .userId(userA.getUserId())
                .categoryName("Danh mục cũ")
                .categoryType("EXPENSE")
                .isActive(false)
                .build());

        walletA = walletRepository.save(Wallet.builder()
                .userId(userA.getUserId())
                .walletName("Ví Tiền Mặt")
                .walletType("CASH")
                .balance(new BigDecimal("10000000.00"))
                .isActive(true)
                .build());
    }

    @Test
    @DisplayName("TC_BG_01: Tạo ngân sách hợp lệ với danh mục chi cá nhân -> 201 Created và lưu đúng bản ghi trong CSDL")
    void tcBg01_createBudget_withOwnedExpenseCategory_shouldPersistInDb() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(privateExpenseCatA.getCategoryId())
                .budgetAmount(new BigDecimal("3000000.00"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(201))
                .andExpect(jsonPath("$.data.userId").value(userA.getUserId()))
                .andExpect(jsonPath("$.data.categoryId").value(privateExpenseCatA.getCategoryId()))
                .andExpect(jsonPath("$.data.budgetAmount").value(3000000.00))
                .andExpect(jsonPath("$.data.isActive").value(true));

        assertThat(budgetRepository.findAll()).hasSize(1);
        Budget saved = budgetRepository.findAll().get(0);
        assertThat(saved.getUserId()).isEqualTo(userA.getUserId());
        assertThat(saved.getBudgetAmount()).isEqualByComparingTo("3000000.00");
        assertThat(saved.getIsActive()).isTrue();
        assertThat(saved.getCreatedAt()).isNotNull();
    }

    @Test
    @DisplayName("TC_BG_02: Tạo ngân sách hợp lệ với danh mục chi dùng chung (userId=null) -> 201 Created")
    void tcBg02_createBudget_withSharedExpenseCategory_shouldSucceed() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("5000000.00"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.categoryId").value(sharedExpenseCat.getCategoryId()));

        assertThat(budgetRepository.count()).isEqualTo(1);
    }

    @Test
    @DisplayName("TC_BG_03: Tạo ngân sách có ngày bắt đầu trùng ngày kết thúc (1 ngày) và hạn mức biên 0.01 -> 201 Created")
    void tcBg03_createBudget_sameStartAndEndDateAndMinAmount_shouldSucceed() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("0.01"))
                .startDate(LocalDate.of(2026, 12, 15))
                .endDate(LocalDate.of(2026, 12, 15))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.budgetAmount").value(0.01));
    }

    @Test
    @DisplayName("TC_BG_04: Tạo ngân sách với hạn mức tối đa biên 9999999999999.99 -> 201 Created")
    void tcBg04_createBudget_withMaxAllowedAmount_shouldSucceed() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("9999999999999.99"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());

        assertThat(budgetRepository.findAll().get(0).getBudgetAmount())
                .isEqualByComparingTo("9999999999999.99");
    }

    @Test
    @DisplayName("TC_BG_05: Tạo ngân sách khi thiếu danh mục hoặc thiếu ngày -> 400 Bad Request, không ghi CSDL")
    void tcBg05_createBudget_missingRequiredFields_shouldReturn400() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .budgetAmount(new BigDecimal("1000000"))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        assertThat(budgetRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC_BG_06: Tạo ngân sách với hạn mức <= 0 (0 hoặc số âm) -> 400 Bad Request")
    void tcBg06_createBudget_nonPositiveAmount_shouldReturn400() throws Exception {
        BudgetCreateRequest zeroReq = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(BigDecimal.ZERO)
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(zeroReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        BudgetCreateRequest negativeReq = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("-500000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(negativeReq)))
                .andExpect(status().isBadRequest());

        assertThat(budgetRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC_BG_07: Tạo ngân sách với hạn mức vượt trần tối đa -> 400 Bad Request")
    void tcBg07_createBudget_exceedingMaxAmount_shouldReturn400() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("10000000000000.00"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest());

        assertThat(budgetRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC_BG_08: Tạo ngân sách khi ngày kết thúc nhỏ hơn ngày bắt đầu -> 400 Bad Request")
    void tcBg08_createBudget_endDateBeforeStartDate_shouldReturn400() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("2000000"))
                .startDate(LocalDate.of(2026, 12, 20))
                .endDate(LocalDate.of(2026, 12, 10))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("Ngày kết thúc")));

        assertThat(budgetRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC_BG_09: Tạo ngân sách cho danh mục loại INCOME -> 400 Bad Request")
    void tcBg09_createBudget_withIncomeCategory_shouldReturn400() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(incomeCatA.getCategoryId())
                .budgetAmount(new BigDecimal("5000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("chi tiêu")));
    }

    @Test
    @DisplayName("TC_BG_10: Tạo ngân sách với danh mục không tồn tại hoặc đã ngừng sử dụng -> 404 Not Found")
    void tcBg10_createBudget_withNonExistentOrInactiveCategory_shouldReturn404() throws Exception {
        BudgetCreateRequest missingReq = BudgetCreateRequest.builder()
                .categoryId(999999L)
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingReq)))
                .andExpect(status().isNotFound());

        BudgetCreateRequest inactiveReq = BudgetCreateRequest.builder()
                .categoryId(inactiveExpenseCatA.getCategoryId())
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inactiveReq)))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("TC_BG_11: Tạo ngân sách với danh mục riêng của user khác -> 403 Forbidden")
    void tcBg11_createBudget_withAnotherUsersPrivateCategory_shouldReturn403() throws Exception {
        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(privateExpenseCatB.getCategoryId())
                .budgetAmount(new BigDecimal("1000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));

        assertThat(budgetRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC_BG_12: Tạo ngân sách trùng danh mục và giao thoa một phần hoặc chạm biên ngày -> 409 Conflict")
    void tcBg12_createBudget_overlappingActiveBudget_shouldReturn409Conflict() throws Exception {
        budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 15))
                .isActive(true)
                .build());

        // Chạm đúng ngày biên 15/12 -> vẫn trùng
        BudgetCreateRequest edgeOverlap = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("2000000"))
                .startDate(LocalDate.of(2026, 12, 15))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(edgeOverlap)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(409));

        assertThat(budgetRepository.count()).isEqualTo(1);
    }

    @Test
    @DisplayName("TC_BG_13: Tạo ngân sách cùng danh mục ở kỳ liền kề không giao nhau (16/12 - 31/12) -> 201 Created")
    void tcBg13_createBudget_adjacentNonOverlappingPeriod_shouldSucceed() throws Exception {
        budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 15))
                .isActive(true)
                .build());

        BudgetCreateRequest adjacentReq = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("2500000"))
                .startDate(LocalDate.of(2026, 12, 16))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(adjacentReq)))
                .andExpect(status().isCreated());

        assertThat(budgetRepository.count()).isEqualTo(2);
    }

    @Test
    @DisplayName("TC_BG_14: Tạo ngân sách mới cùng danh mục/kỳ khi ngân sách cũ đã tạm ngừng (isActive=false) -> 201 Created")
    void tcBg14_createBudget_whenPreviousBudgetIsInactive_shouldSucceed() throws Exception {
        budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(false)
                .build());

        BudgetCreateRequest req = BudgetCreateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("4000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());

        assertThat(budgetRepository.count()).isEqualTo(2);
    }

    @Test
    @DisplayName("TC_BG_15: Cập nhật hạn mức và kỳ ngân sách của chính mình (không tự báo trùng với chính nó) -> 200 OK và cập nhật CSDL")
    void tcBg15_updateBudget_validOwnBudget_shouldUpdateInDb() throws Exception {
        Budget existing = budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("2000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(true)
                .build());

        BudgetUpdateRequest updateReq = BudgetUpdateRequest.builder()
                .categoryId(privateExpenseCatA.getCategoryId())
                .budgetAmount(new BigDecimal("4500000"))
                .startDate(LocalDate.of(2026, 12, 5))
                .endDate(LocalDate.of(2026, 12, 25))
                .build();

        mockMvc.perform(put("/api/v1/budgets/{id}", existing.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.categoryId").value(privateExpenseCatA.getCategoryId()))
                .andExpect(jsonPath("$.data.budgetAmount").value(4500000));

        Budget reloaded = budgetRepository.findById(existing.getBudgetId()).orElseThrow();
        assertThat(reloaded.getBudgetAmount()).isEqualByComparingTo("4500000");
        assertThat(reloaded.getCategoryId()).isEqualTo(privateExpenseCatA.getCategoryId());
        assertThat(reloaded.getStartDate()).isEqualTo(LocalDate.of(2026, 12, 5));
    }

    @Test
    @DisplayName("TC_BG_16: Cập nhật ngân sách gây trùng kỳ với ngân sách đang hoạt động khác -> 409 Conflict và giữ nguyên CSDL")
    void tcBg16_updateBudget_causingOverlapWithAnotherBudget_shouldReturn409AndRollback() throws Exception {
        budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(true)
                .build());

        Budget second = budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("2000000"))
                .startDate(LocalDate.of(2026, 11, 1))
                .endDate(LocalDate.of(2026, 11, 30))
                .isActive(true)
                .build());

        BudgetUpdateRequest conflictReq = BudgetUpdateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("2500000"))
                .startDate(LocalDate.of(2026, 12, 10))
                .endDate(LocalDate.of(2026, 12, 20))
                .build();

        mockMvc.perform(put("/api/v1/budgets/{id}", second.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(conflictReq)))
                .andExpect(status().isConflict());

        Budget reloaded = budgetRepository.findById(second.getBudgetId()).orElseThrow();
        assertThat(reloaded.getStartDate()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(reloaded.getBudgetAmount()).isEqualByComparingTo("2000000");
    }

    @Test
    @DisplayName("TC_BG_17: [BUG-01] Kích hoạt lại ngân sách đã tạm ngừng khi đã có ngân sách hoạt động trùng kỳ -> Phải chặn 409 Conflict")
    void tcBg17_reactivateBudget_whenOverlappingActiveBudgetExists_shouldReturn409Conflict() throws Exception {
        Budget pausedBudget = budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(false)
                .build());

        budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("5000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(true)
                .build());

        BudgetStatusUpdateRequest reactivateReq = BudgetStatusUpdateRequest.builder()
                .isActive(true)
                .build();

        mockMvc.perform(patch("/api/v1/budgets/{id}", pausedBudget.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reactivateReq)))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("TC_BG_18: Cập nhật ngân sách không tồn tại -> 404 Not Found")
    void tcBg18_updateBudget_nonExistentId_shouldReturn404() throws Exception {
        BudgetUpdateRequest req = BudgetUpdateRequest.builder()
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .build();

        mockMvc.perform(put("/api/v1/budgets/{id}", 999999L)
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("TC_BG_19: Tạm ngừng áp dụng ngân sách (PATCH isActive=false) -> Giữ nguyên bản ghi ngân sách và lịch sử giao dịch")
    void tcBg19_pauseBudget_shouldSetInactiveAndPreserveTransactions() throws Exception {
        Budget budget = budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(true)
                .build());

        Transaction tx = transactionRepository.save(Transaction.builder()
                .walletId(walletA.getWalletId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .transactionType("EXPENSE")
                .amount(new BigDecimal("500000"))
                .transactionDate(LocalDateTime.of(2026, 12, 10, 12, 0))
                .note("Ăn trưa")
                .build());

        mockMvc.perform(patch("/api/v1/budgets/{id}", budget.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(BudgetStatusUpdateRequest.builder().isActive(false).build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isActive").value(false));

        assertThat(budgetRepository.findById(budget.getBudgetId())).isPresent();
        assertThat(budgetRepository.findById(budget.getBudgetId()).get().getIsActive()).isFalse();
        assertThat(transactionRepository.findById(tx.getTransactionId())).isPresent();
    }

    @Test
    @DisplayName("TC_BG_20: Kích hoạt lại ngân sách đã tạm ngừng khi không trùng kỳ -> 200 OK và isActive=true")
    void tcBg20_reactivateBudget_withoutOverlap_shouldSetActiveTrue() throws Exception {
        Budget budget = budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(false)
                .build());

        mockMvc.perform(patch("/api/v1/budgets/{id}", budget.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(BudgetStatusUpdateRequest.builder().isActive(true).build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isActive").value(true));

        assertThat(budgetRepository.findById(budget.getBudgetId()).orElseThrow().getIsActive()).isTrue();
    }

    @Test
    @DisplayName("TC_BG_21: PATCH trạng thái ngân sách thiếu trường isActive -> 400 Bad Request")
    void tcBg21_patchBudgetStatus_missingIsActive_shouldReturn400() throws Exception {
        Budget budget = budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(true)
                .build());

        mockMvc.perform(patch("/api/v1/budgets/{id}", budget.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    @DisplayName("TC_BG_22: Xóa ngân sách -> 204 No Content, xóa bản ghi budgets nhưng không ảnh hưởng lịch sử giao dịch và số dư ví")
    void tcBg22_deleteBudget_shouldDeleteBudgetAndPreserveTransactionsAndWallet() throws Exception {
        Budget budget = budgetRepository.save(Budget.builder()
                .userId(userA.getUserId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .budgetAmount(new BigDecimal("3000000"))
                .startDate(LocalDate.of(2026, 12, 1))
                .endDate(LocalDate.of(2026, 12, 31))
                .isActive(true)
                .build());

        Transaction tx = transactionRepository.save(Transaction.builder()
                .walletId(walletA.getWalletId())
                .categoryId(sharedExpenseCat.getCategoryId())
                .transactionType("EXPENSE")
                .amount(new BigDecimal("450000"))
                .transactionDate(LocalDateTime.of(2026, 12, 12, 18, 30))
                .note("Ăn tối")
                .build());

        mockMvc.perform(delete("/api/v1/budgets/{id}", budget.getBudgetId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNoContent());

        assertThat(budgetRepository.findById(budget.getBudgetId())).isEmpty();
        assertThat(transactionRepository.findById(tx.getTransactionId())).isPresent();
        assertThat(walletRepository.findById(walletA.getWalletId()).orElseThrow().getBalance())
                .isEqualByComparingTo("10000000.00");
    }

    @Test
    @DisplayName("TC_BG_23: [BUG-05] Gửi JSON sai định dạng ngày tới POST /api/v1/budgets -> Phải trả 400 Bad Request, không trả 500 và không lộ tên class nội bộ")
    void tcBg23_createBudget_withMalformedDateJson_shouldReturn400WithoutInternalLeak() throws Exception {
        String malformedJson = """
                {
                  "categoryId": %d,
                  "budgetAmount": 3000000,
                  "startDate": "ngay-khong-hop-le",
                  "endDate": "2026-12-31"
                }
                """.formatted(sharedExpenseCat.getCategoryId());

        mockMvc.perform(post("/api/v1/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(malformedJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(not(containsString("java.time.LocalDate"))));
    }

    @Test
    @DisplayName("TC_BG_24: Xóa ngân sách không tồn tại -> 404 Not Found")
    void tcBg24_deleteBudget_nonExistentId_shouldReturn404() throws Exception {
        mockMvc.perform(delete("/api/v1/budgets/{id}", 999999L)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
    }
}
