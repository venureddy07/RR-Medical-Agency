(async () => {
  try {
    console.log("Logging in as customer contact@saimedical.com...");
    const loginRes = await fetch("http://localhost:5000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailOrBusinessId: "contact@saimedical.com", password: "password123" })
    });
    
    console.log("Login Status:", loginRes.status);
    const loginData = await loginRes.json();
    console.log("Login Body:", loginData);

    if (loginRes.status !== 200) {
      console.error("Login failed.");
      return;
    }

    const token = loginData.token;

    console.log("Fetching my orders...");
    const ordersRes = await fetch("http://localhost:5000/api/orders/my-orders", {
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    console.log("Orders Status:", ordersRes.status);
    const ordersData = await ordersRes.json();
    console.log("Orders Body:", ordersData);

  } catch (err) {
    console.error("Error:", err);
  }
})();
