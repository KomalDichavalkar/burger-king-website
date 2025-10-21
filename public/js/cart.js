let cart = [];
const cartItemsEl = document.getElementById('cart-items');
const cartTotalEl = document.getElementById('cart-total');

function addToCart(name, price) {
  const numericPrice = parseInt(price.replace('₹', ''));
  const existing = cart.find(item => item.name === name);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ name, price: numericPrice, quantity: 1 });
  }
  renderCart();
}

function renderCart() {
  cartItemsEl.innerHTML = '';
  let total = 0;
  cart.forEach(item => {
    total += item.price * item.quantity;
    const li = document.createElement('li');
    li.textContent = `${item.name} x ${item.quantity} = ₹${item.price * item.quantity}`;
    cartItemsEl.appendChild(li);
  });
  cartTotalEl.textContent = `Total: ₹${total}`;
}

document.getElementById('checkout-btn').addEventListener('click', () => {
  if (cart.length === 0) {
    alert('Cart is empty!');
    return;
  }
  alert('Checkout successful! Total: ₹' + cart.reduce((acc, item) => acc + item.price * item.quantity, 0));
  cart = [];
  renderCart();
});
