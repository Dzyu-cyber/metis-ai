package com.metis.backend.service;

import com.metis.backend.dto.CategoryRequest;
import com.metis.backend.dto.CategoryResponse;
import com.metis.backend.entity.Category;
import com.metis.backend.exception.ConflictException;
import com.metis.backend.repository.CategoryRepository;
import com.metis.backend.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public CategoryService(
            CategoryRepository categoryRepository,
            ProductRepository productRepository) {

        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
    }

    public List<CategoryResponse> getAllCategories() {
        return categoryRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public Optional<CategoryResponse> getCategoryById(Long id) {
        return categoryRepository.findById(id)
                .map(this::toResponse);
    }

    public CategoryResponse createCategory(CategoryRequest request) {

        if (categoryRepository.existsByNameIgnoreCase(request.getName())) {
            throw new ConflictException("Category already exists");
        }

        Category category = new Category(request.getName());

        Category savedCategory = categoryRepository.save(category);

        return toResponse(savedCategory);
    }

    @Transactional
    public boolean deleteCategory(Long id) {

        Optional<Category> category = categoryRepository.findById(id);

        if (category.isEmpty()) {
            return false;
        }

        if (productRepository.existsByCategory_Id(id)) {
            throw new ConflictException(
                    "Cannot delete this category because products are assigned to it"
            );
        }

        categoryRepository.delete(category.get());

        return true;
    }

    private CategoryResponse toResponse(Category category) {
        return new CategoryResponse(
                category.getId(),
                category.getName()
        );
    }
}
