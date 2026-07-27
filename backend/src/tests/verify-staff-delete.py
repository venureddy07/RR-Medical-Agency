import requests
import pymysql
import sys

def run_deletion_test():
    print("==================================================")
    print("   RR MEDICAL AGENCY - STAFF DELETION VERIFY      ")
    print("==================================================\n")

    base_url = "http://localhost:5000/api"
    
    # Connect to database for baseline queries & teardown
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
        super_admin_user_id = res.json()["user"]["user_id"]
        print(f"   [PASS] Super Admin User ID: {super_admin_user_id}")

        # Step 2: Login as DELIVERY_MANAGER (delivery@rrmedical.com)
        print("2. Logging in as DELIVERY_MANAGER (non-super-admin)...")
        res = requests.post(f"{base_url}/auth/login", json={
            "emailOrBusinessId": "delivery@rrmedical.com",
            "password": "password123"
        })
        assert res.status_code == 200, f"Staff Login failed: {res.text}"
        staff_token = res.json()["token"]
        print("   [PASS] Non-super-admin logged in.")

        # Step 3: Register a temporary test staff member
        print("3. Registering a temporary test staff member via SUPER_ADMIN...")
        temp_email = "temp_delete_test@rrmedical.com"
        cursor.execute("DELETE FROM users WHERE email = %s", (temp_email,))
        conn.commit()

        headers_admin = {"Authorization": f"Bearer {super_admin_token}"}
        res = requests.post(f"{base_url}/staff", headers=headers_admin, json={
            "staffName": "Delete Test Staff",
            "email": temp_email,
            "phone": "+91 8888888888",
            "role": "DELIVERY_MANAGER",
            "password": "password123"
        })
        assert res.status_code == 201, f"Failed to register staff: {res.text}"
        print("   [PASS] Temporary staff registered successfully.")

        # Find the staff_id of this registered staff member
        cursor.execute("SELECT s.staff_id, s.user_id FROM staff s JOIN users u ON s.user_id = u.user_id WHERE u.email = %s", (temp_email,))
        staff_row = cursor.fetchone()
        assert staff_row is not None, "Registered staff member not found in database!"
        temp_staff_id, temp_user_id = staff_row
        print(f"   Registered Staff ID: {temp_staff_id}, User ID: {temp_user_id}")

        # Step 4: Attempt to delete using INVENTORY_MANAGER token (Unauthorized)
        print("4. Testing unauthorized DELETE request (INVENTORY_MANAGER)...")
        headers_staff = {"Authorization": f"Bearer {staff_token}"}
        res = requests.delete(f"{base_url}/staff/{temp_staff_id}", headers=headers_staff)
        print(f"   Response status: {res.status_code}")
        assert res.status_code == 403, f"Expected 403 Forbidden, got {res.status_code}: {res.text}"
        print("   [PASS] Non-super-admin DELETE request blocked correctly with 403.")

        # Step 5: Test self-deletion protection using a SECOND SUPER_ADMIN
        print("5. Registering a second SUPER_ADMIN to test self-deletion...")
        second_admin_email = "second_admin@rrmedical.com"
        cursor.execute("DELETE FROM users WHERE email = %s", (second_admin_email,))
        conn.commit()

        res = requests.post(f"{base_url}/staff", headers=headers_admin, json={
            "staffName": "Second Super Admin",
            "email": second_admin_email,
            "phone": "+91 7777777777",
            "role": "SUPER_ADMIN",
            "password": "password123"
        })
        assert res.status_code == 201, f"Failed to register second admin: {res.text}"
        
        # Log in as Second Admin
        res = requests.post(f"{base_url}/auth/login", json={
            "emailOrBusinessId": second_admin_email,
            "password": "password123"
        })
        assert res.status_code == 200, f"Second Admin Login failed: {res.text}"
        second_admin_token = res.json()["token"]
        
        cursor.execute("SELECT staff_id FROM staff s JOIN users u ON s.user_id = u.user_id WHERE u.email = %s", (second_admin_email,))
        second_admin_staff_id = cursor.fetchone()[0]

        # Try to delete themselves
        headers_second_admin = {"Authorization": f"Bearer {second_admin_token}"}
        res = requests.delete(f"{base_url}/staff/{second_admin_staff_id}", headers=headers_second_admin)
        print(f"   Response status: {res.status_code}, body: {res.json()['message']}")
        assert res.status_code == 400, f"Expected 400 Bad Request, got {res.status_code}: {res.text}"
        assert "Cannot delete your own" in res.json()["message"], "Expected self-deletion validation message."
        print("   [PASS] Self-deletion blocked successfully.")

        # Step 6: Attempt primary SUPER_ADMIN deletion (user_id = 1) by Second Admin
        print("6. Testing primary SUPER_ADMIN (user_id = 1) deletion protection...")
        cursor.execute("SELECT staff_id FROM staff WHERE user_id = 1")
        primary_staff_id = cursor.fetchone()[0]
        res = requests.delete(f"{base_url}/staff/{primary_staff_id}", headers=headers_second_admin)
        print(f"   Response status: {res.status_code}, body: {res.json()['message']}")
        assert res.status_code == 400, f"Expected 400 Bad Request, got {res.status_code}: {res.text}"
        assert "primary SUPER_ADMIN" in res.json()["message"], "Expected primary admin deletion validation message."
        print("   [PASS] Primary SUPER_ADMIN protection working successfully.")

        # Clean up second admin using primary super admin token
        res = requests.delete(f"{base_url}/staff/{second_admin_staff_id}", headers=headers_admin)
        assert res.status_code == 200, f"Failed to delete second admin: {res.text}"

        # Step 7: Delete temporary staff using SUPER_ADMIN token (Authorized)
        print("7. Testing authorized DELETE request (SUPER_ADMIN)...")
        res = requests.delete(f"{base_url}/staff/{temp_staff_id}", headers=headers_admin)
        print(f"   Response status: {res.status_code}, body: {res.json()['message']}")
        assert res.status_code == 200, f"Expected 200 OK, got {res.status_code}: {res.text}"
        assert "permanently deleted" in res.json()["message"], "Expected successful deletion message."
        print("   [PASS] Authorized DELETE request succeeded.")

        # Step 8: Verify database records are permanently gone
        print("8. Verifying records are permanently removed from MySQL database...")
        cursor.execute("SELECT * FROM staff WHERE staff_id = %s", (temp_staff_id,))
        assert cursor.fetchone() is None, "Staff record still exists in database!"
        cursor.execute("SELECT * FROM users WHERE user_id = %s", (temp_user_id,))
        assert cursor.fetchone() is None, "User auth record still exists in database!"
        print("   [PASS] Staff and User database records permanently removed.")

        # Step 9: Try to login with the deleted staff member's credentials
        print("9. Verifying deleted staff can no longer log in...")
        res = requests.post(f"{base_url}/auth/login", json={
            "emailOrBusinessId": temp_email,
            "password": "password123"
        })
        print(f"   Login response status: {res.status_code}, body: {res.json()['message']}")
        assert res.status_code == 401, f"Expected 401 Unauthorized, got {res.status_code}"
        print("   [PASS] Deleted user login blocked successfully.")

        print("\n==================================================")
        print("   ALL ACCOUNT DELETION TESTS PASSED SUCCESSFULLY!")
        sys.exit(0)

    except Exception as e:
        print(f"\n[FAIL] Test encountered error: {e}")
        # Cleanup
        cursor.execute("DELETE FROM users WHERE email IN ('temp_delete_test@rrmedical.com', 'second_admin@rrmedical.com')")
        conn.commit()
        sys.exit(1)
    finally:
        conn.close()

if __name__ == '__main__':
    run_deletion_test()
