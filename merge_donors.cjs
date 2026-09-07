const fs = require('fs');

const initialDonorsContent = fs.readFileSync('src/data/initialDonors.ts', 'utf8');
const newDonorsJson = fs.readFileSync('new_donors.json', 'utf8');

const newDonorsList = JSON.parse(newDonorsJson);

// initialDonors.ts looks like: export const INITIAL_DONORS: Donor[] = [ ... ];
// We will replace the last "];" with the new donors JSON and "];"

const insertPos = initialDonorsContent.lastIndexOf('];');
if (insertPos !== -1) {
    let before = initialDonorsContent.substring(0, insertPos).trim();
    if (before.endsWith(',')) {
        before = before.substring(0, before.length - 1);
    }
    
    const newDonorsString = JSON.stringify(newDonorsList, null, 2);
    // Remove the opening '[' and closing ']' from the stringified array
    const innerDonorsString = newDonorsString.substring(1, newDonorsString.length - 1).trim();
    
    const finalContent = before + ',\n  ' + innerDonorsString + '\n];\n';
    fs.writeFileSync('src/data/initialDonors.ts', finalContent);
    console.log("Merged successfully.");
} else {
    console.log("Could not find closing bracket.");
}
