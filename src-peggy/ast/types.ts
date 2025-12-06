// Base node
export interface ASTNode {
  type: string;
  loc?: SourceLocation;
  comments?: NodeComments;
}

export interface SourceLocation {
  start: { line: number; column: number; offset: number };
  end: { line: number; column: number; offset: number };
}

export interface NodeComments {
  before?: Comment[];
  after?: Comment[];
  trailing?: Comment;
  inline?: Comment[];
}

export interface Comment {
  type: 'line' | 'block' | 'hash';
  value: string;
  loc: SourceLocation;
}

// Document
export interface Document extends ASTNode {
  type: 'Document';
  header?: DocumentHeader;
  body: ASTNode;
}

export interface DocumentHeader {
  type: 'simple' | 'bordered' | 'raw';
  lines: string[];
  raw?: string;
}

// Literals
export interface Literal extends ASTNode {
  type: 'Literal';
  valueType: 'string' | 'number' | 'boolean' | 'null';
  value: string | number | boolean | null;
  raw?: string;
}

// Identifiers
export interface Identifier extends ASTNode {
  type: 'Identifier';
  name: string;
}

// Local bindings
export interface LocalVariable extends ASTNode {
  type: 'LocalVariable';
  name: string;
  value: ASTNode;
}

export interface LocalFunction extends ASTNode {
  type: 'LocalFunction';
  name: string;
  params: Identifier[];
  body: ASTNode;
}

// Assert Member (for objects)
export interface AssertMember extends ASTNode {
  type: 'AssertMember';
  condition: ASTNode;
  message: ASTNode | null;
}

// Objects
export interface ObjectNode extends ASTNode {
  type: 'Object';
  locals?: (LocalVariable | LocalFunction)[];
  fields: (ObjectField | AssertMember)[];
}

export interface ObjectField extends ASTNode {
  type: 'ObjectField';
  key: ASTNode;
  value: ASTNode;
  visibility: 'default' | 'hidden' | 'visible' | 'forced';
  plus?: boolean;
}

// Arrays
export interface ArrayNode extends ASTNode {
  type: 'Array';
  elements: ASTNode[];
  // Formatting hint: force multi-line even if elements are simple
  forceMultiline?: boolean;
}

// Expressions
export interface BinaryExpression extends ASTNode {
  type: 'BinaryExpression';
  operator: string;
  left: ASTNode;
  right: ASTNode;
}

export interface UnaryExpression extends ASTNode {
  type: 'UnaryExpression';
  operator: string;
  argument: ASTNode;
}

export interface ConditionalExpression extends ASTNode {
  type: 'ConditionalExpression';
  test: ASTNode;
  consequent: ASTNode;
  alternate: ASTNode | null;
}

export interface CallExpression extends ASTNode {
  type: 'CallExpression';
  callee: ASTNode;
  arguments: ASTNode[];
  tailstrict?: boolean;
}

export interface MemberExpression extends ASTNode {
  type: 'MemberExpression';
  object: ASTNode;
  property: ASTNode;
  computed: boolean;
}

export interface SelfExpression extends ASTNode {
  type: 'SelfExpression';
}

export interface SuperExpression extends ASTNode {
  type: 'SuperExpression';
}

export interface ImportExpression extends ASTNode {
  type: 'ImportExpression';
  path: string;
}

export interface ImportStrExpression extends ASTNode {
  type: 'ImportStrExpression';
  path: string;
}

export interface FunctionExpression extends ASTNode {
  type: 'FunctionExpression';
  params: Identifier[];
  body: ASTNode;
}

export interface ArrayComprehension extends ASTNode {
  type: 'ArrayComprehension';
  body: ASTNode;
  specs: ComprehensionSpec[];
}

export interface ObjectComprehension extends ASTNode {
  type: 'ObjectComprehension';
  key: ASTNode;
  value: ASTNode;
  specs: ComprehensionSpec[];
}

export type ComprehensionSpec = ForSpec | IfSpec;

export interface ForSpec {
  type: 'ForSpec';
  variable: string;
  array: ASTNode;
}

export interface IfSpec {
  type: 'IfSpec';
  condition: ASTNode;
}

export interface AssertExpression extends ASTNode {
  type: 'AssertExpression';
  condition: ASTNode;
  message: ASTNode | null;
  body: ASTNode;
}

export interface ErrorExpression extends ASTNode {
  type: 'ErrorExpression';
  message: ASTNode;
}
