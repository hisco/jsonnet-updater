import {
  ASTNode,
  Document,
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
  ArrayComprehension,
  ObjectComprehension,
  ForSpec,
  IfSpec,
  FunctionExpression,
  Comment
} from '../ast/types';

export interface FormatOptions {
  indent?: string;
  trailingNewline?: boolean;
  preferSingleQuotes?: boolean;
  trailingCommas?: boolean;
}

export class CodeGenerator {
  private options: Required<FormatOptions>;
  private indentLevel: number = 0;

  constructor(options: FormatOptions = {}) {
    this.options = {
      indent: options.indent || '  ',
      trailingNewline: options.trailingNewline ?? true,
      preferSingleQuotes: options.preferSingleQuotes ?? false,
      trailingCommas: options.trailingCommas ?? false
    };
  }

  generate(ast: Document): string {
    let output = '';

    // Generate document header
    if (ast.header) {
      output += this.generateHeader(ast.header) + '\n\n';
    }

    // Generate body
    output += this.generateNode(ast.body);

    // Add final newline
    if (this.options.trailingNewline && !output.endsWith('\n')) {
      output += '\n';
    }

    return output;
  }

  private generateHeader(header: any): string {
    if (header.type === 'bordered') {
      const border = '/' + '='.repeat(50);
      return border + '\n' + header.lines.map((l: string) => '// ' + l).join('\n') + '\n' + border;
    } else if (header.type === 'simple') {
      return header.lines.map((l: string) => '# ' + l).join('\n');
    }
    return header.raw || '';
  }

  private generateNode(node: ASTNode): string {
    // Emit 'before' comments
    let output = this.emitBeforeComments(node);

    // Generate node content
    let nodeCode = '';

    switch (node.type) {
      case 'Object':
        nodeCode = this.generateObject(node as ObjectNode);
        break;

      case 'Array':
        nodeCode = this.generateArray(node as ArrayNode);
        break;

      case 'Literal':
        nodeCode = this.generateLiteral(node as Literal);
        break;

      case 'Identifier':
        nodeCode = (node as Identifier).name;
        break;

      case 'BinaryExpression':
        nodeCode = this.generateBinaryExpression(node as BinaryExpression);
        break;

      case 'UnaryExpression':
        nodeCode = this.generateUnaryExpression(node as UnaryExpression);
        break;

      case 'ConditionalExpression':
        nodeCode = this.generateConditionalExpression(node as ConditionalExpression);
        break;

      case 'CallExpression':
        nodeCode = this.generateCallExpression(node as CallExpression);
        break;

      case 'MemberExpression':
        nodeCode = this.generateMemberExpression(node as MemberExpression);
        break;

      case 'ArrayComprehension':
        nodeCode = this.generateArrayComprehension(node as ArrayComprehension);
        break;

      case 'ObjectComprehension':
        nodeCode = this.generateObjectComprehension(node as ObjectComprehension);
        break;

      case 'SelfExpression':
        nodeCode = 'self';
        break;

      case 'SuperExpression':
        nodeCode = 'super';
        break;

      case 'ImportExpression':
        nodeCode = `import "${(node as any).path}"`;
        break;

      case 'ImportStrExpression':
        nodeCode = `importstr "${(node as any).path}"`;
        break;

      case 'AssertExpression':
        nodeCode = this.generateAssertExpression(node as any);
        break;

      case 'ErrorExpression':
        nodeCode = `error ${this.generateNode((node as any).message)}`;
        break;

      case 'FunctionExpression':
        nodeCode = this.generateFunctionExpression(node as FunctionExpression);
        break;

      default:
        throw new Error(`Unknown node type: ${node.type}`);
    }

    output += nodeCode;

    // Emit trailing comment
    output += this.emitTrailingComment(node);

    return output;
  }

  private generateObject(node: ObjectNode): string {
    let output = '{';

    if (!node.locals && (!node.fields || node.fields.length === 0)) {
      return '{}';
    }

    output += '\n';
    this.indentLevel++;

    // Generate local bindings
    if (node.locals) {
      for (const local of node.locals) {
        output += this.indent();
        if (local.type === 'LocalVariable') {
          const localVar = local as LocalVariable;
          output += `local ${localVar.name} = ${this.generateNode(localVar.value)};`;
        } else if (local.type === 'LocalFunction') {
          const localFunc = local as LocalFunction;
          const params = localFunc.params.map(p => p.name).join(', ');
          output += `local ${localFunc.name}(${params}) = ${this.generateNode(localFunc.body)};`;
        }
        output += '\n';
      }
      if (node.fields && node.fields.length > 0) {
        output += '\n';
      }
    }

    // Generate fields
    if (node.fields) {
      for (let i = 0; i < node.fields.length; i++) {
        const field = node.fields[i];
        output += this.indent();
        if (field.type === 'AssertMember') {
          output += this.generateAssertMember(field as AssertMember);
        } else {
          output += this.generateObjectField(field as ObjectField);
        }
        if (i < node.fields.length - 1 || this.options.trailingCommas) {
          output += ',';
        }
        output += '\n';
      }
    }

    this.indentLevel--;
    output += this.indent() + '}';

    return output;
  }

  private generateAssertMember(assert: AssertMember): string {
    let output = 'assert ' + this.generateNode(assert.condition);
    if (assert.message) {
      output += ' : ' + this.generateNode(assert.message);
    }
    return output;
  }

  private generateObjectField(field: ObjectField): string {
    let output = '';

    // Generate key
    if (field.key.type === 'Identifier') {
      output += (field.key as Identifier).name;
    } else if (field.key.type === 'Literal') {
      output += this.generateLiteral(field.key as Literal);
    } else {
      output += `[${this.generateNode(field.key)}]`;
    }

    // Add plus if merge operator
    if (field.plus) {
      output += '+';
    }

    // Add visibility
    if (field.visibility === 'hidden') {
      output += '::';
    } else if (field.visibility === 'visible') {
      output += ':::';
    } else if (field.visibility === 'forced') {
      output += '::::';
    } else {
      output += ':';
    }

    // Generate value
    output += ' ' + this.generateNode(field.value);

    return output;
  }

  private generateArray(node: ArrayNode): string {
    if (node.elements.length === 0) {
      return '[]';
    }

    // Check formatting hint: explicit multiline control
    const shouldBeInline = node.forceMultiline === false;
    const shouldBeMultiline = node.forceMultiline === true;

    // Determine format: respect explicit hint, otherwise use heuristic
    const useInlineFormat = shouldBeInline ||
      (!shouldBeMultiline && (node.elements.length === 1 || this.isSimpleArray(node)));

    if (useInlineFormat) {
      const elements = node.elements.map(e => this.generateNode(e)).join(', ');
      return `[${elements}]`;
    }

    // Multi-line format
    let output = '[\n';
    this.indentLevel++;

    for (let i = 0; i < node.elements.length; i++) {
      output += this.indent();
      output += this.generateNode(node.elements[i]);
      if (i < node.elements.length - 1 || this.options.trailingCommas) {
        output += ',';
      }
      output += '\n';
    }

    this.indentLevel--;
    output += this.indent() + ']';

    return output;
  }

  private isSimpleArray(node: ArrayNode): boolean {
    return node.elements.every(e =>
      e.type === 'Literal' ||
      e.type === 'Identifier' ||
      (e.type === 'UnaryExpression' && (e as UnaryExpression).argument.type === 'Literal')
    );
  }

  private generateLiteral(node: Literal): string {
    if (node.valueType === 'string') {
      const value = node.value as string;
      const quote = this.options.preferSingleQuotes ? "'" : '"';

      // Check if it's a block string
      if (node.raw && node.raw.startsWith('|||')) {
        return node.raw;
      }

      // Escape the string
      const escaped = value
        .replace(/\\/g, '\\\\')
        .replace(/\n/g, '\\n')
        .replace(/\t/g, '\\t')
        .replace(/\r/g, '\\r')
        .replace(new RegExp(quote, 'g'), '\\' + quote);

      return quote + escaped + quote;
    } else if (node.valueType === 'number') {
      return String(node.value);
    } else if (node.valueType === 'boolean') {
      return node.value ? 'true' : 'false';
    } else if (node.valueType === 'null') {
      return 'null';
    }
    return String(node.value);
  }

  private generateBinaryExpression(node: BinaryExpression): string {
    const left = this.generateNode(node.left);
    const right = this.generateNode(node.right);

    // Add parentheses for clarity in complex expressions
    const needsParens = this.needsParentheses(node.left) || this.needsParentheses(node.right);

    return `${left} ${node.operator} ${right}`;
  }

  private needsParentheses(node: ASTNode): boolean {
    return node.type === 'BinaryExpression' || node.type === 'ConditionalExpression';
  }

  private generateUnaryExpression(node: UnaryExpression): string {
    return `${node.operator}${this.generateNode(node.argument)}`;
  }

  private generateConditionalExpression(node: ConditionalExpression): string {
    let output = `if ${this.generateNode(node.test)} then ${this.generateNode(node.consequent)}`;
    if (node.alternate) {
      output += ` else ${this.generateNode(node.alternate)}`;
    }
    return output;
  }

  private generateCallExpression(node: CallExpression): string {
    const callee = this.generateNode(node.callee);
    const args = node.arguments.map(arg => this.generateNode(arg)).join(', ');
    let output = `${callee}(${args})`;

    if (node.tailstrict) {
      output += ' tailstrict';
    }

    return output;
  }

  private generateMemberExpression(node: MemberExpression): string {
    const object = this.generateNode(node.object);

    if (node.computed) {
      const property = this.generateNode(node.property);
      return `${object}[${property}]`;
    } else {
      const property = (node.property as Identifier).name;
      return `${object}.${property}`;
    }
  }

  private generateArrayComprehension(node: ArrayComprehension): string {
    const body = this.generateNode(node.body);
    const specs = node.specs.map(spec => this.generateCompSpec(spec)).join(' ');
    return `[${body} ${specs}]`;
  }

  private generateObjectComprehension(node: ObjectComprehension): string {
    const key = this.generateNode(node.key);
    const value = this.generateNode(node.value);
    const specs = node.specs.map(spec => this.generateCompSpec(spec)).join(' ');
    return `{ [${key}]: ${value} ${specs} }`;
  }

  private generateCompSpec(spec: ForSpec | IfSpec): string {
    if (spec.type === 'ForSpec') {
      const forSpec = spec as ForSpec;
      return `for ${forSpec.variable} in ${this.generateNode(forSpec.array)}`;
    } else {
      const ifSpec = spec as IfSpec;
      return `if ${this.generateNode(ifSpec.condition)}`;
    }
  }

  private generateAssertExpression(node: any): string {
    let output = `assert ${this.generateNode(node.condition)}`;
    if (node.message) {
      output += ` : ${this.generateNode(node.message)}`;
    }
    output += `; ${this.generateNode(node.body)}`;
    return output;
  }

  private generateFunctionExpression(node: FunctionExpression): string {
    const params = node.params.map(p => p.name).join(', ');
    return `function(${params}) ${this.generateNode(node.body)}`;
  }

  private emitBeforeComments(node: ASTNode): string {
    if (!node.comments?.before) return '';

    return node.comments.before
      .map(c => this.indent() + this.formatComment(c))
      .join('\n') + '\n';
  }

  private emitTrailingComment(node: ASTNode): string {
    if (!node.comments?.trailing) return '';

    return '  ' + this.formatComment(node.comments.trailing);
  }

  private formatComment(comment: Comment): string {
    switch (comment.type) {
      case 'line':
        return `// ${comment.value}`;
      case 'hash':
        return `# ${comment.value}`;
      case 'block':
        return `/* ${comment.value} */`;
    }
  }

  private indent(): string {
    return this.options.indent.repeat(this.indentLevel);
  }
}
