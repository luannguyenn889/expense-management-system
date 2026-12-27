package com.expensemanagement.backend.repository;

import com.expensemanagement.backend.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, Long>, JpaSpecificationExecutor<Transaction> {

    boolean existsByCategoryId(Long categoryId);

    boolean existsByCategoryIdAndTransactionTypeNot(Long categoryId, String transactionType);

    @Query("""
            SELECT t.transactionType, COALESCE(SUM(t.amount), 0), COUNT(t)
            FROM Transaction t
            WHERE t.walletId IN :walletIds
              AND t.transactionType IN ('INCOME', 'EXPENSE')
              AND (:fromDate IS NULL OR t.transactionDate >= :fromDate)
              AND (:toDate IS NULL OR t.transactionDate <= :toDate)
            GROUP BY t.transactionType
            """)
    List<Object[]> aggregateTotalsByType(
            @Param("walletIds") List<Long> walletIds,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate
    );

    @Query("""
            SELECT t.categoryId, t.transactionType, COALESCE(SUM(t.amount), 0), COUNT(t)
            FROM Transaction t
            WHERE t.walletId IN :walletIds
              AND t.transactionType IN ('INCOME', 'EXPENSE')
              AND (:fromDate IS NULL OR t.transactionDate >= :fromDate)
              AND (:toDate IS NULL OR t.transactionDate <= :toDate)
            GROUP BY t.categoryId, t.transactionType
            """)
    List<Object[]> aggregateByCategoryAndType(
            @Param("walletIds") List<Long> walletIds,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate
    );

    @Query("""
            SELECT COALESCE(SUM(t.amount), 0)
            FROM Transaction t
            WHERE t.categoryId = :categoryId
              AND t.transactionType = 'EXPENSE'
              AND t.walletId IN :walletIds
              AND t.transactionDate >= :fromDate
              AND t.transactionDate <= :toDate
            """)
    BigDecimal sumExpensesForBudget(
            @Param("walletIds") List<Long> walletIds,
            @Param("categoryId") Long categoryId,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate
    );
}
