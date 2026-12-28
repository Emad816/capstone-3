// every request to the Spring Boot API goes through this file

class ApiError extends Error
{
    constructor(status, message)
    {
        super(message);
        this.status = status; // 0 means the API did not answer at all
    }
}

const session = {
    get()
    {
        try { return JSON.parse(localStorage.getItem("nightcart-user")); }
        catch { return null; }
    },
    save(user) { localStorage.setItem("nightcart-user", JSON.stringify(user)); },
    clear() { localStorage.removeItem("nightcart-user"); }
};

async function request(method, path, body)
{
    const headers = {};
    const user = session.get();

    if (body) headers["Content-Type"] = "application/json";
    if (user) headers["Authorization"] = `Bearer ${user.token}`;

    let response;
    try
    {
        response = await fetch(config.baseUrl + path, {
            method,
            headers,
            body: body ? JSON.stringify(body) : undefined
        });
    }
    catch
    {
        throw new ApiError(0, "The store's API is not answering.");
    }

    if (!response.ok) throw new ApiError(response.status, `${method} ${path} returned ${response.status}`);

    const text = await response.text();
    return text ? JSON.parse(text) : null;
}

const api = {
    categories: () => request("GET", "/categories"),

    // the API does the filtering; empty filters are left out of the URL
    products(filter = {})
    {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(filter))
        {
            if (value !== "" && value !== null && value !== undefined) query.set(key, value);
        }
        const text = query.toString();
        return request("GET", "/products" + (text ? `?${text}` : ""));
    },

    async login(username, password)
    {
        const answer = await request("POST", "/login", { username, password });
        session.save({ token: answer.token, username: answer.user.username });
    },

    // the role is always USER here, so nobody can sign up as an admin from the website
    register: (username, password, confirmPassword) =>
        request("POST", "/register", { username, password, confirmPassword, role: "USER" }),

    profile: () => request("GET", "/profile"),
    saveProfile: (profile) => request("PUT", "/profile", profile),

    cart: () => request("GET", "/cart"),
    addToCart: (productId) => request("POST", `/cart/products/${productId}`),
    setQuantity: (productId, quantity) => request("PUT", `/cart/products/${productId}`, { quantity }),
    clearCart: () => request("DELETE", "/cart"),

    checkout: () => request("POST", "/orders")
};
