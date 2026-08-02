const { parseArgs } = require('util');
const path = require('path');
const { ExpenseManager } = require('./expenseManager');
const { DEFAULT_DATA_PATH } = require('./storage');

function showHelp() {
  console.log(`
Expense Tracker CLI

Usage:
  expense-tracker <command> [options]

Commands:
  add          Add a new expense
               --description <string> (required)
               --amount <number>      (required)
               --category <string>    (optional)

  update       Update an existing expense
               --id <number>          (required)
               --description <string> (optional)
               --amount <number>      (optional)
               --category <string>    (optional)

  delete       Delete an expense
               --id <number>          (required)

  list         List all expenses
               --category <string>    (optional filter)

  summary      View expense summary
               --month <number 1-12>  (optional)

  set-budget   Set monthly budget for current year
               --month <number 1-12>  (required)
               --amount <number>      (required)

  export       Export expenses to CSV file
               --filepath <string>    (optional, default: ./expenses.csv)

Global Options:
  --data <filepath>   Custom path to expenses JSON data file
  --help, -h          Show help menu
`);
}

function runCli(argv = process.argv.slice(2), customDataPath = null) {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h') || argv[0] === 'help') {
    showHelp();
    return;
  }

  const command = argv[0];
  const commandArgs = argv.slice(1);

  const optionsConfig = {
    description: { type: 'string', short: 'd' },
    amount: { type: 'string', short: 'a' },
    id: { type: 'string', short: 'i' },
    category: { type: 'string', short: 'c' },
    month: { type: 'string', short: 'm' },
    filepath: { type: 'string', short: 'f' },
    data: { type: 'string' },
  };

  let values;
  try {
    const parsed = parseArgs({
      args: commandArgs,
      options: optionsConfig,
      strict: false,
      allowPositionals: true,
    });
    values = parsed.values;
  } catch (err) {
    console.error(`Error parsing arguments: ${err.message}`);
    process.exitCode = 1;
    return;
  }

  const dataPath = customDataPath || values.data || DEFAULT_DATA_PATH;
  const manager = new ExpenseManager(dataPath);

  try {
    switch (command) {
      case 'add': {
        const result = manager.add({
          description: values.description,
          amount: values.amount,
          category: values.category,
        });
        console.log(result);
        break;
      }

      case 'update': {
        if (!values.id) {
          throw new Error('Error: --id is required to update an expense.');
        }
        const result = manager.update({
          id: values.id,
          description: values.description,
          amount: values.amount,
          category: values.category,
        });
        console.log(result);
        break;
      }

      case 'delete': {
        if (!values.id) {
          throw new Error('Error: --id is required to delete an expense.');
        }
        const result = manager.delete(values.id);
        console.log(result);
        break;
      }

      case 'list': {
        const result = manager.list({ category: values.category });
        console.log(result);
        break;
      }

      case 'summary': {
        const result = manager.summary({ month: values.month });
        console.log(result);
        break;
      }

      case 'set-budget': {
        if (!values.month) {
          throw new Error('Error: --month is required for setting budget.');
        }
        if (!values.amount) {
          throw new Error('Error: --amount is required for setting budget.');
        }
        const result = manager.setBudget({
          month: values.month,
          amount: values.amount,
        });
        console.log(result);
        break;
      }

      case 'export': {
        const filepath = values.filepath || './expenses.csv';
        const result = manager.exportCsv(filepath);
        console.log(result);
        break;
      }

      default:
        console.error(`Unknown command: "${command}". Use --help to see available commands.`);
        process.exitCode = 1;
        break;
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}

module.exports = { runCli };

if (require.main === module) {
  runCli();
}
