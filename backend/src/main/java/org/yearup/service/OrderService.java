package org.yearup.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.yearup.models.*;
import org.yearup.repository.OrderLineItemRepository;
import org.yearup.repository.OrderRepository;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;

@Service
public class OrderService
{
    private static final BigDecimal FREE_SHIPPING_FROM = new BigDecimal("50");
    private static final BigDecimal SHIPPING_PRICE = new BigDecimal("9.99");
    private final OrderRepository orderRepository;
    private final OrderLineItemRepository orderLineItemRepository;
    private final ShoppingCartService shoppingCartService;
    private final ProfileService profileService;

    public OrderService(OrderRepository orderRepository,
                        OrderLineItemRepository orderLineItemRepository,
                        ShoppingCartService shoppingCartService,
                        ProfileService profileService)
    {
        this.orderRepository = orderRepository;
        this.orderLineItemRepository = orderLineItemRepository;
        this.shoppingCartService = shoppingCartService;
        this.profileService = profileService;
    }

    // all of it saves, or none of it
    @Transactional
    public OrderReceipt checkout(int userId)
    {
        ShoppingCart shoppingCart = shoppingCartService.getByUserId(userId);
        if (shoppingCart.getItems().isEmpty())
        {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your cart is empty.");
        }

        // save first, the lines need the new order id
        Order order = saveOrder(userId, shoppingCart);

        saveOrderLineItems(order, shoppingCart);
        OrderReceipt orderReceipt = buildOrderReceipt(order, shoppingCart);

        // clear the cart
        shoppingCartService.deleteProducts(userId);
        return orderReceipt;
    }

    private Order saveOrder(int userId, ShoppingCart shoppingCart)
    {
        Profile profile = profileService.getByUserId(userId);

        Order order = new Order();

        order.setUserId(userId);
        order.setDate(LocalDateTime.now());
        order.setAddress(profile.getAddress());
        order.setCity(profile.getCity());
        order.setState(profile.getState());
        order.setZip(profile.getZip());

        // orders under $50 pay shipping
        if (shoppingCart.getTotal().compareTo(FREE_SHIPPING_FROM) < 0)
        {
            order.setShippingAmount(SHIPPING_PRICE);
        }

        return orderRepository.save(order);
    }

    private void saveOrderLineItems(Order order, ShoppingCart shoppingCart)
    {
        for (ShoppingCartItem cartItem : shoppingCart.getItems().values())
        {
            Product product = cartItem.getProduct();
            takeFromStock(product, cartItem.getQuantity());

            OrderLineItem orderLineItem = new OrderLineItem();

            // the order id connects each line to its order
            orderLineItem.setOrderId(order.getOrderId());
            orderLineItem.setProductId(cartItem.getProductId());
            orderLineItem.setSalesPrice(product.getPrice());
            orderLineItem.setQuantity(cartItem.getQuantity());
            orderLineItem.setDiscount(cartItem.getDiscountPercent());

            orderLineItemRepository.save(orderLineItem);
        }
    }

    private OrderReceipt buildOrderReceipt(Order order, ShoppingCart shoppingCart)
    {
        // build the receipt from the cart we already loaded
        OrderReceipt orderReceipt = new OrderReceipt();

        orderReceipt.setOrder(order);
        orderReceipt.setLineItems(new ArrayList<>(shoppingCart.getItems().values()));
        orderReceipt.setTotal(shoppingCart.getTotal().add(order.getShippingAmount()));

        return orderReceipt;
    }

    private void takeFromStock(Product product, int quantity)
    {
        if (quantity > product.getStock())
        {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Not enough in stock: " + product.getName());
        }

        // the transaction saves the new stock
        product.setStock(product.getStock() - quantity);
    }
}
