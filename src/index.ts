import { updateObject, addInstructions as addObjectInstructions, exclude as excludeFromObject, findKeyByProxy } from '@hiscojs/object-updater';

/**
 * Re-export addInstructions for convenience
 */
export const addInstructions = addObjectInstructions;

/**
 * Re-export exclude for convenience - used for deleting properties
 */
export const exclude = excludeFromObject;

/**
 * Local variable definition in Jsonnet
 */
export interface LocalVariable {
  name: string;
  value: any;
}

/**
 * Local function definition in Jsonnet
 */
export interface LocalFunction {
  name: string;
  params: string[];
  body: string;
}

/**
 * Result of updateJsonnet operation including the Jsonnet string and parsed objects
 */
export interface JsonnetEdit<T> {
  result: string;           // Updated Jsonnet string
  resultParsed: T;          // Parsed object (evaluated Jsonnet)
  originalParsed: T;        // Original parsed object
  locals: LocalVariable[];  // Defined local variables
  functions: LocalFunction[]; // Defined local functions
  extractedHeader?: ExtractedHeader;  // Extracted document header (if present)
}

/**
 * Document header configuration for adding headers to Jsonnet documents
 */
export interface DocumentHeader {
  /**
   * Type of header formatting:
   * - 'simple': Each line prefixed with '# '
   * - 'multi-line': Bordered header with top/bottom borders
   * - 'raw': Exact content as provided (user handles formatting)
   */
  type: 'simple' | 'multi-line' | 'raw';

  /**
   * Header content:
   * - For 'simple' and 'multi-line': array of strings (one per line) or single string
   * - For 'raw': the exact string to place at the top of the document
   */
  content: string | string[];

  /**
   * Border character(s) for multi-line headers (default: '#')
   * Only used when type is 'multi-line'
   */
  border?: string;

  /**
   * Width of multi-line header border (default: auto-calculated from content)
   * Only used when type is 'multi-line'
   */
  width?: number;
}

/**
 * Extracted header information from a Jsonnet document
 */
export interface ExtractedHeader {
  /**
   * The type of header detected
   */
  type: 'simple' | 'multi-line' | 'raw';

  /**
   * Parsed content lines (stripped of formatting for simple/multi-line)
   */
  content: string[];

  /**
   * Raw header string exactly as it appeared in the document
   */
  raw: string;
}

/**
 * Options for Jsonnet formatting
 */
export interface JsonnetFormatOptions {
  indent?: number | string;  // Number of spaces or string (e.g., '\t') for indentation. Default: 2
  preserveIndentation?: boolean; // Try to preserve original indentation. Default: true
  trailingNewline?: boolean; // Add trailing newline at end of file. Default: true
}

/**
 * Focused Jsonnet updater - mimics focused-object-updater interface but works with Jsonnet strings.
 * Supports local variables and functions similar to YAML anchors/aliases.
 *
 * Type Safety:
 * - Generic T preserves the type of the parsed Jsonnet object
 * - Generic L (inferred from findKey) represents the type at the selected path
 * - The findKey function uses TypeScript's type inference to track nested paths
 * - The merge function receives originalValue with the correct inferred type L
 *
 * Formatting:
 * - Automatically detects and preserves original indentation (spaces or tabs)
 * - Preserves trailing newlines if present in original
 * - Supports custom formatting options
 * - Preserves comments where possible
 *
 * @example Basic Jsonnet update
 * ```typescript
 * const jsonnetString = `{
 *   environment: 'dev',
 *   replicas: 3
 * }`;
 *
 * const { result, resultParsed } = updateJsonnet({
 *   jsonnetString,
 *   annotate: ({ change }) => {
 *     change({
 *       findKey: (parsed) => parsed.replicas,
 *       merge: () => 5
 *     });
 *   }
 * });
 * ```
 *
 * @example With local variables
 * ```typescript
 * const { result } = updateJsonnet({
 *   jsonnetString: '{}',
 *   locals: [
 *     { name: 'environment', value: 'production' },
 *     { name: 'region', value: 'us-west-2' }
 *   ],
 *   annotate: ({ change }) => {
 *     change({
 *       findKey: (parsed) => parsed.env,
 *       merge: () => '$.environment'
 *     });
 *   }
 * });
 * ```
 *
 * @example With local functions
 * ```typescript
 * const { result } = updateJsonnet({
 *   jsonnetString: '{}',
 *   functions: [
 *     {
 *       name: 'createService',
 *       params: ['name', 'port'],
 *       body: '{ name: name, port: port }'
 *     }
 *   ],
 *   annotate: ({ change }) => {
 *     change({
 *       findKey: (parsed) => parsed.services,
 *       merge: () => ['$.createService("api", 8080)']
 *     });
 *   }
 * });
 * ```
 */
export function updateJsonnet<T extends object = object>({
  jsonnetString,
  annotate,
  formatOptions = {},
  locals = [],
  functions = [],
  documentHeader
}: {
  jsonnetString: string;
  annotate?: (annotator: {
    change: <L>(options: {
      findKey: (parsed: T) => L;
      merge: (originalValue: L) => L extends any[]
        ? unknown[]
        : L extends object
          ? { [K in keyof L]?: L[K] } & { [key: string]: unknown }
          : L;
    }) => void;
    locals: Record<string, any>;
    functions: Record<string, (...args: any[]) => any>;
  }) => void;
  formatOptions?: JsonnetFormatOptions;
  locals?: LocalVariable[];
  functions?: LocalFunction[];
  documentHeader?: DocumentHeader;  // Document header configuration
}): JsonnetEdit<T> {
  // Step 0: Extract existing header if documentHeader is provided
  let extractedHeader: ExtractedHeader | undefined;
  let jsonnetStringWithoutHeader = jsonnetString;

  if (documentHeader) {
    const extraction = extractHeader(jsonnetString, documentHeader.type);
    extractedHeader = extraction.header;
    jsonnetStringWithoutHeader = extraction.jsonnetWithoutHeader;
  }

  // Step 1: Parse Jsonnet to extract structure
  const parseResult = parseJsonnet(jsonnetStringWithoutHeader);
  const originalParsed = parseResult.data as T;

  // Step 1b: Merge locals and functions, with provided ones taking precedence (replacing same names)
  const localsByName = new Map<string, LocalVariable>();
  parseResult.locals.forEach(local => localsByName.set(local.name, local));
  locals.forEach(local => localsByName.set(local.name, local)); // Override with provided locals
  const existingLocals = Array.from(localsByName.values());

  const functionsByName = new Map<string, LocalFunction>();
  parseResult.functions.forEach(func => functionsByName.set(func.name, func));
  functions.forEach(func => functionsByName.set(func.name, func)); // Override with provided functions
  const existingFunctions = Array.from(functionsByName.values());

  // Step 2: Detect original formatting
  const detectedIndent = detectIndentation(jsonnetString);
  const hasTrailingNewline = jsonnetString.endsWith('\n');

  // Merge format options with detected values
  const indent = formatOptions.indent ?? (formatOptions.preserveIndentation !== false ? detectedIndent : 2);
  const trailingNewline = formatOptions.trailingNewline ?? hasTrailingNewline;

  // Step 3: Build locals and functions context for annotate callback
  const localsContext: Record<string, any> = {};
  existingLocals.forEach(local => {
    localsContext[local.name] = local.value;
  });

  const functionsContext: Record<string, (...args: any[]) => any> = {};
  existingFunctions.forEach(func => {
    functionsContext[func.name] = (...args: any[]) => {
      // Mock function that returns a function call reference
      return `$.${func.name}(${args.map(a => JSON.stringify(a)).join(', ')})`;
    };
  });

  // Step 4: Use focused-object-updater to perform the object transformation
  const { result: updatedObject } = updateObject({
    sourceObject: originalParsed,
    annotate: annotate ? (objectAnnotator) => {
      annotate({
        change: (options) => {
          // Calculate base path ONCE before any merge operations
          const basePath = findKeyByProxy(originalParsed as T, options.findKey);

          // Cache the merge result to avoid calling options.merge() twice
          let mergeResultCache: any = null;
          let mergeCalled = false;

          const cachedMerge = (originalValue: any) => {
            if (!mergeCalled) {
              mergeResultCache = options.merge(originalValue);
              mergeCalled = true;
            }
            return mergeResultCache;
          };

          objectAnnotator.change({
            findKey: options.findKey,
            merge: cachedMerge
          });
        },
        locals: localsContext,
        functions: functionsContext
      });
    } : undefined
  });

  // Step 5: Generate Jsonnet string with locals, functions, and data
  let result = generateJsonnet(
    updatedObject,
    existingLocals,
    existingFunctions,
    indent,
    parseResult.comments
  );

  // Step 6: Apply document header if provided
  if (documentHeader && documentHeader.content && (Array.isArray(documentHeader.content) ? documentHeader.content.length > 0 : documentHeader.content !== '')) {
    result = applyHeader(result, documentHeader);
  }

  // Add trailing newline if needed
  if (trailingNewline && !result.endsWith('\n')) {
    result += '\n';
  }

  return {
    result,
    resultParsed: updatedObject,
    originalParsed,
    locals: existingLocals,
    functions: existingFunctions,
    extractedHeader
  };
}

/**
 * Parse result containing data, locals, functions, and comments
 */
interface ParseResult {
  data: any;
  locals: LocalVariable[];
  functions: LocalFunction[];
  comments: CommentInfo[];
}

/**
 * Comment information for preservation
 */
interface CommentInfo {
  line: number;
  type: 'single' | 'multi' | 'inline';
  content: string;
  beforeKey?: string;
}

/**
 * Parse Jsonnet string into structured data
 * Extracts local variables, functions, comments, and the main data object
 */
function parseJsonnet(jsonnetString: string): ParseResult {
  const locals: LocalVariable[] = [];
  const functions: LocalFunction[] = [];
  const comments: CommentInfo[] = [];

  // Remove comments and track them
  let cleanedJsonnet = jsonnetString;
  const lines = jsonnetString.split('\n');

  // Extract local variables: local name = value;
  const localVarPattern = /local\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+?);/g;
  let match;

  while ((match = localVarPattern.exec(jsonnetString)) !== null) {
    const name = match[1];
    const valueStr = match[2].trim();

    // Try to parse the value
    let value: any;
    try {
      // Handle simple values: strings, numbers, booleans, objects, arrays
      if (valueStr.startsWith("'") || valueStr.startsWith('"')) {
        value = JSON.parse(valueStr.replace(/'/g, '"'));
      } else if (valueStr === 'true' || valueStr === 'false') {
        value = valueStr === 'true';
      } else if (!isNaN(Number(valueStr))) {
        value = Number(valueStr);
      } else if (valueStr.startsWith('{') || valueStr.startsWith('[')) {
        // Try to parse as JSON
        value = JSON.parse(valueStr);
      } else {
        value = valueStr;
      }
    } catch (e) {
      value = valueStr;
    }

    locals.push({ name, value });
  }

  // Extract local functions: local funcName(param1, param2) = body;
  const localFuncPattern = /local\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*=\s*([\s\S]+?);(?=\s*(?:local\s+|{|\n|$))/g;

  while ((match = localFuncPattern.exec(jsonnetString)) !== null) {
    const name = match[1];
    const paramsStr = match[2].trim();
    const body = match[3].trim();

    const params = paramsStr.split(',').map(p => p.trim()).filter(p => p);

    functions.push({ name, params, body });
  }

  // Remove local declarations to get the main data object
  let dataString = jsonnetString
    .replace(/local\s+[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*.+?;/g, '')
    .replace(/local\s+[a-zA-Z_][a-zA-Z0-9_]*\s*\([^)]*\)\s*=\s*[\s\S]+?;(?=\s*(?:local\s+|{|\n|$))/g, '')
    .trim();

  // Remove comments but track them
  dataString = stripJsonnetComments(dataString, comments);

  // Parse the main data object
  let data: any = {};

  try {
    // Convert Jsonnet object notation to JSON
    // Replace unquoted keys with quoted keys
    const jsonified = jsonnetToJson(dataString);
    data = JSON.parse(jsonified);
  } catch (e) {
    // If parsing fails, return empty object
    console.warn('Failed to parse Jsonnet data:', e);
  }

  return { data, locals, functions, comments };
}

/**
 * Strip comments from Jsonnet and track their positions
 */
function stripJsonnetComments(jsonnetString: string, comments: CommentInfo[]): string {
  let result = '';
  let i = 0;
  let lineNumber = 0;
  let inString = false;
  let stringChar = '';

  while (i < jsonnetString.length) {
    const char = jsonnetString[i];
    const nextChar = jsonnetString[i + 1];

    // Track line numbers
    if (char === '\n') {
      lineNumber++;
    }

    // Handle string boundaries
    if ((char === '"' || char === "'") && (i === 0 || jsonnetString[i - 1] !== '\\')) {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (char === stringChar) {
        inString = false;
        stringChar = '';
      }
      result += char;
      i++;
      continue;
    }

    // Skip comments only if not in a string
    if (!inString) {
      // Single-line comment (#)
      if (char === '#') {
        const commentStart = i;
        let commentContent = '';

        // Skip until end of line
        i++;
        while (i < jsonnetString.length && jsonnetString[i] !== '\n') {
          commentContent += jsonnetString[i];
          i++;
        }

        comments.push({
          line: lineNumber,
          type: 'single',
          content: '#' + commentContent
        });

        // Keep the newline
        if (i < jsonnetString.length) {
          result += '\n';
          i++;
          lineNumber++;
        }
        continue;
      }

      // Single-line comment (//)
      if (char === '/' && nextChar === '/') {
        const commentStart = i;
        let commentContent = '';

        // Skip until end of line
        i += 2;
        while (i < jsonnetString.length && jsonnetString[i] !== '\n') {
          commentContent += jsonnetString[i];
          i++;
        }

        comments.push({
          line: lineNumber,
          type: 'single',
          content: '//' + commentContent
        });

        // Keep the newline
        if (i < jsonnetString.length) {
          result += '\n';
          i++;
          lineNumber++;
        }
        continue;
      }

      // Multi-line comment (/* */)
      if (char === '/' && nextChar === '*') {
        let commentContent = '/*';
        const commentLine = lineNumber;

        // Skip until */
        i += 2;
        while (i < jsonnetString.length - 1) {
          if (jsonnetString[i] === '*' && jsonnetString[i + 1] === '/') {
            commentContent += '*/';
            i += 2;
            break;
          }

          commentContent += jsonnetString[i];

          // Track line breaks in comments
          if (jsonnetString[i] === '\n') {
            lineNumber++;
          }

          i++;
        }

        comments.push({
          line: commentLine,
          type: 'multi',
          content: commentContent
        });

        continue;
      }
    }

    result += char;
    i++;
  }

  return result;
}

/**
 * Convert Jsonnet object notation to JSON
 * Handles unquoted keys and other Jsonnet-specific syntax
 */
function jsonnetToJson(jsonnetString: string): string {
  let result = jsonnetString;

  // Replace unquoted keys with quoted keys
  // Match: word followed by colon (not inside quotes)
  result = result.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');

  // Handle single quotes -> double quotes (simple approach)
  // This is a simplified version; a full implementation would need proper string parsing
  result = result.replace(/'/g, '"');

  // Remove trailing commas (Jsonnet allows them, JSON doesn't)
  result = result.replace(/,(\s*[}\]])/g, '$1');

  return result;
}

/**
 * Generate Jsonnet string from structured data
 */
function generateJsonnet(
  data: any,
  locals: LocalVariable[],
  functions: LocalFunction[],
  indent: number | string,
  comments: CommentInfo[]
): string {
  const parts: string[] = [];

  // Add local variables
  locals.forEach(local => {
    let valueStr: string;

    if (typeof local.value === 'string') {
      valueStr = `'${local.value}'`;
    } else if (typeof local.value === 'object') {
      valueStr = JSON.stringify(local.value);
    } else {
      valueStr = String(local.value);
    }

    parts.push(`local ${local.name} = ${valueStr};`);
  });

  // Add local functions
  functions.forEach(func => {
    const paramsStr = func.params.join(', ');
    const formattedBody = func.body.trim();

    parts.push(`local ${func.name}(${paramsStr}) = ${formattedBody};`);
  });

  // Add empty line after locals/functions if any exist
  if (parts.length > 0) {
    parts.push('');
  }

  // Convert data object to Jsonnet notation
  const dataStr = objectToJsonnet(data, indent, 0);
  parts.push(dataStr);

  return parts.join('\n');
}

/**
 * Convert JavaScript object to Jsonnet notation
 */
function objectToJsonnet(obj: any, indent: number | string, depth: number): string {
  const indentStr = typeof indent === 'number' ? ' '.repeat(indent) : indent;
  const currentIndent = indentStr.repeat(depth);
  const nextIndent = indentStr.repeat(depth + 1);

  if (obj === null) {
    return 'null';
  }

  if (obj === undefined) {
    return 'null';
  }

  if (typeof obj === 'string') {
    // Check if this is a local variable or function reference
    if (obj.startsWith('$.')) {
      return obj;
    }
    return `'${obj.replace(/'/g, "\\'")}'`;
  }

  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return String(obj);
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) {
      return '[]';
    }

    const items = obj.map(item => {
      const itemStr = objectToJsonnet(item, indent, depth + 1);
      return `${nextIndent}${itemStr}`;
    });

    return '[\n' + items.join(',\n') + '\n' + currentIndent + ']';
  }

  if (typeof obj === 'object') {
    const keys = Object.keys(obj);

    if (keys.length === 0) {
      return '{}';
    }

    const entries = keys.map(key => {
      const value = obj[key];
      const valueStr = objectToJsonnet(value, indent, depth + 1);
      return `${nextIndent}${key}: ${valueStr}`;
    });

    return '{\n' + entries.join(',\n') + '\n' + currentIndent + '}';
  }

  return String(obj);
}

/**
 * Helper function to detect indentation from Jsonnet string
 * Returns the detected indentation (number of spaces or '\t'), defaults to 2
 */
function detectIndentation(jsonnetString: string): number | string {
  // Look for first occurrence of indentation after opening brace/bracket
  const lines = jsonnetString.split('\n');

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];

    // Skip empty lines and comment lines
    if (line.trim() === '' || line.trim().startsWith('#') || line.trim().startsWith('//') || line.trim().startsWith('/*')) continue;

    // Skip local declarations for indentation detection
    if (line.trim().startsWith('local ')) continue;

    // Check for tab indentation
    if (line.startsWith('\t')) {
      return '\t';
    }

    // Check for space indentation
    const spaceMatch = line.match(/^( +)/);
    if (spaceMatch) {
      return spaceMatch[1].length;
    }
  }

  // Default to 2 spaces
  return 2;
}

/**
 * Extract header from Jsonnet string
 * Returns the header info and the Jsonnet string without the header
 */
function extractHeader(jsonnet: string, headerType?: 'simple' | 'multi-line' | 'raw'): { header: ExtractedHeader | undefined; jsonnetWithoutHeader: string } {
  const lines = jsonnet.split('\n');
  const headerLines: string[] = [];
  let i = 0;

  // Skip leading empty lines
  while (i < lines.length && lines[i].trim() === '') {
    i++;
  }

  // Extract all leading comment lines
  while (i < lines.length && (lines[i].trim().startsWith('#') || lines[i].trim().startsWith('//'))) {
    headerLines.push(lines[i]);
    i++;
  }

  if (headerLines.length === 0) {
    return { header: undefined, jsonnetWithoutHeader: jsonnet };
  }

  const rawHeader = headerLines.join('\n');
  const remainingJsonnet = lines.slice(i).join('\n');

  if (!headerType) {
    return { header: undefined, jsonnetWithoutHeader: jsonnet };
  }

  // Parse header based on type
  let content: string[] = [];

  if (headerType === 'simple') {
    // Strip '# ' or '// ' prefix from each line
    content = headerLines.map(line => {
      const trimmed = line.trim();
      if (trimmed.startsWith('# ')) {
        return trimmed.substring(2);
      } else if (trimmed === '#') {
        return '';
      } else if (trimmed.startsWith('#')) {
        return trimmed.substring(1);
      } else if (trimmed.startsWith('// ')) {
        return trimmed.substring(3);
      } else if (trimmed === '//') {
        return '';
      } else if (trimmed.startsWith('//')) {
        return trimmed.substring(2);
      }
      return trimmed;
    });
  } else if (headerType === 'multi-line') {
    // Detect border lines (lines with only # characters)
    const borderPattern = /^#{3,}$/;
    content = headerLines
      .filter(line => !borderPattern.test(line.trim()))
      .map(line => {
        const trimmed = line.trim();
        // Remove leading '#' or '//' and spaces
        return trimmed.replace(/^#+\s*/, '').replace(/^\/\/+\s*/, '').replace(/\s*#+$/, '').trim();
      })
      .filter(line => line.length > 0);
  } else if (headerType === 'raw') {
    content = headerLines;
  }

  return {
    header: {
      type: headerType,
      content,
      raw: rawHeader
    },
    jsonnetWithoutHeader: remainingJsonnet
  };
}

/**
 * Format and apply header to Jsonnet string
 */
function applyHeader(jsonnet: string, header: DocumentHeader): string {
  const contentArray = Array.isArray(header.content) ? header.content : [header.content];

  if (contentArray.length === 0) {
    // Empty header means no header
    return jsonnet;
  }

  let headerText = '';

  if (header.type === 'simple') {
    headerText = contentArray.map(line => `# ${line}`).join('\n');
  } else if (header.type === 'multi-line') {
    const border = header.border || '#';

    // Calculate width
    let width: number;
    if (header.width) {
      width = header.width;
    } else {
      // Auto-calculate: find longest content line and add padding
      const maxContentLength = Math.max(...contentArray.map(line => line.length));
      // Format: "# content #" with at least one space padding
      width = Math.max(40, maxContentLength + border.length * 2 + 4);
    }

    const topBorder = border.repeat(Math.floor(width / border.length));
    const bottomBorder = topBorder;

    const contentLines = contentArray.map(line => {
      return `${border} ${line}`;
    });

    headerText = [topBorder, ...contentLines, bottomBorder].join('\n');
  } else if (header.type === 'raw') {
    // Raw type: content should be a single string or joined
    headerText = Array.isArray(header.content) ? header.content.join('\n') : header.content;
  }

  return headerText + '\n' + jsonnet;
}
