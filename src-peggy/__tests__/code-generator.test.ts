import { parseJsonnet } from '../parser';
import { CodeGenerator } from '../generator/code-generator';

describe('Code Generator', () => {
  const generator = new CodeGenerator();

  describe('Round-trip parsing', () => {
    it('should generate code that parses back to same AST', () => {
      const input = `{
  name: "Alice",
  age: 30,
  active: true
}`;

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect(reparsed.body.type).toBe('Object');
      expect((reparsed.body as any).fields).toHaveLength(3);
    });

    it('should handle local variables', () => {
      const input = `{
  local x = 5;
  value: x
}`;

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).locals).toHaveLength(1);
    });

    it('should handle local functions', () => {
      const input = `{
  local double(n) = n * 2;
  result: double(5)
}`;

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).locals).toHaveLength(1);
      expect((reparsed.body as any).locals[0].type).toBe('LocalFunction');
    });

    it('should handle arrays', () => {
      const input = '[1, 2, 3, 4, 5]';

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).elements).toHaveLength(5);
    });

    it('should handle nested objects', () => {
      const input = `{
  user: {
    name: "Alice",
    address: {
      city: "NYC"
    }
  }
}`;

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect(reparsed.body.type).toBe('Object');
    });

    it('should handle binary expressions', () => {
      const input = '{ result: 5 + 3 * 2 }';

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).fields[0].value.type).toBe('BinaryExpression');
    });

    it('should handle function calls', () => {
      const input = '{ result: func(1, 2, 3) }';

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).fields[0].value.type).toBe('CallExpression');
    });

    it('should handle member access', () => {
      const input = '{ result: obj.field.nested }';

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).fields[0].value.type).toBe('MemberExpression');
    });

    it('should handle conditionals', () => {
      const input = '{ result: if true then "yes" else "no" }';

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).fields[0].value.type).toBe('ConditionalExpression');
    });

    it('should handle array comprehensions', () => {
      const input = '{ result: [x * 2 for x in [1, 2, 3]] }';

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).fields[0].value.type).toBe('ArrayComprehension');
    });

    it('should handle object comprehensions', () => {
      const input = '{ result: { [k]: k * 2 for k in [1, 2, 3] } }';

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).fields[0].value.type).toBe('ObjectComprehension');
    });

    it('should handle self expressions', () => {
      const input = '{ value: self.other }';

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).fields[0].value.object.type).toBe('SelfExpression');
    });

    it('should handle visibility modifiers', () => {
      const input = `{
  default: "visible",
  hidden:: "not visible",
  visible::: "forced visible"
}`;

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).fields[0].visibility).toBe('default');
      expect((reparsed.body as any).fields[1].visibility).toBe('hidden');
      expect((reparsed.body as any).fields[2].visibility).toBe('visible');
    });

    it('should handle complex real-world example', () => {
      const input = `{
  local data = [1, 2, 3, 4, 5];
  local double(x) = x * 2;

  filtered: [x for x in data if x > 2],
  doubled: [double(x) for x in data],
  conditional: if true then "yes" else "no",

  nested: {
    reference: self.filtered,
    call: double(10)
  }
}`;

      const ast = parseJsonnet(input);
      const generated = generator.generate(ast);
      const reparsed = parseJsonnet(generated);

      expect((reparsed.body as any).locals).toHaveLength(2);
      expect((reparsed.body as any).fields.length).toBeGreaterThan(0);
    });
  });

  describe('Format options', () => {
    it('should respect preferSingleQuotes option', () => {
      const gen = new CodeGenerator({ preferSingleQuotes: true });
      const input = '{ name: "Alice" }';

      const ast = parseJsonnet(input);
      const generated = gen.generate(ast);

      expect(generated).toContain("'Alice'");
    });

    it('should respect custom indent', () => {
      const gen = new CodeGenerator({ indent: '    ' }); // 4 spaces
      const input = '{ name: "Alice" }';

      const ast = parseJsonnet(input);
      const generated = gen.generate(ast);

      expect(generated).toContain('    name'); // 4 spaces
    });

    it('should respect trailingNewline option', () => {
      const genWith = new CodeGenerator({ trailingNewline: true });
      const genWithout = new CodeGenerator({ trailingNewline: false });
      const input = '{ name: "Alice" }';

      const ast = parseJsonnet(input);
      const with_newline = genWith.generate(ast);
      const without_newline = genWithout.generate(ast);

      expect(with_newline.endsWith('\n')).toBe(true);
      expect(without_newline.endsWith('\n')).toBe(false);
    });
  });
});
