import requests
import pymysql
import sys

def run_quantity_test():
    print("==================================================")
    print("   RR MEDICAL AGENCY - QUANTITY SELECTION TEST   ")
    print("==================================================\n")

    base_url = "http://localhost:5000/api"

    # Connect to database to query live stock levels
    conn = pymysql.connect(
        host='127.0.0.1',
        port=3306,
        user='root',
        password='@Venur07',
        database='rr_medical_agency',
        autocommit=True
    )
    cursor = conn.cursor()

    try:
        # Step 1: Query database for current stock of medicine_id = 1 (Paracetamol 650mg)
        cursor.execute("SELECT medicine_name, total_stock FROM medicines WHERE medicine_id = 1")
        row = cursor.fetchone()
        assert row is not None, "Medicine ID 1 not found in database!"
        med_name, current_stock = row
        print(f"1. Target Product: {med_name} (ID: 1)")
        print(f"   Current database stock: {current_stock} packs")

        # Step 2: Log in as verified customer (contact@saimedical.com / password123)
        print("\n2. Logging in as registered customer...")
        res = requests.post(f"{base_url}/auth/login", json={
            "emailOrBusinessId": "contact@saimedical.com",
            "password": "password123"
        })
        assert res.status_code == 200, f"Customer login failed: {res.text}"
        customer_token = res.json()["token"]
        headers = {"Authorization": f"Bearer {customer_token}"}
        print("   [PASS] Customer logged in.")

        # Step 3: Test invalid quantity = 0
        print("\n3. Testing invalid quantity = 0...")
        payload = {"items": [{"medicine_id": 1, "quantity": 0}], "notes": "Test quantity 0"}
        res = requests.post(f"{base_url}/orders", json=payload, headers=headers)
        print(f"   Response status: {res.status_code}, body: {res.text}")
        assert res.status_code == 400, f"Expected 400 Bad Request, got {res.status_code}"
        print("   [PASS] Quantity = 0 rejected correctly.")

        # Step 4: Test invalid quantity = -1 (negative)
        print("\n4. Testing invalid quantity = -1...")
        payload = {"items": [{"medicine_id": 1, "quantity": -1}], "notes": "Test negative quantity"}
        res = requests.post(f"{base_url}/orders", json=payload, headers=headers)
        print(f"   Response status: {res.status_code}, body: {res.text}")
        assert res.status_code == 400, f"Expected 400 Bad Request, got {res.status_code}"
        print("   [PASS] Negative quantity rejected correctly.")

        # Step 5: Test invalid quantity = 5.5 (decimal)
        print("\n5. Testing invalid quantity = 5.5 (decimal)...")
        payload = {"items": [{"medicine_id": 1, "quantity": 5.5}], "notes": "Test decimal quantity"}
        res = requests.post(f"{base_url}/orders", json=payload, headers=headers)
        print(f"   Response status: {res.status_code}, body: {res.text}")
        assert res.status_code == 400, f"Expected 400 Bad Request, got {res.status_code}"
        print("   [PASS] Decimal quantity rejected correctly.")

        # Step 6: Test invalid quantity = stock + 1 (exceeding stock)
        exceeding_qty = current_stock + 1
        print(f"\n6. Testing invalid quantity = {exceeding_qty} (exceeds stock by 1)...")
        payload = {"items": [{"medicine_id": 1, "quantity": exceeding_qty}], "notes": "Test stock exceeding quantity"}
        res = requests.post(f"{base_url}/orders", json=payload, headers=headers)
        print(f"   Response status: {res.status_code}, body: {res.text}")
        assert res.status_code == 400, f"Expected 400 Bad Request, got {res.status_code}"
        assert res.json()["message"] == "Requested quantity exceeds available stock.", f"Expected error message: 'Requested quantity exceeds available stock.', got: '{res.json().get('message')}'"
        print("   [PASS] Quantity exceeding stock rejected with exact error message.")

        # Step 7: Test valid quantity = 1 (within stock if stock > 0)
        if current_stock >= 1:
            print("\n7. Testing valid quantity = 1...")
            payload = {"items": [{"medicine_id": 1, "quantity": 1}], "notes": "Test valid quantity 1"}
            res = requests.post(f"{base_url}/orders", json=payload, headers=headers)
            print(f"   Response status: {res.status_code}")
            assert res.status_code == 201, f"Expected 201 Created, got {res.status_code}: {res.text}"
            print("   [PASS] Valid quantity of 1 accepted correctly.")

            # Clean up the placed test order
            placed_order_id = res.json()["orderId"]
            cursor.execute("DELETE FROM orders WHERE order_id = %s", (placed_order_id,))
            print(f"   [CLEANUP] Deleted test order #{placed_order_id}")
        else:
            print("\n7. Skipped valid quantity test because database stock is 0.")

        print("\n==================================================")
        print("   ALL QUANTITY SELECTION TESTS PASSED SUCCESSFULLY!")
        sys.exit(0)

    except Exception as e:
        print(f"\n[FAIL] Test encountered error: {e}")
        sys.exit(1)
    finally:
        conn.close()

if __name__ == '__main__':
    run_quantity_test()
