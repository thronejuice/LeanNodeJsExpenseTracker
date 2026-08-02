const fs = require('fs');
const path = require('path');
const { loadData, saveData } = require('./storage');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/**
 * Format currency amount (e.g. 20 -> "$20", 20.5 -> "$20.50")
 * @param {number} amount 
 * @returns {string}
 */
function formatAmount(amount) {
  if (Number.isInteger(amount)) {
    return `$${amount}`;
  }
  return `$${amount.toFixed(2)}`;
}

/**
 * Get current date string YYYY-MM-DD
 * @param {Date} [d]
 * @returns {string}
 */
function formatDate(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

class ExpenseManager {
  constructor(dataPath) {
    this.dataPath = dataPath;
  }

  _getData() {
    return loadData(this.dataPath);
  }

  _saveData(data) {
    saveData(data, this.dataPath);
  }

  /**
   * Adds an expense.
   * @param {Object} opts
   * @param {string} opts.description
   * @param {number} opts.amount
   * @param {string} [opts.category]
   * @returns {string} Status message
   */
  add({ description, amount, category }) {
    if (!description || typeof description !== 'string' || description.trim() === '') {
      throw new Error('Error: Description is required and cannot be empty.');
    }
    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      throw new Error('Error: Amount must be a positive number.');
    }

    const data = this._getData();
    const today = new Date();
    const dateStr = formatDate(today);
    const catStr = category && category.trim() ? category.trim() : 'General';

    const newExpense = {
      id: data.nextId,
      date: dateStr,
      description: description.trim(),
      amount: numericAmount,
      category: catStr,
    };

    data.expenses.push(newExpense);
    data.nextId += 1;

    this._saveData(data);

    let output = `Expense added successfully (ID: ${newExpense.id})`;

    // Check budget warning for the current month
    const monthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const monthlyBudget = data.budgets[monthKey];
    if (monthlyBudget !== undefined && monthlyBudget > 0) {
      const monthTotal = data.expenses
        .filter(exp => exp.date.startsWith(monthKey))
        .reduce((sum, exp) => sum + exp.amount, 0);

      if (monthTotal > monthlyBudget) {
        output += `\nWarning: You have exceeded your budget of ${formatAmount(monthlyBudget)} for ${MONTH_NAMES[today.getMonth()]}! Current spending: ${formatAmount(monthTotal)}.`;
      }
    }

    return output;
  }

  /**
   * Updates an expense.
   * @param {Object} opts
   * @param {number} opts.id
   * @param {string} [opts.description]
   * @param {number} [opts.amount]
   * @param {string} [opts.category]
   * @returns {string}
   */
  update({ id, description, amount, category }) {
    const numericId = Number(id);
    if (isNaN(numericId) || numericId <= 0) {
      throw new Error('Error: Expense ID must be a positive integer.');
    }

    const data = this._getData();
    const index = data.expenses.findIndex(exp => exp.id === numericId);
    if (index === -1) {
      throw new Error(`Error: Expense with ID ${numericId} not found.`);
    }

    const exp = data.expenses[index];

    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim() === '') {
        throw new Error('Error: Description cannot be empty.');
      }
      exp.description = description.trim();
    }

    if (amount !== undefined) {
      const numericAmount = Number(amount);
      if (isNaN(numericAmount) || numericAmount <= 0) {
        throw new Error('Error: Amount must be a positive number.');
      }
      exp.amount = numericAmount;
    }

    if (category !== undefined) {
      if (typeof category === 'string' && category.trim()) {
        exp.category = category.trim();
      }
    }

    data.expenses[index] = exp;
    this._saveData(data);

    return `Expense updated successfully (ID: ${numericId})`;
  }

  /**
   * Deletes an expense by ID.
   * @param {number} id
   * @returns {string}
   */
  delete(id) {
    const numericId = Number(id);
    if (isNaN(numericId) || numericId <= 0) {
      throw new Error('Error: Expense ID must be a positive integer.');
    }

    const data = this._getData();
    const index = data.expenses.findIndex(exp => exp.id === numericId);
    if (index === -1) {
      throw new Error(`Error: Expense with ID ${numericId} not found.`);
    }

    data.expenses.splice(index, 1);
    this._saveData(data);

    return 'Expense deleted successfully';
  }

  /**
   * Lists all expenses, optionally filtered by category.
   * @param {Object} [opts]
   * @param {string} [opts.category]
   * @returns {string}
   */
  list(opts = {}) {
    const data = this._getData();
    let expenses = data.expenses;

    if (opts.category && opts.category.trim()) {
      const catLower = opts.category.trim().toLowerCase();
      expenses = expenses.filter(exp => exp.category.toLowerCase() === catLower);
    }

    if (expenses.length === 0) {
      return 'No expenses found.';
    }

    const headers = ['ID', 'Date', 'Description', 'Amount', 'Category'];
    const rows = expenses.map(exp => [
      String(exp.id),
      exp.date,
      exp.description,
      formatAmount(exp.amount),
      exp.category || 'General'
    ]);

    // Calculate column widths
    const colWidths = headers.map((header, i) => {
      const maxRowLen = rows.reduce((max, row) => Math.max(max, row[i].length), 0);
      return Math.max(header.length, maxRowLen);
    });

    const formatRow = row => row.map((cell, i) => cell.padEnd(colWidths[i])).join('  ');

    const headerLine = formatRow(headers);
    const bodyLines = rows.map(formatRow);

    return [headerLine, ...bodyLines].join('\n');
  }

  /**
   * Gets expense summary.
   * @param {Object} [opts]
   * @param {number} [opts.month]
   * @returns {string}
   */
  summary(opts = {}) {
    const data = this._getData();

    if (opts.month !== undefined && opts.month !== null) {
      const monthNum = Number(opts.month);
      if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
        throw new Error('Error: Month must be an integer between 1 and 12.');
      }

      const currentYear = new Date().getFullYear();
      const monthStr = String(monthNum).padStart(2, '0');
      const prefix = `${currentYear}-${monthStr}`;

      const total = data.expenses
        .filter(exp => exp.date.startsWith(prefix))
        .reduce((sum, exp) => sum + exp.amount, 0);

      const monthName = MONTH_NAMES[monthNum - 1];
      return `Total expenses for ${monthName}: ${formatAmount(total)}`;
    }

    const total = data.expenses.reduce((sum, exp) => sum + exp.amount, 0);
    return `Total expenses: ${formatAmount(total)}`;
  }

  /**
   * Sets budget for a given month of current year.
   * @param {Object} opts
   * @param {number} opts.month
   * @param {number} opts.amount
   * @returns {string}
   */
  setBudget({ month, amount }) {
    const monthNum = Number(month);
    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      throw new Error('Error: Month must be an integer between 1 and 12.');
    }

    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount < 0) {
      throw new Error('Error: Budget amount must be a non-negative number.');
    }

    const currentYear = new Date().getFullYear();
    const monthKey = `${currentYear}-${String(monthNum).padStart(2, '0')}`;

    const data = this._getData();
    data.budgets[monthKey] = numericAmount;
    this._saveData(data);

    const monthName = MONTH_NAMES[monthNum - 1];
    return `Budget set successfully for ${monthName}: ${formatAmount(numericAmount)}`;
  }

  /**
   * Exports expenses to CSV file.
   * @param {string} [filepath]
   * @returns {string}
   */
  exportCsv(filepath = './expenses.csv') {
    const data = this._getData();
    const targetPath = path.resolve(process.cwd(), filepath);

    const header = 'ID,Date,Description,Amount,Category';
    const lines = data.expenses.map(exp => {
      // Escape description if it contains commas or quotes
      let desc = exp.description;
      if (desc.includes(',') || desc.includes('"')) {
        desc = `"${desc.replace(/"/g, '""')}"`;
      }
      return `${exp.id},${exp.date},${desc},${exp.amount},${exp.category || 'General'}`;
    });

    const csvContent = [header, ...lines].join('\n');

    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(targetPath, csvContent, 'utf8');
    return `Expenses exported successfully to ${filepath}`;
  }
}

module.exports = {
  ExpenseManager,
  MONTH_NAMES,
  formatAmount,
  formatDate,
};
