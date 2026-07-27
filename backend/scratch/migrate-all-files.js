import fs from 'fs';
import path from 'path';

const searchDir = path.resolve('..'); // parent directory (entire project)
let filesUpdated = 0;
let occurrencesReplaced = 0;

const replacements = [
  { from: 'admin@rrmedical.com', to: 'admin1@rrmedicals.in' },
  { from: 'admin@rrmedicals.in', to: 'admin1@rrmedicals.in' },
  { from: 'admin2@rrmedical.in', to: 'admin2@rrmedicals.in' },
  { from: '@rrmedical.com', to: '@rrmedicals.in' }
];

function processDirectory(dir) {
  let files;
  try {
    files = fs.readdirSync(dir);
  } catch (err) {
    return;
  }

  for (const file of files) {
    const filePath = path.join(dir, file);

    // Skip node_modules, git, output, system directories
    if (filePath.includes('node_modules') || 
        filePath.includes('.git') || 
        filePath.includes('dist') || 
        filePath.includes('brain') || 
        filePath.includes('.system_generated')) {
      continue;
    }

    let stats;
    try {
      stats = fs.statSync(filePath);
    } catch (err) {
      continue;
    }

    if (stats.isDirectory()) {
      processDirectory(filePath);
    } else if (stats.isFile()) {
      // Process text files
      const ext = path.extname(filePath);
      const isTextFile = ['.js', '.jsx', '.json', '.html', '.css', '.env', '.md', '.sql', '.sh'].includes(ext) || file === '.env';
      
      // Skip this script itself
      if (filePath.includes('migrate-all-files.js')) {
        continue;
      }

      if (isTextFile) {
        try {
          let content = fs.readFileSync(filePath, 'utf8');
          let modified = false;

          replacements.forEach(rep => {
            if (content.includes(rep.from)) {
              // Count occurrences
              const count = content.split(rep.from).length - 1;
              occurrencesReplaced += count;
              
              // Perform replacement
              const regex = new RegExp(rep.from, 'g');
              content = content.replace(regex, rep.to);
              modified = true;
            }
          });

          if (modified) {
            fs.writeFileSync(filePath, content, 'utf8');
            console.log(`Updated file: ${filePath}`);
            filesUpdated++;
          }
        } catch (err) {
          console.error(`Error processing file ${filePath}:`, err.message);
        }
      }
    }
  }
}

console.log("Starting global file replacement...");
processDirectory(searchDir);
console.log(`\nReplacement complete. Modified ${filesUpdated} files and replaced ${occurrencesReplaced} email references.`);
