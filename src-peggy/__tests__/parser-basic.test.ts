import { parseJsonnet } from '../parser';
import { Document, ObjectNode, ObjectField, Literal } from '../ast/types';

// Helper function to get ObjectField from union type
function getField(obj: ObjectNode, index: number): ObjectField {
  const field = obj.fields[index];
  if (field.type === 'AssertMember') {
    throw new Error('Expected ObjectField but got AssertMember');
  }
  return field as ObjectField;
}

describe('Peggy Parser - Basic Parsing', () => {
  it('should parse empty object', () => {
    const input = '{}';
    const ast = parseJsonnet(input);

    expect(ast.type).toBe('Document');
    expect(ast.body.type).toBe('Object');
    expect((ast.body as ObjectNode).fields).toHaveLength(0);
  });

  it('should parse simple object with string field', () => {
    const input = '{ name: "Alice" }';
    const ast = parseJsonnet(input);

    expect(ast.type).toBe('Document');
    expect(ast.body.type).toBe('Object');

    const obj = ast.body as ObjectNode;
    expect(obj.fields).toHaveLength(1);
    expect(getField(obj, 0).key.type).toBe('Identifier');
    expect((getField(obj, 0).key as any).name).toBe('name');

    const value = getField(obj, 0).value as Literal;
    expect(value.type).toBe('Literal');
    expect(value.valueType).toBe('string');
    expect(value.value).toBe('Alice');
  });

  it('should parse object with multiple fields', () => {
    const input = `{
      name: "Alice",
      age: 30,
      active: true
    }`;

    const ast = parseJsonnet(input);
    const obj = ast.body as ObjectNode;

    expect(obj.fields).toHaveLength(3);

    // Check name field
    expect((getField(obj, 0).key as any).name).toBe('name');
    expect((getField(obj, 0).value as Literal).value).toBe('Alice');

    // Check age field
    expect((getField(obj, 1).key as any).name).toBe('age');
    expect((getField(obj, 1).value as Literal).value).toBe(30);

    // Check active field
    expect((getField(obj, 2).key as any).name).toBe('active');
    expect((getField(obj, 2).value as Literal).value).toBe(true);
  });

  it('should parse empty array', () => {
    const input = '[]';
    const ast = parseJsonnet(input);

    expect(ast.body.type).toBe('Array');
    expect((ast.body as any).elements).toHaveLength(0);
  });

  it('should parse array with elements', () => {
    const input = '[1, 2, 3, "hello", true]';
    const ast = parseJsonnet(input);

    expect(ast.body.type).toBe('Array');
    const elements = (ast.body as any).elements;
    expect(elements).toHaveLength(5);

    expect((elements[0] as Literal).value).toBe(1);
    expect((elements[1] as Literal).value).toBe(2);
    expect((elements[2] as Literal).value).toBe(3);
    expect((elements[3] as Literal).value).toBe('hello');
    expect((elements[4] as Literal).value).toBe(true);
  });

  it('should parse nested objects', () => {
    const input = `{
      user: {
        name: "Alice",
        age: 30
      }
    }`;

    const ast = parseJsonnet(input);
    const obj = ast.body as ObjectNode;

    expect(obj.fields).toHaveLength(1);
    expect((getField(obj, 0).key as any).name).toBe('user');

    const nested = getField(obj, 0).value as ObjectNode;
    expect(nested.type).toBe('Object');
    expect(nested.fields).toHaveLength(2);
  });

  it('should parse object with array field', () => {
    const input = '{ items: [1, 2, 3] }';
    const ast = parseJsonnet(input);

    const obj = ast.body as ObjectNode;
    expect(getField(obj, 0).value.type).toBe('Array');
    expect((getField(obj, 0).value as any).elements).toHaveLength(3);
  });

  it('should handle trailing commas', () => {
    const input = `{
      a: 1,
      b: 2,
    }`;

    const ast = parseJsonnet(input);
    const obj = ast.body as ObjectNode;
    expect(obj.fields).toHaveLength(2);
  });

  it('should parse all literal types', () => {
    const input = `{
      str: "hello",
      num: 42,
      float: 3.14,
      bool: true,
      nul: null
    }`;

    const ast = parseJsonnet(input);
    const obj = ast.body as ObjectNode;

    expect((getField(obj, 0).value as Literal).valueType).toBe('string');
    expect((getField(obj, 1).value as Literal).valueType).toBe('number');
    expect((getField(obj, 2).value as Literal).valueType).toBe('number');
    expect((getField(obj, 3).value as Literal).valueType).toBe('boolean');
    expect((getField(obj, 4).value as Literal).valueType).toBe('null');
  });

  it('should throw error for invalid syntax', () => {
    const input = '{ invalid syntax }';

    expect(() => {
      parseJsonnet(input);
    }).toThrow(/Syntax error/);
  });

  it('should throw error for unclosed object', () => {
    const input = '{ name: "Alice"';

    expect(() => {
      parseJsonnet(input);
    }).toThrow();
  });
});
