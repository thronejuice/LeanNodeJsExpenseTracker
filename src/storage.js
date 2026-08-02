const fs = require('fs');
const path = require('path');

const DEFAULT_DATA_PATH = path.join(process.cwd(), 'expenses.json');

/**
 * Loads data from JSON file.
 * @param {string} [filePath]
 * @returns {{ expenses: Array, budgets: Object, nextId: number }}
 */
function loadData(filePath = DEFAULT_DATA_PATH) {
  if (!fs.existsSync(filePath)) {
    return { expenses: [], budgets: {}, nextId: 1 };
  }

  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw);
    return {
      expenses: Array.isArray(data.expenses) ? data.expenses : [],
      budgets: typeof data.budgets === 'object' && data.budgets !== null ? data.budgets : {},
      nextId: typeof data.nextId === 'number' ? data.nextId : 1,
    };
  } catch (err) {
    console.error(`Warning: Failed to read state from ${filePath}. Initializing new data.`);
    return { expenses: [], budgets: {}, nextId: 1 };
  }
}

/**
 * Saves data to JSON file.
 * @param {Object} data
 * @param {string} [filePath]
 */
function saveData(data, filePath = DEFAULT_DATA_PATH) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = {
  DEFAULT_DATA_PATH,
  loadData,
  saveData,
};
