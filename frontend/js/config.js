// everything you might want to change is in this file
const config = {
    storeName: "NIGHTCART",
    baseUrl: "http://localhost:8080",

    // only used to show an estimate in the cart; the API decides the real amount
    // keep these the same as OrderService.checkout
    freeShippingFrom: 50,
    shippingPrice: 9.99,

    // true shows the pictures in images/products, and a product without one keeps its drawn cover
    useProductPhotos: true
};
