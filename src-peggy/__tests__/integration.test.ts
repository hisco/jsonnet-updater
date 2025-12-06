import { updateJsonnet, parse, generate } from '../index';

describe('Integration Tests', () => {
  describe('updateJsonnet', () => {
    it('should update a simple field', () => {
      const result = updateJsonnet({
        jsonnetString: '{ name: "Alice", age: 30 }',
        updates: {
          name: 'Bob'
        }
      });

      expect(result.result).toContain('Bob');
      expect(result.result).not.toContain('Alice');
    });

    it('should update multiple fields', () => {
      const result = updateJsonnet({
        jsonnetString: '{ name: "Alice", age: 30, active: false }',
        updates: {
          name: 'Bob',
          age: 31,
          active: true
        }
      });

      expect(result.result).toContain('Bob');
      expect(result.result).toContain('31');
      expect(result.result).toContain('true');
    });

    it('should add new fields', () => {
      const result = updateJsonnet({
        jsonnetString: '{ name: "Alice" }',
        updates: {
          age: 30,
          email: 'alice@example.com'
        }
      });

      expect(result.result).toContain('age');
      expect(result.result).toContain('30');
      expect(result.result).toContain('email');
      expect(result.result).toContain('alice@example.com');
    });

    it('should update nested fields', () => {
      const result = updateJsonnet({
        jsonnetString: `{
  user: {
    name: "Alice",
    age: 30
  }
}`,
        updates: {
          'user.name': 'Bob',
          'user.age': 31
        }
      });

      expect(result.result).toContain('Bob');
      expect(result.result).toContain('31');
    });

    it('should preserve local variables', () => {
      const input = `{
  local greeting = "Hello";
  message: greeting
}`;

      const result = updateJsonnet({
        jsonnetString: input,
        updates: {
          newField: 'value'
        }
      });

      expect(result.result).toContain('local greeting');
      expect(result.result).toContain('newField');
    });

    it('should handle array values', () => {
      const result = updateJsonnet({
        jsonnetString: '{ items: [1, 2, 3] }',
        updates: {
          items: [4, 5, 6]
        }
      });

      expect(result.result).toContain('[4, 5, 6]');
    });

    it('should handle object values', () => {
      const result = updateJsonnet({
        jsonnetString: '{ config: { debug: false } }',
        updates: {
          config: { debug: true, verbose: true }
        }
      });

      expect(result.result).toContain('debug: true');
      expect(result.result).toContain('verbose: true');
    });

    it('should handle complex real-world scenario', () => {
      const input = `{
  local version = "1.0.0";

  app: {
    name: "MyApp",
    version: version,
    config: {
      debug: false,
      port: 8080
    }
  },

  database: {
    host: "localhost",
    port: 5432
  }
}`;

      const result = updateJsonnet({
        jsonnetString: input,
        updates: {
          'app.config.debug': true,
          'app.config.port': 9000,
          'database.host': 'prod-server.com'
        }
      });

      expect(result.result).toContain('local version');
      expect(result.result).toContain('debug: true');
      expect(result.result).toContain('9000');
      expect(result.result).toContain('prod-server.com');
    });
  });

  describe('parse and generate', () => {
    it('should parse and generate back the same structure', () => {
      const input = `{
  name: "Alice",
  age: 30,
  roles: ["admin", "user"]
}`;

      const ast = parse(input);
      const output = generate(ast);
      const reparsed = parse(output);

      expect(ast.body.type).toBe(reparsed.body.type);
      expect((ast.body as any).fields.length).toBe((reparsed.body as any).fields.length);
    });

    it('should handle format options', () => {
      const input = '{ name: "Alice" }';

      const ast = parse(input);
      const output = generate(ast, {
        indent: '    ',
        preferSingleQuotes: true
      });

      expect(output).toContain("'Alice'");
      expect(output).toContain('    name');
    });
  });

  describe('Round-trip operations', () => {
    const testCases = [
      '{ name: "Alice", age: 30 }',
      '{ items: [1, 2, 3, 4, 5] }',
      '{ nested: { deep: { value: 42 } } }',
      '{ local x = 5; result: x * 2 }',
      '{ result: if true then "yes" else "no" }',
      '{ computed: [x * 2 for x in [1, 2, 3]] }'
    ];

    testCases.forEach((testCase, index) => {
      it(`should round-trip case ${index + 1}`, () => {
        const ast1 = parse(testCase);
        const generated = generate(ast1);
        const ast2 = parse(generated);

        expect(ast1.body.type).toBe(ast2.body.type);
      });
    });
  });

  describe('Error handling', () => {
    it('should throw on invalid syntax', () => {
      expect(() => {
        updateJsonnet({
          jsonnetString: '{ invalid syntax }'
        });
      }).toThrow();
    });

    it('should throw on unclosed brackets', () => {
      expect(() => {
        updateJsonnet({
          jsonnetString: '{ name: "Alice"'
        });
      }).toThrow();
    });
  });

  describe('No updates', () => {
    it('should return formatted output with no updates', () => {
      const input = '{ name: "Alice", age: 30 }';

      const result = updateJsonnet({
        jsonnetString: input
      });

      expect(result.result).toContain('Alice');
      expect(result.result).toContain('30');
    });
  });
});
