import pymysql

def run_integration_test():
    print("==================================================")
    print("   RR MEDICAL AGENCY - DB DISCOUNT INTEGRATION    ")
    print("==================================================\n")

    conn = pymysql.connect(
        host='127.0.0.1',
        port=3306,
        user='root',
        password='@Venur07',
        database='rr_medical_agency'
    )
    cursor = conn.cursor()

    try:
        # 1. Update Customer 1 (Sai Medical Store) to LOYAL with 10% discount enabled
        print("Step 1: Setting up customer discount profile...")
        cursor.execute("""
            UPDATE customers 
            SET customer_type = 'LOYAL', default_discount_percentage = 10.00, discount_enabled = 'YES'
            WHERE customer_id = 1
        """)
        conn.commit()

        # Query back to verify
        cursor.execute("SELECT customer_type, default_discount_percentage, discount_enabled FROM customers WHERE customer_id = 1")
        cust = cursor.fetchone()
        print(f"Customer 1 discount profile: Type={cust[0]}, DefaultDiscount={cust[1]}%, Enabled={cust[2]}\n")

        # 2. Simulate User Order Placement
        # Subtotal: Rs. 50,000.00
        # Since discount is enabled, apply 10.00%
        print("Step 2: Placing order with default customer discount (Rs. 50,000 subtotal)...")
        subtotal = 50000.00
        discount_pct = 10.00
        discount_amt = subtotal * (discount_pct / 100.0)
        taxable_subtotal = subtotal - discount_amt
        gst_amt = taxable_subtotal * 0.12 # 12% GST
        total_amt = taxable_subtotal + gst_amt

        cursor.execute("""
            INSERT INTO orders (customer_id, subtotal, gst_amount, total_amount, priority, status, discount_percentage, discount_amount, discount_type)
            VALUES (1, %s, %s, %s, 1, 'NEW', %s, %s, 'CUSTOMER_DEFAULT')
        """, (subtotal, gst_amt, total_amt, discount_pct, discount_amt))
        order_id = cursor.lastrowid
        conn.commit()

        # Retrieve order to verify values
        cursor.execute("SELECT subtotal, discount_percentage, discount_amount, gst_amount, total_amount, discount_type FROM orders WHERE order_id = %s", (order_id,))
        order = cursor.fetchone()
        print("Inserted Order Totals:")
        print(f"- Subtotal:             Rs. {order[0]}")
        print(f"- Discount Percentage:  {order[1]}%")
        print(f"- Discount Amount:      Rs. {order[2]}")
        print(f"- Taxable Subtotal:     Rs. {order[0] - order[2]}")
        print(f"- GST Amount:           Rs. {order[3]}")
        print(f"- Grand Total:          Rs. {order[4]}")
        print(f"- Discount Type:        {order[5]}\n")

        # Assertions
        assert order[0] == 50000.00, f"Expected 50000, got {order[0]}"
        assert order[1] == 10.00, f"Expected 10, got {order[1]}"
        assert order[2] == 5000.00, f"Expected 5000, got {order[2]}"
        assert order[3] == 5400.00, f"Expected 5400, got {order[3]}"
        assert order[4] == 50400.00, f"Expected 50400, got {order[4]}"
        assert order[5] == 'CUSTOMER_DEFAULT', f"Expected CUSTOMER_DEFAULT, got {order[5]}"
        print("[PASS] User order placement discount values match expected math!\n")

        # 3. Simulate Admin Manual Override to 15%
        print("Step 3: Simulating admin manual discount override to 15%...")
        new_discount_pct = 15.00
        new_discount_amt = subtotal * (new_discount_pct / 100.0)
        new_taxable_subtotal = subtotal - new_discount_amt
        new_gst_amt = new_taxable_subtotal * 0.12
        new_total_amt = new_taxable_subtotal + new_gst_amt

        # Update order with admin override
        cursor.execute("""
            UPDATE orders
            SET discount_percentage = %s, discount_amount = %s, gst_amount = %s, total_amount = %s, discount_type = 'ADMIN_MANUAL', discount_applied_by = 1
            WHERE order_id = %s
        """, (new_discount_pct, new_discount_amt, new_gst_amt, new_total_amt, order_id))
        conn.commit()

        # Retrieve order to verify override
        cursor.execute("SELECT subtotal, discount_percentage, discount_amount, gst_amount, total_amount, discount_type, discount_applied_by FROM orders WHERE order_id = %s", (order_id,))
        order_override = cursor.fetchone()
        print("Overridden Order Totals:")
        print(f"- Subtotal:             Rs. {order_override[0]}")
        print(f"- Discount Percentage:  {order_override[1]}%")
        print(f"- Discount Amount:      Rs. {order_override[2]}")
        print(f"- Taxable Subtotal:     Rs. {order_override[0] - order_override[2]}")
        print(f"- GST Amount:           Rs. {order_override[3]}")
        print(f"- Grand Total:          Rs. {order_override[4]}")
        print(f"- Discount Type:        {order_override[5]}")
        print(f"- Discount Applied By:  User ID {order_override[6]}\n")

        # Assertions
        assert order_override[0] == 50000.00, f"Expected 50000, got {order_override[0]}"
        assert order_override[1] == 15.00, f"Expected 15, got {order_override[1]}"
        assert order_override[2] == 7500.00, f"Expected 7500, got {order_override[2]}"
        assert order_override[3] == 5100.00, f"Expected 5100, got {order_override[3]}"
        assert order_override[4] == 47600.00, f"Expected 47600, got {order_override[4]}"
        assert order_override[5] == 'ADMIN_MANUAL', f"Expected ADMIN_MANUAL, got {order_override[5]}"
        assert order_override[6] == 1, f"Expected user_id 1, got {order_override[6]}"
        print("[PASS] Admin manual override recalculation matches expected math!\n")

        # Cleanup test order
        cursor.execute("DELETE FROM orders WHERE order_id = %s", (order_id,))
        conn.commit()
        print("Cleanup: Test order deleted.")
        print("\n==================================================")
        print("   INTEGRATION TEST PASSED SUCCESSFULLY!")

    except Exception as e:
        conn.rollback()
        print(f"\n[FAIL] Test encountered error: {e}")
        raise e
    finally:
        conn.close()

if __name__ == '__main__':
    run_integration_test()
