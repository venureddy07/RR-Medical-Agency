import requests
import pymysql
import sys

def run_customer_deletion_test():
    print("==================================================")
    print("   RR MEDICAL AGENCY - CUSTOMER DELETION VERIFY   ")
    print("==================================================\n")

    base_url = "http://localhost:5000/api"
    
    # Connect to database for setup, checks, & cleanup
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
        # Step 1: Login as SUPER_ADMIN (admin@rrmedical.com)
        print("1. Logging in as SUPER_ADMIN...")
        res = requests.post(f"{base_url}/auth/login", json={
            "emailOrBusinessId": "admin@rrmedical.com",
            "password": "password123"
        })
        assert res.status_code == 200, f"SuperAdmin Login failed: {res.text}"
        super_admin_token = res.json()["token"]
        print("   [PASS] Super Admin logged in.")

        # Step 2: Login as DELIVERY_MANAGER (non-super-admin)
        print("2. Logging in as DELIVERY_MANAGER (non-super-admin)...")
        res = requests.post(f"{base_url}/auth/login", json={
            "emailOrBusinessId": "delivery@rrmedical.com",
            "password": "password123"
        })
        assert res.status_code == 200, f"Staff Login failed: {res.text}"
        staff_token = res.json()["token"]
        print("   [PASS] Non-super-admin logged in.")

        # Step 3: Set up temporary customer & linked transactional records in MySQL
        print("3. Setting up temporary customer and associated B2B transactional records in MySQL...")
        temp_email = "temp_cust_delete@example.com"
        temp_biz_id = "CUST-TEMP-99"
        
        # Clean up any leftover records
        cursor.execute("DELETE FROM users WHERE email = %s", (temp_email,))
        
        # Insert user auth record
        cursor.execute("""
            INSERT INTO users (business_id, email, password_hash, role, account_status)
            VALUES (%s, %s, '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'ACTIVE')
        """, (temp_biz_id, temp_email))
        temp_user_id = cursor.lastrowid
        
        # Insert customer profile
        cursor.execute("""
            INSERT INTO customers (user_id, business_name, contact_person, business_type, drug_license_number, gst_number, phone, email, address, city, state, pin_code, status)
            VALUES (%s, 'Temp Delete Pharmacy', 'John Test', 'Pharmacy', 'DL-TEMP-11', '07GSTTEMP99', '+91 8888888899', %s, 'Temp Address', 'Noida', 'Uttar Pradesh', '201301', 'ACTIVE')
        """, (temp_user_id, temp_email))
        temp_cust_id = cursor.lastrowid
        
        # Insert order
        cursor.execute("""
            INSERT INTO orders (customer_id, subtotal, gst_amount, total_amount, priority, status)
            VALUES (%s, 1000.00, 120.00, 1120.00, 1, 'NEW')
        """, (temp_cust_id,))
        temp_order_id = cursor.lastrowid

        # Insert order item
        cursor.execute("""
            INSERT INTO order_items (order_id, medicine_id, quantity, unit_price, gst_percentage, subtotal)
            VALUES (%s, 1, 10, 100.00, 12.00, 1000.00)
        """, (temp_order_id,))
        temp_item_id = cursor.lastrowid

        # Insert batch allocation
        cursor.execute("""
            INSERT INTO batch_allocations (order_item_id, batch_id, allocated_quantity)
            VALUES (%s, 1, 10)
        """, (temp_item_id,))
        temp_alloc_id = cursor.lastrowid

        # Insert order status history
        cursor.execute("""
            INSERT INTO order_status_history (order_id, status, notes, changed_by)
            VALUES (%s, 'NEW', 'Initial setup', 'Test System')
        """, (temp_order_id,))

        # Insert notification
        cursor.execute("""
            INSERT INTO notifications (user_id, title, message, type)
            VALUES (%s, 'Welcome', 'Welcome to RR Medical Agency!', 'INFO')
        """, (temp_user_id,))

        # Insert delivery
        cursor.execute("""
            INSERT INTO deliveries (order_id, delivery_address, city, delivery_status)
            VALUES (%s, 'Temp Address', 'Noida', 'PENDING')
        """, (temp_order_id,))

        # Insert stock movement
        cursor.execute("""
            INSERT INTO stock_movements (medicine_id, batch_id, movement_type, quantity, previous_stock, new_stock, reference_order_id, performed_by)
            VALUES (1, 1, 'ORDER_ALLOCATION', -10, 100, 90, %s, 'Test System')
        """, (temp_order_id,))
        
        print(f"   Created Customer ID: {temp_cust_id}, User ID: {temp_user_id}, Order ID: {temp_order_id}")

        # Step 4: Attempt to delete using INVENTORY_MANAGER token (Unauthorized)
        print("4. Testing unauthorized DELETE request (INVENTORY_MANAGER)...")
        headers_staff = {"Authorization": f"Bearer {staff_token}"}
        res = requests.delete(f"{base_url}/customers/{temp_cust_id}", headers=headers_staff)
        print(f"   Response status: {res.status_code}")
        assert res.status_code == 403, f"Expected 403 Forbidden, got {res.status_code}: {res.text}"
        print("   [PASS] Non-super-admin DELETE request blocked correctly with 403.")

        # Step 5: Delete temporary customer using SUPER_ADMIN token (Authorized)
        print("5. Testing authorized DELETE request (SUPER_ADMIN)...")
        headers_admin = {"Authorization": f"Bearer {super_admin_token}"}
        res = requests.delete(f"{base_url}/customers/{temp_cust_id}", headers=headers_admin)
        print(f"   Response status: {res.status_code}, body: {res.json()['message']}")
        assert res.status_code == 200, f"Expected 200 OK, got {res.status_code}: {res.text}"
        assert "permanently deleted" in res.json()["message"], "Expected successful deletion message."
        print("   [PASS] Authorized DELETE request succeeded.")

        # Step 6: Verify all records are permanently gone from database
        print("6. Verifying records are permanently removed from MySQL database...")
        
        # Check customer
        cursor.execute("SELECT * FROM customers WHERE customer_id = %s", (temp_cust_id,))
        assert cursor.fetchone() is None, "Customer record still exists in database!"
        
        # Check user
        cursor.execute("SELECT * FROM users WHERE user_id = %s", (temp_user_id,))
        assert cursor.fetchone() is None, "User auth record still exists in database!"
        
        # Check order
        cursor.execute("SELECT * FROM orders WHERE order_id = %s", (temp_order_id,))
        assert cursor.fetchone() is None, "Order record still exists in database!"

        # Check order items
        cursor.execute("SELECT * FROM order_items WHERE order_id = %s", (temp_order_id,))
        assert cursor.fetchone() is None, "Order items still exist in database!"

        # Check batch allocations
        cursor.execute("SELECT * FROM batch_allocations WHERE order_item_id = %s", (temp_item_id,))
        assert cursor.fetchone() is None, "Batch allocations still exist in database!"

        # Check deliveries
        cursor.execute("SELECT * FROM deliveries WHERE order_id = %s", (temp_order_id,))
        assert cursor.fetchone() is None, "Delivery still exists in database!"

        # Check stock movements
        cursor.execute("SELECT * FROM stock_movements WHERE reference_order_id = %s", (temp_order_id,))
        assert cursor.fetchone() is None, "Stock movement reference still exists in database!"

        # Check notifications
        cursor.execute("SELECT * FROM notifications WHERE user_id = %s", (temp_user_id,))
        assert cursor.fetchone() is None, "Notification record still exists in database!"

        print("   [PASS] Customer and all 7 levels of dependent B2B transaction records permanently removed.")

        # Step 7: Try to login with the deleted customer's email or business ID
        print("7. Verifying deleted customer can no longer log in via email...")
        res = requests.post(f"{base_url}/auth/login", json={
            "emailOrBusinessId": temp_email,
            "password": "password123"
        })
        print(f"   Login response status: {res.status_code}, body: {res.json()['message']}")
        assert res.status_code == 401, f"Expected 401 Unauthorized, got {res.status_code}"
        
        print("8. Verifying deleted customer can no longer log in via business ID...")
        res = requests.post(f"{base_url}/auth/login", json={
            "emailOrBusinessId": temp_biz_id,
            "password": "password123"
        })
        print(f"   Login response status: {res.status_code}, body: {res.json()['message']}")
        assert res.status_code == 401, f"Expected 401 Unauthorized, got {res.status_code}"
        
        print("   [PASS] Deleted customer login blocked successfully.")

        print("\n==================================================")
        print("   ALL CUSTOMER DELETION TESTS PASSED SUCCESSFULLY!")
        sys.exit(0)

    except Exception as e:
        print(f"\n[FAIL] Test encountered error: {e}")
        # Clean up
        cursor.execute("DELETE FROM users WHERE email = 'temp_cust_delete@example.com'")
        sys.exit(1)
    finally:
        conn.close()

if __name__ == '__main__':
    run_customer_deletion_test()
