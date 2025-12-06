/**
 * AST Builder Helpers
 *
 * These helpers make it easier to programmatically construct Jsonnet AST
 * with proper formatting hints and comments.
 */

import {
  ASTNode,
  ArrayNode,
  ObjectNode,
  ObjectField,
  Literal,
  Identifier,
  LocalVariable,
  Comment,
  NodeComments,
  CallExpression,
  MemberExpression,
  BinaryExpression,
} from '../ast/types';

/**
 * Create an identifier node
 */
export function identifier(name: string): Identifier {
  return {
    type: 'Identifier',
    name,
  };
}

/**
 * Create a literal node
 */
export function literal(
  valueType: 'string' | 'number' | 'boolean' | 'null',
  value: any
): Literal {
  let raw: string;
  if (valueType === 'string') {
    raw = `'${value}'`;
  } else if (valueType === 'null') {
    raw = 'null';
  } else {
    raw = String(value);
  }

  return {
    type: 'Literal',
    valueType,
    value,
    raw,
  };
}

/**
 * Create a string literal
 */
export function string(value: string): Literal {
  return literal('string', value);
}

/**
 * Create a number literal
 */
export function number(value: number): Literal {
  return literal('number', value);
}

/**
 * Create a boolean literal
 */
export function boolean(value: boolean): Literal {
  return literal('boolean', value);
}

/**
 * Create a null literal
 */
export function nullValue(): Literal {
  return literal('null', null);
}

/**
 * Create an object field
 */
export function field(
  key: string | ASTNode,
  value: ASTNode,
  options: {
    visibility?: 'default' | 'hidden' | 'visible' | 'forced';
    plus?: boolean;
    comment?: string;
  } = {}
): ObjectField {
  const keyNode = typeof key === 'string' ? identifier(key) : key;

  const objectField: ObjectField = {
    type: 'ObjectField',
    key: keyNode,
    value,
    visibility: options.visibility || 'default',
    plus: options.plus || false,
  };

  if (options.comment) {
    objectField.comments = {
      before: [lineComment(options.comment)],
    };
  }

  return objectField;
}

/**
 * Create an object node
 */
export function object(
  fields: ObjectField[],
  locals?: LocalVariable[]
): ObjectNode {
  return {
    type: 'Object',
    fields,
    locals,
  };
}

/**
 * Create an array node
 *
 * @param elements - Array elements
 * @param options - Formatting options
 *   - comment: Comment to add before the array
 *   - multiline: Force multi-line formatting even for simple arrays (default: auto-detect)
 *
 * By default, arrays are formatted as:
 * - Inline: if all elements are literals/identifiers (e.g., ["a", "b", "c"])
 * - Multi-line: if any element is an object or array (e.g., [{\n  key: "value"\n}])
 *
 * Set multiline=true to force multi-line format regardless of element type
 * Set multiline=false to force inline format (use with caution for complex elements)
 */
export function array(
  elements: ASTNode[],
  options?: string | { comment?: string; multiline?: boolean }
): ArrayNode {
  // Handle backward compatibility: string parameter means comment
  const opts = typeof options === 'string' ? { comment: options } : (options || {});

  const arrayNode: ArrayNode = {
    type: 'Array',
    elements,
    forceMultiline: opts.multiline,
  };

  if (opts.comment) {
    arrayNode.comments = {
      before: [lineComment(opts.comment)],
    };
  }

  return arrayNode;
}

/**
 * Create a local variable binding
 */
export function local(name: string, value: ASTNode): LocalVariable {
  return {
    type: 'LocalVariable',
    name,
    value,
  };
}

/**
 * Create a line comment
 */
export function lineComment(text: string): Comment {
  return {
    type: 'line',
    value: text,
    loc: {
      start: { line: 0, column: 0, offset: 0 },
      end: { line: 0, column: 0, offset: 0 },
    },
  };
}

/**
 * Create a function call expression (e.g., std.extVar('name'))
 */
export function call(callee: ASTNode, args: ASTNode[]): CallExpression {
  return {
    type: 'CallExpression',
    callee,
    arguments: args,
  };
}

/**
 * Create a member expression (e.g., std.extVar)
 */
export function member(object: ASTNode, property: string): MemberExpression {
  return {
    type: 'MemberExpression',
    object,
    property: identifier(property),
    computed: false,
  };
}

/**
 * Create a binary expression (e.g., 'text' + variable)
 */
export function binary(
  operator: string,
  left: ASTNode,
  right: ASTNode
): BinaryExpression {
  return {
    type: 'BinaryExpression',
    operator,
    left,
    right,
  };
}

/**
 * Helper: Create std.extVar('name') call
 */
export function extVar(varName: string): ASTNode {
  return call(member(identifier('std'), 'extVar'), [string(varName)]);
}

/**
 * Helper: Create a simple object with string keys and values
 */
export function simpleObject(
  obj: Record<string, string | number | boolean | ASTNode>,
  fieldComments?: Record<string, string>
): ObjectNode {
  const fields: ObjectField[] = Object.entries(obj).map(([key, value]) => {
    let valueNode: ASTNode;
    if (typeof value === 'string') {
      valueNode = string(value);
    } else if (typeof value === 'number') {
      valueNode = number(value);
    } else if (typeof value === 'boolean') {
      valueNode = boolean(value);
    } else {
      valueNode = value;
    }

    return field(key, valueNode, {
      comment: fieldComments?.[key],
    });
  });

  return object(fields);
}
