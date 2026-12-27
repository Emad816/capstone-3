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
    // a shopping cart controller depends on the service layer
    private final ShoppingCartService shoppingCartService;
    private final UserService userService;

    public ShoppingCartController(ShoppingCartService shoppingCartService, UserService userService) {
        this.shoppingCartService = shoppingCartService;
        this.userService = userService;
    }


    // each method in this controller requires a Principal object as a parameter
    @GetMapping("")
    public ShoppingCart getCart(Principal principal)
    {
        int userId = getUserId(principal);

        // use the shoppingCartService to get all items in the cart and return the cart
        return shoppingCartService.getByUserId(userId);
    }

    @PostMapping("/products/{productId}")
    public ResponseEntity<ShoppingCart> addProduct(@PathVariable int productId, Principal principal)
    {
        int userId = getUserId(principal);

        // use the shoppingCartService to add new item to shopping cart
        ShoppingCart shoppingCart = shoppingCartService.addProduct(productId, userId);
        return ResponseEntity.status(HttpStatus.CREATED).body(shoppingCart);
    }


    @PutMapping("/products/{productId}")
    public ShoppingCart updateProduct(@PathVariable int productId,
                                      @Valid @RequestBody ShoppingCartItem item, Principal principal)
    {
        int userId = getUserId(principal);
        // quantity is the only value we use from the body
        int quantity = item.getQuantity();

        return shoppingCartService.updateQuantity(productId, quantity, userId);
    }


    @DeleteMapping("")
    public ShoppingCart clearCart(Principal principal)
    {
        int userId = getUserId(principal);

        return shoppingCartService.deleteProducts(userId);
    }


    // helper method: the token only has the username, so look up the id
    private int getUserId(Principal principal)
    {
        String userName = principal.getName();
        User user = userService.getByUserName(userName);
        return user.getId();
    }

}
