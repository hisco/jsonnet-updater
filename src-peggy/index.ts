import { parseJsonnet } from './parser';
import { CodeGenerator, FormatOptions } from './generator/code-generator';
import { Document, ASTNode, ObjectNode, ArrayNode, ObjectField, Identifier, Literal } from './ast/types';

/**
 * Options for updating Jsonnet
 */
export interface UpdateOptions extends FormatOptions {
  /**
   * The Jsonnet source code to update
   */
  jsonnetString: string;

  /**
   * Updates to apply to the Jsonnet document
   * Use dot notation for nested paths: "user.name"
   * Use array indices: "items.0.value"
   */
  updates?: Record<string, any>;

  /**
   * Whether to preserve comments (currently stored but not fully implemented)
   */
  preserveComments?: boolean;
}

/**
 * Result of updating Jsonnet
 */
export interface UpdateResult {
  /**
   * The updated Jsonnet source code
   */
  result: string;

  /**
   * The parsed AST (for advanced use cases)
   */
  ast: Document;

  /**
   * Any warnings or informational messages
   */
  warnings?: string[];
}

/**
 * Update Jsonnet source code with type-safe updates
 *
 * @example
 * ```typescript
 * const result = updateJsonnet({
 *   jsonnetString: '{ name: "Alice", age: 30 }',
 *   updates: {
 *     'name': 'Bob',
 *     'age': 31
 *   }
 * });
 * console.log(result.result);
 * // Output: {
 * //   name: "Bob",
 * //   age: 31
 * // }
 * ```
 */
export function updateJsonnet(options: UpdateOptions): UpdateResult {
  const { jsonnetString, updates = {}, ...formatOptions } = options;

  // Parse the input
  const ast = parseJsonnet(jsonnetString);

  // Apply updates if provided
  if (Object.keys(updates).length > 0) {
    applyUpdates(ast.body, updates);
  }

  // Generate output
  const generator = new CodeGenerator(formatOptions);
  const result = generator.generate(ast);

  return {
    result,
    ast,
    warnings: []
  };
}

/**
 * Parse Jsonnet to AST
 */
export function parse(jsonnetString: string): Document {
  return parseJsonnet(jsonnetString);
}

/**
 * Generate Jsonnet from AST
 */
export function generate(ast: Document, options?: FormatOptions): string {
  const generator = new CodeGenerator(options);
  return generator.generate(ast);
}

/**
 * Apply updates to an AST node
 */
function applyUpdates(node: ASTNode, updates: Record<string, any>): void {
  if (node.type === 'Object') {
    const obj = node as ObjectNode;

    for (const [path, value] of Object.entries(updates)) {
      const parts = path.split('.');
      applyUpdate(obj, parts, value);
    }
  }
}

/**
 * Apply a single update to an object
 */
function applyUpdate(obj: ObjectNode, path: string[], value: any): void {
  if (path.length === 0) return;

  const [key, ...rest] = path;

  // Find the field (skip AssertMembers)
  const fieldIndex = obj.fields.findIndex(f => {
    if (f.type === 'AssertMember') return false;
    const objectField = f as ObjectField;
    if (objectField.key.type === 'Identifier') {
      return (objectField.key as any).name === key;
    }
    return false;
  });

  if (fieldIndex === -1) {
    // Field doesn't exist, create it
    obj.fields.push(
      createObjectField(createIdentifier(key), convertValueToAST(value))
    );
  } else {
    const field = obj.fields[fieldIndex];

    // Skip if it's an AssertMember (shouldn't happen due to filter above)
    if (field.type === 'AssertMember') return;

    const objectField = field as ObjectField;

    if (rest.length === 0) {
      // Update the value
      objectField.value = convertValueToAST(value);
    } else {
      // Navigate deeper
      if (objectField.value.type === 'Object') {
        applyUpdate(objectField.value as ObjectNode, rest, value);
      } else if (objectField.value.type === 'Array') {
        const arrayNode = objectField.value as ArrayNode;
        const index = parseInt(rest[0], 10);
        if (!isNaN(index) && index >= 0 && index < arrayNode.elements.length) {
          if (rest.length === 1) {
            arrayNode.elements[index] = convertValueToAST(value);
          } else if (arrayNode.elements[index].type === 'Object') {
            applyUpdate(arrayNode.elements[index] as ObjectNode, rest.slice(1), value);
          }
        }
      }
    }
  }
}

/**
 * Helper to create an Identifier node
 */
function createIdentifier(name: string): Identifier {
  return {
    type: 'Identifier',
    name
  };
}

/**
 * Helper to create a Literal node
 */
function createLiteral(valueType: 'string' | 'number' | 'boolean' | 'null', value: any, raw: string): Literal {
  return {
    type: 'Literal',
    valueType,
    value,
    raw
  };
}

/**
 * Helper to create an Array node
 */
function createArray(elements: ASTNode[]): ArrayNode {
  return {
    type: 'Array',
    elements
  };
}

/**
 * Helper to create an Object node
 */
function createObject(fields: ObjectField[]): ObjectNode {
  return {
    type: 'Object',
    fields
  };
}

/**
 * Helper to create an ObjectField node
 */
function createObjectField(key: ASTNode, value: ASTNode, visibility: 'default' | 'hidden' | 'visible' | 'forced' = 'default', plus: boolean = false): ObjectField {
  return {
    type: 'ObjectField',
    key,
    value,
    visibility,
    plus
  };
}

/**
 * Convert a JavaScript value to an AST node
 */
function convertValueToAST(value: any): ASTNode {
  if (value === null) {
    return createLiteral('null', null, 'null');
  }

  if (typeof value === 'string') {
    return createLiteral('string', value, `"${value}"`);
  }

  if (typeof value === 'number') {
    return createLiteral('number', value, String(value));
  }

  if (typeof value === 'boolean') {
    return createLiteral('boolean', value, value ? 'true' : 'false');
  }

  if (Array.isArray(value)) {
    return createArray(value.map(v => convertValueToAST(v)));
  }

  if (typeof value === 'object') {
    const fields: ObjectField[] = Object.entries(value).map(([k, v]) =>
      createObjectField(createIdentifier(k), convertValueToAST(v))
    );

    return createObject(fields);
  }

  throw new Error(`Cannot convert value of type ${typeof value} to AST`);
}

// Export types
export * from './ast/types';
export { CodeGenerator, FormatOptions } from './generator/code-generator';
export { parseJsonnet } from './parser';

// Export AST builders for programmatic template generation
export * as builders from './builders';

// Export high-level JavaScript-native API (similar to yaml-updater's addInstructions)
export {
  objectToJsonnet,
  addInstructions,
  identifier,
  extVar,
  concat,
  type JsonnetInstructions,
  type LocalDef,
} from './helpers/object-to-ast';

// Export patch API for updating existing Jsonnet files programmatically
export { patchJsonnet } from './helpers/patch-jsonnet';
