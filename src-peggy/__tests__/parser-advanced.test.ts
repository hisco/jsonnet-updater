import { parseJsonnet } from '../parser';
import { Document, ObjectNode, ObjectField, LocalFunction, LocalVariable, BinaryExpression, CallExpression, MemberExpression, ConditionalExpression, ArrayComprehension } from '../ast/types';

// Helper function to get ObjectField from union type
function getField(obj: ObjectNode, index: number): ObjectField {
  const field = obj.fields[index];
  if (field.type === 'AssertMember') {
    throw new Error('Expected ObjectField but got AssertMember');
  }
  return field as ObjectField;
}

describe('Peggy Parser - Advanced Features', () => {

  describe('Local Variables', () => {
    it('should parse local variable', () => {
      const input = `{
        local x = 5;
        value: x
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.locals).toBeDefined();
      expect(obj.locals).toHaveLength(1);

      const localVar = obj.locals![0] as LocalVariable;
      expect(localVar.type).toBe('LocalVariable');
      expect(localVar.name).toBe('x');
      expect((localVar.value as any).value).toBe(5);
    });

    it('should parse multiple local variables', () => {
      const input = `{
        local x = 5;
        local y = 10;
        sum: x + y
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.locals).toHaveLength(2);
      expect((obj.locals![0] as LocalVariable).name).toBe('x');
      expect((obj.locals![1] as LocalVariable).name).toBe('y');
    });
  });

  describe('Local Functions', () => {
    it('should parse local function with single parameter', () => {
      const input = `{
        local double(n) = n * 2;
        result: double(5)
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.locals).toBeDefined();
      const localFunc = obj.locals![0] as LocalFunction;

      expect(localFunc.type).toBe('LocalFunction');
      expect(localFunc.name).toBe('double');
      expect(localFunc.params).toHaveLength(1);
      expect(localFunc.params[0].name).toBe('n');
    });

    it('should parse local function with multiple parameters', () => {
      const input = `{
        local add(a, b) = a + b;
        result: add(5, 10)
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const localFunc = obj.locals![0] as LocalFunction;

      expect(localFunc.params).toHaveLength(2);
      expect(localFunc.params[0].name).toBe('a');
      expect(localFunc.params[1].name).toBe('b');
    });

    it('should parse local function with no parameters', () => {
      const input = `{
        local getValue() = 42;
        result: getValue()
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const localFunc = obj.locals![0] as LocalFunction;

      expect(localFunc.params).toHaveLength(0);
    });
  });

  describe('Binary Expressions', () => {
    it('should parse arithmetic expressions', () => {
      const input = '{ result: 5 + 3 * 2 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const value = getField(obj, 0).value as BinaryExpression;

      expect(value.type).toBe('BinaryExpression');
      expect(value.operator).toBe('+');
      expect((value.right as BinaryExpression).operator).toBe('*');
    });

    it('should parse logical expressions', () => {
      const input = '{ result: true && false || true }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const value = getField(obj, 0).value as BinaryExpression;

      expect(value.type).toBe('BinaryExpression');
      expect(value.operator).toBe('||');
    });

    it('should parse comparison expressions', () => {
      const input = '{ result: 5 < 10 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const value = getField(obj, 0).value as BinaryExpression;

      expect(value.operator).toBe('<');
    });

    it('should parse bitwise expressions', () => {
      const input = '{ result: 8 << 2 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const value = getField(obj, 0).value as BinaryExpression;

      expect(value.operator).toBe('<<');
    });
  });

  describe('Unary Expressions', () => {
    it('should parse negation', () => {
      const input = '{ result: -5 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const value = getField(obj, 0).value;

      expect(value.type).toBe('UnaryExpression');
      expect((value as any).operator).toBe('-');
    });

    it('should parse logical not', () => {
      const input = '{ result: !true }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const value = getField(obj, 0).value;

      expect(value.type).toBe('UnaryExpression');
      expect((value as any).operator).toBe('!');
    });
  });

  describe('Function Calls', () => {
    it('should parse function call with arguments', () => {
      const input = '{ result: func(1, 2, 3) }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const call = getField(obj, 0).value as CallExpression;

      expect(call.type).toBe('CallExpression');
      expect(call.arguments).toHaveLength(3);
      expect((call.callee as any).name).toBe('func');
    });

    it('should parse function call with no arguments', () => {
      const input = '{ result: func() }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const call = getField(obj, 0).value as CallExpression;

      expect(call.arguments).toHaveLength(0);
    });

    it('should parse tailstrict function call', () => {
      const input = '{ result: func(x) tailstrict }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const call = getField(obj, 0).value as CallExpression;

      expect(call.tailstrict).toBe(true);
    });

    it('should parse chained function calls', () => {
      const input = '{ result: func1()()(5) }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const outerCall = getField(obj, 0).value as CallExpression;

      expect(outerCall.type).toBe('CallExpression');
      expect(outerCall.callee.type).toBe('CallExpression');
    });
  });

  describe('Member Access', () => {
    it('should parse dot notation', () => {
      const input = '{ result: obj.field }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 0).value as MemberExpression;

      expect(member.type).toBe('MemberExpression');
      expect(member.computed).toBe(false);
      expect((member.property as any).name).toBe('field');
    });

    it('should parse bracket notation', () => {
      const input = '{ result: obj["field"] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 0).value as MemberExpression;

      expect(member.type).toBe('MemberExpression');
      expect(member.computed).toBe(true);
    });

    it('should parse chained member access', () => {
      const input = '{ result: obj.a.b.c }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 0).value as MemberExpression;

      expect(member.type).toBe('MemberExpression');
      expect((member.property as any).name).toBe('c');
      expect(member.object.type).toBe('MemberExpression');
    });
  });

  describe('Conditionals', () => {
    it('should parse if-then-else', () => {
      const input = '{ result: if true then "yes" else "no" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const cond = getField(obj, 0).value as ConditionalExpression;

      expect(cond.type).toBe('ConditionalExpression');
      expect((cond.test as any).value).toBe(true);
      expect((cond.consequent as any).value).toBe('yes');
      expect((cond.alternate as any).value).toBe('no');
    });

    it('should parse if-then without else', () => {
      const input = '{ result: if true then "yes" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const cond = getField(obj, 0).value as ConditionalExpression;

      expect(cond.alternate).toBeNull();
    });

    it('should parse nested conditionals', () => {
      const input = '{ result: if true then if false then 1 else 2 else 3 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const cond = getField(obj, 0).value as ConditionalExpression;

      expect(cond.type).toBe('ConditionalExpression');
      expect(cond.consequent.type).toBe('ConditionalExpression');
    });
  });

  describe('Array Comprehensions', () => {
    it('should parse simple array comprehension', () => {
      const input = '{ result: [x * 2 for x in [1, 2, 3]] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const comp = getField(obj, 0).value as ArrayComprehension;

      expect(comp.type).toBe('ArrayComprehension');
      expect(comp.specs).toHaveLength(1);
      expect(comp.specs[0].type).toBe('ForSpec');
      expect((comp.specs[0] as any).variable).toBe('x');
    });

    it('should parse array comprehension with condition', () => {
      const input = '{ result: [x for x in [1, 2, 3, 4] if x > 2] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const comp = getField(obj, 0).value as ArrayComprehension;

      expect(comp.specs).toHaveLength(2);
      expect(comp.specs[0].type).toBe('ForSpec');
      expect(comp.specs[1].type).toBe('IfSpec');
    });

    it('should parse nested comprehensions', () => {
      const input = '{ result: [x + y for x in [1, 2] for y in [3, 4]] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const comp = getField(obj, 0).value as ArrayComprehension;

      expect(comp.specs).toHaveLength(2);
      expect(comp.specs[0].type).toBe('ForSpec');
      expect(comp.specs[1].type).toBe('ForSpec');
    });
  });

  describe('Object Comprehensions', () => {
    it('should parse object comprehension', () => {
      const input = '{ result: { [x]: x * 2 for x in [1, 2, 3] } }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const comp = getField(obj, 0).value;

      expect(comp.type).toBe('ObjectComprehension');
      expect((comp as any).specs).toHaveLength(1);
    });
  });

  describe('Self and Super', () => {
    it('should parse self expression', () => {
      const input = '{ value: self.other }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 0).value as MemberExpression;

      expect(member.object.type).toBe('SelfExpression');
    });

    it('should parse super expression', () => {
      const input = '{ value: super.other }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;
      const member = getField(obj, 0).value as MemberExpression;

      expect(member.object.type).toBe('SuperExpression');
    });
  });

  describe('Import Statements', () => {
    it('should parse import', () => {
      const input = 'import "file.jsonnet"';
      const ast = parseJsonnet(input);

      expect(ast.body.type).toBe('ImportExpression');
      expect((ast.body as any).path).toBe('file.jsonnet');
    });

    it('should parse importstr', () => {
      const input = 'importstr "file.txt"';
      const ast = parseJsonnet(input);

      expect(ast.body.type).toBe('ImportStrExpression');
      expect((ast.body as any).path).toBe('file.txt');
    });
  });

  describe('Advanced Object Features', () => {
    it('should parse object with hidden field', () => {
      const input = '{ field:: "hidden" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).visibility).toBe('hidden');
    });

    it('should parse object with visible field', () => {
      const input = '{ field::: "visible" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).visibility).toBe('visible');
    });

    it('should parse object with forced field', () => {
      const input = '{ field:::: "forced" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).visibility).toBe('forced');
    });

    it('should parse object with merge operator', () => {
      const input = '{ field+: [1, 2] }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).plus).toBe(true);
    });

    it('should parse computed field key', () => {
      const input = '{ ["computed"]: "value" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).key.type).toBe('Literal');
    });
  });

  describe('String Literals', () => {
    it('should parse single-quoted string', () => {
      const input = "{ value: 'hello' }";
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect((getField(obj, 0).value as any).value).toBe('hello');
    });

    it('should parse string with escape sequences', () => {
      const input = '{ value: "hello\\nworld\\t!" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect((getField(obj, 0).value as any).value).toBe('hello\nworld\t!');
    });

    it('should parse verbatim string', () => {
      const input = '{ value: @"hello" }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect((getField(obj, 0).value as any).value).toBe('hello');
    });

    it('should parse block string', () => {
      const input = `{
        value: |||
line 1
line 2
|||
      }`;
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect((getField(obj, 0).value as any).value).toContain('line 1');
    });
  });

  describe('Assertions and Errors', () => {
    it('should parse assertion', () => {
      const input = 'assert true : "message"; { value: 1 }';
      const ast = parseJsonnet(input);

      expect(ast.body.type).toBe('AssertExpression');
      expect((ast.body as any).message.value).toBe('message');
    });

    it('should parse assertion without message', () => {
      const input = 'assert true; { value: 1 }';
      const ast = parseJsonnet(input);

      expect(ast.body.type).toBe('AssertExpression');
      expect((ast.body as any).message).toBeNull();
    });

    it('should parse error expression', () => {
      const input = 'error "Something went wrong"';
      const ast = parseJsonnet(input);

      expect(ast.body.type).toBe('ErrorExpression');
      expect((ast.body as any).message.value).toBe('Something went wrong');
    });
  });

  describe('Function Expressions', () => {
    it('should parse function expression', () => {
      const input = '{ func: function(x) x * 2 }';
      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(getField(obj, 0).value.type).toBe('FunctionExpression');
      expect((getField(obj, 0).value as any).params).toHaveLength(1);
    });
  });

  describe('Complex Real-World Examples', () => {
    it('should parse complex nested structure', () => {
      const input = `{
        local name = "Alice";
        local greeting(n) = "Hello, " + n;

        user: {
          name: name,
          message: greeting(name),
          active: true,
          roles: ["admin", "user"]
        },

        settings:: {
          theme: "dark"
        }
      }`;

      const ast = parseJsonnet(input);
      const obj = ast.body as ObjectNode;

      expect(obj.locals).toHaveLength(2);
      expect(obj.fields).toHaveLength(2);
      expect((getField(obj, 0).value as ObjectNode).fields).toHaveLength(4);
    });

    it('should parse with all features combined', () => {
      const input = `{
        local data = [1, 2, 3, 4, 5];
        local double(x) = x * 2;

        filtered: [x for x in data if x > 2],
        doubled: [double(x) for x in data],
        conditional: if true then "yes" else "no",
        computed: { [k]: k * 2 for k in data },

        nested: {
          reference: self.filtered,
          call: double(10)
        }
      }`;

      const ast = parseJsonnet(input);
      expect(ast.type).toBe('Document');

      const obj = ast.body as ObjectNode;
      expect(obj.locals).toHaveLength(2);
      expect(obj.fields.length).toBeGreaterThan(0);
    });
  });
});
