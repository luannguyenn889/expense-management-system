package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.BudgetCreateRequest;
import com.expensemanagement.backend.DTO.request.BudgetUpdateRequest;
import com.expensemanagement.backend.DTO.response.BudgetResponse;
import com.expensemanagement.backend.DTO.response.BudgetUsageResponse;
import com.expensemanagement.backend.entity.Budget;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.exception.DuplicateResourceException;
import com.expensemanagement.backend.exception.ForbiddenException;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.repository.BudgetRepository;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.WalletRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Value;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
public class BudgetService {

    private static final BigDecimal MAX_BUDGET_AMOUNT = new BigDecimal("9999999999999.99");
    private static final BigDecimal DEFAULT_NEAR_THRESHOLD = new BigDecimal("80");
    private static final BigDecimal DEFAULT_OVER_THRESHOLD = new BigDecimal("100");

    @Value("${budget.warning.near-percentage:80}")
    private BigDecimal nearWarningThreshold;

    @Value("${budget.warning.over-percentage:100}")
    private BigDecimal overWarningThreshold;

    private final BudgetRepository budgetRepository;
    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final WalletRepository walletRepository;

    public BudgetService(
            BudgetRepository budgetRepository,
            CategoryRepository categoryRepository,
            TransactionRepository transactionRepository,
            WalletRepository walletRepository
    ) {
        this.budgetRepository = budgetRepository;
        this.categoryRepository = categoryRepository;
        this.transactionRepository = transactionRepository;
        this.walletRepository = walletRepository;
    }

    @Transactional
    public BudgetResponse createBudget(Long userId, BudgetCreateRequest request) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để tạo ngân sách");
        }
        if (request == null) {
            throw new IllegalArgumentException("Thông tin ngân sách không hợp lệ");
        }
        if (request.getCategoryId() == null) {
            throw new IllegalArgumentException("Danh mục không được để trống");
        }
        if (request.getBudgetAmount() == null) {
            throw new IllegalArgumentException("Hạn mức ngân sách không được để trống");
        }
        if (request.getStartDate() == null) {
            throw new IllegalArgumentException("Ngày bắt đầu không được để trống");
        }
        if (request.getEndDate() == null) {
            throw new IllegalArgumentException("Ngày kết thúc không được để trống");
        }

        if (request.getBudgetAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Hạn mức ngân sách phải lớn hơn 0");
        }
        if (request.getBudgetAmount().compareTo(MAX_BUDGET_AMOUNT) > 0) {
            throw new IllegalArgumentException("Hạn mức ngân sách không được vượt quá 9.999.999.999.999 đ");
        }
        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new IllegalArgumentException("Ngày kết thúc phải bằng hoặc sau ngày bắt đầu");
        }

        Category category = categoryRepository.findByCategoryIdAndIsActiveTrue(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Danh mục không tồn tại hoặc đã ngừng sử dụng"));

        if (!Objects.equals(category.getUserId(), userId) && category.getUserId() != null) {
            throw new ForbiddenException("Bạn không có quyền sử dụng danh mục này");
        }
        if (!"EXPENSE".equalsIgnoreCase(category.getCategoryType())) {
            throw new IllegalArgumentException("Ngân sách chỉ được thiết lập cho danh mục chi tiêu");
        }

        if (budgetRepository.existsOverlappingBudget(
                userId,
                request.getCategoryId(),
                request.getStartDate(),
                request.getEndDate()
        )) {
            throw new DuplicateResourceException("Ngân sách cho danh mục này đã tồn tại trong khoảng thời gian trùng");
        }

        Budget budget = Budget.builder()
                .userId(userId)
                .categoryId(request.getCategoryId())
                .budgetAmount(request.getBudgetAmount())
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .isActive(true)
                .build();

        return mapToResponse(budgetRepository.save(budget));
    }

    @Transactional
    public BudgetResponse updateBudget(Long userId, Long budgetId, BudgetUpdateRequest request) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để cập nhật ngân sách");
        }
        if (budgetId == null) {
            throw new IllegalArgumentException("ID ngân sách không hợp lệ");
        }
        if (request == null) {
            throw new IllegalArgumentException("Thông tin cập nhật ngân sách không hợp lệ");
        }
        if (request.getCategoryId() == null) {
            throw new IllegalArgumentException("Danh mục không được để trống");
        }
        if (request.getBudgetAmount() == null) {
            throw new IllegalArgumentException("Hạn mức ngân sách không được để trống");
        }
        if (request.getStartDate() == null) {
            throw new IllegalArgumentException("Ngày bắt đầu không được để trống");
        }
        if (request.getEndDate() == null) {
            throw new IllegalArgumentException("Ngày kết thúc không được để trống");
        }
        if (request.getBudgetAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Hạn mức ngân sách phải lớn hơn 0");
        }
        if (request.getBudgetAmount().compareTo(MAX_BUDGET_AMOUNT) > 0) {
            throw new IllegalArgumentException("Hạn mức ngân sách không được vượt quá 9.999.999.999.999 đ");
        }
        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new IllegalArgumentException("Ngày kết thúc phải bằng hoặc sau ngày bắt đầu");
        }

        Budget budget = budgetRepository.findByBudgetIdAndUserId(budgetId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ngân sách hoặc bạn không có quyền truy cập"));

        Category category = categoryRepository.findByCategoryIdAndIsActiveTrue(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Danh mục không tồn tại hoặc đã ngừng sử dụng"));

        if (!Objects.equals(category.getUserId(), userId) && category.getUserId() != null) {
            throw new ForbiddenException("Bạn không có quyền sử dụng danh mục này");
        }
        if (!"EXPENSE".equalsIgnoreCase(category.getCategoryType())) {
            throw new IllegalArgumentException("Ngân sách chỉ được thiết lập cho danh mục chi tiêu");
        }

        if (budgetRepository.existsOverlappingBudgetExcludingId(
                userId,
                request.getCategoryId(),
                budgetId,
                request.getStartDate(),
                request.getEndDate()
        )) {
            throw new DuplicateResourceException("Ngân sách cho danh mục này đã tồn tại trong khoảng thời gian trùng");
        }

        budget.setCategoryId(request.getCategoryId());
        budget.setBudgetAmount(request.getBudgetAmount());
        budget.setStartDate(request.getStartDate());
        budget.setEndDate(request.getEndDate());

        return mapToResponse(budgetRepository.save(budget));
    }
    @Transactional
    public BudgetResponse updateBudgetStatus(Long userId, Long budgetId, boolean isActive) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để cập nhật trạng thái ngân sách");
        }
        if (budgetId == null) {
            throw new IllegalArgumentException("ID ngân sách không hợp lệ");
        }

        Budget budget = budgetRepository.findByBudgetIdAndUserId(budgetId, userId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy ngân sách hoặc bạn không có quyền truy cập"
                ));
        if (isActive && !Boolean.TRUE.equals(budget.getIsActive())
                && budgetRepository.existsOverlappingBudgetExcludingId(
                        userId,
                        budget.getCategoryId(),
                        budgetId,
                        budget.getStartDate(),
                        budget.getEndDate()
                )) {
            throw new DuplicateResourceException(
                    "Không thể kích hoạt ngân sách vì danh mục này đã có ngân sách đang hoạt động trong khoảng thời gian trùng"
            );
        }
        budget.setIsActive(isActive);
        return mapToResponse(budgetRepository.save(budget));
    }

    @Transactional
    public void deleteBudget(Long userId, Long budgetId) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để xóa ngân sách");
        }
        if (budgetId == null) {
            throw new IllegalArgumentException("ID ngân sách không hợp lệ");
        }

        Budget budget = budgetRepository.findByBudgetIdAndUserId(budgetId, userId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy ngân sách hoặc bạn không có quyền truy cập"
                ));
        budgetRepository.delete(budget);
    }

    @Transactional(readOnly = true)
    public List<BudgetUsageResponse> getBudgetUsage(Long userId) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để xem mức sử dụng ngân sách");
        }
        return budgetRepository.findByUserIdOrderByStartDateDesc(userId).stream()
                .map(budget -> calculateUsage(userId, budget))
                .toList();
    }

    @Transactional(readOnly = true)
    public BudgetUsageResponse getBudgetUsage(Long userId, Long budgetId) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để xem mức sử dụng ngân sách");
        }
        if (budgetId == null) {
            throw new IllegalArgumentException("ID ngân sách không hợp lệ");
        }
        Budget budget = budgetRepository.findByBudgetIdAndUserId(budgetId, userId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy ngân sách hoặc bạn không có quyền truy cập"
                ));
        return calculateUsage(userId, budget);
    }

    @Transactional(readOnly = true)
    public List<BudgetUsageResponse> getBudgetAlerts(Long userId) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để xem cảnh báo ngân sách");
        }
        return budgetRepository.findByUserIdOrderByStartDateDesc(userId).stream()
                .map(budget -> calculateUsage(userId, budget))
                .filter(alert -> Boolean.TRUE.equals(alert.getIsActive()))
                .filter(alert -> !"NORMAL".equals(alert.getWarningStatus()))
                .toList();
    }

    private BudgetUsageResponse calculateUsage(Long userId, Budget budget) {
        List<Long> walletIds = walletRepository.findByUserId(userId).stream()
                .map(wallet -> wallet.getWalletId())
                .toList();

        BigDecimal actualExpense = BigDecimal.ZERO;
        if (!walletIds.isEmpty()) {
            LocalDateTime fromDate = budget.getStartDate().atStartOfDay();
            LocalDateTime toDate = budget.getEndDate().atTime(LocalTime.MAX);
            BigDecimal result = transactionRepository.sumExpensesForBudget(
                    walletIds,
                    budget.getCategoryId(),
                    fromDate,
                    toDate
            );
            if (result != null) {
                actualExpense = result;
            }
        }

        BigDecimal remainingAmount = budget.getBudgetAmount().subtract(actualExpense);
        BigDecimal usagePercentage = budget.getBudgetAmount().compareTo(BigDecimal.ZERO) > 0
                ? actualExpense.multiply(new BigDecimal("100"))
                        .divide(budget.getBudgetAmount(), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2);

        BigDecimal nearThreshold = resolveThreshold(nearWarningThreshold, DEFAULT_NEAR_THRESHOLD);
        BigDecimal overThreshold = resolveThreshold(overWarningThreshold, DEFAULT_OVER_THRESHOLD);
        String warningStatus;
        String warningMessage;
        BigDecimal warningThreshold;

        BigDecimal actualExpensePercentage = actualExpense.multiply(new BigDecimal("100"));
        BigDecimal overThresholdAmount = budget.getBudgetAmount().multiply(overThreshold);
        BigDecimal nearThresholdAmount = budget.getBudgetAmount().multiply(nearThreshold);

        if (remainingAmount.compareTo(BigDecimal.ZERO) < 0
                || actualExpensePercentage.compareTo(overThresholdAmount) > 0) {
            warningStatus = "EXCEEDED";
            warningMessage = "Ngân sách đã vượt ngưỡng giới hạn";
            warningThreshold = overThreshold;
        } else if (actualExpensePercentage.compareTo(nearThresholdAmount) >= 0) {
            warningStatus = "NEAR_LIMIT";
            warningMessage = "Ngân sách đang gần đạt ngưỡng cảnh báo";
            warningThreshold = nearThreshold;
        } else {
            warningStatus = "NORMAL";
            warningMessage = "Ngân sách đang trong mức sử dụng bình thường";
            warningThreshold = nearThreshold;
        }

        return BudgetUsageResponse.builder()
                .budgetId(budget.getBudgetId())
                .categoryId(budget.getCategoryId())
                .budgetAmount(budget.getBudgetAmount())
                .actualExpense(actualExpense.setScale(2, RoundingMode.HALF_UP))
                .remainingAmount(remainingAmount.setScale(2, RoundingMode.HALF_UP))
                .usagePercentage(usagePercentage)
                .startDate(budget.getStartDate())
                .endDate(budget.getEndDate())
                .isActive(budget.getIsActive())
                .warningStatus(warningStatus)
                .warningMessage(warningMessage)
                .warningThreshold(warningThreshold)
                .build();
    }

    private BigDecimal resolveThreshold(BigDecimal configured, BigDecimal defaultValue) {
        if (configured == null
                || configured.compareTo(BigDecimal.ZERO) <= 0
                || configured.compareTo(new BigDecimal("100")) > 0) {
            return defaultValue;
        }
        return configured;
    }

    private BudgetResponse mapToResponse(Budget budget) {
        return BudgetResponse.builder()
                .budgetId(budget.getBudgetId())
                .userId(budget.getUserId())
                .categoryId(budget.getCategoryId())
                .budgetAmount(budget.getBudgetAmount())
                .startDate(budget.getStartDate())
                .endDate(budget.getEndDate())
                .isActive(budget.getIsActive())
                .createdAt(budget.getCreatedAt())
                .updatedAt(budget.getUpdatedAt())
                .build();
    }
}
