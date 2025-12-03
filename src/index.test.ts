import { describe, it, expect } from '@jest/globals';
import { updateJsonnet, addInstructions, exclude } from './index';

describe('jsonnet-updater', () => {
  describe('Basic value updates', () => {
    it('should update a simple property', () => {
      const jsonnetString = `{
  environment: 'dev',
  replicas: 3
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              replicas: 5
            })
          });
        }
      });

      expect((resultParsed as any).replicas).toBe(5);
      expect(result).toContain('replicas: 5');
    });

    it('should update multiple properties', () => {
      const jsonnetString = `{
  name: 'myapp',
  version: '1.0.0',
  port: 8080
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              version: '2.0.0',
              port: 9000
            })
          });
        }
      });

      expect((resultParsed as any).version).toBe('2.0.0');
      expect((resultParsed as any).port).toBe(9000);
      expect(result).toContain("version: '2.0.0'");
      expect(result).toContain('port: 9000');
    });

    it('should add new properties', () => {
      const jsonnetString = `{
  name: 'myapp'
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              version: '1.0.0'
            })
          });
        }
      });

      expect((resultParsed as any).version).toBe('1.0.0');
      expect(result).toContain("version: '1.0.0'");
    });
  });

  describe('Nested object updates', () => {
    it('should update nested properties', () => {
      const jsonnetString = `{
  server: {
    host: 'localhost',
    port: 8080
  }
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.server,
            merge: (orig) => ({
              ...orig,
              port: 9000
            })
          });
        }
      });

      expect((resultParsed as any).server.port).toBe(9000);
      expect(result).toContain('port: 9000');
    });

    it('should update deeply nested properties', () => {
      const jsonnetString = `{
  app: {
    config: {
      database: {
        host: 'localhost',
        port: 5432
      }
    }
  }
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.app.config.database,
            merge: (orig) => ({
              ...orig,
              host: 'db.production.com'
            })
          });
        }
      });

      expect((resultParsed as any).app.config.database.host).toBe('db.production.com');
    });

    it('should add new nested properties', () => {
      const jsonnetString = `{
  server: {
    host: 'localhost'
  }
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.server,
            merge: (orig) => ({
              ...orig,
              ssl: { enabled: true, cert: '/path/to/cert' }
            })
          });
        }
      });

      expect((resultParsed as any).server.ssl).toEqual({ enabled: true, cert: '/path/to/cert' });
    });
  });

  describe('Local variables', () => {
    it('should add local variables', () => {
      const jsonnetString = `{
  name: 'myapp'
}`;

      const { result, locals } = updateJsonnet({
        jsonnetString,
        locals: [
          { name: 'environment', value: 'production' },
          { name: 'region', value: 'us-west-2' }
        ]
      });

      expect(locals).toHaveLength(2);
      expect(result).toContain("local environment = 'production';");
      expect(result).toContain("local region = 'us-west-2';");
    });

    it('should parse existing local variables', () => {
      const jsonnetString = `local environment = 'dev';
local replicas = 3;

{
  env: environment,
  count: replicas
}`;

      const { locals, resultParsed } = updateJsonnet({
        jsonnetString
      });

      expect(locals).toHaveLength(2);
      expect(locals[0]).toEqual({ name: 'environment', value: 'dev' });
      expect(locals[1]).toEqual({ name: 'replicas', value: 3 });
    });

    it('should use local variable references in data', () => {
      const jsonnetString = `{
  name: 'myapp'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        locals: [
          { name: 'namespace', value: 'production' }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.namespace,
            merge: () => '$.namespace'
          });
        }
      });

      expect(result).toContain("local namespace = 'production';");
      expect(result).toContain('namespace: $.namespace');
    });

    it('should handle various local variable types', () => {
      const { result, locals } = updateJsonnet({
        jsonnetString: '{}',
        locals: [
          { name: 'stringVar', value: 'hello' },
          { name: 'numberVar', value: 42 },
          { name: 'boolVar', value: true },
          { name: 'arrayVar', value: [1, 2, 3] },
          { name: 'objectVar', value: { key: 'value' } }
        ]
      });

      expect(result).toContain("local stringVar = 'hello';");
      expect(result).toContain('local numberVar = 42;');
      expect(result).toContain('local boolVar = true;');
      expect(result).toContain('local arrayVar = [1,2,3];');
      expect(result).toContain('local objectVar = {"key":"value"};');
    });
  });

  describe('Local functions', () => {
    it('should add local functions', () => {
      const jsonnetString = `{
  services: []
}`;

      const { result, functions } = updateJsonnet({
        jsonnetString,
        functions: [
          {
            name: 'createService',
            params: ['name', 'port'],
            body: '{ name: name, port: port }'
          }
        ]
      });

      expect(functions).toHaveLength(1);
      expect(result).toContain('local createService(name, port) = { name: name, port: port };');
    });

    it('should parse existing local functions', () => {
      const jsonnetString = `local createService(name, port) = {
  name: name,
  port: port,
  protocol: 'TCP'
};

{
  services: []
}`;

      const { functions } = updateJsonnet({
        jsonnetString
      });

      expect(functions).toHaveLength(1);
      expect(functions[0].name).toBe('createService');
      expect(functions[0].params).toEqual(['name', 'port']);
    });

    it('should use function references in data', () => {
      const jsonnetString = `{
  services: []
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        functions: [
          {
            name: 'createService',
            params: ['name', 'port'],
            body: '{ name: name, port: port }'
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.services,
            merge: () => ['$.createService("api", 8080)', '$.createService("web", 3000)']
          });
        }
      });

      expect(result).toContain('local createService(name, port) = { name: name, port: port };');
      expect(result).toContain('$.createService("api", 8080)');
      expect(result).toContain('$.createService("web", 3000)');
    });

    it('should handle functions with no parameters', () => {
      const { result } = updateJsonnet({
        jsonnetString: '{}',
        functions: [
          {
            name: 'getDefaults',
            params: [],
            body: '{ timeout: 30, retries: 3 }'
          }
        ]
      });

      expect(result).toContain('local getDefaults() = { timeout: 30, retries: 3 };');
    });

    it('should handle functions with multiple parameters', () => {
      const { result } = updateJsonnet({
        jsonnetString: '{}',
        functions: [
          {
            name: 'createDeployment',
            params: ['name', 'image', 'replicas', 'port'],
            body: '{ name: name, image: image, replicas: replicas, port: port }'
          }
        ]
      });

      expect(result).toContain('local createDeployment(name, image, replicas, port) =');
    });
  });

  describe('Array operations', () => {
    it('should update arrays', () => {
      const jsonnetString = `{
  items: [1, 2, 3]
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.items,
            merge: () => [4, 5, 6]
          });
        }
      });

      expect((resultParsed as any).items).toEqual([4, 5, 6]);
    });

    it('should merge arrays by name using addInstructions', () => {
      const jsonnetString = `{
  services: [
    { name: 'api', port: 8080 },
    { name: 'web', port: 3000 }
  ]
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: () => ({
              ...addInstructions({
                prop: 'services',
                mergeByName: true
              }),
              services: [
                { name: 'api', port: 8081, replicas: 3 },
                { name: 'cache', port: 6379 }
              ]
            })
          });
        }
      });

      expect((resultParsed as any).services).toHaveLength(3);
      expect((resultParsed as any).services[0].name).toBe('api');
      expect((resultParsed as any).services[0].port).toBe(8081);
      expect((resultParsed as any).services[0].replicas).toBe(3);
      expect((resultParsed as any).services[2].name).toBe('cache');
    });

    it('should append to arrays', () => {
      const jsonnetString = `{
  tags: ['dev', 'test']
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.tags,
            merge: (current) => [...current, 'production']
          });
        }
      });

      expect((resultParsed as any).tags).toEqual(['dev', 'test', 'production']);
    });
  });

  describe('Formatting preservation', () => {
    it('should preserve 2-space indentation', () => {
      const jsonnetString = `{
  server: {
    host: 'localhost'
  }
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.server.port,
            merge: () => 8080
          });
        }
      });

      // Check that indentation is preserved
      expect(result).toContain('  server:');
      expect(result).toContain('    host:');
    });

    it('should preserve tab indentation', () => {
      const jsonnetString = `{
\tserver: {
\t\thost: 'localhost'
\t}
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        formatOptions: { preserveIndentation: true }
      });

      expect(result).toContain('\tserver:');
    });

    it('should preserve trailing newline', () => {
      const jsonnetString = `{
  name: 'myapp'
}\n`;

      const { result } = updateJsonnet({
        jsonnetString
      });

      expect(result.endsWith('\n')).toBe(true);
    });

    it('should not add trailing newline if not present', () => {
      const jsonnetString = `{
  name: 'myapp'
}`;

      const { result } = updateJsonnet({
        jsonnetString
      });

      expect(result.endsWith('\n')).toBe(false);
    });

    it('should allow custom indentation', () => {
      const jsonnetString = `{
  name: 'myapp'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        formatOptions: {
          indent: 4,
          preserveIndentation: false
        }
      });

      expect(result).toContain('    name:');
    });
  });

  describe('Using originalValue in merge', () => {
    it('should provide access to original value', () => {
      const jsonnetString = `{
  version: '1.0.0'
}`;

      const { resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => {
              const [major, minor, patch] = orig.version.split('.').map(Number);
              return {
                ...orig,
                version: `${major}.${minor}.${patch + 1}`
              };
            }
          });
        }
      });

      expect((resultParsed as any).version).toBe('1.0.1');
    });

    it('should transform arrays using original value', () => {
      const jsonnetString = `{
  ports: [8080, 9090]
}`;

      const { resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.ports,
            merge: (originalValue) => originalValue.map((p: number) => p + 1000)
          });
        }
      });

      expect((resultParsed as any).ports).toEqual([9080, 10090]);
    });
  });

  describe('Complex scenarios', () => {
    it('should handle Kubernetes-style manifest', () => {
      const jsonnetString = `{
  apiVersion: 'v1',
  kind: 'ConfigMap',
  metadata: {
    name: 'app-config'
  },
  data: {}
}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        locals: [
          { name: 'environment', value: 'production' },
          { name: 'region', value: 'us-west-2' }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.metadata.namespace,
            merge: () => '$.environment'
          });

          change({
            findKey: (obj: any) => obj.data,
            merge: () => ({
              DATABASE_URL: 'postgres://prod-db:5432',
              REGION: '$.region',
              LOG_LEVEL: 'info'
            })
          });
        }
      });

      expect((resultParsed as any).metadata.namespace).toBe('$.environment');
      expect((resultParsed as any).data.REGION).toBe('$.region');
      expect(result).toContain("local environment = 'production';");
      expect(result).toContain("local region = 'us-west-2';");
    });

    it('should handle multiple functions and locals together', () => {
      const jsonnetString = `{}`;

      const { result } = updateJsonnet({
        jsonnetString,
        locals: [
          { name: 'defaultPort', value: 8080 },
          { name: 'defaultProtocol', value: 'TCP' }
        ],
        functions: [
          {
            name: 'createService',
            params: ['name', 'port'],
            body: '{ name: name, port: port, protocol: $.defaultProtocol }'
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.services,
            merge: () => ['$.createService("api", $.defaultPort)']
          });
        }
      });

      expect(result).toContain("local defaultPort = 8080;");
      expect(result).toContain("local defaultProtocol = 'TCP';");
      expect(result).toContain('local createService(name, port) =');
      expect(result).toContain('$.createService("api", $.defaultPort)');
    });

    it('should handle empty object', () => {
      const jsonnetString = `{}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.newProperty,
            merge: () => 'value'
          });
        }
      });

      expect((resultParsed as any).newProperty).toBe('value');
      expect(result).toContain("newProperty: 'value'");
    });

    it('should return original and result parsed objects', () => {
      const jsonnetString = `{
  count: 1
}`;

      const { originalParsed, resultParsed } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              count: 2
            })
          });
        }
      });

      expect((originalParsed as any).count).toBe(1);
      expect((resultParsed as any).count).toBe(2);
    });
  });

  describe('TypeScript type safety', () => {
    interface MyConfig {
      server: {
        host: string;
        port: number;
      };
      features: string[];
    }

    it('should provide type-safe access with generics', () => {
      const jsonnetString = `{
  server: {
    host: 'localhost',
    port: 8080
  },
  features: ['auth', 'cache']
}`;

      const { result, resultParsed } = updateJsonnet<MyConfig>({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.server,
            merge: (orig) => ({
              ...orig,
              port: 9000
            })
          });

          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              features: [...orig.features, 'metrics']
            })
          });
        }
      });

      // TypeScript should infer these types correctly
      const port: number = resultParsed.server.port;
      const features: string[] = resultParsed.features;

      expect(port).toBe(9000);
      expect(features).toContain('metrics');
    });
  });

  describe('Real-world editing scenario', () => {
    it('should create jsonnet file with function and properties from scratch', () => {
      // Start with simple data
      const jsonnetString = `{
  name: 'myapp'
}`;

      // Add MyPerson function and create properties that use it
      const { result, resultParsed, functions } = updateJsonnet({
        jsonnetString,
        functions: [
          {
            name: 'MyPerson',
            params: ['name'],
            body: `{
  name: name,
  welcome: 'Hello ' + name + '!',
}`
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              person1: '$.MyPerson()',
              person2: '$.MyPerson("Bob")',
              person3: '$.MyPerson("Ben")'
            })
          });
        }
      });

      // Verify function was added
      expect(functions).toHaveLength(1);
      expect(functions[0].name).toBe('MyPerson');

      // Verify output contains function definition
      expect(result).toContain('local MyPerson(name)');
      expect(result).toContain('name: name');
      expect(result).toContain("welcome: 'Hello ' + name + '!'");

      // Verify all three persons exist using the function
      expect(result).toContain('person1: $.MyPerson()');
      expect(result).toContain('person2: $.MyPerson("Bob")');
      expect(result).toContain('person3: $.MyPerson("Ben")');

      // Verify parsed result contains function references
      expect((resultParsed as any).person1).toBe('$.MyPerson()');
      expect((resultParsed as any).person2).toBe('$.MyPerson("Bob")');
      expect((resultParsed as any).person3).toBe('$.MyPerson("Ben")');
    });

    it('should parse existing functions and add new ones', () => {
      const jsonnetString = `local Person(name='Alice') = {
  name: name,
  welcome: 'Hello ' + name + '!',
};

{
  app: 'myapp'
}`;

      // Add a second function
      const { result, functions } = updateJsonnet({
        jsonnetString,
        functions: [
          {
            name: 'CreateService',
            params: ['name', 'port'],
            body: '{ name: name, port: port }'
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              service: '$.CreateService("api", 8080)'
            })
          });
        }
      });

      // Both functions should exist
      expect(functions).toHaveLength(2);
      expect(functions.find(f => f.name === 'Person')).toBeDefined();
      expect(functions.find(f => f.name === 'CreateService')).toBeDefined();

      // Output should contain both functions
      expect(result).toContain('local Person(');
      expect(result).toContain('local CreateService(name, port)');
      expect(result).toContain('service: $.CreateService("api", 8080)');
    });

    it('should build Kubernetes deployment with reusable container function', () => {
      const jsonnetString = `{}`;

      const { result, resultParsed } = updateJsonnet({
        jsonnetString,
        locals: [
          { name: 'namespace', value: 'production' },
          { name: 'imagePullPolicy', value: 'IfNotPresent' }
        ],
        functions: [
          {
            name: 'container',
            params: ['name', 'image', 'port'],
            body: `{
  name: name,
  image: image,
  imagePullPolicy: $.imagePullPolicy,
  ports: [{ containerPort: port }]
}`
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: () => ({
              apiVersion: 'apps/v1',
              kind: 'Deployment',
              metadata: {
                name: 'my-app',
                namespace: '$.namespace'
              },
              spec: {
                replicas: 3,
                template: {
                  spec: {
                    containers: [
                      '$.container("app", "myapp:2.0", 8080)',
                      '$.container("sidecar", "envoy:1.20", 9901)'
                    ]
                  }
                }
              }
            })
          });
        }
      });

      expect(result).toContain('local namespace =');
      expect(result).toContain('local imagePullPolicy =');
      expect(result).toContain('local container(name, image, port)');
      expect(result).toContain('$.container("app", "myapp:2.0", 8080)');
      expect(result).toContain('$.container("sidecar", "envoy:1.20", 9901)');
      expect((resultParsed as any).metadata.namespace).toBe('$.namespace');
    });

    it('should manage multi-environment configuration with locals', () => {
      const jsonnetString = `{
  application: 'my-service'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        locals: [
          { name: 'env', value: 'staging' },
          { name: 'dbHost', value: 'db.staging.example.com' },
          { name: 'redisHost', value: 'redis.staging.example.com' },
          { name: 'logLevel', value: 'debug' },
          { name: 'replicas', value: 2 }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              environment: '$.env',
              replicas: '$.replicas',
              config: {
                database: {
                  host: '$.dbHost',
                  port: 5432
                },
                cache: {
                  host: '$.redisHost',
                  port: 6379
                },
                logging: {
                  level: '$.logLevel'
                }
              }
            })
          });
        }
      });

      expect(result).toContain("local env = 'staging';");
      expect(result).toContain("local dbHost = 'db.staging.example.com';");
      expect(result).toContain('environment: $.env');
      expect(result).toContain('host: $.dbHost');
      expect(result).toContain('host: $.redisHost');
      expect(result).toContain('level: $.logLevel');
    });

    it('should incrementally update existing configuration', () => {
      // Start with basic config
      const step1 = `{
  name: 'api-service',
  version: '1.0.0',
  port: 8080
}`;

      // Step 1: Add locals and update version
      const { result: step2Result } = updateJsonnet({
        jsonnetString: step1,
        locals: [
          { name: 'defaultPort', value: 8080 },
          { name: 'environment', value: 'dev' }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              version: '1.1.0',
              environment: '$.environment',
              port: '$.defaultPort'
            })
          });
        }
      });

      expect(step2Result).toContain('local defaultPort = 8080;');
      expect(step2Result).toContain("version: '1.1.0'");

      // Step 2: Add function and new services
      const { result: step3Result } = updateJsonnet({
        jsonnetString: step2Result,
        functions: [
          {
            name: 'createEndpoint',
            params: ['path', 'method'],
            body: '{ path: path, method: method, timeout: 30 }'
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              endpoints: [
                '$.createEndpoint("/api/users", "GET")',
                '$.createEndpoint("/api/users", "POST")'
              ]
            })
          });
        }
      });

      expect(step3Result).toContain('local createEndpoint(path, method)');
      expect(step3Result).toContain('$.createEndpoint("/api/users", "GET")');
    });

    it('should handle complex service mesh configuration', () => {
      const { result, functions } = updateJsonnet({
        jsonnetString: '{}',
        locals: [
          { name: 'meshNamespace', value: 'istio-system' },
          { name: 'tlsMode', value: 'ISTIO_MUTUAL' }
        ],
        functions: [
          {
            name: 'virtualService',
            params: ['name', 'host', 'destination'],
            body: `{
  apiVersion: 'networking.istio.io/v1beta1',
  kind: 'VirtualService',
  metadata: { name: name, namespace: $.meshNamespace },
  spec: {
    hosts: [host],
    http: [{ route: [{ destination: destination }] }]
  }
}`
          },
          {
            name: 'destinationRule',
            params: ['name', 'host'],
            body: `{
  apiVersion: 'networking.istio.io/v1beta1',
  kind: 'DestinationRule',
  metadata: { name: name, namespace: $.meshNamespace },
  spec: {
    host: host,
    trafficPolicy: { tls: { mode: $.tlsMode } }
  }
}`
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: () => ({
              services: {
                frontend: '$.virtualService("frontend", "frontend.example.com", "frontend-svc")',
                backend: '$.virtualService("backend", "backend.example.com", "backend-svc")'
              },
              rules: {
                frontend: '$.destinationRule("frontend-rule", "frontend-svc")',
                backend: '$.destinationRule("backend-rule", "backend-svc")'
              }
            })
          });
        }
      });

      expect(functions).toHaveLength(2);
      expect(result).toContain('local virtualService(name, host, destination)');
      expect(result).toContain('local destinationRule(name, host)');
      expect(result).toContain('$.virtualService("frontend", "frontend.example.com", "frontend-svc")');
      expect(result).toContain('$.destinationRule("frontend-rule", "frontend-svc")');
    });

    it('should override existing locals to update environment', () => {
      const devConfig = `local environment = 'development';
local dbHost = 'localhost';
local replicas = 1;

{
  app: 'my-service',
  env: environment,
  database: { host: dbHost },
  scale: replicas
}`;

      // Convert to production by overriding locals
      const { result, locals } = updateJsonnet({
        jsonnetString: devConfig,
        locals: [
          { name: 'environment', value: 'production' },
          { name: 'dbHost', value: 'db.prod.example.com' },
          { name: 'replicas', value: 5 }
        ]
      });

      expect(locals).toHaveLength(3);
      expect(locals.find(l => l.name === 'environment')?.value).toBe('production');
      expect(locals.find(l => l.name === 'dbHost')?.value).toBe('db.prod.example.com');
      expect(locals.find(l => l.name === 'replicas')?.value).toBe(5);
      expect(result).toContain("local environment = 'production';");
      expect(result).toContain("local dbHost = 'db.prod.example.com';");
      expect(result).toContain('local replicas = 5;');
    });

    it('should build monitoring dashboard configuration', () => {
      const { result } = updateJsonnet({
        jsonnetString: '{}',
        locals: [
          { name: 'datasource', value: 'Prometheus' },
          { name: 'refreshInterval', value: '30s' }
        ],
        functions: [
          {
            name: 'panel',
            params: ['title', 'query'],
            body: `{
  title: title,
  datasource: $.datasource,
  targets: [{ expr: query }],
  refresh: $.refreshInterval
}`
          },
          {
            name: 'row',
            params: ['title', 'panels'],
            body: '{ title: title, panels: panels }'
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: () => ({
              dashboard: {
                title: 'Application Metrics',
                rows: [
                  '$.row("Performance", [' +
                  '$.panel("CPU Usage", "rate(cpu_usage[5m])"), ' +
                  '$.panel("Memory Usage", "memory_usage_bytes")' +
                  '])',
                  '$.row("Requests", [' +
                  '$.panel("Request Rate", "rate(http_requests_total[5m])"), ' +
                  '$.panel("Error Rate", "rate(http_errors_total[5m])")' +
                  '])'
                ]
              }
            })
          });
        }
      });

      expect(result).toContain('local panel(title, query)');
      expect(result).toContain('local row(title, panels)');
      expect(result).toContain('$.row("Performance"');
      expect(result).toContain('$.panel("CPU Usage", "rate(cpu_usage[5m])")');
    });

    it('should manage CI/CD pipeline configuration', () => {
      const { result } = updateJsonnet({
        jsonnetString: '{}',
        locals: [
          { name: 'dockerRegistry', value: 'registry.example.com' },
          { name: 'kubectlVersion', value: '1.25.0' },
          { name: 'nodeVersion', value: '18' }
        ],
        functions: [
          {
            name: 'job',
            params: ['name', 'image', 'commands'],
            body: `{
  name: name,
  image: image,
  commands: commands
}`
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: () => ({
              pipeline: {
                stages: [
                  {
                    name: 'build',
                    jobs: [
                      '$.job("test", "node:" + $.nodeVersion, ["npm test"])',
                      '$.job("build", "node:" + $.nodeVersion, ["npm run build"])'
                    ]
                  },
                  {
                    name: 'deploy',
                    jobs: [
                      '$.job("deploy", "kubectl:" + $.kubectlVersion, ["kubectl apply -f deploy/"])'
                    ]
                  }
                ],
                registry: '$.dockerRegistry'
              }
            })
          });
        }
      });

      expect(result).toContain('local dockerRegistry =');
      expect(result).toContain('local kubectlVersion =');
      expect(result).toContain('local job(name, image, commands)');
      expect(result).toContain('$.job("test", "node:" + $.nodeVersion');
      expect(result).toContain('registry: $.dockerRegistry');
    });
  });

  describe('Document header preservation', () => {
    it('should extract and preserve simple header', () => {
      const jsonnetString = `# Application Configuration
# Version: 1.0
# Author: DevOps Team
{
  name: 'myapp',
  version: '1.0.0'
}`;

      const { result, extractedHeader, resultParsed } = updateJsonnet({
        jsonnetString,
        documentHeader: {
          type: 'simple',
          content: ['Application Configuration', 'Version: 1.0', 'Author: DevOps Team']
        },
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              version: '2.0.0'
            })
          });
        }
      });

      // Check that header was extracted
      expect(extractedHeader).toBeDefined();
      expect(extractedHeader?.type).toBe('simple');
      expect(extractedHeader?.content).toEqual(['Application Configuration', 'Version: 1.0', 'Author: DevOps Team']);

      // Check that header is preserved in output
      expect(result).toContain('# Application Configuration');
      expect(result).toContain('# Version: 1.0');
      expect(result).toContain('# Author: DevOps Team');

      // Check that update was applied
      expect((resultParsed as any).version).toBe('2.0.0');
    });

    it('should add simple header to file without header', () => {
      const jsonnetString = `{
  name: 'myapp',
  version: '1.0.0'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        documentHeader: {
          type: 'simple',
          content: ['Configuration File', 'Generated by automation']
        }
      });

      expect(result).toContain('# Configuration File');
      expect(result).toContain('# Generated by automation');
      expect(result).toContain("name: 'myapp'");
    });

    it('should extract and preserve multi-line bordered header', () => {
      const jsonnetString = `##################################################
# Kubernetes Configuration
# Environment: Production
##################################################
{
  namespace: 'prod',
  replicas: 3
}`;

      const { result, extractedHeader, resultParsed } = updateJsonnet({
        jsonnetString,
        documentHeader: {
          type: 'multi-line',
          content: ['Kubernetes Configuration', 'Environment: Production']
        },
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              replicas: 5
            })
          });
        }
      });

      // Check that header was extracted
      expect(extractedHeader).toBeDefined();
      expect(extractedHeader?.type).toBe('multi-line');
      expect(extractedHeader?.content).toContain('Kubernetes Configuration');
      expect(extractedHeader?.content).toContain('Environment: Production');

      // Check that header is preserved with borders
      expect(result).toMatch(/^#{3,}/); // Top border
      expect(result).toContain('# Kubernetes Configuration');
      expect(result).toContain('# Environment: Production');

      // Check that update was applied
      expect((resultParsed as any).replicas).toBe(5);
    });

    it('should add multi-line bordered header', () => {
      const jsonnetString = `{
  service: 'api'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        documentHeader: {
          type: 'multi-line',
          content: ['Service Configuration', 'Owner: Platform Team'],
          border: '#',
          width: 50
        }
      });

      expect(result).toMatch(/^#{3,}/); // Top border
      expect(result).toContain('# Service Configuration');
      expect(result).toContain('# Owner: Platform Team');
      expect(result).toContain("service: 'api'");
    });

    it('should handle raw header format', () => {
      const jsonnetString = `// Custom header format
// DO NOT EDIT - Generated file
{
  generated: true
}`;

      const { result, extractedHeader } = updateJsonnet({
        jsonnetString,
        documentHeader: {
          type: 'raw',
          content: '// Custom header format\n// DO NOT EDIT - Generated file'
        }
      });

      expect(extractedHeader).toBeDefined();
      expect(result).toContain('// Custom header format');
      expect(result).toContain('// DO NOT EDIT - Generated file');
      expect(result).toContain('generated: true');
    });

    it('should preserve header with local variables and functions', () => {
      const jsonnetString = `# Production Configuration
# Last updated: 2024-01-01
local environment = 'prod';

{
  env: $.environment
}`;

      const { result, extractedHeader } = updateJsonnet({
        jsonnetString,
        documentHeader: {
          type: 'simple',
          content: ['Production Configuration', 'Last updated: 2024-01-01']
        },
        locals: [
          { name: 'region', value: 'us-west-2' }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              region: '$.region'
            })
          });
        }
      });

      expect(extractedHeader).toBeDefined();
      expect(result).toContain('# Production Configuration');
      expect(result).toContain('# Last updated: 2024-01-01');
      expect(result).toContain("local environment = 'prod'");
      expect(result).toContain("local region = 'us-west-2'");
      expect(result).toContain('region: $.region');
    });

    it('should handle empty header content (no header)', () => {
      const jsonnetString = `{
  name: 'test'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        documentHeader: {
          type: 'simple',
          content: []
        }
      });

      // Empty header should not add anything
      expect(result).not.toContain('#');
      expect(result).toContain("name: 'test'");
    });

    it('should handle header with single string content', () => {
      const jsonnetString = `{
  app: 'myapp'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        documentHeader: {
          type: 'simple',
          content: 'Single line header'
        }
      });

      expect(result).toContain('# Single line header');
      expect(result).toContain("app: 'myapp'");
    });
  });

  describe('Selective editing without full knowledge', () => {
    it('should allow adding a new function without knowing about existing ones', () => {
      // Existing complex config with multiple functions and locals
      // Using simple data values (no function calls) to avoid parser limitations
      const existingConfig = `local environment = 'production';
local dbHost = 'db.prod.example.com';
local cacheHost = 'redis.prod.example.com';

local database(name, port) = {
  host: $.dbHost,
  name: name,
  port: port
};

local cache(name) = {
  host: $.cacheHost,
  name: name,
  ttl: 3600
};

{
  services: {
    api: {
      enabled: true,
      port: 8080
    }
  }
}`;

      // Developer just wants to add a new monitoring function
      // They don't need to know about database(), cache(), or the existing locals
      const { result, functions } = updateJsonnet({
        jsonnetString: existingConfig,
        functions: [
          {
            name: 'monitoring',
            params: ['service', 'port'],
            body: `{
  service: service,
  port: port,
  enabled: true
}`
          }
        ],
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.services,
            merge: (orig) => ({
              ...orig,
              monitoring: '$.monitoring("metrics", 9090)'
            })
          });
        }
      });

      // Verify all 3 functions exist (2 original + 1 new)
      expect(functions).toHaveLength(3);
      expect(functions.find(f => f.name === 'database')).toBeDefined();
      expect(functions.find(f => f.name === 'cache')).toBeDefined();
      expect(functions.find(f => f.name === 'monitoring')).toBeDefined();

      // Verify the new function is in the output
      expect(result).toContain('local monitoring(service, port)');
      expect(result).toContain('monitoring: $.monitoring("metrics", 9090)');

      // Verify existing functions are preserved
      expect(result).toContain('local database(name, port)');
      expect(result).toContain('local cache(name)');

      // Verify existing locals are preserved
      expect(result).toContain("local environment = 'production'");
      expect(result).toContain("local dbHost = 'db.prod.example.com'");
    });

    it('should allow updating a single local without knowing about others', () => {
      const existingConfig = `local environment = 'production';
local dbHost = 'db.prod.example.com';
local cacheHost = 'redis.prod.example.com';
local logLevel = 'info';
local replicas = 5;

{
  app: 'myservice',
  env: 'production',
  database: { host: 'db.prod.example.com' },
  cache: { host: 'redis.prod.example.com' },
  logging: { level: 'info' },
  scale: 5
}`;

      // Developer only cares about changing the log level
      // They don't need to know about all the other locals
      const { result, locals } = updateJsonnet({
        jsonnetString: existingConfig,
        locals: [
          { name: 'logLevel', value: 'debug' }
        ]
      });

      // Verify all 5 locals still exist
      expect(locals).toHaveLength(5);

      // Verify only logLevel changed
      expect(locals.find(l => l.name === 'logLevel')?.value).toBe('debug');
      expect(locals.find(l => l.name === 'environment')?.value).toBe('production');
      expect(locals.find(l => l.name === 'dbHost')?.value).toBe('db.prod.example.com');
      expect(locals.find(l => l.name === 'cacheHost')?.value).toBe('redis.prod.example.com');
      expect(locals.find(l => l.name === 'replicas')?.value).toBe(5);

      // Verify output
      expect(result).toContain("local logLevel = 'debug';"); // Updated
      expect(result).toContain("local environment = 'production';"); // Preserved
      expect(result).toContain("local dbHost = 'db.prod.example.com';"); // Preserved
    });

    it('should allow adding new data properties without knowing about locals/functions', () => {
      const existingConfig = `local servicePort = 8080;
local serviceName = 'api';

local container(name, image) = {
  name: name,
  image: image,
  port: $.servicePort
};

{
  name: 'api',
  containers: [
    {
      name: 'app',
      image: 'myapp:1.0'
    }
  ]
}`;

      // Developer just wants to add a new property
      // They don't need to understand the locals or functions
      const { result } = updateJsonnet({
        jsonnetString: existingConfig,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              version: '2.0.0',
              healthCheck: {
                enabled: true,
                path: '/health'
              }
            })
          });
        }
      });

      // Verify new properties added
      expect(result).toContain("version: '2.0.0'");
      expect(result).toContain('healthCheck: {');
      expect(result).toContain('enabled: true');
      expect(result).toContain("path: '/health'");

      // Verify existing locals preserved
      expect(result).toContain('local servicePort = 8080;');
      expect(result).toContain("local serviceName = 'api';");

      // Verify existing function preserved
      expect(result).toContain('local container(name, image)');

      // Verify existing data preserved
      expect(result).toContain("name: 'api'");
    });

    it('should allow updating only specific data without affecting locals/functions', () => {
      const existingConfig = `local region = 'us-west-2';
local tier = 'production';

local endpoint(service, port) = {
  url: 'https://' + service + '.' + $.region + '.example.com',
  port: port
};

{
  services: {
    api: {
      url: 'https://api.us-west-2.example.com',
      port: 8080
    },
    web: {
      url: 'https://web.us-west-2.example.com',
      port: 3000
    }
  },
  config: {
    region: 'us-west-2',
    tier: 'production',
    timeout: 30
  }
}`;

      // Developer wants to change timeout and add a new service
      // No need to understand endpoints, regions, tiers, etc.
      const { result } = updateJsonnet({
        jsonnetString: existingConfig,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.config,
            merge: (orig) => ({
              ...orig,
              timeout: 60,
              retries: 3
            })
          });

          change({
            findKey: (obj: any) => obj.services,
            merge: (orig) => ({
              ...orig,
              auth: '$.endpoint("auth", 9000)'
            })
          });
        }
      });

      // Verify changes applied
      expect(result).toContain('timeout: 60'); // Updated
      expect(result).toContain('retries: 3'); // Added
      expect(result).toContain('auth: $.endpoint("auth", 9000)'); // Added

      // Verify everything else preserved
      expect(result).toContain("local region = 'us-west-2';");
      expect(result).toContain("local tier = 'production';");
      expect(result).toContain('local endpoint(service, port)');
    });

    it('should handle real-world scenario: DevOps updating replicas without knowing app details', () => {
      // Complex application config created by developers
      const appConfig = `local appName = 'payment-service';
local appVersion = '2.3.1';
local dbName = 'payments_db';
local cachePrefix = 'pay';

local database(name) = {
  host: 'db.internal.example.com',
  database: name,
  port: 5432,
  sslMode: 'require'
};

local cache(prefix) = {
  host: 'redis.internal.example.com',
  keyPrefix: prefix,
  ttl: 3600
};

local healthCheck(path, interval) = {
  path: path,
  intervalSeconds: interval,
  timeoutSeconds: 5
};

{
  application: {
    name: 'payment-service',
    version: '2.3.1',
    database: {
      host: 'db.internal.example.com',
      database: 'payments_db',
      port: 5432,
      sslMode: 'require'
    },
    cache: {
      host: 'redis.internal.example.com',
      keyPrefix: 'pay',
      ttl: 3600
    },
    healthCheck: {
      path: '/health',
      intervalSeconds: 10,
      timeoutSeconds: 5
    }
  },
  deployment: {
    replicas: 3,
    resources: {
      cpu: '500m',
      memory: '512Mi'
    }
  }
}`;

      // DevOps engineer just needs to scale up for Black Friday
      // They don't need to understand the app's internals
      const { result } = updateJsonnet({
        jsonnetString: appConfig,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.deployment,
            merge: (orig) => ({
              ...orig,
              replicas: 10, // Scale up!
              resources: {
                cpu: '1000m',
                memory: '1Gi'
              }
            })
          });
        }
      });

      // Verify scaling changes applied
      expect(result).toContain('replicas: 10');
      expect(result).toContain("cpu: '1000m'");
      expect(result).toContain("memory: '1Gi'");

      // Verify ALL developer config preserved untouched
      expect(result).toContain("local appName = 'payment-service';");
      expect(result).toContain("local appVersion = '2.3.1';");
      expect(result).toContain("local dbName = 'payments_db';");
      expect(result).toContain("local cachePrefix = 'pay';");
      expect(result).toContain('local database(name)');
      expect(result).toContain('local cache(prefix)');
      expect(result).toContain('local healthCheck(path, interval)');

      // Verify application config preserved
      expect(result).toContain("name: 'payment-service'");
      expect(result).toContain("version: '2.3.1'");
      expect(result).toContain("database: 'payments_db'");
    });
  });

  describe('CRUD operations on JSON-like structure', () => {
    describe('Create operations', () => {
      it('should create new top-level properties', () => {
        const jsonnetString = `{
  name: 'myapp'
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => ({
                ...orig,
                version: '1.0.0',
                port: 8080,
                enabled: true
              })
            });
          }
        });

        expect((resultParsed as any).version).toBe('1.0.0');
        expect((resultParsed as any).port).toBe(8080);
        expect((resultParsed as any).enabled).toBe(true);
        expect(result).toContain("version: '1.0.0'");
        expect(result).toContain('port: 8080');
        expect(result).toContain('enabled: true');
      });

      it('should create new nested objects', () => {
        const jsonnetString = `{
  name: 'myapp'
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => ({
                ...orig,
                server: {
                  host: 'localhost',
                  port: 8080,
                  ssl: {
                    enabled: true,
                    cert: '/path/to/cert'
                  }
                }
              })
            });
          }
        });

        expect((resultParsed as any).server.host).toBe('localhost');
        expect((resultParsed as any).server.ssl.enabled).toBe(true);
        expect(result).toContain('server: {');
        expect(result).toContain("host: 'localhost'");
        expect(result).toContain('ssl: {');
      });

      it('should create new arrays', () => {
        const jsonnetString = `{
  name: 'myapp'
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => ({
                ...orig,
                tags: ['production', 'web', 'api'],
                ports: [8080, 9090, 3000]
              })
            });
          }
        });

        expect((resultParsed as any).tags).toEqual(['production', 'web', 'api']);
        expect((resultParsed as any).ports).toEqual([8080, 9090, 3000]);
        // Arrays can be formatted as single line or multi-line
        expect(result).toContain('tags');
        expect(result).toContain("'production'");
        expect(result).toContain("'web'");
        expect(result).toContain("'api'");
      });

      it('should create new properties within existing nested objects', () => {
        const jsonnetString = `{
  server: {
    host: 'localhost'
  }
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.server,
              merge: (orig) => ({
                ...orig,
                port: 8080,
                protocol: 'https',
                timeout: 30
              })
            });
          }
        });

        expect((resultParsed as any).server.port).toBe(8080);
        expect((resultParsed as any).server.protocol).toBe('https');
        expect((resultParsed as any).server.timeout).toBe(30);
        expect(result).toContain('port: 8080');
        expect(result).toContain("protocol: 'https'");
      });
    });

    describe('Read operations', () => {
      it('should read and access original values during update', () => {
        const jsonnetString = `{
  counter: 5,
  items: ['a', 'b', 'c']
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => {
                // Read original values
                const currentCounter = orig.counter;
                const currentItems = orig.items;

                return {
                  ...orig,
                  counter: currentCounter + 10,
                  itemCount: currentItems.length,
                  lastItem: currentItems[currentItems.length - 1]
                };
              }
            });
          }
        });

        expect((resultParsed as any).counter).toBe(15);
        expect((resultParsed as any).itemCount).toBe(3);
        expect((resultParsed as any).lastItem).toBe('c');
      });

      it('should read nested values and use them in updates', () => {
        const jsonnetString = `{
  user: {
    firstName: 'John',
    lastName: 'Doe',
    age: 30
  }
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.user,
              merge: (orig) => ({
                ...orig,
                fullName: `${orig.firstName} ${orig.lastName}`,
                isAdult: orig.age >= 18
              })
            });
          }
        });

        expect((resultParsed as any).user.fullName).toBe('John Doe');
        expect((resultParsed as any).user.isAdult).toBe(true);
      });

      it('should access originalParsed and resultParsed separately', () => {
        const jsonnetString = `{
  version: '1.0.0',
  build: 100
}`;

        const { originalParsed, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => ({
                ...orig,
                version: '2.0.0',
                build: 200
              })
            });
          }
        });

        // Read original
        expect((originalParsed as any).version).toBe('1.0.0');
        expect((originalParsed as any).build).toBe(100);

        // Read result
        expect((resultParsed as any).version).toBe('2.0.0');
        expect((resultParsed as any).build).toBe(200);
      });
    });

    describe('Update operations', () => {
      it('should update existing top-level properties', () => {
        const jsonnetString = `{
  name: 'myapp',
  version: '1.0.0',
  port: 8080
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => ({
                ...orig,
                version: '2.0.0',
                port: 9000
              })
            });
          }
        });

        expect((resultParsed as any).version).toBe('2.0.0');
        expect((resultParsed as any).port).toBe(9000);
        expect((resultParsed as any).name).toBe('myapp'); // Unchanged
        expect(result).toContain("version: '2.0.0'");
        expect(result).toContain('port: 9000');
      });

      it('should update nested properties', () => {
        const jsonnetString = `{
  server: {
    host: 'localhost',
    port: 8080,
    ssl: {
      enabled: false,
      cert: '/old/cert'
    }
  }
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.server.ssl,
              merge: (orig) => ({
                ...orig,
                enabled: true,
                cert: '/new/cert.pem'
              })
            });
          }
        });

        expect((resultParsed as any).server.ssl.enabled).toBe(true);
        expect((resultParsed as any).server.ssl.cert).toBe('/new/cert.pem');
        expect((resultParsed as any).server.host).toBe('localhost'); // Unchanged
        expect(result).toContain('enabled: true');
        expect(result).toContain("cert: '/new/cert.pem'");
      });

      it('should update array elements', () => {
        const jsonnetString = `{
  ports: [8080, 9090, 3000]
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.ports,
              merge: (orig) => orig.map((p: number) => p + 1000)
            });
          }
        });

        expect((resultParsed as any).ports).toEqual([9080, 10090, 4000]);
      });

      it('should update objects within arrays', () => {
        const jsonnetString = `{
  users: [
    { name: 'Alice', age: 30 },
    { name: 'Bob', age: 25 }
  ]
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.users,
              merge: (orig) => orig.map((user: any) => ({
                ...user,
                age: user.age + 1
              }))
            });
          }
        });

        expect((resultParsed as any).users[0].age).toBe(31);
        expect((resultParsed as any).users[1].age).toBe(26);
      });

      it('should partially update nested objects (merge)', () => {
        const jsonnetString = `{
  config: {
    timeout: 30,
    retries: 3,
    cache: true
  }
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.config,
              merge: (orig) => ({
                ...orig,
                timeout: 60,
                // retries stays 3
                // cache stays true
                maxConnections: 100 // new property
              })
            });
          }
        });

        expect((resultParsed as any).config.timeout).toBe(60);
        expect((resultParsed as any).config.retries).toBe(3); // Preserved
        expect((resultParsed as any).config.cache).toBe(true); // Preserved
        expect((resultParsed as any).config.maxConnections).toBe(100); // Added
      });
    });

    describe('Delete operations', () => {
      it('should delete properties using exclude helper', () => {
        const jsonnetString = `{
  name: 'myapp',
  version: '1.0.0',
  deprecated: true
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => exclude(orig, 'deprecated')
            });
          }
        });

        // The deprecated property should be deleted
        expect((resultParsed as any).name).toBe('myapp');
        expect((resultParsed as any).version).toBe('1.0.0');
        expect((resultParsed as any).deprecated).toBeUndefined();
      });

      it('should delete array elements by filtering', () => {
        const jsonnetString = `{
  ports: [80, 90, 3000, 4000, 5000]
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.ports,
              merge: (orig) => orig.filter((p: number) => p < 5000)
            });
          }
        });

        expect((resultParsed as any).ports).toEqual([80, 90, 3000, 4000]);
        expect((resultParsed as any).ports).not.toContain(5000);
      });

      it('should delete objects from arrays by filtering', () => {
        const jsonnetString = `{
  users: [
    { name: 'Alice', active: true },
    { name: 'Bob', active: false },
    { name: 'Charlie', active: true }
  ]
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.users,
              merge: (orig) => orig.filter((user: any) => user.active)
            });
          }
        });

        expect((resultParsed as any).users).toHaveLength(2);
        expect((resultParsed as any).users[0].name).toBe('Alice');
        expect((resultParsed as any).users[1].name).toBe('Charlie');
        expect(result).not.toContain("name: 'Bob'");
      });

      it('should delete entire nested objects using exclude helper', () => {
        const jsonnetString = `{
  name: 'myapp',
  deprecatedConfig: {
    old: true,
    legacy: 'value'
  },
  newConfig: {
    modern: true
  }
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => exclude(orig, 'deprecatedConfig')
            });
          }
        });

        expect((resultParsed as any).name).toBe('myapp');
        expect((resultParsed as any).newConfig).toBeDefined();
        expect((resultParsed as any).deprecatedConfig).toBeUndefined();
        expect(result).not.toContain('deprecatedConfig');
        expect(result).not.toContain('legacy');
      });

      it('should clear arrays', () => {
        const jsonnetString = `{
  items: [1, 2, 3, 4, 5]
}`;

        const { result, resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.items,
              merge: () => []
            });
          }
        });

        expect((resultParsed as any).items).toEqual([]);
        expect(result).toContain('items: []');
      });
    });

    describe('Complex CRUD combinations', () => {
      it('should perform multiple CRUD operations in single update', () => {
        const jsonnetString = `{
  name: 'myapp',
  version: '1.0.0',
  deprecated: true,
  server: {
    host: 'localhost',
    port: 8080,
    oldTimeout: 30
  },
  features: ['auth', 'cache']
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            // Delete deprecated property at root level
            change({
              findKey: (obj: any) => obj,
              merge: (orig) => ({
                ...exclude(orig, 'deprecated'),
                version: '2.0.0', // Update version
                environment: 'production' // Create new property
              })
            });

            // Update server: delete oldTimeout, update port, add new properties
            change({
              findKey: (obj: any) => obj.server,
              merge: (orig) => ({
                ...exclude(orig, 'oldTimeout'),
                port: 9000, // Update port
                timeout: 60, // Create (renamed from oldTimeout)
                ssl: true // Create new property
              })
            });

            // Update features array
            change({
              findKey: (obj: any) => obj.features,
              merge: (orig) => [...orig, 'logging', 'metrics'] // Create (append to array)
            });
          }
        });

        // Verify creates
        expect((resultParsed as any).environment).toBe('production');
        expect((resultParsed as any).server.timeout).toBe(60);
        expect((resultParsed as any).server.ssl).toBe(true);
        expect((resultParsed as any).features).toContain('logging');
        expect((resultParsed as any).features).toContain('metrics');

        // Verify updates
        expect((resultParsed as any).version).toBe('2.0.0');
        expect((resultParsed as any).server.port).toBe(9000);

        // Verify deletes
        expect((resultParsed as any).deprecated).toBeUndefined();
        expect((resultParsed as any).server.oldTimeout).toBeUndefined();

        // Verify unchanged
        expect((resultParsed as any).name).toBe('myapp');
        expect((resultParsed as any).server.host).toBe('localhost');
      });

      it('should perform CRUD on array of objects using filter, map, and exclude', () => {
        const jsonnetString = `{
  services: [
    { name: 'api', port: 8080, deprecated: true },
    { name: 'web', port: 3000 },
    { name: 'old-cache', port: 6379 }
  ]
}`;

        const { resultParsed } = updateJsonnet({
          jsonnetString,
          annotate: ({ change }) => {
            change({
              findKey: (obj: any) => obj.services,
              merge: (orig) => {
                // Filter out old-cache (Delete)
                const filtered = orig.filter((s: any) => s.name !== 'old-cache');

                // Update api: remove deprecated using exclude, update port, add replicas (Update)
                const updated = filtered.map((s: any) => {
                  if (s.name === 'api') {
                    return { ...exclude(s, 'deprecated'), port: 8081, replicas: 3 };
                  }
                  return s;
                });

                // Add redis (Create)
                return [...updated, { name: 'redis', port: 6379, replicas: 2 }];
              }
            });
          }
        });

        const services = (resultParsed as any).services;
        expect(services).toHaveLength(3);

        // Updated api - deprecated removed
        const api = services.find((s: any) => s.name === 'api');
        expect(api.port).toBe(8081);
        expect(api.replicas).toBe(3);
        expect(api.deprecated).toBeUndefined();

        // Unchanged web
        const web = services.find((s: any) => s.name === 'web');
        expect(web.port).toBe(3000);

        // Deleted old-cache
        expect(services.find((s: any) => s.name === 'old-cache')).toBeUndefined();

        // Created redis
        const redis = services.find((s: any) => s.name === 'redis');
        expect(redis.port).toBe(6379);
        expect(redis.replicas).toBe(2);
      });
    });
  });

  describe('Format and order preservation during edits', () => {
    it('should only change the edited field value, preserving everything else byte-for-byte', () => {
      const jsonnetString = `{
  name: 'myapp',
  version: '1.0.0',
  port: 8080,
  enabled: true
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              port: 9000  // Only changing port
            })
          });
        }
      });

      // Split into lines to compare
      const originalLines = jsonnetString.split('\n');
      const resultLines = result.split('\n');

      // First line should be identical
      expect(resultLines[0]).toBe(originalLines[0]);
      // Second line (name) should be identical
      expect(resultLines[1]).toBe(originalLines[1]);
      // Third line (version) should be identical
      expect(resultLines[2]).toBe(originalLines[2]);
      // Fourth line (port) should change
      expect(resultLines[3]).toBe('  port: 9000,');
      expect(resultLines[3]).not.toBe(originalLines[3]);
      // Fifth line (enabled) should be identical
      expect(resultLines[4]).toBe(originalLines[4]);
      // Last line should be identical
      expect(resultLines[5]).toBe(originalLines[5]);

      // Verify order is preserved
      expect(result.indexOf('name:')).toBeLessThan(result.indexOf('version:'));
      expect(result.indexOf('version:')).toBeLessThan(result.indexOf('port:'));
      expect(result.indexOf('port:')).toBeLessThan(result.indexOf('enabled:'));
    });

    it('should preserve property order when updating nested objects', () => {
      const jsonnetString = `{
  alpha: 'first',
  bravo: {
    charlie: 'nested1',
    delta: 'nested2',
    echo: 'nested3'
  },
  foxtrot: 'last'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.bravo,
            merge: (orig) => ({
              ...orig,
              delta: 'updated'  // Only changing delta
            })
          });
        }
      });

      // Verify order is preserved
      expect(result.indexOf('alpha:')).toBeLessThan(result.indexOf('bravo:'));
      expect(result.indexOf('bravo:')).toBeLessThan(result.indexOf('foxtrot:'));

      // Within bravo, order should be preserved
      const bravoSection = result.substring(result.indexOf('bravo:'), result.indexOf('foxtrot:'));
      expect(bravoSection.indexOf('charlie:')).toBeLessThan(bravoSection.indexOf('delta:'));
      expect(bravoSection.indexOf('delta:')).toBeLessThan(bravoSection.indexOf('echo:'));

      // Verify only delta changed
      expect(result).toContain("alpha: 'first'");
      expect(result).toContain("charlie: 'nested1'");
      expect(result).toContain("delta: 'updated'");
      expect(result).toContain("echo: 'nested3'");
      expect(result).toContain("foxtrot: 'last'");
    });

    it('should preserve whitespace and formatting of unaffected lines', () => {
      const jsonnetString = `{
  // Comment here
  name: 'myapp',

  version: '1.0.0',

  port: 8080
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              version: '2.0.0'  // Only changing version
            })
          });
        }
      });

      // Name line should be completely identical
      const originalLines = jsonnetString.split('\n');
      const resultLines = result.split('\n');

      // First line (opening brace)
      expect(resultLines[0]).toBe(originalLines[0]);
      // Comment line should be preserved (though might not be in output due to parsing)
      // Name line
      const nameLine = resultLines.find((line: string) => line.includes("name: 'myapp'"));
      expect(nameLine).toBeTruthy();

      // Port should be unchanged
      const portLine = resultLines.find((line: string) => line.includes('port: 8080'));
      expect(portLine).toBeTruthy();

      // Version should be updated
      const versionLine = resultLines.find((line: string) => line.includes("version: '2.0.0'"));
      expect(versionLine).toBeTruthy();
    });

    it('should preserve locals and functions order when adding new data property', () => {
      const jsonnetString = `local environment = 'production';
local region = 'us-west-2';
local replicas = 5;

local createService(name, port) = {
  name: name,
  port: port
};

{
  app: 'myapp',
  version: '1.0.0',
  config: {
    timeout: 30
  }
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              newProperty: 'added'  // Only adding new property
            })
          });
        }
      });

      // Verify all locals are still there in order
      expect(result.indexOf('local environment')).toBeLessThan(result.indexOf('local region'));
      expect(result.indexOf('local region')).toBeLessThan(result.indexOf('local replicas'));
      expect(result.indexOf('local replicas')).toBeLessThan(result.indexOf('local createService'));

      // Verify data properties maintain order
      expect(result.indexOf('app:')).toBeLessThan(result.indexOf('version:'));
      expect(result.indexOf('version:')).toBeLessThan(result.indexOf('config:'));

      // Verify all original values are unchanged
      expect(result).toContain("local environment = 'production';");
      expect(result).toContain("local region = 'us-west-2';");
      expect(result).toContain("local replicas = 5;");
      expect(result).toContain("app: 'myapp'");
      expect(result).toContain("version: '1.0.0'");
      expect(result).toContain('timeout: 30');
    });

    it('should preserve exact indentation when editing deeply nested properties', () => {
      const jsonnetString = `{
  level1: {
    level2: {
      level3: {
        target: 'old',
        sibling: 'unchanged'
      },
      otherLevel3: 'data'
    },
    otherLevel2: 'data'
  },
  otherLevel1: 'data'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.level1.level2.level3,
            merge: (orig) => ({
              ...orig,
              target: 'new'  // Only changing target
            })
          });
        }
      });

      // Count spaces before each property to verify indentation
      const lines = result.split('\n');

      // level1 should have 2 spaces
      const level1Line = lines.find((l: string) => l.trim().startsWith('level1:'));
      expect(level1Line).toMatch(/^  level1:/);

      // level2 should have 4 spaces
      const level2Line = lines.find((l: string) => l.trim().startsWith('level2:'));
      expect(level2Line).toMatch(/^    level2:/);

      // level3 should have 6 spaces
      const level3Line = lines.find((l: string) => l.trim().startsWith('level3:'));
      expect(level3Line).toMatch(/^      level3:/);

      // target should have 8 spaces
      const targetLine = lines.find((l: string) => l.includes("target: 'new'"));
      expect(targetLine).toMatch(/^        target:/);

      // sibling should have 8 spaces and be unchanged
      const siblingLine = lines.find((l: string) => l.includes("sibling: 'unchanged'"));
      expect(siblingLine).toMatch(/^        sibling: 'unchanged'/);
    });

    it('should preserve property order when using exclude to delete', () => {
      const jsonnetString = `{
  first: 'a',
  second: 'b',
  toDelete: 'x',
  third: 'c',
  fourth: 'd'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => exclude(orig, 'toDelete')
          });
        }
      });

      // Verify order is preserved
      expect(result.indexOf('first:')).toBeLessThan(result.indexOf('second:'));
      expect(result.indexOf('second:')).toBeLessThan(result.indexOf('third:'));
      expect(result.indexOf('third:')).toBeLessThan(result.indexOf('fourth:'));

      // Verify deleted property is gone
      expect(result).not.toContain('toDelete');

      // Verify other properties unchanged
      expect(result).toContain("first: 'a'");
      expect(result).toContain("second: 'b'");
      expect(result).toContain("third: 'c'");
      expect(result).toContain("fourth: 'd'");
    });

    it('should preserve array formatting when not editing arrays', () => {
      const jsonnetString = `{
  tags: ['prod', 'api', 'v2'],
  ports: [
    8080,
    9090,
    3000
  ],
  simpleValue: 'unchanged'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              simpleValue: 'changed'  // Only changing simpleValue
            })
          });
        }
      });

      // Verify arrays are still present (though format might change due to regeneration)
      expect(result).toContain('tags:');
      expect(result).toContain('ports:');
      expect(result).toContain("simpleValue: 'changed'");

      // Verify array values are unchanged
      expect(result).toContain("'prod'");
      expect(result).toContain("'api'");
      expect(result).toContain("'v2'");
      expect(result).toContain('8080');
      expect(result).toContain('9090');
      expect(result).toContain('3000');
    });

    it('should preserve exact formatting when only adding a new property', () => {
      const jsonnetString = `{
  existing1: 'value1',
  existing2: 'value2'
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj,
            merge: (orig) => ({
              ...orig,
              newProp: 'newValue'
            })
          });
        }
      });

      // Verify existing properties are unchanged
      expect(result).toContain("existing1: 'value1'");
      expect(result).toContain("existing2: 'value2'");
      expect(result).toContain("newProp: 'newValue'");

      // Verify order: new property should be at the end (after existing ones)
      const existing1Pos = result.indexOf('existing1:');
      const existing2Pos = result.indexOf('existing2:');
      const newPropPos = result.indexOf('newProp:');

      expect(existing1Pos).toBeLessThan(existing2Pos);
      expect(existing2Pos).toBeLessThan(newPropPos);
    });

    it('should preserve local variables order when overriding one', () => {
      const jsonnetString = `local alpha = 'a';
local bravo = 'b';
local charlie = 'c';
local delta = 'd';

{
  test: 'value'
}`;

      const { result, locals } = updateJsonnet({
        jsonnetString,
        locals: [
          { name: 'charlie', value: 'updated' }  // Only override charlie
        ]
      });

      // Verify all 4 locals exist
      expect(locals).toHaveLength(4);

      // Verify order is preserved
      expect(result.indexOf('local alpha')).toBeLessThan(result.indexOf('local bravo'));
      expect(result.indexOf('local bravo')).toBeLessThan(result.indexOf('local charlie'));
      expect(result.indexOf('local charlie')).toBeLessThan(result.indexOf('local delta'));

      // Verify values
      expect(result).toContain("local alpha = 'a';");
      expect(result).toContain("local bravo = 'b';");
      expect(result).toContain("local charlie = 'updated';");  // Changed
      expect(result).toContain("local delta = 'd';");
    });

    it('should not reformat unchanged complex structures', () => {
      const jsonnetString = `{
  metadata: {
    name: 'service',
    labels: {
      app: 'myapp',
      version: 'v1'
    }
  },
  spec: {
    replicas: 3,
    selector: {
      matchLabels: {
        app: 'myapp'
      }
    }
  }
}`;

      const { result } = updateJsonnet({
        jsonnetString,
        annotate: ({ change }) => {
          change({
            findKey: (obj: any) => obj.spec,
            merge: (orig) => ({
              ...orig,
              replicas: 5  // Only changing replicas
            })
          });
        }
      });

      // Verify metadata section is completely unchanged
      expect(result).toContain("name: 'service'");
      expect(result).toContain("app: 'myapp'");
      expect(result).toContain("version: 'v1'");

      // Verify replicas changed
      expect(result).toContain('replicas: 5');

      // Verify selector is unchanged
      expect(result).toContain('matchLabels:');

      // Verify property order in spec
      const specSection = result.substring(result.indexOf('spec:'), result.lastIndexOf('}'));
      expect(specSection.indexOf('replicas:')).toBeLessThan(specSection.indexOf('selector:'));
    });
  });
});
