import app from './app.js';
import trieService from './services/trieService.js';

const PORT = process.env.PORT || 5000;

// Initialize the autocomplete Trie on server boot
await trieService.initializeTrie();

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`  RR MEDICAL AGENCY B2B Wholesale backend listening`);
  console.log(`  Port: ${PORT}`);
  console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`=======================================================`);
});
