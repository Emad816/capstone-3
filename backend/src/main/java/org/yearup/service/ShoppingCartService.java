package org.yearup.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.yearup.models.CartItem;
import org.yearup.models.Product;
import org.yearup.models.ShoppingCart;
import org.yearup.models.ShoppingCartItem;
import org.yearup.repository.ShoppingCartRepository;
import java.util.List;


@Service
public class ShoppingCartService
{
    // a shopping cart is built from cart rows plus a product lookup for each row
    private final ShoppingCartRepository shoppingCartRepository;
    private final ProductService productService;

    public ShoppingCartService(ShoppingCartRepository shoppingCartRepository, ProductService productService)
    {
        this.shoppingCartRepository = shoppingCartRepository;
        this.productService = productService;
    }

    public ShoppingCart getByUserId(int userId)
    {
        // load the user's cart rows, look up each product, and build the ShoppingCart
        List<CartItem> rows = shoppingCartRepository.findByUserId(userId);

        ShoppingCart cart = new ShoppingCart();

        // each row only has ids, so look up the full product
        for (CartItem cartItem : rows) {
            Product p = productService.getById(cartItem.getProductId());
            ShoppingCartItem item = new ShoppingCartItem();
            item.setProduct(p);
            item.setQuantity(cartItem.getQuantity());
            cart.add(item);
        }

        return cart;
    }

    public ShoppingCart addProduct(int productId, int userId)
    {
        // make sure the product is real before adding it
        if (productService.getById(productId) == null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);

        CartItem cartItem = shoppingCartRepository.findByUserIdAndProductId(userId, productId);

        // already in the cart: add one more. If not, add a new row
        if (cartItem != null)
        {
            cartItem.setQuantity(cartItem.getQuantity() + 1);
            shoppingCartRepository.save(cartItem);
        }
        else
        {
            CartItem item = new CartItem();
            item.setProductId(productId);
            item.setUserId(userId);
            shoppingCartRepository.save(item);
        }

        // return the whole cart so the website can refresh the total
        return getByUserId(userId);
    }

    public ShoppingCart updateQuantity(int productId, int quantity, int userId)
    {
        CartItem  cartItem = shoppingCartRepository.findByUserIdAndProductId(userId, productId);

        // can only change a product that's already in this user's cart
        if (cartItem == null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);

        cartItem.setQuantity(quantity);
        shoppingCartRepository.save(cartItem);

        // return the whole cart so the website can refresh the total
        return getByUserId(userId);
    }
    
    // custom delete methods need a transaction
    @Transactional
    public ShoppingCart deleteProducts(int userId)
    {
        shoppingCartRepository.deleteByUserId(userId);
        return getByUserId(userId);
    }
}
