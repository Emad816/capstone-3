// what the page shows and what the buttons do

const $ = id => document.getElementById(id);

const state = {
    categories: [],
    all: [],        // every product, for the type list and the price sliders
    shown: [],      // what the API sent back for the current filters
    category: "",
    cart: null
};

const money = amount => Number(amount).toLocaleString("en-US", { style: "currency", currency: "USD" });
const price = amount => Number(amount) === 0 ? "Free" : money(amount);

// product text comes from a database, so never put it in the page as raw HTML
const safe = text => String(text ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const categoryName = id => state.categories.find(c => c.categoryId === id)?.name ?? "";
const findProduct = id => state.all.find(p => p.productId === Number(id));
const cartLines = () => Object.values(state.cart?.items ?? {});

function notify(text, bad = false)
{
    const box = document.createElement("p");
    box.className = bad ? "notice bad" : "notice";
    box.textContent = text;
    // opening it again puts it above whatever dialog is open now
    if ($("notices").showPopover)
    {
        if ($("notices").matches(":popover-open")) $("notices").hidePopover();
        $("notices").showPopover();
    }
    $("notices").append(box);
    while ($("notices").children.length > 2) $("notices").firstElementChild.remove();
    setTimeout(() => box.remove(), 4200);
}

function artwork(product)
{
    if (!config.useProductPhotos) return coverFor(product);
    return `<img class="art" src="images/products/${encodeURIComponent(product.imageUrl)}" alt="" loading="lazy" data-cover="${product.productId}">`;
}

// a picture that is missing turns into a drawn cover
document.addEventListener("error", event =>
{
    const id = event.target.dataset?.cover;
    if (id) event.target.outerHTML = coverFor(findProduct(id));
}, true);

// turns any failed request into something the customer can act on
function handleError(error, fallback)
{
    if (error.status === 401 && session.get())
    {
        logout(false);
        notify("Your session ended. Log in to keep going.", true);
        openAccount();
    }
    else if (error.status === 0) notify("The store is offline. Start the API, then try again.", true);
    else notify(fallback, true);
}

// ---------- store ----------

async function loadStore()
{
    $("products").innerHTML = `<p class="empty">Opening the store…</p>`;
    try
    {
        [state.categories, state.all] = await Promise.all([api.categories(), api.products()]);
    }
    catch
    {
        $("products").innerHTML = `<div class="empty"><h3>The store is offline</h3><p>Start ECommerceApplication in IntelliJ and check that it runs on ${safe(config.baseUrl)}.</p><button type="button" class="button" id="retry">Try again</button></div>`;
        $("retry").onclick = loadStore;
        return;
    }

    const top = Math.ceil(Math.max(...state.all.map(p => p.price), 50) / 50) * 50;
    for (const id of ["min-price", "max-price"]) $(id).max = top;
    $("max-price").defaultValue = top;
    $("max-price").value = top;

    $("hero-note").textContent = `${state.all.length} products on the shelf. Shipping is free from ${money(config.freeShippingFrom).replace(".00", "")}.`;

    $("signs").innerHTML = state.categories.slice(0, 3).map(c => `<button type="button" class="sign" data-category="${c.categoryId}">${safe(c.name)}</button>`).join("");
    $("category-tabs").insertAdjacentHTML("beforeend", [{ categoryId: "", name: "All" }, ...state.categories.filter(c => !$(`cat-${c.categoryId}`))]
        .filter(c => !$(`cat-${c.categoryId}`))
        .map(c => `<input type="radio" name="category" id="cat-${c.categoryId}" value="${c.categoryId}" ${c.categoryId === "" ? "checked" : ""}><label for="cat-${c.categoryId}">${safe(c.name)}</label>`).join(""));

    fillTypes();
    startBillboard();
    drawTicker();
    drawFeatured();
    rebuildCity(); // the signs exist now, so the city can put towers behind them
    await search();
}

// an order lowers the stock, so get the products again and redraw what shows them
async function refreshStock()
{
    try { state.all = await api.products(); }
    catch { return; } // the order already went through, so don't show an error over the receipt

    state.shown = state.shown.map(p => findProduct(p.productId) ?? p);
    drawShelf();
    drawTicker();
    drawFeatured();
    startBillboard();
}

function fillTypes()
{
    const chosen = $("genre").value;
    const types = [...new Set(state.all.filter(p => !state.category || p.categoryId === Number(state.category)).map(p => p.subCategory))].filter(Boolean).sort();
    $("genre").innerHTML = `<option value="">All types</option>` + types.map(t => `<option>${safe(t)}</option>`).join("");
    $("genre").value = types.includes(chosen) ? chosen : "";
}

let searchNumber = 0;

async function search()
{
    const min = Number($("min-price").value), max = Number($("max-price").value);
    $("min-label").textContent = `$${min}`;
    $("max-label").textContent = `$${max}`;

    const mine = ++searchNumber;
    try
    {
        const found = await api.products({
            cat: state.category,
            minPrice: min > 0 ? min : "",
            maxPrice: max < Number($("max-price").max) ? max : "",
            subCategory: $("genre").value
        });
        if (mine !== searchNumber) return; // a newer search already started
        state.shown = found;
        drawShelf();
        dealCards($("products").querySelectorAll(".card"));
    }
    catch (error) { handleError(error, "The search did not work. Try again."); }
}

// the API has no sorting, so the page does that part too
const sorts = {
    low: (a, b) => a.price - b.price,
    high: (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name)
};

function drawShelf()
{
    // the API has no name search, so the page does that part
    const words = $("search").value.trim().toLowerCase();
    const products = state.shown.filter(p => p.name.toLowerCase().includes(words) && (p.stock > 0 || !$("in-stock").checked));
    if (sorts[$("sort").value]) products.sort(sorts[$("sort").value]);

    lightUp($("store-title"), state.category ? categoryName(Number(state.category)) : "Everything on the shelf");
    $("result-count").textContent = products.length === 1 ? "1 product" : `${products.length} products`;

    $("products").innerHTML = products.length
        ? products.map(card).join("")
        : `<div class="empty"><h3>Nothing matches those filters</h3><p>Try a wider price range or another type.</p></div>`;
}

function card(product)
{
    const out = product.stock < 1;
    const note = out ? `<span class="stamp"><em class="neon" data-text="Sold out">Sold out</em></span>`
        : product.stock <= config.lowStock ? `<em class="left">Only ${product.stock} left</em>` : "";
    return `<article class="card ${config.useProductPhotos ? "photo" : ""} ${out ? "sold" : ""}" data-glow>
        <button type="button" class="cover" data-open="${product.productId}" data-lean>
            <span class="lift"><span class="frame">${artwork(product)}${note}</span></span>
            <span class="board"></span>
            <h3>${safe(product.name)}</h3>
        </button>
        <div class="card-foot">
            <p><strong>${price(product.price)}</strong><span>${safe(product.subCategory)}</span></p>
            <button type="button" class="add" data-add="${product.productId}" ${out ? "disabled" : ""} aria-label="Add ${safe(product.name)} to cart">${out ? "Sold out" : "Add"}</button>
        </div>
    </article>`;
}

// other products of the same type first, then anything from the same department
function similarTo(product)
{
    const others = state.all.filter(p => p.categoryId === product.categoryId && p.name !== product.name);
    const sameType = others.filter(p => p.subCategory === product.subCategory);
    const names = new Set();
    return [...sameType, ...others].filter(p => !names.has(p.name) && names.add(p.name)).slice(0, 4);
}

function openProduct(id, from)
{
    const product = findProduct(id);
    const out = product.stock < 1;
    const dialog = $("product-dialog");

    const show = () =>
    {
        // the first picture is the blurred light behind the second one
        dialog.innerHTML = `
            <div class="detail-art" data-glow>${artwork(product)}<div class="detail-poster" data-lean>${artwork(product)}</div></div>
            <div class="detail-text">
                <button type="button" class="close" data-close aria-label="Close">×</button>
                <h2 id="detail-name">${safe(product.name)}</h2>
                <p>${safe(product.description)}</p>
                <dl>
                    <div><dt>Department</dt><dd>${safe(categoryName(product.categoryId))}</dd></div>
                    <div><dt>Type</dt><dd>${safe(product.subCategory)}</dd></div>
                    <div><dt>In stock</dt><dd class="stock ${product.stock <= config.lowStock ? "low" : ""}"><i class="cells" style="--on:${Math.min(10, Math.ceil(product.stock / 10))}"></i>${product.stock}</dd></div>
                </dl>
                <div class="detail-buy">
                    <p class="detail-price">${price(product.price)}</p>
                    <button type="button" class="button" data-add="${product.productId}" ${out ? "disabled" : ""}>${out ? "Sold out" : "Add to cart"}</button>
                </div>
                <h3>More like this</h3>
                <div class="similar">${similarTo(product).map(p => `<button type="button" data-open="${p.productId}" data-glow aria-label="${safe(p.name)}" title="${safe(p.name)}">${artwork(p)}</button>`).join("")}</div>
            </div>`;
        if (!dialog.open) dialog.showModal();
        dialog.scrollTop = 0;
    };

    morph(from, show, () => dialog.querySelector(".detail-poster .art"));
}

// featured products that can be bought, each name once, with the star of the store in front
function featuredProducts()
{
    const names = new Set();
    return state.all.filter(p => p.featured && p.stock > 0 && !names.has(p.name) && names.add(p.name))
        .sort((a, b) => (b.name === config.star) - (a.name === config.star));
}

// the neon strips: featured products under the city, and the newest products over the store
function drawTicker()
{
    const newest = state.all.filter(p => !p.featured && p.stock > 0).sort((a, b) => b.productId - a.productId).slice(0, 16);
    fillTicker($("ticker"), featuredProducts());
    fillTicker($("ticker-new"), newest);
}

function fillTicker(strip, products)
{
    const items = products.map(p => `<span>${safe(p.name)} <b>${price(p.price)}</b></span>`).join("");
    strip.innerHTML = `<div>${items}</div><div>${items}</div>`; // twice, so the loop has no gap
    strip.hidden = !items;
}

function drawFeatured()
{
    const featured = featuredProducts();
    if (!featured.length) return;
    $("featured-list").innerHTML = featured.map(p => `<li data-glow class="${p.name === config.star ? "star" : ""}">
        <button type="button" class="slab" data-open="${p.productId}">${p.name === config.star ? `<i class="rim"></i><em class="neon" data-text="${safe(config.starNote)}">${safe(config.starNote)}</em>` : ""}${artwork(p)}<span><b>${safe(p.name)}</b>${price(p.price)}</span><i class="mirror">${artwork(p)}</i></button>
    </li>`).join("");
    $("featured").hidden = false;
}

// the billboard over the street shows one featured product at a time
let billboardTimer;

function startBillboard()
{
    let featured = featuredProducts();
    if (!featured.length) return;
    const [star, ...others] = featured;
    if (star.name === config.star && others.length) featured = others.flatMap(p => [star, p]); // the star comes back every second time

    let turn = 0;
    const show = () =>
    {
        const product = featured[turn++ % featured.length];
        $("billboard").hidden = false;
        $("billboard").dataset.open = product.productId;
        $("billboard").innerHTML = `${artwork(product)}<span><b>${safe(product.name)}</b>${price(product.price)}</span>`;
    };

    show();
    clearInterval(billboardTimer);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    {
        billboardTimer = setInterval(() => { if (!$("billboard").matches(":hover, :focus")) show(); }, 5000);
    }
}

// ---------- account ----------

function drawAccount()
{
    const user = session.get();
    $("account-button").textContent = user ? user.username : "Log in";
    $("logout-button").hidden = !user;
    const count = cartLines().reduce((sum, line) => sum + line.quantity, 0);
    $("cart-count").textContent = count;
    $("cart-button").setAttribute("aria-label", `Cart, ${count} ${count === 1 ? "item" : "items"}`);
}

function logout(say = true)
{
    session.clear();
    state.cart = null;
    drawAccount();
    if ($("cart-dialog").open) $("cart-dialog").close();
    if (say) notify("You are logged out.");
}

let afterLogin = null; // what the customer was trying to do before we asked them to log in

function openAccount(mode = "login")
{
    const signUp = mode === "signup";
    $("account-dialog").innerHTML = `
        <button type="button" class="close" data-close aria-label="Close">×</button>
        <h2 id="account-title">${signUp ? "Create an account" : "Log in"}</h2>
        <form id="account-form">
            <label>Username <input name="username" required autocomplete="username"></label>
            <label>Password <input name="password" type="password" required autocomplete="${signUp ? "new-password" : "current-password"}"></label>
            ${signUp ? `<label>Password again <input name="confirm" type="password" required autocomplete="new-password"></label>` : ""}
            <p class="form-error" role="alert"></p>
            <button class="button">${signUp ? "Create account" : "Log in"}</button>
        </form>
        <p class="switch">${signUp ? "Already have an account?" : "New here?"} <button type="button" class="link" id="switch-mode">${signUp ? "Log in" : "Create an account"}</button></p>`;

    $("switch-mode").onclick = () => openAccount(signUp ? "login" : "signup");
    $("account-form").onsubmit = event => { event.preventDefault(); sendAccount(event.target, signUp); };
    if (!$("account-dialog").open) $("account-dialog").showModal();
    $("account-form").username.focus();
}

async function sendAccount(form, signUp)
{
    const error = form.querySelector(".form-error"), button = form.querySelector(".button");
    const username = form.username.value.trim(), password = form.password.value;
    error.textContent = "";

    if (signUp && password !== form.confirm.value)
    {
        error.textContent = "The two passwords are different.";
        return;
    }

    button.disabled = true;
    try
    {
        if (signUp) await api.register(username, password, form.confirm.value);
        await api.login(username, password);
    }
    catch (problem)
    {
        error.textContent = problem.status === 0 ? "The store is offline. Start the API, then try again."
            : problem.status === 401 ? "That username or password is wrong."
            : problem.status === 400 && signUp ? "That username is taken. Pick another one."
            : "That did not work. Try again.";
        button.disabled = false;
        return;
    }

    $("account-dialog").close();
    await loadCart();
    notify(`You are logged in as ${username}.`);
    const next = afterLogin;
    afterLogin = null;
    if (next) next();
}

const addressFields = profile => `
    <div class="pair">
        <label>First name <input name="firstName" required autocomplete="given-name" value="${safe(profile.firstName)}"></label>
        <label>Last name <input name="lastName" required autocomplete="family-name" value="${safe(profile.lastName)}"></label>
    </div>
    <label>Address <input name="address" required maxlength="100" autocomplete="street-address" value="${safe(profile.address)}"></label>
    <div class="pair three">
        <label>City <input name="city" required maxlength="50" autocomplete="address-level2" value="${safe(profile.city)}"></label>
        <label>State <input name="state" required maxlength="50" autocomplete="address-level1" value="${safe(profile.state)}"></label>
        <label>ZIP <input name="zip" required maxlength="20" autocomplete="postal-code" value="${safe(profile.zip)}"></label>
    </div>`;

async function openProfile()
{
    let profile;
    try { profile = await api.profile(); }
    catch (error) { handleError(error, "Your profile did not load. Try again."); return; }

    $("account-dialog").innerHTML = `
        <button type="button" class="close" data-close aria-label="Close">×</button>
        <h2 id="account-title">Your profile</h2>
        <form id="profile-form">
            ${addressFields(profile)}
            <div class="pair">
                <label>Phone <input name="phone" type="tel" maxlength="20" autocomplete="tel" value="${safe(profile.phone)}"></label>
                <label>Email <input name="email" type="email" autocomplete="email" value="${safe(profile.email)}"></label>
            </div>
            <button class="button">Save profile</button>
        </form>`;
    $("account-dialog").showModal();

    $("profile-form").onsubmit = async event =>
    {
        event.preventDefault();
        try
        {
            await api.saveProfile({ ...profile, ...Object.fromEntries(new FormData(event.target)) });
            $("account-dialog").close();
            notify("Profile saved.");
        }
        catch (error) { handleError(error, "Your profile was not saved. Check the fields and try again."); }
    };
}

// ---------- cart ----------

async function loadCart()
{
    if (!session.get()) { drawAccount(); return; }
    try { state.cart = await api.cart(); }
    catch (error) { handleError(error, "Your cart did not load."); }
    drawAccount();
}

async function addToCart(id, art)
{
    if (!session.get())
    {
        afterLogin = () => addToCart(id, art);
        if ($("product-dialog").open) $("product-dialog").close();
        openAccount();
        return;
    }

    const product = findProduct(id);
    const already = state.cart?.items?.[id]?.quantity ?? 0;
    if (already >= product.stock) { notify(`Only ${product.stock} in stock, and they are all in your cart.`, true); return; }

    try
    {
        state.cart = await api.addToCart(id);
        drawAccount();
        flyToCart(art, $("cart-button"));
        $("cart-button").classList.remove("bump");
        void $("cart-button").offsetWidth; // restarts the animation
        $("cart-button").classList.add("bump");
        notify(`${product.name} is in your cart.`);
    }
    catch (error) { handleError(error, "That was not added. Try again."); }
}

async function changeQuantity(id, quantity)
{
    try { state.cart = await api.setQuantity(id, quantity); drawAccount(); drawCart(); }
    catch (error) { handleError(error, "The quantity did not change. Try again."); }
}

function totals()
{
    const items = Number(state.cart?.total ?? 0);
    const shipping = items < config.freeShippingFrom ? config.shippingPrice : 0;
    return { items, shipping, total: items + shipping };
}

const totalsTable = () =>
{
    const t = totals();
    return `<dl class="totals">
        <div><dt>Items</dt><dd>${money(t.items)}</dd></div>
        <div><dt>Shipping</dt><dd>${price(t.shipping)}</dd></div>
        <div class="grand"><dt>Total</dt><dd>${money(t.total)}</dd></div>
    </dl>`;
};

async function openCart()
{
    if (!session.get()) { afterLogin = openCart; openAccount(); return; }
    await loadCart();
    if (!session.get()) return;
    drawCart();
    if (!$("cart-dialog").open) $("cart-dialog").showModal();
}

function drawCart()
{
    const lines = cartLines();
    const missing = config.freeShippingFrom - totals().items;

    $("cart-dialog").innerHTML = `
        <button type="button" class="close" data-close aria-label="Close">×</button>
        <h2 id="cart-title">Your cart</h2>
        ${lines.length ? `
            <ul class="cart-lines">${lines.map(({ product, quantity, lineTotal }) => `
                <li>
                    <div class="thumb">${artwork(product)}</div>
                    <div><h3>${safe(product.name)}</h3>
                        <div class="stepper">
                            <button type="button" data-quantity="${product.productId}" data-to="${quantity - 1}" ${quantity < 2 ? "disabled" : ""} aria-label="One less ${safe(product.name)}">−</button>
                            <span>${quantity}</span>
                            <button type="button" data-quantity="${product.productId}" data-to="${quantity + 1}" ${quantity >= product.stock ? "disabled" : ""} aria-label="One more ${safe(product.name)}">+</button>
                        </div>
                    </div>
                    <strong>${price(lineTotal)}</strong>
                </li>`).join("")}
            </ul>
            <div class="drawer-foot">
                <p>${missing > 0 ? `Add ${money(missing)} more for free shipping.` : "This order ships free."}</p>
                <div class="charge" aria-hidden="true"><i style="width:${Math.min(100, totals().items / config.freeShippingFrom * 100)}%"></i></div>
                ${totalsTable()}
                <button type="button" class="button wide" id="go-checkout">Check out</button>
                <button type="button" class="link" id="clear-cart">Empty the cart</button>
            </div>`
        : `<div class="empty"><h3>Your cart is empty</h3><p>Pick something off the shelf and it shows up here.</p><button type="button" class="button" data-close>Browse the store</button></div>`}`;

    if (!lines.length) return;
    $("go-checkout").onclick = openShipping;
    $("clear-cart").onclick = async () =>
    {
        try { state.cart = await api.clearCart(); drawAccount(); drawCart(); }
        catch (error) { handleError(error, "The cart was not emptied. Try again."); }
    };
}

// ---------- checkout ----------

async function openShipping()
{
    let profile;
    try { profile = await api.profile(); }
    catch (error) { handleError(error, "Your address did not load. Try again."); return; }

    $("cart-dialog").innerHTML = `
        <button type="button" class="close" data-close aria-label="Close">×</button>
        <h2 id="cart-title">Where should it go?</h2>
        <form id="shipping-form">
            ${addressFields(profile)}
            <div class="drawer-foot">
                ${totalsTable()}
                <button class="button wide">Place order</button>
                <button type="button" class="link" id="back-to-cart">Back to cart</button>
            </div>
        </form>`;

    $("back-to-cart").onclick = drawCart;
    $("shipping-form").onsubmit = async event =>
    {
        event.preventDefault();
        const button = event.target.querySelector(".button");
        button.disabled = true; // a double click must not place two orders
        button.textContent = "Placing order…";
        try
        {
            // the API copies the address from the profile, so save it first
            await api.saveProfile({ ...profile, ...Object.fromEntries(new FormData(event.target)) });
            const receipt = await api.checkout();
            $("cart-dialog").close();
            await loadCart();
            showReceipt(receipt);
            refreshStock();
        }
        catch (error)
        {
            button.disabled = false;
            button.textContent = "Place order";
            handleError(error, "The order did not go through. Nothing was charged.");
        }
    };
}

function showReceipt(receipt)
{
    const when = new Date(receipt.date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
    const rows = [
        `<h2 id="receipt-title">Order placed</h2>`,
        `<p class="order-number">No. ${receipt.orderId}</p>`,
        `<p>${safe(when)}</p>`,
        `<p>Ships to ${safe(receipt.address)}, ${safe(receipt.city)}, ${safe(receipt.state)} ${safe(receipt.zip)}</p>`,
        `<hr>`,
        ...receipt.lineItems.map(line => `<p class="row"><span>${line.quantity} × ${safe(line.product.name)}</span><span>${price(line.lineTotal)}</span></p>`),
        `<hr>`,
        `<p class="row"><span>Shipping</span><span>${price(receipt.shippingAmount)}</span></p>`,
        `<p class="row grand"><span>Total</span><span>${money(receipt.total)}</span></p>`
    ];

    $("receipt-dialog").innerHTML = `
        <div class="printer"></div>
        <div class="paper-slot"><div class="paper">${rows.join("")}<div class="barcode" aria-hidden="true"></div></div></div>
        <button type="button" class="button" data-close>Keep shopping</button>`;
    $("receipt-dialog").showModal();
    celebrate();
}

// ---------- events ----------

document.addEventListener("click", event =>
{
    const target = event.target.closest("button, dialog");
    if (!target) return;

    if (target.matches("[data-close]")) target.closest("dialog").close();
    else if (target.dataset.add) addToCart(Number(target.dataset.add), target.closest(".card, dialog")?.querySelector(".frame .art, .detail-poster .art"));
    else if (target.dataset.open) openProduct(target.dataset.open, target.querySelector(".art"));
    else if (target.dataset.quantity) changeQuantity(Number(target.dataset.quantity), Number(target.dataset.to));
    else if (target.dataset.category)
    {
        $(`cat-${target.dataset.category}`).click();
        $("store").scrollIntoView();
    }
    else if (event.target.matches("dialog"))
    {
        // a click on the dark area around a dialog closes it
        const box = event.target.getBoundingClientRect();
        const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) event.target.close();
    }
});

$("account-dialog").addEventListener("close", () => { if (!session.get()) afterLogin = null; });
$("account-button").onclick = () => session.get() ? openProfile() : openAccount();
$("logout-button").onclick = () => logout();
$("cart-button").onclick = openCart;

$("category-tabs").addEventListener("change", event =>
{
    state.category = event.target.value;
    fillTypes();
    search();
});
$("genre").addEventListener("change", search);
$("search").addEventListener("input", drawShelf);
$("in-stock").addEventListener("change", () => { drawShelf(); dealCards($("products").querySelectorAll(".card")); });
$("sort").addEventListener("change", () => { drawShelf(); dealCards($("products").querySelectorAll(".card")); });

let sliderTimer;
for (const id of ["min-price", "max-price"])
{
    $(id).addEventListener("input", () =>
    {
        // the two sliders push each other, so min is never above max
        const min = $("min-price"), max = $("max-price");
        if (Number(min.value) > Number(max.value)) (id === "min-price" ? max : min).value = $(id).value;
        $("min-label").textContent = `$${min.value}`;
        $("max-label").textContent = `$${max.value}`;
        clearTimeout(sliderTimer);
        sliderTimer = setTimeout(search, 200); // wait until the slider stops moving
    });
}

$("filters").addEventListener("submit", event => event.preventDefault());
$("filters").addEventListener("reset", () => setTimeout(() => { state.category = ""; fillTypes(); search(); }));

document.title = config.storeName;
document.querySelectorAll("[data-store-name]").forEach(element => { element.textContent = element.dataset.text = config.storeName; });

const rebuildCity = openCity($("city"));
drawAccount();
loadStore().then(loadCart);
