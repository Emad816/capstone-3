package org.yearup.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.jdbc.Sql;
import org.yearup.models.Product;
import org.yearup.repository.ProductRepository;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;

@DataJpaTest
@Import(ProductService.class)
@Sql(scripts = "classpath:test-insert-data.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_METHOD)
class ProductServiceTest
{
    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductService productService;

    // bug 1: search only returned featured products
    @Test
    void search_withNoFilters_shouldReturn_allProducts()
    {
        // arrange
        List<Product> expected = productRepository.findAll();

        // act
        List<Product> actual = productService.search(null, null, null, null);

        // assert
        assertEquals(expected, actual);
    }

    // bug 2: a new stock value was never saved
    @Test
    void update_shouldSave_Stock()
    {
        // arrange
        Product oldValues = productRepository.findAll().get(0);
        oldValues.setStock(50);

        Product newValues = new Product();
        newValues.setStock(22);

        int expected = 22;

        // act
        Product actual = productService.update(oldValues.getProductId(), newValues);

        // assert
        assertEquals(expected, actual.getStock());
    }
}