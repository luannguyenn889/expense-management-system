package com.expensemanagement.backend.repository;

import com.expensemanagement.backend.entity.Category;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
class CategoryRepositoryTest {

    @Autowired
    private CategoryRepository categoryRepository;

    @Test
    void findVisibleCategories_includesSharedAndOwnedActiveCategoriesOnly() {
        categoryRepository.saveAndFlush(Category.builder()
                .userId(7L).categoryName("Cá nhân").categoryType("EXPENSE").isActive(true).build());
        categoryRepository.saveAndFlush(Category.builder()
                .userId(null).categoryName("Dùng chung").categoryType("EXPENSE").isActive(true).build());
        categoryRepository.saveAndFlush(Category.builder()
                .userId(8L).categoryName("Người khác").categoryType("EXPENSE").isActive(true).build());
        categoryRepository.saveAndFlush(Category.builder()
                .userId(7L).categoryName("Đã ngừng").categoryType("EXPENSE").isActive(false).build());

        List<Category> result = categoryRepository.findVisibleCategories(7L, null);

        assertThat(result).extracting(Category::getCategoryName)
                .containsExactlyInAnyOrder("Cá nhân", "Dùng chung");
    }

    @Test
    void findVisibleCategories_filtersByIncomeOrExpenseType() {
        categoryRepository.saveAndFlush(Category.builder()
                .userId(7L).categoryName("Lương").categoryType("INCOME").isActive(true).build());
        categoryRepository.saveAndFlush(Category.builder()
                .userId(null).categoryName("Ăn uống").categoryType("EXPENSE").isActive(true).build());

        List<Category> result = categoryRepository.findVisibleCategories(7L, "INCOME");

        assertThat(result).extracting(Category::getCategoryType).containsExactly("INCOME");
        assertThat(result).extracting(Category::getCategoryName).containsExactly("Lương");
    }
}
