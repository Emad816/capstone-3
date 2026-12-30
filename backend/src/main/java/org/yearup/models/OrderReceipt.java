package org.yearup.models;

import com.fasterxml.jackson.annotation.JsonUnwrapped;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

// what the customer gets back after checkout (no table)
public class OrderReceipt
{
    @JsonUnwrapped // puts the order's fields at the top level of the JSON
    private Order order;
    private List<ShoppingCartItem> lineItems = new ArrayList<>();
    private BigDecimal total;

    public OrderReceipt()
    {
    }

    public Order getOrder()
    {
        return order;
    }

    public void setOrder(Order order)
    {
        this.order = order;
    }

    public List<ShoppingCartItem> getLineItems()
    {
        return lineItems;
    }

    public void setLineItems(List<ShoppingCartItem> lineItems)
    {
        this.lineItems = lineItems;
    }

    public BigDecimal getTotal()
    {
        return total;
    }

    public void setTotal(BigDecimal total)
    {
        this.total = total;
    }
}
