import db from '../src/config/database.js';
import { getOrderById } from '../src/controllers/orderController.js';

async function testGuard() {
  try {
    console.log('1. Mocking getOrderById express parameters...');
    
    // We will test Order ID 2 (which is owned by customer_id = 3 / sribalajimedicals)
    // Let's get customer_id of Order 2 from DB
    const [orders] = await db.query('SELECT * FROM orders WHERE order_id = 2');
    const order = orders[0];
    console.log(`Order #2 Customer ID: ${order.customer_id}`);

    // Mock Express request, response, and next
    const makeMockReq = (role, customerId) => ({
      params: { id: 2 },
      user: {
        role,
        customer_id: customerId
      }
    });

    const makeMockRes = () => {
      const res = {};
      res.status = (code) => {
        res.statusCode = code;
        return res;
      };
      res.json = (data) => {
        res.body = data;
        return res;
      };
      return res;
    };

    // Test case 1: Admin user (should succeed)
    console.log('\nTest Case 1: Admin user requests Order #2');
    const reqAdmin = makeMockReq('ADMIN', null);
    const resAdmin = makeMockRes();
    await getOrderById(reqAdmin, resAdmin, (err) => console.log('Next called with err:', err));
    console.log('Status code:', resAdmin.statusCode || 200);
    console.log('Result order retrieved:', !!resAdmin.body?.order);

    // Test case 2: Correct Customer owner (should succeed)
    console.log('\nTest Case 2: Owner Customer requests Order #2');
    const reqOwner = makeMockReq('USER', order.customer_id);
    const resOwner = makeMockRes();
    await getOrderById(reqOwner, resOwner, (err) => console.log('Next called with err:', err));
    console.log('Status code:', resOwner.statusCode || 200);
    console.log('Result order retrieved:', !!resOwner.body?.order);

    // Test case 3: Incorrect Customer (should fail with 403)
    console.log('\nTest Case 3: Other Customer requests Order #2');
    const reqOther = makeMockReq('USER', 99999); // different customer_id
    const resOther = makeMockRes();
    await getOrderById(reqOther, resOther, (err) => console.log('Next called with err:', err));
    console.log('Status code:', resOther.statusCode);
    console.log('Response body:', resOther.body);

  } catch (err) {
    console.error('Guard test crashed:', err);
  } finally {
    db.end();
  }
}

testGuard();
