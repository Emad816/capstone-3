# 🌃 Capstone 3: NIGHTCART

## Games and gear, open all night.

### NIGHTCART is an online video game store. I built the back end with Spring Boot and MySQL. Customers can browse, search, log in, fill a cart, and check out.

![NIGHTCART home page](docs/images/home.jpg)

## What I did

- **Built the category endpoints, with admin-only changes**
- **Fixed the product search bug and the stock update bug**
- **Built the shopping cart and user profile**
- **Built the whole order feature: the order and order line classes, checkout, and the receipt**
- **Added a stock check, so nobody can order more than the store has**

<!-- TOC -->
* [🌃 Capstone 3: NIGHTCART](#-capstone-3-nightcart)
  * [What I did](#what-i-did)
  * [⚡ Features](#-features)
  * [🐛 Bugs I fixed](#-bugs-i-fixed)
  * [📸 Screens](#-screens)
  * [💡 Interesting Code](#-interesting-code)
  * [🚀 How to Run](#-how-to-run)
  * [📁 Project Structure](#-project-structure)
  * [🔭 Future Versions](#-future-versions)
  * [👤 Author](#-author)
<!-- TOC -->

## ⚡ Features

- **Shopping cart**: add products and change quantities. The cart is saved in the database, so it is still there after logging out
- **Profile**: view and edit your name, contact details, and address
- **Checkout**: turns the cart into an order. Shipping is $9.99, or free from $50
- **Admin only**: add, edit, and delete categories and products through the API
- **Stock check**: you can't order more than the store has. When an order goes through, the stock goes down

## 🐛 Bugs I fixed

| Bug                        | Cause                                       | Fix                    |
|----------------------------|---------------------------------------------|------------------------|
| Search left products out   | An extra filter only kept featured products | Removed the filter     |
| Stock changes did not save | The update never copied the stock           | Added the missing line |

Each fix has a unit test.

## 📸 Screens

| Featured games                            | Accessories                       |
|-------------------------------------------|-----------------------------------|
| ![featured.jpg](docs/images/featured.jpg) | ![gear.jpg](docs/images/gear.jpg) |

| Product details                         | Shopping cart                     |
|-----------------------------------------|-----------------------------------|
| ![product.jpg](docs/images/product.jpg) | ![cart.jpg](docs/images/cart.jpg) |

| Order receipt                           | On a phone                            |
|-----------------------------------------|---------------------------------------|
| ![receipt.jpg](docs/images/receipt.jpg) | ![phones.jpg](docs/images/phones.jpg) |


## 💡 Interesting Code

Checkout has to save the order, save a line for every product, and empty the cart. This is the main part of it, from [`OrderService.java`](backend/src/main/java/org/yearup/service/OrderService.java):

```java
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
```

- **`@Transactional` makes it all or nothing.** If any step fails, everything is undone and the customer keeps their cart.
- **The order is saved first.** The database creates its id, and every line needs that id.

## 🚀 How to Run

You need Java 17, MySQL, and IntelliJ IDEA.

1. Clone the repo, or click **Code → Download ZIP** on GitHub and unzip it.
2. In MySQL Workbench, run `backend/database/create_database_videogamestore.sql`.
3. Open the `backend` folder in IntelliJ. If your MySQL login is different from the one in `application.properties`, set `DB_USERNAME` and `DB_PASSWORD` as environment variables.
4. Run `ECommerceApplication`. The API starts at `http://localhost:8080`.
5. Open `frontend/index.html` in your browser.

You can log in as `user`, `george`, or `admin`. The password is `password`.

To test the API, import the file in the `insomnia` folder into Insomnia.

## 📁 Project Structure

```
capstone-3/
├── backend/
│   ├── database/          MySQL script
│   └── src/main/java/org/yearup/
│       ├── controllers/   URLs and who can use them
│       ├── service/       the store's rules
│       ├── repository/    reads and saves data
│       ├── models/        products, carts, orders, profiles
│       └── security/      login and tokens
├── frontend/              the website
├── insomnia/              API requests for testing
└── docs/images/           screenshots
```

## 🔭 Future Versions

1. Let customers see their past orders
2. Remove one product from the cart without emptying it
3. Search products by name in the API


## 👤 Author

### Emad Alhanoun ###
· [GitHub](https://github.com/Emad816) · [LinkedIn](https://www.linkedin.com/in/emadalhanoun/)

The website was built with help from Claude Code. Picture credits are in [`CREDITS.txt`](frontend/images/CREDITS.txt).
