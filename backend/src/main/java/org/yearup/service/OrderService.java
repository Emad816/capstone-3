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
        // get the cart, empty = throw 400
        ShoppingCart shoppingCart = shoppingCartService.getByUserId(userId);
        if (shoppingCart.getItems().isEmpty()){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your cart is empty.");
        }

        // get the profile to set order values
        Profile profile = profileService.getByUserId(userId);

        ///////// save order ////////
        // start new order
        Order order = new Order();

        // set order values
        order.setUserId(userId);
        order.setDate(LocalDateTime.now());
        order.setAddress(profile.getAddress());
        order.setCity(profile.getCity());
        order.setState(profile.getState());
        order.setZip(profile.getZip());

        // orders under $50 pay shipping
        if (shoppingCart.getTotal().compareTo(new BigDecimal("50")) < 0)
        {
            order.setShippingAmount(new BigDecimal("9.99"));
        }

        // save order to DB
        orderRepository.save(order);

        //////// save order line items //////////
        // get cart items to set order line items
        for (ShoppingCartItem cartItem : shoppingCart.getItems().values())
        {
            OrderLineItem orderLineItem = new OrderLineItem();

            // the order id connects each line to its order
            orderLineItem.setOrderId(order.getOrderId());
            orderLineItem.setProductId(cartItem.getProductId());
            orderLineItem.setSalesPrice(cartItem.getProduct().getPrice());
            orderLineItem.setQuantity(cartItem.getQuantity());
            orderLineItem.setDiscount(cartItem.getDiscountPercent());

            // save order line item to DB
            orderLineItemRepository.save(orderLineItem);
        }

        ///////// build order receipt /////////
        OrderReceipt orderReceipt = new OrderReceipt();

        orderReceipt.setOrder(order);
        orderReceipt.setLineItems(new ArrayList<>(shoppingCart.getItems().values()));
        orderReceipt.setTotal(shoppingCart.getTotal().add(order.getShippingAmount()));

        // clear the cart
        shoppingCartService.deleteProducts(userId);
        return orderReceipt;
    }
}
