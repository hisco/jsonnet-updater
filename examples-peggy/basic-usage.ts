/**
 * Basic Usage Examples for Jsonnet Updater (Peggy Implementation)
 *
 * Run this file with:
 *   npx ts-node examples-peggy/basic-usage.ts
 */

import { updateJsonnet, parse, generate } from '../src-peggy/index';

console.log('=== Jsonnet Updater - Basic Examples ===\n');

// Example 1: Simple field update
console.log('1. Simple Field Update');
console.log('----------------------');
const example1 = updateJsonnet({
  jsonnetString: '{ name: "Alice", age: 30 }',
  updates: {
    name: 'Bob',
    age: 31
  }
});
console.log('Input:  { name: "Alice", age: 30 }');
console.log('Output:', example1.result);
console.log();

// Example 2: Nested updates
console.log('2. Nested Field Updates');
console.log('----------------------');
const example2 = updateJsonnet({
  jsonnetString: `{
  user: {
    name: "Alice",
    profile: {
      email: "alice@example.com",
      age: 30
    }
  }
}`,
  updates: {
    'user.name': 'Bob',
    'user.profile.email': 'bob@example.com'
  }
});
console.log('Updated nested fields:');
console.log(example2.result);
console.log();

// Example 3: Adding new fields
console.log('3. Adding New Fields');
console.log('-------------------');
const example3 = updateJsonnet({
  jsonnetString: '{ name: "Alice" }',
  updates: {
    age: 30,
    email: 'alice@example.com',
    roles: ['admin', 'user']
  }
});
console.log('Original: { name: "Alice" }');
console.log('Added fields:');
console.log(example3.result);
console.log();

// Example 4: Array updates
console.log('4. Array Updates');
console.log('---------------');
const example4 = updateJsonnet({
  jsonnetString: '{ items: [1, 2, 3], tags: ["old"] }',
  updates: {
    items: [10, 20, 30, 40],
    tags: ['new', 'updated']
  }
});
console.log('Updated arrays:');
console.log(example4.result);
console.log();

// Example 5: Preserving Jsonnet features
console.log('5. Preserving Jsonnet Features');
console.log('------------------------------');
const example5 = updateJsonnet({
  jsonnetString: `{
  local version = "1.0.0";
  local port = 8080;

  app: {
    name: "MyApp",
    version: version,
    config: {
      debug: false,
      port: port
    }
  }
}`,
  updates: {
    'app.config.debug': true,
    'app.config.port': 9000
  }
});
console.log('Local variables and expressions preserved:');
console.log(example5.result);
console.log();

// Example 6: Format options
console.log('6. Custom Formatting');
console.log('-------------------');
const example6a = updateJsonnet({
  jsonnetString: '{ name: "Alice", age: 30 }',
  updates: { name: 'Bob' },
  indent: '\t',
  preferSingleQuotes: true
});
console.log('With tabs and single quotes:');
console.log(example6a.result);

const example6b = updateJsonnet({
  jsonnetString: '{ name: "Alice", age: 30 }',
  updates: { name: 'Bob' },
  indent: '    ',  // 4 spaces
  trailingCommas: false
});
console.log('\nWith 4-space indent and no trailing commas:');
console.log(example6b.result);
console.log();

// Example 7: Parse and generate separately
console.log('7. Parse and Generate API');
console.log('------------------------');
const ast = parse('{ name: "Alice", items: [1, 2, 3] }');
console.log('AST type:', ast.body.type);
console.log('Generated (default formatting):');
console.log(generate(ast));
console.log('\nGenerated (custom formatting):');
console.log(generate(ast, { indent: '  ', preferSingleQuotes: true }));
console.log();

// Example 8: Complex real-world scenario
console.log('8. Real-World Configuration Update');
console.log('----------------------------------');
const example8 = updateJsonnet({
  jsonnetString: `{
  local env = "production";

  database: {
    host: "localhost",
    port: 5432,
    ssl: false,
    pool: {
      min: 2,
      max: 10
    }
  },

  cache: {
    enabled: true,
    ttl: 300,
    redis: {
      host: "localhost",
      port: 6379
    }
  },

  features: {
    newUI: false,
    analytics: true
  }
}`,
  updates: {
    'database.host': 'prod-db.example.com',
    'database.ssl': true,
    'database.pool.max': 20,
    'cache.ttl': 3600,
    'cache.redis.host': 'redis.example.com',
    'features.newUI': true
  }
});
console.log('Updated production configuration:');
console.log(example8.result);
console.log();

// Example 9: Error handling
console.log('9. Error Handling');
console.log('----------------');
try {
  updateJsonnet({
    jsonnetString: '{ invalid syntax }'
  });
} catch (error: any) {
  console.log('Caught error:', error.message);
}
console.log();

console.log('=== All Examples Complete ===');
