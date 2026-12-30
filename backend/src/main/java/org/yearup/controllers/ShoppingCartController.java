package org.yearup.controllers;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.yearup.models.*;
import org.yearup.service.ShoppingCartService;
import org.yearup.service.UserService;
import java.security.Principal;

@RestController
@RequestMapping("cart")
@CrossOrigin
@PreAuthorize("isAuthenticated()") // every cart action needs a logged-in user
public class ShoppingCartController
{
    private final ShoppingCartService shoppingCartService;
    private final UserService userService;

    public ShoppingCartController(ShoppingCartService shoppingCartService, UserService userService)
    {
        this.shoppingCartService = shoppingCartService;
        this.userService = userService;
    }

    @GetMapping("")
    public ShoppingCart getCart(Principal principal)
    {
        int userId = userService.getIdByUsername(principal.getName());
        return shoppingCartService.getByUserId(userId);
    }

    @PostMapping("/products/{productId}")
    public ResponseEntity<ShoppingCart> addProduct(@PathVariable int productId, Principal principal)
    {
        int userId = userService.getIdByUsername(principal.getName());
        ShoppingCart shoppingCart = shoppingCartService.addProduct(productId, userId);

        return ResponseEntity.status(HttpStatus.CREATED).body(shoppingCart);
    }

    @PutMapping("/products/{productId}")
    public ShoppingCart updateProduct(@PathVariable int productId,
                                      @Valid @RequestBody ShoppingCartItem item, Principal principal)
    {
        int userId = userService.getIdByUsername(principal.getName());
        // quantity is the only value we use from the body
        int quantity = item.getQuantity();

        return shoppingCartService.updateQuantity(productId, quantity, userId);
    }

    @DeleteMapping("")
    public ShoppingCart clearCart(Principal principal)
    {
        int userId = userService.getIdByUsername(principal.getName());

        return shoppingCartService.deleteProducts(userId);
    }
}
