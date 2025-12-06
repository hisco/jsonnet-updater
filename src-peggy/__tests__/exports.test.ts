import {
  // Main functions
  updateJsonnet,
  parse,
  generate,

  // Types
  UpdateOptions,
  UpdateResult,
  FormatOptions,

  // AST Types
  Document,
  ASTNode,
  ObjectNode,
  ObjectField,
  AssertMember,
  ArrayNode,
  Literal,
  Identifier,
  LocalVariable,
  LocalFunction,
  BinaryExpression,
  UnaryExpression,
  ConditionalExpression,
  CallExpression,
  MemberExpression,
  SelfExpression,
  SuperExpression,
  ImportExpression,
  ImportStrExpression,
  FunctionExpression,
  ArrayComprehension,
  ObjectComprehension,
  ForSpec,
  IfSpec,
  AssertExpression,
  ErrorExpression,

  // Generator
  CodeGenerator,

  // Parser
  parseJsonnet
} from '../index';

describe('Exports Test', () => {
  it('should export all main functions', () => {
    expect(typeof updateJsonnet).toBe('function');
    expect(typeof parse).toBe('function');
    expect(typeof generate).toBe('function');
    expect(typeof parseJsonnet).toBe('function');
  });

  it('should export CodeGenerator class', () => {
    expect(typeof CodeGenerator).toBe('function');
    expect(CodeGenerator.name).toBe('CodeGenerator');
  });

  it('should export all AST type interfaces', () => {
    // Type-only exports don't have runtime representation,
    // but we can verify they compile by using them
    const testTypes: {
      Document?: Document;
      ASTNode?: ASTNode;
      ObjectNode?: ObjectNode;
      ObjectField?: ObjectField;
      AssertMember?: AssertMember;
      ArrayNode?: ArrayNode;
      Literal?: Literal;
      Identifier?: Identifier;
      LocalVariable?: LocalVariable;
      LocalFunction?: LocalFunction;
      BinaryExpression?: BinaryExpression;
      UnaryExpression?: UnaryExpression;
      ConditionalExpression?: ConditionalExpression;
      CallExpression?: CallExpression;
      MemberExpression?: MemberExpression;
      SelfExpression?: SelfExpression;
      SuperExpression?: SuperExpression;
      ImportExpression?: ImportExpression;
      ImportStrExpression?: ImportStrExpression;
      FunctionExpression?: FunctionExpression;
      ArrayComprehension?: ArrayComprehension;
      ObjectComprehension?: ObjectComprehension;
      ForSpec?: ForSpec;
      IfSpec?: IfSpec;
      AssertExpression?: AssertExpression;
      ErrorExpression?: ErrorExpression;
      UpdateOptions?: UpdateOptions;
      UpdateResult?: UpdateResult;
      FormatOptions?: FormatOptions;
    } = {};

    // If this compiles, all types are available
    expect(testTypes).toBeDefined();
  });

  it('should have AssertMember type available', () => {
    // Verify the new AssertMember type is properly exported
    const input = '{ assert x > 0; value: x }';
    const ast = parseJsonnet(input);
    const obj = ast.body as ObjectNode;

    expect(obj.fields).toHaveLength(2);
    expect(obj.fields[0].type).toBe('AssertMember');

    const assertMember = obj.fields[0] as AssertMember;
    expect(assertMember.condition).toBeDefined();
    expect(assertMember.message).toBeNull();
  });

  it('should have AssertMember with message', () => {
    const input = '{ assert x > 0 : "error"; value: x }';
    const ast = parseJsonnet(input);
    const obj = ast.body as ObjectNode;

    expect(obj.fields[0].type).toBe('AssertMember');

    const assertMember = obj.fields[0] as AssertMember;
    expect(assertMember.message).toBeDefined();
  });
});
