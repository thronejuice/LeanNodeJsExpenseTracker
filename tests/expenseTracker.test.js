const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ExpenseManager, formatAmount, formatDate } = require('../src/expenseManager');

const TEST_DATA_PATH = path.join(__dirname, 'temp_test_expenses.json');
const TEST_CSV_PATH = path.join(__dirname, 'temp_test_export.csv');

function cleanupFiles() {
  if (fs.existsSync(TEST_DATA_PATH)) fs.unlinkSync(TEST_DATA_PATH);
  if (fs.existsSync(TEST_CSV_PATH)) fs.unlinkSync(TEST_CSV_PATH);
}

test.beforeEach(() => {
  cleanupFiles();
});

test.afterEach(() => {
  cleanupFiles();
});

test('ExpenseManager - add, list, summary', () => {
  const manager = new ExpenseManager(TEST_DATA_PATH);

  const res1 = manager.add({ description: 'Lunch', amount: 20 });
  assert.equal(res1, 'Expense added successfully (ID: 1)');

  const res2 = manager.add({ description: 'Dinner', amount: 10, category: 'Food' });
  assert.equal(res2, 'Expense added successfully (ID: 2)');

  const summary = manager.summary();
  assert.equal(summary, 'Total expenses: $30');

  const list = manager.list();
  assert.match(list, /ID\s+Date\s+Description\s+Amount\s+Category/);
  assert.match(list, /1\s+\d{4}-\d{2}-\d{2}\s+Lunch\s+\$20\s+General/);
  assert.match(list, /2\s+\d{4}-\d{2}-\d{2}\s+Dinner\s+\$10\s+Food/);
});

test('ExpenseManager - category filter', () => {
  const manager = new ExpenseManager(TEST_DATA_PATH);
  manager.add({ description: 'Lunch', amount: 20, category: 'Food' });
  manager.add({ description: 'Bus Ticket', amount: 5, category: 'Transport' });

  const foodList = manager.list({ category: 'Food' });
  assert.match(foodList, /Lunch/);
  assert.doesNotMatch(foodList, /Bus Ticket/);

  const transportList = manager.list({ category: 'transport' }); // case insensitive
  assert.match(transportList, /Bus Ticket/);
  assert.doesNotMatch(transportList, /Lunch/);
});

test('ExpenseManager - update expense', () => {
  const manager = new ExpenseManager(TEST_DATA_PATH);
  manager.add({ description: 'Lunch', amount: 20 });

  const updateRes = manager.update({ id: 1, description: 'Fancy Lunch', amount: 25, category: 'Dining' });
  assert.equal(updateRes, 'Expense updated successfully (ID: 1)');

  const list = manager.list();
  assert.match(list, /Fancy Lunch/);
  assert.match(list, /\$25/);
  assert.match(list, /Dining/);
});

test('ExpenseManager - delete expense', () => {
  const manager = new ExpenseManager(TEST_DATA_PATH);
  manager.add({ description: 'Lunch', amount: 20 });
  manager.add({ description: 'Dinner', amount: 10 });

  const deleteRes = manager.delete(1);
  assert.equal(deleteRes, 'Expense deleted successfully');

  const summary = manager.summary();
  assert.equal(summary, 'Total expenses: $10');
});

test('ExpenseManager - monthly summary', () => {
  const manager = new ExpenseManager(TEST_DATA_PATH);
  manager.add({ description: 'Lunch', amount: 20 });

  const currentMonth = new Date().getMonth() + 1;
  const monthSummary = manager.summary({ month: currentMonth });
  assert.match(monthSummary, new RegExp(`Total expenses for .*: \\$20`));
});

test('ExpenseManager - monthly budget warning', () => {
  const manager = new ExpenseManager(TEST_DATA_PATH);
  const currentMonth = new Date().getMonth() + 1;

  manager.setBudget({ month: currentMonth, amount: 25 });
  
  const res1 = manager.add({ description: 'Lunch', amount: 20 });
  assert.equal(res1.includes('Warning'), false);

  const res2 = manager.add({ description: 'Dinner', amount: 15 });
  assert.equal(res2.includes('Warning: You have exceeded your budget'), true);
});

test('ExpenseManager - export CSV', () => {
  const manager = new ExpenseManager(TEST_DATA_PATH);
  manager.add({ description: 'Lunch, with team', amount: 20, category: 'Food' });

  const exportMsg = manager.exportCsv(TEST_CSV_PATH);
  assert.match(exportMsg, /Expenses exported successfully/);

  assert.equal(fs.existsSync(TEST_CSV_PATH), true);
  const csvText = fs.readFileSync(TEST_CSV_PATH, 'utf8');
  assert.match(csvText, /ID,Date,Description,Amount,Category/);
  assert.match(csvText, /1,\d{4}-\d{2}-\d{2},"Lunch, with team",20,Food/);
});

test('ExpenseManager - error handling', () => {
  const manager = new ExpenseManager(TEST_DATA_PATH);

  assert.throws(() => manager.add({ description: '', amount: 10 }), /Description is required/);
  assert.throws(() => manager.add({ description: 'Lunch', amount: -5 }), /Amount must be a positive number/);
  assert.throws(() => manager.update({ id: 999, description: 'Test' }), /Expense with ID 999 not found/);
  assert.throws(() => manager.delete(999), /Expense with ID 999 not found/);
  assert.throws(() => manager.summary({ month: 13 }), /Month must be an integer between 1 and 12/);
});
