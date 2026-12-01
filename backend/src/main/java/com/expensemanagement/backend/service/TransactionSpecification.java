package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.TransactionFilterRequest;
import com.expensemanagement.backend.entity.Transaction;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class TransactionSpecification {

    private TransactionSpecification() {
        // Utility class
    }

    public static Specification<Transaction> withFilters(
            List<Long> userWalletIds,
            TransactionFilterRequest filter
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // Chỉ truy vấn các giao dịch thuộc ví của người dùng hiện tại
            predicates.add(root.get("walletId").in(userWalletIds));

            if (filter != null) {
                if (filter.getWalletId() != null) {
                    Predicate sourceMatch = cb.equal(root.get("walletId"), filter.getWalletId());
                    Predicate destMatch = cb.equal(root.get("destinationWalletId"), filter.getWalletId());
                    predicates.add(cb.or(sourceMatch, destMatch));
                }

                if (filter.getCategoryId() != null) {
                    predicates.add(cb.equal(root.get("categoryId"), filter.getCategoryId()));
                }

                if (filter.getTransactionType() != null && !filter.getTransactionType().isBlank()) {
                    String normalizedType = filter.getTransactionType().trim().toUpperCase(Locale.ROOT);
                    predicates.add(cb.equal(cb.upper(root.get("transactionType")), normalizedType));
                }

                if (filter.getFromDate() != null) {
                    predicates.add(cb.greaterThanOrEqualTo(root.get("transactionDate"), filter.getFromDate()));
                }

                if (filter.getToDate() != null) {
                    predicates.add(cb.lessThanOrEqualTo(root.get("transactionDate"), filter.getToDate()));
                }

                if (filter.getKeyword() != null && !filter.getKeyword().isBlank()) {
                    String pattern = "%" + filter.getKeyword().trim().toLowerCase(Locale.ROOT) + "%";
                    predicates.add(cb.like(cb.lower(cb.coalesce(root.get("note"), "")), pattern));
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
