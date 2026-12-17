package com.expensemanagement.backend.service.impl;

import com.expensemanagement.backend.DTO.response.CategorySummaryDTO;
import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.entity.Wallet;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.WalletRepository;
import com.expensemanagement.backend.service.TransactionQueryService;
import com.expensemanagement.backend.service.TransactionService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.Year;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TransactionQueryServiceImpl implements TransactionQueryService {

    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");

    private final TransactionRepository transactionRepository;
    private final WalletRepository walletRepository;
    private final CategoryRepository categoryRepository;

    public TransactionQueryServiceImpl(
            TransactionRepository transactionRepository,
            WalletRepository walletRepository,
            CategoryRepository categoryRepository
    ) {
        this.transactionRepository = transactionRepository;
        this.walletRepository = walletRepository;
        this.categoryRepository = categoryRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public FinancialSummaryDTO getFinancialSummary(Long userId, LocalDateTime fromDate, LocalDateTime toDate) {
        return getFinancialSummary(userId, null, fromDate, toDate);
    }

    @Override
    @Transactional(readOnly = true)
    public FinancialSummaryDTO getFinancialSummary(
            Long userId,
            Long walletId,
            LocalDateTime fromDate,
            LocalDateTime toDate
    ) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để xem thống kê tài chính");
        }
        if (fromDate != null && toDate != null && fromDate.isAfter(toDate)) {
            throw new IllegalArgumentException("Thời gian bắt đầu không được sau thời gian kết thúc");
        }

        List<Wallet> userWallets;
        if (walletId != null) {
            Wallet ownedWallet = walletRepository.findByWalletIdAndUserId(walletId, userId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Không tìm thấy ví hoặc ví không thuộc tài khoản hiện tại"
                    ));
            userWallets = List.of(ownedWallet);
        } else {
            userWallets = walletRepository.findByUserId(userId);
        }
        BigDecimal totalWalletBalance = userWallets.stream()
                .filter(w -> Boolean.TRUE.equals(w.getIsActive()))
                .map(w -> w.getBalance() != null ? w.getBalance() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (userWallets.isEmpty()) {
            return FinancialSummaryDTO.builder()
                    .userId(userId)
                    .fromDate(fromDate)
                    .toDate(toDate)
                    .totalIncome(BigDecimal.ZERO)
                    .totalExpense(BigDecimal.ZERO)
                    .netBalance(BigDecimal.ZERO)
                    .totalWalletBalance(totalWalletBalance)
                    .transactionCount(0L)
                    .categoryBreakdown(List.of())
                    .build();
        }

        List<Long> walletIds = userWallets.stream().map(Wallet::getWalletId).toList();
        List<Object[]> typeRows = transactionRepository.aggregateTotalsByType(walletIds, fromDate, toDate);

        BigDecimal totalIncome = BigDecimal.ZERO;
        BigDecimal totalExpense = BigDecimal.ZERO;
        long totalCount = 0L;

        for (Object[] row : typeRows) {
            String type = row[0] != null ? row[0].toString() : "";
            BigDecimal sum = toBigDecimal(row[1]);
            long count = toLong(row[2]);
            totalCount += count;

            if (TransactionService.TYPE_INCOME.equalsIgnoreCase(type)) {
                totalIncome = totalIncome.add(sum);
            } else if (TransactionService.TYPE_EXPENSE.equalsIgnoreCase(type)) {
                totalExpense = totalExpense.add(sum);
            }
        }

        List<Object[]> categoryRows = transactionRepository.aggregateByCategoryAndType(walletIds, fromDate, toDate);
        Set<Long> categoryIds = categoryRows.stream()
                .map(row -> row[0] != null ? ((Number) row[0]).longValue() : null)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, String> categoryNames = categoryIds.isEmpty()
                ? Collections.emptyMap()
                : categoryRepository.findAllById(categoryIds).stream()
                        .collect(Collectors.toMap(Category::getCategoryId, Category::getCategoryName));

        final BigDecimal incomeBase = totalIncome;
        final BigDecimal expenseBase = totalExpense;

        List<CategorySummaryDTO> breakdown = categoryRows.stream()
                .map(row -> {
                    Long categoryId = row[0] != null ? ((Number) row[0]).longValue() : null;
                    String categoryType = row[1] != null ? row[1].toString() : "";
                    BigDecimal amount = toBigDecimal(row[2]);
                    long count = toLong(row[3]);

                    BigDecimal denominator = TransactionService.TYPE_INCOME.equalsIgnoreCase(categoryType)
                            ? incomeBase
                            : expenseBase;

                    BigDecimal percentage = (denominator.compareTo(BigDecimal.ZERO) > 0)
                            ? amount.multiply(ONE_HUNDRED).divide(denominator, 2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

                    String categoryName = categoryId != null
                            ? categoryNames.getOrDefault(categoryId, "Danh mục #" + categoryId)
                            : "Không phân loại";

                    return CategorySummaryDTO.builder()
                            .categoryId(categoryId)
                            .categoryName(categoryName)
                            .categoryType(categoryType)
                            .totalAmount(amount)
                            .percentage(percentage)
                            .transactionCount(count)
                            .build();
                })
                .sorted(Comparator.comparing(CategorySummaryDTO::getTotalAmount).reversed())
                .toList();

        return FinancialSummaryDTO.builder()
                .userId(userId)
                .fromDate(fromDate)
                .toDate(toDate)
                .totalIncome(totalIncome)
                .totalExpense(totalExpense)
                .netBalance(totalIncome.subtract(totalExpense))
                .totalWalletBalance(totalWalletBalance)
                .transactionCount(totalCount)
                .categoryBreakdown(breakdown)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategorySummaryDTO> getTopExpenseCategories(
            Long userId,
            LocalDateTime fromDate,
            LocalDateTime toDate,
            int limit
    ) {
        if (limit <= 0) {
            throw new IllegalArgumentException("Số lượng danh mục tối đa phải lớn hơn 0");
        }

        FinancialSummaryDTO summary = getFinancialSummary(userId, fromDate, toDate);
        return summary.getCategoryBreakdown().stream()
                .filter(item -> TransactionService.TYPE_EXPENSE.equalsIgnoreCase(item.getCategoryType()))
                .limit(limit)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategorySummaryDTO> getCategoryExpenseStats(
            Long userId,
            Long walletId,
            String period,
            Integer year,
            Integer month,
            Integer quarter
    ) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để xem thống kê theo danh mục");
        }

        List<Wallet> userWallets;
        if (walletId != null) {
            Wallet ownedWallet = walletRepository.findByWalletIdAndUserId(walletId, userId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Không tìm thấy ví hoặc ví không thuộc tài khoản hiện tại"
                    ));
            userWallets = List.of(ownedWallet);
        } else {
            userWallets = walletRepository.findByUserId(userId);
        }
        if (userWallets.isEmpty()) {
            return List.of();
        }

        LocalDateTime[] range = resolvePeriodRange(period, year, month, quarter);
        LocalDateTime fromDate = range[0];
        LocalDateTime toDate = range[1];

        List<Long> walletIds = userWallets.stream().map(Wallet::getWalletId).toList();
        List<Object[]> categoryRows = transactionRepository.aggregateByCategoryAndType(
                walletIds,
                fromDate,
                toDate
        );

        Set<Long> categoryIds = categoryRows.stream()
                .filter(row -> TransactionService.TYPE_EXPENSE.equalsIgnoreCase(
                        row[1] != null ? row[1].toString() : ""
                ))
                .map(row -> row[0] != null ? ((Number) row[0]).longValue() : null)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, String> categoryNames = categoryIds.isEmpty()
                ? Collections.emptyMap()
                : categoryRepository.findAllById(categoryIds).stream()
                        .collect(Collectors.toMap(Category::getCategoryId, Category::getCategoryName));

        BigDecimal totalExpense = categoryRows.stream()
                .filter(row -> TransactionService.TYPE_EXPENSE.equalsIgnoreCase(
                        row[1] != null ? row[1].toString() : ""
                ))
                .map(row -> toBigDecimal(row[2]))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return categoryRows.stream()
                .filter(row -> TransactionService.TYPE_EXPENSE.equalsIgnoreCase(
                        row[1] != null ? row[1].toString() : ""
                ))
                .map(row -> {
                    Long categoryId = row[0] != null ? ((Number) row[0]).longValue() : null;
                    BigDecimal amount = toBigDecimal(row[2]);
                    long count = toLong(row[3]);
                    BigDecimal percentage = totalExpense.compareTo(BigDecimal.ZERO) > 0
                            ? amount.multiply(ONE_HUNDRED)
                                    .divide(totalExpense, 2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO.setScale(2);
                    String categoryName = categoryId != null
                            ? categoryNames.getOrDefault(categoryId, "Danh mục #" + categoryId)
                            : "Không phân loại";
                    return CategorySummaryDTO.builder()
                            .categoryId(categoryId)
                            .categoryName(categoryName)
                            .categoryType("EXPENSE")
                            .totalAmount(amount)
                            .percentage(percentage)
                            .transactionCount(count)
                            .build();
                })
                .sorted(Comparator.comparing(CategorySummaryDTO::getTotalAmount).reversed())
                .toList();
    }

    private LocalDateTime[] resolvePeriodRange(
            String period,
            Integer year,
            Integer month,
            Integer quarter
    ) {
        String normalizedPeriod = period == null ? "MONTH" : period.trim().toUpperCase(Locale.ROOT);
        int resolvedYear = year != null ? year : Year.now().getValue();
        if (resolvedYear < 1) {
            throw new IllegalArgumentException("Năm không hợp lệ");
        }

        if ("MONTH".equals(normalizedPeriod)) {
            int resolvedMonth = month != null ? month : java.time.LocalDate.now().getMonthValue();
            if (resolvedMonth < 1 || resolvedMonth > 12) {
                throw new IllegalArgumentException("Tháng phải nằm trong khoảng từ 1 đến 12");
            }
            YearMonth yearMonth = YearMonth.of(resolvedYear, resolvedMonth);
            return new LocalDateTime[]{
                    yearMonth.atDay(1).atStartOfDay(),
                    yearMonth.atEndOfMonth().atTime(java.time.LocalTime.MAX)
            };
        }
        if ("QUARTER".equals(normalizedPeriod)) {
            int resolvedQuarter = quarter != null ? quarter : ((java.time.LocalDate.now().getMonthValue() - 1) / 3) + 1;
            if (resolvedQuarter < 1 || resolvedQuarter > 4) {
                throw new IllegalArgumentException("Quý phải nằm trong khoảng từ 1 đến 4");
            }
            int firstMonth = (resolvedQuarter - 1) * 3 + 1;
            YearMonth fromMonth = YearMonth.of(resolvedYear, firstMonth);
            YearMonth toMonth = YearMonth.of(resolvedYear, firstMonth + 2);
            return new LocalDateTime[]{
                    fromMonth.atDay(1).atStartOfDay(),
                    toMonth.atEndOfMonth().atTime(java.time.LocalTime.MAX)
            };
        }
        if ("YEAR".equals(normalizedPeriod)) {
            return new LocalDateTime[]{
                    java.time.LocalDate.of(resolvedYear, 1, 1).atStartOfDay(),
                    java.time.LocalDate.of(resolvedYear, 12, 31).atTime(java.time.LocalTime.MAX)
            };
        }
        throw new IllegalArgumentException("Kỳ thống kê chỉ chấp nhận MONTH, QUARTER hoặc YEAR");
    }

    private BigDecimal toBigDecimal(Object value) {
        if (value == null) {
            return BigDecimal.ZERO;
        }
        if (value instanceof BigDecimal bd) {
            return bd;
        }
        if (value instanceof Number num) {
            return BigDecimal.valueOf(num.doubleValue());
        }
        return new BigDecimal(value.toString());
    }

    private long toLong(Object value) {
        if (value instanceof Number num) {
            return num.longValue();
        }
        return value != null ? Long.parseLong(value.toString()) : 0L;
    }
}
