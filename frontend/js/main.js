
// TIFFINHUB SHARED FRONTEND LOGIC

const CART_KEY = "tiffinHubCart";
const ORDERS_KEY = "tiffinHubOrders";

// READ LOCAL STORAGE
function readStore(key, fallback = []) {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch (error) {
        return fallback;
    }
}

let cart = readStore(CART_KEY, []);

// SAVE CART
function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

// PRICE FORMAT
function money(n) {
    return "₹" + Number(n || 0).toLocaleString("en-IN");
}

// TOTAL QUANTITY
function totalQty() {
    return cart.reduce(
        (sum, item) => sum + Number(item.quantity || 0),
        0
    );
}

// SUBTOTAL
function subtotal() {
    return cart.reduce(
        (sum, item) =>
            sum + Number(item.price || 0) * Number(item.quantity || 0),
        0
    );
}

// SET TEXT
function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

// UPDATE CART COUNTER
function updateCartCounter() {
    setText("cartCount", totalQty());
}

// FOOD IMAGE PATH
function getFoodImage(image) {
    if (!image) {
        return "https://placehold.co/150x150?text=TiffinHub";
    }

    if (/^https?:\/\//i.test(image)) {
        return image;
    }

    return "../../images/" + encodeURIComponent(image);
}

// ADD TO CART
function addToCart(id) {

    let food = null;
    let isApiFood = false;

    // FIRST PRIORITY: DATABASE FOOD
    if (
        typeof apiFoodItems !== "undefined" &&
        Array.isArray(apiFoodItems)
    ) {
        food = apiFoodItems.find(
            item => Number(item.id) === Number(id)
        );

        if (food) {
            isApiFood = true;
        }
    }

    // SAMPLE FOOD: ONLY FOR PAGES WITHOUT API FOOD DATA
    if (
        !food &&
        typeof apiFoodItems === "undefined" &&
        typeof foodItems !== "undefined"
    ) {
        food = foodItems.find(
            item => Number(item.id) === Number(id)
        );
    }

    if (!food) {
        alert("Food not found. Please refresh the menu.");
        return;
    }

    if (isApiFood && Number(food.is_available) !== 1) {
        alert("This food is currently unavailable!");
        return;
    }

    const itemId = Number(food.id);

    const foodName = food.food_name || food.name;
    const foodImage = food.image || "";
    const foodPrice = Number(food.price || 0);
    const foodDescription = food.description || "";
    const foodCategory = food.category || "Other";

    const existingItem = cart.find(
        item => Number(item.id) === itemId
    );

    if (existingItem) {
        existingItem.quantity++;
        existingItem.image = foodImage;
        existingItem.food_id = itemId;
    } else {
        cart.push({
            id: itemId,
            food_id: itemId,
            name: foodName,
            image: foodImage,
            price: foodPrice,
            description: foodDescription,
            category: foodCategory,
            quantity: 1
        });
    }

    saveCart();
    updateCartCounter();

    alert(foodName + " added to cart!");
}

// FOOD CARD
function foodCard(food) {
    return `
        <div class="col-md-6 col-lg-4">
            <article class="food-card">
                <a href="food-details.html?id=${food.id}"
                    class="food-image d-block">
                    <img
                        src="${getFoodImage(food.image)}"
                        alt="${food.name}"
                        loading="lazy"
                    >
                </a>

                <div class="food-content">
                    <span class="food-category">
                        ${food.category}
                    </span>

                    <h5>${food.name}</h5>

                    <p>${food.description}</p>

                    <div class="food-bottom">
                        <strong class="food-price">
                            ${money(food.price)}
                        </strong>

                        <button
                            class="btn btn-brand btn-sm"
                            onclick="addToCart(${food.id})"
                        >
                            <i class="bi bi-bag-plus"></i>
                            Add to Cart
                        </button>
                    </div>
                </div>
            </article>
        </div>
    `;
}

// DISPLAY POPULAR FOODS
function displayPopularFoods() {
    const element = document.getElementById(
        "popularFoodContainer"
    );

    if (element && typeof foodItems !== "undefined") {
        element.innerHTML = foodItems
            .filter(item => item.isPopular)
            .map(foodCard)
            .join("");
    }
}

// RENDER CART
function renderCart() {
    const element = document.getElementById(
        "cartItemsContainer"
    );

    if (!element) return;

    const empty = document.getElementById("emptyCart");

    element.innerHTML = cart.map(item => {
        const imageUrl = getFoodImage(item.image);

        return `
            <div class="cart-item">
                <img
                    src="${imageUrl}"
                    alt="${item.name}"
                    onerror="this.onerror=null;this.src='https://placehold.co/150x150?text=TiffinHub'"
                >

                <div class="cart-item-info">
                    <h6>${item.name}</h6>
                    <p>${money(item.price)} each</p>

                    <div class="quantity-control">
                        <button
                            type="button"
                            onclick="changeQuantity(${item.id}, -1)"
                        >−</button>

                        <span>${item.quantity}</span>

                        <button
                            type="button"
                            onclick="changeQuantity(${item.id}, 1)"
                        >+</button>
                    </div>
                </div>

                <div class="cart-item-end">
                    <strong>
                        ${money(item.price * item.quantity)}
                    </strong>

                    <button
                        type="button"
                        class="remove-btn"
                        onclick="removeFromCart(${item.id})"
                    >
                        <i class="bi bi-trash"></i>
                        Remove
                    </button>
                </div>
            </div>
        `;
    }).join("");

    if (empty) {
        empty.style.display = cart.length ? "none" : "block";
    }

    setText(
        "itemCount",
        `${totalQty()} item${totalQty() === 1 ? "" : "s"}`
    );

    const deliveryFee =
        typeof DELIVERY_FEE !== "undefined"
            ? DELIVERY_FEE
            : 30;

    const sub = subtotal();
    const fee = sub > 0 ? deliveryFee : 0;

    setText("cartSubtotal", money(sub));
    setText("deliveryFee", money(fee));
    setText("cartTotal", money(sub + fee));
}

// CHANGE QUANTITY
function changeQuantity(id, delta) {
    const item = cart.find(
        item => Number(item.id) === Number(id)
    );

    if (!item) return;

    item.quantity += delta;

    if (item.quantity <= 0) {
        cart = cart.filter(
            item => Number(item.id) !== Number(id)
        );
    }

    saveCart();
    renderCart();
    updateCartCounter();
}

// REMOVE FROM CART
function removeFromCart(id) {
    cart = cart.filter(
        item => Number(item.id) !== Number(id)
    );

    saveCart();
    renderCart();
    updateCartCounter();
}

// CHECKOUT BUTTON
function setupCheckoutButton() {
    const button = document.getElementById("checkoutBtn");

    if (button) {
        button.addEventListener("click", () => {
            if (!cart.length) {
                alert("Your cart is empty.");
                return;
            }

            location.href = "checkout.html";
        });
    }
}

// RENDER CHECKOUT
function renderCheckout() {
    const element = document.getElementById("checkoutItems");

    if (!element) return;

    if (!cart.length) {
        alert("Your cart is empty. Please select a meal first.");
        location.replace("menu.html");
        return;
    }

    element.innerHTML = cart.map(item => `
        <div class="summary-line">
            <span>${item.name} × ${item.quantity}</span>
            <strong>
                ${money(item.price * item.quantity)}
            </strong>
        </div>
    `).join("");

    const deliveryFee =
        typeof DELIVERY_FEE !== "undefined"
            ? DELIVERY_FEE
            : 30;

    const sub = subtotal();

    setText("checkoutSubtotal", money(sub));
    setText("checkoutDelivery", money(deliveryFee));
    setText("checkoutTotal", money(sub + deliveryFee));
}

// DEMO PLACE ORDER
function placeOrder(event) {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    if (!cart.length) {
        alert("Cart is empty.");
        return;
    }

    const payment = document.querySelector(
        'input[name="paymentMethod"]:checked'
    );

    const deliveryFee =
        typeof DELIVERY_FEE !== "undefined"
            ? DELIVERY_FEE
            : 30;

    const order = {
        orderId: "TH" + Date.now().toString().slice(-8),
        customerName: document.getElementById("customerName").value.trim(),
        customerPhone: document.getElementById("customerPhone").value.trim(),
        deliveryAddress: document.getElementById("deliveryAddress").value.trim(),
        landmark: document.getElementById("landmark").value.trim(),
        instructions: document.getElementById("deliveryInstructions").value.trim(),
        paymentMethod: payment ? payment.value : "cash",
        items: cart,
        subtotal: subtotal(),
        deliveryFee: deliveryFee,
        totalAmount: subtotal() + deliveryFee,
        orderDate: new Date().toLocaleString("en-IN"),
        status: "Pending"
    };

    const orders = readStore(ORDERS_KEY, []);

    orders.push(order);

    localStorage.setItem(
        ORDERS_KEY,
        JSON.stringify(orders)
    );

    cart = [];

    saveCart();

    alert("Demo order placed! Order ID: " + order.orderId);

    location.href = "my-orders.html";
}

// PAGE LOAD
document.addEventListener("DOMContentLoaded", () => {
    cart = readStore(CART_KEY, []);

    displayPopularFoods();
    renderCart();
    renderCheckout();
    updateCartCounter();
    setupCheckoutButton();

    const form = document.getElementById("checkoutForm");

    if (form) {
        form.addEventListener("submit", placeOrder);
    }
});
