package org.yearup.controllers;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.yearup.models.Category;
import org.yearup.models.Product;
import org.yearup.service.CategoryService;
import org.yearup.service.ProductService;
import java.util.List;

// anyone can view categories, only admins can change them
@RestController
@RequestMapping("categories")
@CrossOrigin
public class CategoriesController
{
    private final CategoryService categoryService;
    private final ProductService productService;

    @Autowired
    public CategoriesController(CategoryService categoryService, ProductService productService) {
        this.categoryService = categoryService;
        this.productService = productService;
    }

    @GetMapping("")
    @PreAuthorize("permitAll()")
    public List<Category> getAll()
    {
        // find and return all categories
        return categoryService.getAllCategories();
    }

    @GetMapping("/{id}")
    public Category getById(@PathVariable int id)
    {
        Category category = categoryService.getById(id);

        // the service returns null when it's not found, so turn that into a 404
        if (category == null){
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }

        return category;
    }


    @GetMapping("{categoryId}/products")
    public List<Product> getProductsById(@PathVariable int categoryId)
    {
        // Check if category exists first
        if (categoryService.getById(categoryId) == null){
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        // get a list of product by categoryId
        return productService.listByCategoryId(categoryId);
    }

    @PostMapping("")
    @PreAuthorize("hasRole('ROLE_ADMIN')")
    public ResponseEntity<Category> addCategory(@Valid @RequestBody Category category)
    {
        Category saved = categoryService.create(category);

        // 201 because something new was created
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ROLE_ADMIN')")
    public Category updateCategory(@PathVariable int id,@Valid @RequestBody Category category)
    {
        // stop here if it doesn't exist, so nothing gets changed
        if (categoryService.getById(id) == null){
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }

        return categoryService.update(id, category);
    }


    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ROLE_ADMIN')")
    public ResponseEntity<Void> deleteCategory(@PathVariable int id)
    {
        if (categoryService.getById(id) == null){
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }

        categoryService.delete(id);

        // 204 because there's nothing left to send back
        return ResponseEntity.noContent().build();
    }
}
