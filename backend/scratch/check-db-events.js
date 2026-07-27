import pool from '../src/config/database.js';

async function checkEvents() {
  const connection = await pool.getConnection();
  try {
    console.log('Querying triggers...');
    const [triggers] = await connection.query('SHOW TRIGGERS');
    console.log('Triggers found:', triggers.length);
    triggers.forEach(t => {
      console.log(`Trigger Name: ${t.Trigger}, Table: ${t.Table}, Event: ${t.Event}, Timing: ${t.Timing}`);
    });

    console.log('\nQuerying events...');
    const [events] = await connection.query('SHOW EVENTS');
    console.log('Events found:', events.length);
    events.forEach(e => {
      console.log(`Event Name: ${e.Name}, Status: ${e.Status}, Originator: ${e.Originator}`);
    });

    console.log('\nQuerying procedures/routines...');
    const [routines] = await connection.query('SHOW PROCEDURE STATUS WHERE Db = "rr_medical_agency"');
    console.log('Procedures found:', routines.length);
    routines.forEach(r => {
      console.log(`Procedure Name: ${r.Name}, Type: ${r.Type}`);
    });
  } catch (error) {
    console.error('Failed to query DB objects:', error);
  } finally {
    connection.release();
    pool.end();
  }
}

checkEvents();
