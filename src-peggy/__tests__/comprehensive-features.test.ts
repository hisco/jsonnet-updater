import { parseJsonnet } from '../parser';
import { updateJsonnet } from '../index';
import {
  Document,
  ObjectNode,
  ObjectField,
  ArrayNode,
  LocalVariable,
  LocalFunction,
  BinaryExpression,
  UnaryExpression,
  ConditionalExpression,
  MemberExpression,
  CallExpression,
  FunctionExpression,
  ImportExpression,
  ImportStrExpression,
  AssertExpression,
  ErrorExpression,
  SelfExpression,
  SuperExpression,
  ArrayComprehension,
  ObjectComprehension
} from '../ast/types';

// Helper function to get ObjectField from union type
function getField(obj: ObjectNode, index: number): ObjectField {
  const field = obj.fields[index];
  if (field.type === 'AssertMember') {
    throw new Error('Expected ObjectField but got AssertMember');
  }
  return field as ObjectField;
}

describe('Comprehensive Jsonnet Features Test Suite', () => {

  describe('Local Variables - All Forms', () => {
    it('should handle simple local variables', () => {
      const input = `{
        local x = 5,
        local y = "hello",
        local z = true,
        value: x
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.locals).toHaveLength(3);
      expect((obj.locals![0] as LocalVariable).name).toBe('x');
      expect((obj.locals![1] as LocalVariable).name).toBe('y');
      expect((obj.locals![2] as LocalVariable).name).toBe('z');
    });

    it('should handle local variables with complex values', () => {
      const input = `{
        local config = { host: "localhost", port: 8080 },
        local items = [1, 2, 3],
        server: config
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.locals).toHaveLength(2);
      const configLocal = obj.locals![0] as LocalVariable;
      expect(configLocal.value.type).toBe('Object');
    });

    it('should handle local variables referencing other locals', () => {
      const input = `{
        local x = 5,
        local y = x + 10,
        result: y
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.locals).toHaveLength(2);
    });
  });

  describe('Local Functions - All Forms', () => {
    it('should handle functions with no parameters', () => {
      const input = `{
        local getValue() = 42,
        result: getValue()
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const func = obj.locals![0] as LocalFunction;

      expect(func.params).toHaveLength(0);
    });

    it('should handle functions with single parameter', () => {
      const input = `{
        local double(x) = x * 2,
        result: double(5)
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const func = obj.locals![0] as LocalFunction;

      expect(func.params).toHaveLength(1);
      expect(func.params[0].name).toBe('x');
    });

    it('should handle functions with multiple parameters', () => {
      const input = `{
        local add(a, b, c) = a + b + c,
        result: add(1, 2, 3)
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const func = obj.locals![0] as LocalFunction;

      expect(func.params).toHaveLength(3);
    });

    it('should handle functions returning objects', () => {
      const input = `{
        local makeObject(name) = { name: name, type: "default" },
        result: makeObject("test")
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const func = obj.locals![0] as LocalFunction;

      expect(func.body.type).toBe('Object');
    });

    it('should handle functions returning arrays', () => {
      const input = `{
        local makeArray(x) = [x, x * 2, x * 3],
        result: makeArray(5)
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const func = obj.locals![0] as LocalFunction;

      expect(func.body.type).toBe('Array');
    });
  });

  describe('Object Field Visibility Modifiers', () => {
    it('should handle default visibility', () => {
      const input = '{ name: "test" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).visibility).toBe('default');
    });

    it('should handle hidden fields (::)', () => {
      const input = '{ name:: "hidden" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).visibility).toBe('hidden');
    });

    it('should handle visible fields (:::)', () => {
      const input = '{ name::: "visible" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).visibility).toBe('visible');
    });

    it('should handle forced visibility (::::)', () => {
      const input = '{ name:::: "forced" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).visibility).toBe('forced');
    });
  });

  describe('Object Field Merge Operator (+:)', () => {
    it('should handle merge operator', () => {
      const input = '{ items +: [1, 2, 3] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).plus).toBe(true);
    });

    it('should handle merge with visibility modifiers', () => {
      const input = '{ items +:: [1, 2, 3] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).plus).toBe(true);
      expect(getField(obj, 0).visibility).toBe('hidden');
    });
  });

  describe('String Formats', () => {
    it('should handle double-quoted strings', () => {
      const input = '{ str: "hello world" }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle single-quoted strings', () => {
      const input = "{ str: 'hello world' }";
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle strings with escape sequences', () => {
      const input = '{ str: "hello\\nworld\\ttab" }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle verbatim strings', () => {
      const input = '{ str: @"no\\escapes\\here" }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle block strings', () => {
      const input = `{
        str: |||
          line 1
          line 2
          line 3
        |||
      }`;
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('Number Formats', () => {
    it('should handle integers', () => {
      const input = '{ value: 42 }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle floats', () => {
      const input = '{ value: 3.14159 }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle scientific notation', () => {
      const input = '{ value: 1.5e10 }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle negative numbers', () => {
      const input = '{ value: -42 }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('All Binary Operators', () => {
    const operators = [
      { op: '+', desc: 'addition' },
      { op: '-', desc: 'subtraction' },
      { op: '*', desc: 'multiplication' },
      { op: '/', desc: 'division' },
      { op: '%', desc: 'modulo' },
      { op: '==', desc: 'equality' },
      { op: '!=', desc: 'inequality' },
      { op: '<', desc: 'less than' },
      { op: '<=', desc: 'less than or equal' },
      { op: '>', desc: 'greater than' },
      { op: '>=', desc: 'greater than or equal' },
      { op: '&&', desc: 'logical and' },
      { op: '||', desc: 'logical or' },
      { op: '&', desc: 'bitwise and' },
      { op: '|', desc: 'bitwise or' },
      { op: '^', desc: 'bitwise xor' },
      { op: '<<', desc: 'left shift' },
      { op: '>>', desc: 'right shift' },
    ];

    operators.forEach(({ op, desc }) => {
      it(`should handle ${desc} (${op})`, () => {
        const input = `{ result: 5 ${op} 3 }`;
        const ast = parseJsonnet(input);
        const obj = ast.body as ObjectNode;
        const expr = getField(obj, 0).value as BinaryExpression;

        expect(expr.type).toBe('BinaryExpression');
        expect(expr.operator).toBe(op);
      });
    });
  });

  describe('All Unary Operators', () => {
    it('should handle negation (-)', () => {
      const input = '{ value: -5 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).value.type).toBe('UnaryExpression');
    });

    it('should handle logical not (!)', () => {
      const input = '{ value: !true }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).value.type).toBe('UnaryExpression');
    });

    it('should handle bitwise not (~)', () => {
      const input = '{ value: ~5 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).value.type).toBe('UnaryExpression');
    });

    it('should handle unary plus (+)', () => {
      const input = '{ value: +5 }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('Conditional Expressions (if-then-else)', () => {
    it('should handle simple conditional', () => {
      const input = '{ value: if true then 1 else 2 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const cond = getField(obj, 0).value as ConditionalExpression;

      expect(cond.type).toBe('ConditionalExpression');
      expect(cond.test).toBeDefined();
      expect(cond.consequent).toBeDefined();
      expect(cond.alternate).toBeDefined();
    });

    it('should handle nested conditionals', () => {
      const input = '{ value: if x > 0 then if x > 10 then "big" else "small" else "negative" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).value.type).toBe('ConditionalExpression');
    });

    it('should handle conditional without else', () => {
      const input = '{ value: if true then 1 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const cond = getField(obj, 0).value as ConditionalExpression;

      expect(cond.alternate).toBeNull();
    });
  });

  describe('Member Access', () => {
    it('should handle dot notation', () => {
      const input = '{ value: obj.field }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 0).value as MemberExpression;

      expect(member.type).toBe('MemberExpression');
      expect(member.computed).toBe(false);
    });

    it('should handle bracket notation', () => {
      const input = '{ value: obj["field"] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 0).value as MemberExpression;

      expect(member.type).toBe('MemberExpression');
      expect(member.computed).toBe(true);
    });

    it('should handle chained member access', () => {
      const input = '{ value: obj.field1.field2.field3 }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('Function Calls', () => {
    it('should handle simple function calls', () => {
      const input = '{ result: func() }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const call = getField(obj, 0).value as CallExpression;

      expect(call.type).toBe('CallExpression');
      expect(call.arguments).toHaveLength(0);
    });

    it('should handle function calls with arguments', () => {
      const input = '{ result: func(1, 2, 3) }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const call = getField(obj, 0).value as CallExpression;

      expect(call.arguments).toHaveLength(3);
    });

    it('should handle tailstrict function calls', () => {
      const input = '{ result: func(1) tailstrict }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const call = getField(obj, 0).value as CallExpression;

      expect(call.tailstrict).toBe(true);
    });

    it('should handle method calls', () => {
      const input = '{ result: obj.method(1, 2) }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('Anonymous Functions', () => {
    it('should handle function expressions', () => {
      const input = '{ fn: function(x) x * 2 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).value.type).toBe('FunctionExpression');
    });

    it('should handle multi-parameter functions', () => {
      const input = '{ fn: function(x, y, z) x + y + z }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const func = getField(obj, 0).value as FunctionExpression;

      expect(func.params).toHaveLength(3);
    });
  });

  describe('Self and Super', () => {
    it('should handle self references', () => {
      const input = '{ x: 5, y: self.x }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 1).value as MemberExpression;

      expect(member.object.type).toBe('SelfExpression');
    });

    it('should handle super references', () => {
      const input = '{ x: super.x }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 0).value as MemberExpression;

      expect(member.object.type).toBe('SuperExpression');
    });
  });

  describe('Import Statements', () => {
    it('should handle import', () => {
      const input = '{ config: import "config.jsonnet" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const importExpr = getField(obj, 0).value as ImportExpression;

      expect(importExpr.type).toBe('ImportExpression');
      expect(importExpr.path).toBe('config.jsonnet');
    });

    it('should handle importstr', () => {
      const input = '{ template: importstr "template.txt" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const importExpr = getField(obj, 0).value as ImportStrExpression;

      expect(importExpr.type).toBe('ImportStrExpression');
      expect(importExpr.path).toBe('template.txt');
    });
  });

  describe('Array Comprehensions', () => {
    it('should handle simple array comprehension', () => {
      const input = '{ result: [x * 2 for x in [1, 2, 3]] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const comp = getField(obj, 0).value as ArrayComprehension;

      expect(comp.type).toBe('ArrayComprehension');
      expect(comp.specs).toHaveLength(1);
    });

    it('should handle array comprehension with filter', () => {
      const input = '{ result: [x for x in [1, 2, 3, 4] if x > 2] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const comp = getField(obj, 0).value as ArrayComprehension;

      expect(comp.specs).toHaveLength(2);
    });

    it('should handle nested array comprehensions', () => {
      const input = '{ result: [x + y for x in [1, 2] for y in [10, 20]] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const comp = getField(obj, 0).value as ArrayComprehension;

      expect(comp.specs.length).toBeGreaterThan(1);
    });
  });

  describe('Object Comprehensions', () => {
    it('should handle simple object comprehension', () => {
      const input = '{ result: { [x]: x * 2 for x in ["a", "b", "c"] } }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).value.type).toBe('ObjectComprehension');
    });

    it('should handle object comprehension with filter', () => {
      const input = '{ result: { [k]: v for k in ["a", "b"] for v in [1, 2] if v > 1 } }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('Assertions', () => {
    it('should handle assertions without message', () => {
      const input = '{ assert x > 0; value: x }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle assertions with message', () => {
      const input = '{ assert x > 0 : "x must be positive"; value: x }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('Error Expressions', () => {
    it('should handle error with string message', () => {
      const input = '{ value: error "Something went wrong" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).value.type).toBe('ErrorExpression');
    });

    it('should handle error with expression', () => {
      const input = '{ value: error "Error: " + msg }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('Computed Object Keys', () => {
    it('should handle computed keys with expressions', () => {
      const input = '{ ["key" + "1"]: "value1" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).key.type).toBe('BinaryExpression');
    });

    it('should handle computed keys with variables', () => {
      const input = '{ [keyName]: "value" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).key.type).toBe('Identifier');
    });
  });

  describe('Complex Nested Structures', () => {
    it('should handle deeply nested objects', () => {
      const input = `{
        level1: {
          level2: {
            level3: {
              value: "deep"
            }
          }
        }
      }`;

      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle arrays of objects', () => {
      const input = `{
        items: [
          { name: "item1", value: 1 },
          { name: "item2", value: 2 },
          { name: "item3", value: 3 }
        ]
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const arr = getField(obj, 0).value as ArrayNode;

      expect(arr.elements).toHaveLength(3);
    });

    it('should handle objects with mixed types', () => {
      const input = `{
        string: "text",
        number: 42,
        boolean: true,
        nullValue: null,
        array: [1, 2, 3],
        object: { nested: true },
        func: function(x) x * 2
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.fields).toHaveLength(7);
    });
  });

  describe('Update Operations with Local Variables', () => {
    it('should preserve local variables when updating', () => {
      const input = `{
        local x = 5,
        value: x
      }`;

      const result = updateJsonnet({
        jsonnetString: input,
        updates: {
          newField: 10
        }
      });

      expect(result.result).toContain('local x = 5');
      expect(result.result).toContain('newField');
    });

    it('should handle updates with local functions', () => {
      const input = `{
        local double(n) = n * 2,
        result: double(5)
      }`;

      const result = updateJsonnet({
        jsonnetString: input,
        updates: {
          extra: 100
        }
      });

      expect(result.result).toContain('local double');
      expect(result.result).toContain('extra');
    });
  });

  describe('Comments Preservation', () => {
    it('should parse line comments', () => {
      const input = `{
        // This is a comment
        value: 42
      }`;

      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should parse block comments', () => {
      const input = `{
        /* This is a
           multi-line comment */
        value: 42
      }`;

      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should parse hash comments', () => {
      const input = `{
        # This is a hash comment
        value: 42
      }`;

      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });

  describe('Operator Precedence', () => {
    it('should respect arithmetic precedence', () => {
      const input = '{ result: 2 + 3 * 4 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const expr = getField(obj, 0).value as BinaryExpression;

      expect(expr.operator).toBe('+');
      expect((expr.right as BinaryExpression).operator).toBe('*');
    });

    it('should respect logical precedence', () => {
      const input = '{ result: true && false || true }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const expr = getField(obj, 0).value as BinaryExpression;

      expect(expr.operator).toBe('||');
    });

    it('should handle parentheses for grouping', () => {
      const input = '{ result: (2 + 3) * 4 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const expr = getField(obj, 0).value as BinaryExpression;

      expect(expr.operator).toBe('*');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty objects', () => {
      const input = '{}';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.fields).toHaveLength(0);
    });

    it('should handle empty arrays', () => {
      const input = '{ items: [] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const arr = getField(obj, 0).value as ArrayNode;

      expect(arr.elements).toHaveLength(0);
    });

    it('should handle trailing commas in objects', () => {
      const input = '{ a: 1, b: 2, }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.fields).toHaveLength(2);
    });

    it('should handle trailing commas in arrays', () => {
      const input = '{ items: [1, 2, 3,] }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle very long identifiers', () => {
      const input = '{ thisIsAVeryLongIdentifierNameThatShouldStillWork: 42 }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });

    it('should handle unicode in strings', () => {
      const input = '{ text: "Hello 世界 🌍" }';
      const ast = parseJsonnet(input);
      expect(ast.body.type).toBe('Object');
    });
  });
});
