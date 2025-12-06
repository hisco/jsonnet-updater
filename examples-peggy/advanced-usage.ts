/**
 * Advanced Usage Examples for Jsonnet Updater (Peggy Implementation)
 *
 * Run this file with:
 *   npx ts-node examples-peggy/advanced-usage.ts
 */

import { updateJsonnet, parse, generate } from '../src-peggy/index';
import { ObjectNode, ArrayNode, ObjectField } from '../src-peggy/ast/types';

console.log('=== Jsonnet Updater - Advanced Examples ===\n');

// Example 1: Kubernetes Configuration Management
console.log('1. Kubernetes Configuration Update');
console.log('---------------------------------');
const k8sConfig = `{
  local appName = "my-service";
  local namespace = "production";

  deployment: {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: {
      name: appName,
      namespace: namespace,
      labels: {
        app: appName,
        version: "1.0.0"
      }
    },
    spec: {
      replicas: 3,
      selector: {
        matchLabels: {
          app: appName
        }
      },
      template: {
        metadata: {
          labels: {
            app: appName,
            version: "1.0.0"
          }
        },
        spec: {
          containers: [{
            name: appName,
            image: "myregistry/my-service:1.0.0",
            ports: [{
              containerPort: 8080
            }],
            resources: {
              requests: {
                cpu: "100m",
                memory: "128Mi"
              },
              limits: {
                cpu: "500m",
                memory: "512Mi"
              }
            },
            env: [
              { name: "ENV", value: "production" },
              { name: "LOG_LEVEL", value: "info" }
            ]
          }]
        }
      }
    }
  }
}`;

const k8sResult = updateJsonnet({
  jsonnetString: k8sConfig,
  updates: {
    'deployment.spec.replicas': 5,
    'deployment.metadata.labels.version': '2.0.0',
    'deployment.spec.template.metadata.labels.version': '2.0.0',
    'deployment.spec.template.spec.containers.0.image': 'myregistry/my-service:2.0.0',
    'deployment.spec.template.spec.containers.0.resources.limits.memory': '1Gi'
  }
});
console.log('Updated K8s deployment (showing first 30 lines):');
console.log(k8sResult.result.split('\n').slice(0, 30).join('\n'));
console.log('... (truncated)');
console.log();

// Example 2: Multi-Environment Configuration
console.log('2. Multi-Environment Configuration');
console.log('---------------------------------');
const baseConfig = `{
  local defaults = {
    timeout: 30,
    retries: 3,
    logLevel: "info"
  };

  api: {
    host: "localhost",
    port: 8080,
    ssl: false,
    timeout: defaults.timeout,
    retries: defaults.retries
  },

  database: {
    host: "localhost",
    port: 5432,
    ssl: false,
    pool: {
      min: 2,
      max: 10
    }
  },

  logging: {
    level: defaults.logLevel,
    output: "console"
  }
}`;

// Development environment
const devConfig = updateJsonnet({
  jsonnetString: baseConfig,
  updates: {
    'logging.level': 'debug'
  }
});

// Production environment
const prodConfig = updateJsonnet({
  jsonnetString: baseConfig,
  updates: {
    'api.host': 'api.example.com',
    'api.ssl': true,
    'database.host': 'db.example.com',
    'database.ssl': true,
    'database.pool.max': 50,
    'logging.output': 'file'
  }
});

console.log('Development config (first 15 lines):');
console.log(devConfig.result.split('\n').slice(0, 15).join('\n'));
console.log();
console.log('Production config (first 15 lines):');
console.log(prodConfig.result.split('\n').slice(0, 15).join('\n'));
console.log();

// Example 3: Working with Comprehensions
console.log('3. Preserving Comprehensions');
console.log('---------------------------');
const comprehensionExample = `{
  local services = ["api", "worker", "cache"];

  deployments: [
    {
      name: service,
      replicas: 3,
      image: "myapp/" + service + ":latest"
    }
    for service in services
  ],

  ports: {
    [service]: 8000 + i
    for i in std.range(0, std.length(services) - 1)
    for service in [services[i]]
  }
}`;

const comprehensionResult = updateJsonnet({
  jsonnetString: comprehensionExample,
  updates: {
    // Comprehensions are preserved even when other fields are updated
  }
});
console.log('Comprehensions preserved:');
console.log(comprehensionResult.result);
console.log();

// Example 4: Direct AST Manipulation
console.log('4. Direct AST Manipulation');
console.log('-------------------------');
const astExample = parse(`{
  name: "MyApp",
  version: "1.0.0"
}`);

// Access and modify the AST directly
const obj = astExample.body as ObjectNode;
console.log('Original fields:', obj.fields.length);

// Add a new field programmatically
obj.fields.push({
  type: 'ObjectField',
  key: { type: 'Identifier', name: 'newField' },
  value: {
    type: 'Literal',
    valueType: 'string',
    value: 'added via AST',
    raw: '"added via AST"'
  },
  visibility: 'default',
  plus: false
});

console.log('After adding field:', obj.fields.length);
console.log('Generated:');
console.log(generate(astExample));
console.log();

// Example 5: Complex Conditional Logic
console.log('5. Preserving Conditional Logic');
console.log('-------------------------------');
const conditionalExample = `{
  local isDev = true;
  local isProd = !isDev;

  config: {
    debug: if isDev then true else false,
    logLevel: if isDev then "debug" else "info",
    cacheEnabled: if isProd then true else false,

    database: {
      host: if isDev then "localhost" else "prod-db.example.com",
      ssl: isProd
    }
  }
}`;

const conditionalResult = updateJsonnet({
  jsonnetString: conditionalExample,
  updates: {
    'config.cacheEnabled': true  // Update a value, but preserve conditionals
  }
});
console.log('Conditional expressions preserved:');
console.log(conditionalResult.result);
console.log();

// Example 6: Function Definitions
console.log('6. Preserving Functions');
console.log('----------------------');
const functionExample = `{
  local makeConfig(env, port) = {
    environment: env,
    port: port,
    ssl: if env == "production" then true else false
  };

  development: makeConfig("development", 8080),
  staging: makeConfig("staging", 8081),
  production: makeConfig("production", 443)
}`;

const functionResult = updateJsonnet({
  jsonnetString: functionExample,
  updates: {
    // Functions are preserved during updates
  }
});
console.log('Function definitions preserved:');
console.log(functionResult.result);
console.log();

// Example 7: Round-Trip Consistency
console.log('7. Round-Trip Parsing');
console.log('--------------------');
const roundTripInput = `{
  local x = 5;
  result: x * 2,
  nested: {
    array: [1, 2, 3],
    computed: if x > 0 then "positive" else "negative"
  }
}`;

const ast1 = parse(roundTripInput);
const generated1 = generate(ast1);
const ast2 = parse(generated1);
const generated2 = generate(ast2);

console.log('Input and output are consistent:', generated1 === generated2);
console.log('Generated output:');
console.log(generated2);
console.log();

// Example 8: Format Options Comparison
console.log('8. Format Options Comparison');
console.log('---------------------------');
const formatInput = '{ name: "Alice", age: 30, roles: ["admin", "user"] }';
const formatAst = parse(formatInput);

console.log('Default formatting:');
console.log(generate(formatAst));
console.log();

console.log('Compact (2-space indent, no trailing commas):');
console.log(generate(formatAst, { indent: '  ', trailingCommas: false }));
console.log();

console.log('Tabs with single quotes:');
console.log(generate(formatAst, { indent: '\t', preferSingleQuotes: true }));
console.log();

// Example 9: Error Recovery
console.log('9. Error Recovery and Reporting');
console.log('------------------------------');
const invalidInputs = [
  '{ name: "Alice" ',           // Unclosed brace
  '{ name: Alice }',            // Unquoted string
  '{ name: "Alice", }',         // Actually valid (trailing comma)
];

invalidInputs.forEach((input, i) => {
  try {
    parse(input);
    console.log(`Input ${i + 1}: Valid ✓`);
  } catch (error: any) {
    console.log(`Input ${i + 1}: ${error.message}`);
  }
});
console.log();

// Example 10: Performance Test
console.log('10. Performance Test');
console.log('-------------------');
const largeConfig = `{
  local services = [
    ${Array.from({ length: 50 }, (_, i) => `"service-${i}"`).join(', ')}
  ];

  deployments: [
    {
      name: service,
      replicas: 3,
      image: "myapp/" + service + ":latest",
      resources: {
        limits: { cpu: "500m", memory: "512Mi" },
        requests: { cpu: "100m", memory: "128Mi" }
      }
    }
    for service in services
  ]
}`;

const startTime = Date.now();
const largeResult = updateJsonnet({
  jsonnetString: largeConfig,
  updates: {}
});
const endTime = Date.now();

console.log(`Parsed and generated large config (${largeConfig.length} chars) in ${endTime - startTime}ms`);
console.log(`Output length: ${largeResult.result.length} chars`);
console.log();

console.log('=== All Advanced Examples Complete ===');
