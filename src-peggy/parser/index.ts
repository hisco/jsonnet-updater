import { Document, ASTNode, ObjectNode, ObjectField } from '../ast/types';

// The parse function will be available after running npm run generate-parser:peggy
// This is a placeholder interface for TypeScript
interface PeggyParser {
  parse(source: string): Document;
}

export function parseJsonnet(source: string): Document {
  try {
    // Dynamic require to handle generated parser
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const parser = require('../generated/parser') as PeggyParser;
    const ast = parser.parse(source);
    return ast;
  } catch (error: any) {
    // Enhance error message
    if (error.location) {
      const { start } = error.location;
      throw new Error(
        `Syntax error at line ${start.line}, column ${start.column}: ${error.message}`
      );
    }
    throw new Error(`Failed to parse Jsonnet: ${error.message}`);
  }
}

export function parseExpression(expression: string): ASTNode {
  // Wrap in object to parse as expression
  const wrapped = `{ __expr: ${expression} }`;
  const ast = parseJsonnet(wrapped);

  if (ast.body.type !== 'Object') {
    throw new Error('Expected object');
  }

  const field = (ast.body as ObjectNode).fields[0];
  if (field.type === 'AssertMember') {
    throw new Error('Expected object field, not assert member');
  }
  return (field as ObjectField).value;
}
