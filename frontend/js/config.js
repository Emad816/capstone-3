// everything you might want to change is in this file
const config = {
    storeName: "NIGHTCART",
    baseUrl: "http://localhost:8080",

    // only used to show an estimate in the cart; the API decides the real amount
    // keep these the same as OrderService.checkout
    freeShippingFrom: 50,
    shippingPrice: 9.99,

    // the star of the store: first on the billboard, first in the featured row, and bigger than the rest
    star: "Grand Theft Auto VI",
    starNote: "Out now",

    // a product with this many or fewer gets an "Only 5 left" badge
    lowStock: 15,

    // true shows the pictures in images/products, and a product without one keeps its drawn cover
    useProductPhotos: true
};
