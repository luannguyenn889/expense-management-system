package com.expensemanagement.backend.repository;

import com.expensemanagement.backend.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface CategoryRepository extends JpaRepository<Category, Long> {

    Optional<Category> findFirstByUserIdIsNullAndCategoryNameIgnoreCaseAndCategoryTypeAndIsActiveTrue(
            String categoryName,
            String categoryType
    );

    Optional<Category> findByCategoryIdAndIsActiveTrue(Long categoryId);
}
