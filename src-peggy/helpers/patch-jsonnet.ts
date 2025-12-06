/**
 * Patch existing Jsonnet files with programmatic updates
 *
 * This allows you to update specific fields/locals in an existing Jsonnet file
 * while preserving everything else (like a patch/merge operation).
 */

import { parseJsonnet } from '../parser';
import { generate } from '../index';
import {
  Document,
  ObjectNode,
  ObjectField,
  LocalVariable,
  ASTNode,
} from '../ast/types';
import {
  objectToJsonnet,
  identifier,
  extVar,
  concat,
  addInstructions,
  type LocalDef,
} from './object-to-ast';

/**
 * Patch an existing Jsonnet file with updates
 *
 * This function:
 * 1. Parses the existing Jsonnet file
 * 2. Merges your changes (fields, locals) with existing content
 * 3. Preserves everything not explicitly changed
 * 4. Maintains formatting and structure
 *
 * @param options.jsonnetString - Existing Jsonnet content
 * @param options.patches - Plain JS object with fields to update/add
 * @param options.locals - Local variables to update/add
 * @param options.header - Optional header (replaces existing if provided)
 * @param options.indent - Indentation (default: auto-detect from source)
 * @param options.trailingCommas - Add trailing commas (default: true)
 *
 * @example
 * ```typescript
 * import { patchJsonnet, identifier, extVar } from '@hiscojs/jsonnet-updater';
 *
 * const existing = `
 * local oldVar = 'old';
 * {
 *   apiVersion: 'v1',
 *   kind: 'ConfigMap',
 *   metadata: {
 *     name: 'old-name',
 *     namespace: 'default',
 *   },
 *   data: {
 *     key: 'value',
 *   },
 * }
 * `;
 *
 * const result = patchJsonnet({
 *   jsonnetString: existing,
 *   patches: {
 *     metadata: {
 *       name: identifier('newName'),  // Update existing field
 *     },
 *     spec: {                          // Add new field
 *       replicas: 3,
 *     },
 *   },
 *   locals: [
 *     { name: 'newName', value: extVar('projectName') },  // Add new local
 *   ],
 * });
 *
 * // Result:
 * // local oldVar = 'old';              // Preserved
 * // local newName = std.extVar("projectName");  // Added
 * // {
 * //   apiVersion: 'v1',                // Preserved
 * //   kind: 'ConfigMap',               // Preserved
 * //   metadata: {
 * //     name: newName,                 // Updated
 * //     namespace: 'default',          // Preserved
 * //   },
 * //   data: {                          // Preserved
 * //     key: 'value',
 * //   },
 * //   spec: {                          // Added
 * //     replicas: 3,
 * //   },
 * // }
 * ```
 */
export function patchJsonnet(options: {
  jsonnetString: string;
  patches: Record<string, any>;
  locals?: LocalDef[];
  header?: string;
  indent?: string;
  trailingCommas?: boolean;
}): {
  result: string;
  addedFields: string[];
  updatedFields: string[];
  addedLocals: string[];
  updatedLocals: string[];
} {
  const {
    jsonnetString,
    patches,
    locals = [],
    header,
    indent = '  ',
    trailingCommas = true,
  } = options;

  // Parse existing Jsonnet
  const existingAST = parseJsonnet(jsonnetString) as Document;

  if (existingAST.body.type !== 'Object') {
    throw new Error('Can only patch Jsonnet files with object root');
  }

  const existingObject = existingAST.body as ObjectNode;
  const existingLocals = (existingObject.locals || []).filter(
    (l): l is LocalVariable => l.type === 'LocalVariable'
  );
  const existingFields = existingObject.fields.filter(
    (f): f is ObjectField => f.type === 'ObjectField'
  );

  // Track what was added/updated
  const addedFields: string[] = [];
  const updatedFields: string[] = [];
  const addedLocals: string[] = [];
  const updatedLocals: string[] = [];

  // Merge locals
  const mergedLocals: LocalVariable[] = [...existingLocals];
  const existingLocalNames = new Set(existingLocals.map((l) => l.name));

  for (const newLocal of locals) {
    if (existingLocalNames.has(newLocal.name)) {
      // Update existing local
      const index = mergedLocals.findIndex((l) => l.name === newLocal.name);
      mergedLocals[index] = {
        type: 'LocalVariable',
        name: newLocal.name,
        value: valueToAST(newLocal.value),
      };
      updatedLocals.push(newLocal.name);
    } else {
      // Add new local
      mergedLocals.push({
        type: 'LocalVariable',
        name: newLocal.name,
        value: valueToAST(newLocal.value),
      });
      addedLocals.push(newLocal.name);
    }
  }

  // Deep merge fields
  const mergedFields = deepMergeFields(
    existingFields,
    patches,
    addedFields,
    updatedFields
  );

  // Create updated AST
  const updatedObject: ObjectNode = {
    type: 'Object',
    fields: mergedFields,
    locals: mergedLocals,
  };

  const updatedAST: Document = {
    type: 'Document',
    body: updatedObject,
    header: existingAST.header,
  };

  // Generate result
  let result = generate(updatedAST, { indent, trailingCommas });

  // Add header if provided
  if (header !== undefined) {
    result = header + result;
  }

  return {
    result,
    addedFields,
    updatedFields,
    addedLocals,
    updatedLocals,
  };
}

/**
 * Helper to convert value to AST (reused from object-to-ast)
 */
function valueToAST(value: any): ASTNode {
  // Import builders
  const b = require('../builders/ast-builders');

  // Handle special instruction objects
  if (value && typeof value === 'object') {
    if (value.__identifier === true && value.value) {
      return b.identifier(value.value);
    }
    if (value.__extVar === true && value.value) {
      return b.extVar(value.value);
    }
    if (value.__binary) {
      const { op, left, right } = value.__binary;
      return b.binary(op, valueToAST(left), valueToAST(right));
    }
  }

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
  if (Array.isArray(value)) {
    const elements = value.map((item) => valueToAST(item));
    return b.array(elements);
  }
  if (typeof value === 'object') {
    const fields: ObjectField[] = [];
    for (const [key, val] of Object.entries(value)) {
      if (typeof key === 'symbol') continue;
      fields.push(b.field(key, valueToAST(val)));
    }
    return b.object(fields);
  }

  throw new Error(`Cannot convert value to AST: ${JSON.stringify(value)}`);
}

/**
 * Deep merge existing fields with patch fields
 */
function deepMergeFields(
  existingFields: ObjectField[],
  patches: Record<string, any>,
  addedFields: string[],
  updatedFields: string[]
): ObjectField[] {
  const b = require('../builders/ast-builders');
  const result: ObjectField[] = [];
  const existingFieldMap = new Map<string, ObjectField>();
  const patchedKeys = new Set<string>();

  // Build map of existing fields
  for (const field of existingFields) {
    if (field.key.type === 'Identifier') {
      const keyNode = field.key as { type: 'Identifier'; name: string };
      existingFieldMap.set(keyNode.name, field);
    } else {
      // Preserve non-standard fields (computed keys, etc.) as-is
      result.push(field);
    }
  }

  // Process patches
  for (const [key, value] of Object.entries(patches)) {
    if (typeof key === 'symbol') continue;

    patchedKeys.add(key);

    const existingField = existingFieldMap.get(key);

    if (existingField) {
      // Update existing field
      if (
        typeof value === 'object' &&
        !Array.isArray(value) &&
        value !== null &&
        !value.__identifier &&
        !value.__extVar &&
        !value.__binary &&
        existingField.value.type === 'Object'
      ) {
        // Deep merge nested objects
        const nestedExistingFields = (existingField.value as ObjectNode).fields as ObjectField[];
        const nestedAddedFields: string[] = [];
        const nestedUpdatedFields: string[] = [];
        const mergedNestedFields = deepMergeFields(
          nestedExistingFields,
          value,
          nestedAddedFields,
          nestedUpdatedFields
        );

        result.push({
          ...existingField,
          value: {
            type: 'Object',
            fields: mergedNestedFields,
          } as ObjectNode,
        });

        if (nestedAddedFields.length > 0 || nestedUpdatedFields.length > 0) {
          updatedFields.push(key);
        }
      } else {
        // Replace value
        result.push(b.field(key, valueToAST(value)));
        updatedFields.push(key);
      }
    } else {
      // Add new field
      result.push(b.field(key, valueToAST(value)));
      addedFields.push(key);
    }
  }

  // Preserve existing fields not in patches
  for (const [key, field] of existingFieldMap.entries()) {
    if (!patchedKeys.has(key)) {
      result.push(field);
    }
  }

  return result;
}

// Re-export helpers for convenience
export { identifier, extVar, concat, addInstructions, type LocalDef };
