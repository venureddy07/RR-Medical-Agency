import Trie from '../dsa/Trie.js';
import db from '../config/database.js';

// Instantiate the manual Trie data structure
export const trieInstance = new Trie();

export const trieService = {
  /**
   * Loads all active medicines from the database and inserts them into the Trie.
   */
  async initializeTrie() {
    try {
      console.log('Initializing Trie for Medicine Autocomplete...');
      
      const [medicines] = await db.query(
        `SELECT medicine_id, medicine_name, brand_name, manufacturer, category, 
                composition, strength, pack_type, wholesale_price, minimum_order_quantity, 
                total_stock, status 
         FROM medicines 
         WHERE status != 'INACTIVE'`
      );

      let insertCount = 0;
      for (const med of medicines) {
        // Insert under name, brand name, and manufacturer to support multi-keyword lookup
        trieInstance.insert(med.medicine_name, med);
        trieInstance.insert(med.brand_name, med);
        trieInstance.insert(med.manufacturer, med);
        insertCount++;
      }
      console.log(`Trie initialized successfully. Loaded ${insertCount} medicines.`);
    } catch (error) {
      console.error('Failed to initialize Trie:', error.message);
    }
  },

  /**
   * Adds a newly created medicine to the Trie dynamically.
   */
  insertMedicine(med) {
    trieInstance.insert(med.medicine_name, med);
    trieInstance.insert(med.brand_name, med);
    trieInstance.insert(med.manufacturer, med);
  }
};

export default trieService;
