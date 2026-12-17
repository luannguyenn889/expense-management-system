package com.expensemanagement.backend.repository;

import com.expensemanagement.backend.entity.Budget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface BudgetRepository extends JpaRepository<Budget, Long> {

    Optional<Budget> findByBudgetIdAndUserId(Long budgetId, Long userId);
    Optional<Budget> findByBudgetIdAndUserIdAndIsActiveTrue(Long budgetId, Long userId);
    List<Budget> findByUserIdOrderByStartDateDesc(Long userId);
    @Query("""
            SELECT CASE WHEN COUNT(b) > 0 THEN true ELSE false END
            FROM Budget b
            WHERE b.userId = :userId
              AND b.categoryId = :categoryId
              AND b.isActive = true
              AND b.startDate <= :endDate
              AND b.endDate >= :startDate
            """)
    boolean existsOverlappingBudget(
            @Param("userId") Long userId,
            @Param("categoryId") Long categoryId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
    @Query("""
            SELECT CASE WHEN COUNT(b) > 0 THEN true ELSE false END
            FROM Budget b
            WHERE b.userId = :userId
              AND b.categoryId = :categoryId
              AND b.budgetId <> :budgetId
              AND b.isActive = true
              AND b.startDate <= :endDate
              AND b.endDate >= :startDate
            """)
    boolean existsOverlappingBudgetExcludingId(
            @Param("userId") Long userId,
            @Param("categoryId") Long categoryId,
            @Param("budgetId") Long budgetId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}
