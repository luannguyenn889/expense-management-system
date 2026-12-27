package com.expensemanagement.backend.repository;

import com.expensemanagement.backend.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CategoryRepository extends JpaRepository<Category, Long> {

    Optional<Category> findFirstByUserIdIsNullAndCategoryNameIgnoreCaseAndCategoryTypeAndIsActiveTrue(
            String categoryName,
            String categoryType
    );

    Optional<Category> findByCategoryIdAndIsActiveTrue(Long categoryId);

    @Query("""
            SELECT c
            FROM Category c
            WHERE c.isActive = true
              AND (c.userId = :userId OR c.userId IS NULL)
              AND (:categoryType IS NULL OR c.categoryType = :categoryType)
            ORDER BY c.categoryType, c.categoryName
            """)
    List<Category> findVisibleCategories(
            @Param("userId") Long userId,
            @Param("categoryType") String categoryType
    );
}
