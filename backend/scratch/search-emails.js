import fs from 'fs';
import path from 'path';

const searchDir = path.resolve('..'); // search parent directory (entire project)
const targetString = '@rrmedical.in';
const results = [];

function searchFiles(dir) {
  let files;
  try {
    files = fs.readdirSync(dir);
  } catch (err) {
    return;
  }

  for (const file of files) {
    const filePath = path.join(dir, file);
    
    // Skip node_modules, .git, build, dist, brain, .system_generated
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
      searchFiles(filePath);
    } else if (stats.isFile()) {
      // Check file types (source code, config, documentation)
      const ext = path.extname(filePath);
      if (['.js', '.jsx', '.json', '.html', '.css', '.env', '.md', '.sql', '.sh'].includes(ext) || file === '.env') {
        try {
          const content = fs.readFileSync(filePath, 'utf8');
          if (content.includes(targetString)) {
            const lines = content.split('\n');
            const matches = [];
            lines.forEach((line, idx) => {
              if (line.includes(targetString)) {
                matches.push({ lineNum: idx + 1, text: line.trim() });
              }
            });
            results.push({ filePath, matches });
          }
        } catch (err) {
          // ignore read errors
        }
      }
    }
  }
}

console.log("Searching for:", targetString, "in:", searchDir);
searchFiles(searchDir);

console.log("\nFOUND MATCHES:");
results.forEach(res => {
  console.log(`\nFile: ${res.filePath}`);
  res.matches.forEach(m => {
    console.log(`  Line ${m.lineNum}: ${m.text}`);
  });
});

console.log(`\nTotal files containing matches: ${results.length}`);
