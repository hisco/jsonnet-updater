/**
 * JavaScript-native API for generating Jsonnet AST from plain objects
 *
 * This provides a simpler alternative to the low-level AST builders.
 * You write normal JavaScript objects and only use special instructions when needed.
 */

import {
  ASTNode,
  ArrayNode,
  ObjectNode,
  ObjectField,
  Literal,
  Identifier,
  LocalVariable,
  Document,
} from '../ast/types';
import * as b from '../builders/ast-builders';

/**
 * Special instructions for Jsonnet generation (similar to yaml-updater's addInstructions)
 */
export interface JsonnetInstructions {
  /**
   * Control array formatting:
   * - true: Force multi-line format
   * - false: Force inline format
   * - undefined: Auto-detect (default)
   */
  multiline?: boolean;

  /**
   * Add a comment before this property
   */
  comment?: string;

  /**
   * Mark this value as a variable reference (identifier)
   * @example { value: 'clusterName', __identifier: true } -> clusterName (not "clusterName")
   */
  __identifier?: boolean;

  /**
   * Mark this value as an external variable
   * @example { value: 'projectName', __extVar: true } -> std.extVar("projectName")
   */
  __extVar?: boolean;

  /**
   * Binary expression (e.g., string concatenation)
   * @example { __binary: { op: '+', left: 'Hello ', right: { __identifier: true, value: 'name' } } }
   */
  __binary?: {
    op: string;
    left: any;
    right: any;
  };
}

/**
 * Helper to add formatting instructions for a property (similar to object-updater's addInstructions)
 *
 * @example
 * ```typescript
 * const obj = {
 *   ...addInstructions({ prop: 'destinations', multiline: true }),
 *   destinations: [{ server: '...', namespace: '*' }]
 * };
 * ```
 */
export function addInstructions(options: {
  prop: string;
  multiline?: boolean;
  comment?: string;
}): Record<symbol, JsonnetInstructions> {
  const { prop, multiline, comment } = options;
  const symbol = Symbol.for(`jsonnet_${prop}`);

  const instructions: JsonnetInstructions = {};
  if (multiline !== undefined) instructions.multiline = multiline;
  if (comment !== undefined) instructions.comment = comment;

  return {
    [symbol]: instructions,
  };
}

/**
 * Helper to create an identifier reference
 * @example identifier('clusterName') -> clusterName (variable reference)
 */
export function identifier(name: string): { __identifier: true; value: string } {
  return { __identifier: true, value: name };
}

/**
 * Helper to create an external variable reference
 * @example extVar('projectName') -> std.extVar("projectName")
 */
export function extVar(name: string): { __extVar: true; value: string } {
  return { __extVar: true, value: name };
}

/**
 * Helper to create a binary expression (e.g., string concatenation)
 * @example concat('Hello ', identifier('name')) -> "Hello " + name
 */
export function concat(left: any, right: any): { __binary: { op: string; left: any; right: any } } {
  return { __binary: { op: '+', left, right } };
}

/**
 * Helper to create a local variable definition
 */
export interface LocalDef {
  name: string;
  value: any;
}

/**
 * Extract instructions from an object
 */
function extractInstructions(obj: Record<string, any>, prop: string): JsonnetInstructions | undefined {
  const symbolKey = Symbol.for(`jsonnet_${prop}`);
  return obj[symbolKey as any];
}

/**
 * Convert a JavaScript value to an AST node
 */
function valueToAST(value: any, instructions?: JsonnetInstructions): ASTNode {
  // Handle special instruction objects
  if (value && typeof value === 'object') {
    // Identifier
    if (value.__identifier === true && value.value) {
      return b.identifier(value.value);
    }

    // External variable
    if (value.__extVar === true && value.value) {
      return b.extVar(value.value);
    }

    // Binary expression
    if (value.__binary) {
      const { op, left, right } = value.__binary;
      return b.binary(op, valueToAST(left), valueToAST(right));
    }
  }

  // Primitive values
  if (value === null || value === undefined) {
    return b.nullValue();
  }

  if (typeof value === 'string') {
    return b.string(value);
  }

  if (typeof value === 'number') {
    return b.number(value);
  }

  if (typeof value === 'boolean') {
    return b.boolean(value);
  }

  // Arrays
  if (Array.isArray(value)) {
    const elements = value.map((item) => valueToAST(item));
    return b.array(elements, {
      multiline: instructions?.multiline,
      comment: instructions?.comment,
    });
  }

  // Objects
  if (typeof value === 'object') {
    const fields: ObjectField[] = [];

    for (const [key, val] of Object.entries(value)) {
      // Skip symbol properties (instructions)
      if (typeof key === 'symbol') continue;

      // Extract instructions for this property
      const propInstructions = extractInstructions(value, key);

      fields.push(
        b.field(key, valueToAST(val, propInstructions), {
          comment: propInstructions?.comment,
        })
      );
    }

    return b.object(fields);
  }

  throw new Error(`Cannot convert value of type ${typeof value} to AST: ${JSON.stringify(value)}`);
}

/**
 * Convert a plain JavaScript object to a Jsonnet Document AST
 *
 * This is the high-level JavaScript-native API that mirrors yaml-updater's approach.
 * You write normal JS objects and only use special helpers when needed.
 *
 * @param obj - Plain JavaScript object
 * @param options - Generation options
 * @param options.locals - Local variable definitions
 * @param options.header - Document header (added as string prefix)
 *
 * @example
 * ```typescript
 * import { objectToJsonnet, identifier, extVar, concat, addInstructions } from '@hiscojs/jsonnet-updater';
 *
 * const template = objectToJsonnet({
 *   apiVersion: 'argoproj.io/v1alpha1',
 *   kind: 'AppProject',
 *   metadata: {
 *     name: identifier('projectName'),
 *     namespace: 'argocd',
 *   },
 *   spec: {
 *     description: concat('Project: ', identifier('projectName')),
 *     sourceRepos: ['*'],
 *     ...addInstructions({ prop: 'destinations', multiline: true }),
 *     destinations: [
 *       {
 *         server: identifier('clusterAddress'),
 *         namespace: '*',
 *       },
 *     ],
 *   },
 * }, {
 *   locals: [
 *     { name: 'projectName', value: extVar('projectName') },
 *     { name: 'clusterAddress', value: extVar('clusterAddress') },
 *   ],
 * });
 *
 * console.log(template);
 * // {
 * //   local projectName = std.extVar("projectName");
 * //   local clusterAddress = std.extVar("clusterAddress");
 * //
 * //   apiVersion: "argoproj.io/v1alpha1",
 * //   kind: "AppProject",
 * //   metadata: {
 * //     name: projectName,
 * //     namespace: "argocd",
 * //   },
 * //   spec: {
 * //     description: "Project: " + projectName,
 * //     sourceRepos: ["*"],
 * //     destinations: [
 * //       {
 * //         server: clusterAddress,
 * //         namespace: "*",
 * //       },
 * //     ],
 * //   },
 * // }
 * ```
 */
export function objectToJsonnet(
  obj: Record<string, any>,
  options?: {
    locals?: LocalDef[];
    header?: string;
    indent?: string;
    trailingCommas?: boolean;
  }
): string {
  const { locals = [], header = '', indent = '  ', trailingCommas = true } = options || {};

  // Convert locals to AST
  const localVars: LocalVariable[] = locals.map((local) =>
    b.local(local.name, valueToAST(local.value))
  );

  // Convert object to AST
  const bodyFields: ObjectField[] = [];
  for (const [key, value] of Object.entries(obj)) {
    // Skip symbol properties (instructions)
    if (typeof key === 'symbol') continue;

    // Extract instructions for this property
    const propInstructions = extractInstructions(obj, key);

    bodyFields.push(
      b.field(key, valueToAST(value, propInstructions), {
        comment: propInstructions?.comment,
      })
    );
  }

  const bodyObject = b.object(bodyFields, localVars);

  // Create document
  const doc: Document = {
    type: 'Document',
    body: bodyObject,
  };

  // Generate Jsonnet code
  const { generate } = require('../index');
  const result = generate(doc, { indent, trailingCommas });

  return header + result;
}
