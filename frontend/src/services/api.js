
const API_BASE_URL = "http://127.0.0.1:8000";

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || `API request failed: ${response.status}`
    );
  }

  return data;
}

// PRODUCTS

export async function getProducts() {
  const response = await fetch(`${API_BASE_URL}/api/products`);
  return handleResponse(response);
}

export async function createProduct(product) {
  const response = await fetch(`${API_BASE_URL}/api/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(product),
  });

  return handleResponse(response);
}

export async function updateProduct(id, product) {
  const response = await fetch(`${API_BASE_URL}/api/products/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(product),
  });

  return handleResponse(response);
}

export async function deleteProduct(id) {
  const response = await fetch(`${API_BASE_URL}/api/products/${id}`, {
    method: "DELETE",
  });

  return handleResponse(response);
}

// ORDERS

export async function getOrders() {
  const response = await fetch(`${API_BASE_URL}/api/orders`);
  return handleResponse(response);
}

export async function createOrder(order) {
  const response = await fetch(`${API_BASE_URL}/api/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(order),
  });

  return handleResponse(response);
}
