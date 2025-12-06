{{
  // Helper functions
  function buildBinaryExpr(head, tail) {
    return tail.reduce((left, element) => {
      const [_, op, __, right] = element;
      return {
        type: 'BinaryExpression',
        operator: op,
        left: left,
        right: right
      };
    }, head);
  }

  function extractLocals(members) {
    const locals = [];
    const fields = [];

    for (const member of members) {
      if (member.type === 'LocalVariable' || member.type === 'LocalFunction') {
        locals.push(member);
      } else {
        fields.push(member);
      }
    }

    return { locals, fields };
  }

  let pendingComments = [];

  function collectComments() {
    const result = pendingComments;
    pendingComments = [];
    return result;
  }

  function addComment(comment) {
    if (comment) {
      pendingComments.push(comment);
    }
  }
}}

// ============================================================================
// Entry Point
// ============================================================================

Start
  = _ header:DocumentHeader? _ locals:TopLevelLocals? expr:Expr _ {
      // If we have top-level locals, we need to wrap them with the expression
      let body = expr;

      // If expr is an Object and we have top-level locals, merge them
      if (locals && locals.length > 0) {
        if (expr.type === 'Object') {
          // Merge top-level locals with object's locals
          const existingLocals = expr.locals || [];
          body = {
            ...expr,
            locals: [...locals, ...existingLocals]
          };
        } else {
          // If expr is not an object, this is invalid Jsonnet
          // But we'll wrap it for now - the user can handle validation
          body = expr;
        }
      }

      return {
        type: 'Document',
        header: header,
        body: body,
        topLevelLocals: locals || undefined,
        loc: location()
      };
    }

TopLevelLocals
  = first:TopLevelLocal rest:(_ TopLevelLocal)* _ {
      return [first, ...rest.map(r => r[1])];
    }

TopLevelLocal
  = "local" __ name:Identifier params:(_ FunctionParams)? _ "=" _ value:Expr _ ";" _ {
      if (params) {
        return {
          type: 'LocalFunction',
          name: name,
          params: params[1],
          body: value,
          loc: location()
        };
      } else {
        return {
          type: 'LocalVariable',
          name: name,
          value: value,
          loc: location()
        };
      }
    }

// ============================================================================
// Document Header
// ============================================================================

DocumentHeader
  = BorderedHeader
  / SimpleHeader

BorderedHeader
  = border1:$("/" "="+ "\n") lines:HeaderLine+ border2:$("/" "="+ "\n") {
      return {
        type: 'bordered',
        lines: lines.map(l => l.trim()),
        raw: border1 + lines.join('\n') + '\n' + border2
      };
    }

HeaderLine
  = "//" [^\n]* "\n" { return text().replace(/^\/\/\s*/, '').replace(/\n$/, ''); }

SimpleHeader
  = lines:$("#" [^\n]* "\n")+ {
      return {
        type: 'simple',
        lines: lines.map(l => l.replace(/^#\s*/, '').replace(/\n$/, ''))
      };
    }

// ============================================================================
// Expressions (with precedence)
// ============================================================================

Expr
  = ConditionalExpr

ConditionalExpr
  = "if" __ test:Expr __ "then" __ consequent:Expr alternate:(__ "else" __ Expr)? {
      return {
        type: 'ConditionalExpression',
        test: test,
        consequent: consequent,
        alternate: alternate ? alternate[3] : null,
        loc: location()
      };
    }
  / AssertExpr

AssertExpr
  = "assert" __ cond:LogicalOrExpr msg:(_ ":" _ LogicalOrExpr)? _ ";" _ body:Expr {
      return {
        type: 'AssertExpression',
        condition: cond,
        message: msg ? msg[3] : null,
        body: body,
        loc: location()
      };
    }
  / ErrorExpr

ErrorExpr
  = "error" __ message:Expr {
      return {
        type: 'ErrorExpression',
        message: message,
        loc: location()
      };
    }
  / LogicalOrExpr

LogicalOrExpr
  = head:LogicalAndExpr tail:(_ "||" _ LogicalAndExpr)* {
      return buildBinaryExpr(head, tail);
    }

LogicalAndExpr
  = head:BitwiseOrExpr tail:(_ "&&" _ BitwiseOrExpr)* {
      return buildBinaryExpr(head, tail);
    }

BitwiseOrExpr
  = head:BitwiseXorExpr tail:(_ "|" !"|" _ BitwiseXorExpr)* {
      return buildBinaryExpr(head, tail);
    }

BitwiseXorExpr
  = head:BitwiseAndExpr tail:(_ "^" _ BitwiseAndExpr)* {
      return buildBinaryExpr(head, tail);
    }

BitwiseAndExpr
  = head:EqualityExpr tail:(_ "&" !"&" _ EqualityExpr)* {
      return buildBinaryExpr(head, tail);
    }

EqualityExpr
  = head:RelationalExpr tail:(_ ("==" / "!=") _ RelationalExpr)* {
      return buildBinaryExpr(head, tail);
    }

RelationalExpr
  = head:ShiftExpr tail:(_ ("<=" / ">=" / "<" / ">") _ ShiftExpr)* {
      return buildBinaryExpr(head, tail);
    }

ShiftExpr
  = head:AdditiveExpr tail:(_ ("<<" / ">>") _ AdditiveExpr)* {
      return buildBinaryExpr(head, tail);
    }

AdditiveExpr
  = head:MultiplicativeExpr tail:(_ ("+" / "-") _ MultiplicativeExpr)* {
      return buildBinaryExpr(head, tail);
    }

MultiplicativeExpr
  = head:UnaryExpr tail:(_ ("*" / "/" / "%") _ UnaryExpr)* {
      return buildBinaryExpr(head, tail);
    }

UnaryExpr
  = op:("-" / "+" / "!" / "~") _ arg:UnaryExpr {
      return {
        type: 'UnaryExpression',
        operator: op,
        argument: arg,
        loc: location()
      };
    }
  / PostfixExpr

PostfixExpr
  = base:PrimaryExpr suffixes:(_ (CallSuffix / IndexSuffix / MemberSuffix))* {
      return suffixes.reduce((obj, element) => {
        const [_, suffix] = element;
        if (suffix.type === 'call') {
          return {
            type: 'CallExpression',
            callee: obj,
            arguments: suffix.args,
            tailstrict: suffix.tailstrict,
            loc: location()
          };
        } else if (suffix.type === 'index') {
          return {
            type: 'MemberExpression',
            object: obj,
            property: suffix.property,
            computed: true,
            loc: location()
          };
        } else if (suffix.type === 'member') {
          return {
            type: 'MemberExpression',
            object: obj,
            property: { type: 'Identifier', name: suffix.name },
            computed: false,
            loc: location()
          };
        }
        return obj;
      }, base);
    }

CallSuffix
  = "(" _ args:Arguments? _ ")" ts:(__ "tailstrict")? {
      return {
        type: 'call',
        args: args || [],
        tailstrict: ts !== null
      };
    }

Arguments
  = first:Expr rest:(_ "," _ Expr)* {
      return [first, ...rest.map(r => r[3])];
    }

IndexSuffix
  = "[" _ prop:Expr _ "]" {
      return { type: 'index', property: prop };
    }

MemberSuffix
  = "." name:Identifier {
      return { type: 'member', name: name };
    }

PrimaryExpr
  = Literal
  / Import
  / SelfExpr
  / SuperExpr
  / Function
  / Object
  / ArrayComprehension
  / Array
  / ObjectComprehension
  / IdentifierExpr
  / "(" _ expr:Expr _ ")" { return expr; }

IdentifierExpr
  = id:Identifier {
      return { type: 'Identifier', name: id, loc: location() };
    }

// ============================================================================
// Function Definition
// ============================================================================

Function
  = "function" _ params:FunctionParams _ body:Expr {
      return {
        type: 'FunctionExpression',
        params: params,
        body: body,
        loc: location()
      };
    }

// ============================================================================
// Object
// ============================================================================

Object
  = "{" _ locals:LocalBindings? fields:ObjectFields? _ "}" {
      return {
        type: 'Object',
        locals: locals && locals.length > 0 ? locals : undefined,
        fields: fields || [],
        loc: location()
      };
    }

LocalBindings
  = first:LocalBinding rest:(_ LocalBinding)* _ {
      return [first, ...rest.map(r => r[1])];
    }

LocalBinding
  = "local" __ name:Identifier params:(_ FunctionParams)? _ "=" _ value:Expr _ (";" / ",") _ {
      if (params) {
        return {
          type: 'LocalFunction',
          name: name,
          params: params[1],
          body: value,
          loc: location()
        };
      } else {
        return {
          type: 'LocalVariable',
          name: name,
          value: value,
          loc: location()
        };
      }
    }

ObjectFields
  = first:ObjectField rest:(_ ("," / ";") _ ObjectField)* _ ("," / ";")? {
      return [first, ...rest.map(r => r[3])];
    }

FunctionParams
  = "(" _ params:IdentifierList? _ ")" {
      return (params || []).map(p => ({ type: 'Identifier', name: p }));
    }

IdentifierList
  = first:Identifier rest:(_ "," _ Identifier)* {
      return [first, ...rest.map(r => r[3])];
    }

ObjectField
  = assert:AssertMember { return assert; }
  / key:FieldKey _ plusVis:PlusVisibility _ value:Expr {
      return {
        type: 'ObjectField',
        key: key,
        value: value,
        visibility: plusVis.visibility,
        plus: plusVis.plus,
        loc: location()
      };
    }

AssertMember
  = "assert" __ condition:Expr msg:(_ ":" _ Expr)? {
      return {
        type: 'AssertMember',
        condition: condition,
        message: msg ? msg[3] : null,
        loc: location()
      };
    }

PlusVisibility
  = "+::::" { return { plus: true, visibility: 'forced' }; }
  / "+:::" { return { plus: true, visibility: 'visible' }; }
  / "+::" { return { plus: true, visibility: 'hidden' }; }
  / "+:" { return { plus: true, visibility: 'default' }; }
  / "::::" { return { plus: false, visibility: 'forced' }; }
  / ":::" { return { plus: false, visibility: 'visible' }; }
  / "::" { return { plus: false, visibility: 'hidden' }; }
  / ":" { return { plus: false, visibility: 'default' }; }

FieldKey
  = "[" _ expr:Expr _ "]" { return expr; }  // Computed key
  / id:Identifier { return { type: 'Identifier', name: id }; }
  / StringLiteral

// ============================================================================
// Array & Array Comprehensions
// ============================================================================

ArrayComprehension
  = "[" _ body:LogicalOrExpr __ "for" __ variable:Identifier __ "in" __ array:LogicalOrExpr rest:(_ CompSpec)* _ "]" {
      const specs = [
        {
          type: 'ForSpec',
          variable: variable,
          array: array
        },
        ...rest.map(r => r[1])
      ];
      return {
        type: 'ArrayComprehension',
        body: body,
        specs: specs,
        loc: location()
      };
    }

Array
  = "[" _ elements:ArrayElements? _ "]" {
      return {
        type: 'Array',
        elements: elements || [],
        loc: location()
      };
    }

ArrayElements
  = first:Expr rest:(_ "," _ Expr)* _ ","? {
      return [first, ...rest.map(r => r[3])];
    }

// ============================================================================
// Object Comprehensions
// ============================================================================

ObjectComprehension
  = "{" _ "[" _ keyExpr:LogicalOrExpr _ "]" _ ":" _ valueExpr:LogicalOrExpr __ "for" __ variable:Identifier __ "in" __ array:LogicalOrExpr rest:(_ CompSpec)* _ "}" {
      const specs = [
        {
          type: 'ForSpec',
          variable: variable,
          array: array
        },
        ...rest.map(r => r[1])
      ];
      return {
        type: 'ObjectComprehension',
        key: keyExpr,
        value: valueExpr,
        specs: specs,
        loc: location()
      };
    }

CompSpec
  = ForSpec
  / IfSpec

ForSpec
  = "for" __ variable:Identifier __ "in" __ array:LogicalOrExpr {
      return {
        type: 'ForSpec',
        variable: variable,
        array: array
      };
    }

IfSpec
  = "if" __ condition:LogicalOrExpr {
      return {
        type: 'IfSpec',
        condition: condition
      };
    }

// ============================================================================
// Import
// ============================================================================

Import
  = "import" __ path:StringLiteral {
      return {
        type: 'ImportExpression',
        path: path.value,
        loc: location()
      };
    }
  / "importstr" __ path:StringLiteral {
      return {
        type: 'ImportStrExpression',
        path: path.value,
        loc: location()
      };
    }

// ============================================================================
// Self & Super
// ============================================================================

SelfExpr
  = "self" !IdentifierPart {
      return { type: 'SelfExpression', loc: location() };
    }

SuperExpr
  = "super" !IdentifierPart {
      return { type: 'SuperExpression', loc: location() };
    }

// ============================================================================
// Literals
// ============================================================================

Literal
  = StringLiteral
  / NumberLiteral
  / BooleanLiteral
  / NullLiteral

StringLiteral
  = '"' chars:DoubleStringChar* '"' {
      return {
        type: 'Literal',
        valueType: 'string',
        value: chars.join(''),
        raw: text(),
        loc: location()
      };
    }
  / "'" chars:SingleStringChar* "'" {
      return {
        type: 'Literal',
        valueType: 'string',
        value: chars.join(''),
        raw: text(),
        loc: location()
      };
    }
  / BlockString
  / VerbatimString

DoubleStringChar
  = [^"\\]
  / "\\" escape:EscapeSequence { return escape; }

SingleStringChar
  = [^'\\]
  / "\\" escape:EscapeSequence { return escape; }

EscapeSequence
  = "n" { return '\n'; }
  / "t" { return '\t'; }
  / "r" { return '\r'; }
  / '"' { return '"'; }
  / "'" { return "'"; }
  / "\\" { return '\\'; }
  / "/" { return '/'; }
  / "b" { return '\b'; }
  / "f" { return '\f'; }
  / "u" digits:$(HexDigit HexDigit HexDigit HexDigit) {
      return String.fromCharCode(parseInt(digits, 16));
    }
  / char:. { return char; }

HexDigit
  = [0-9a-fA-F]

BlockString
  = "|||" "\n" content:$((!"|||" .)*) "|||" {
      return {
        type: 'Literal',
        valueType: 'string',
        value: content,
        raw: text(),
        loc: location()
      };
    }

VerbatimString
  = "@'" chars:VerbatimChar* "'" {
      return {
        type: 'Literal',
        valueType: 'string',
        value: chars.join(''),
        raw: text(),
        loc: location()
      };
    }
  / '@"' chars:VerbatimDoubleChar* '"' {
      return {
        type: 'Literal',
        valueType: 'string',
        value: chars.join(''),
        raw: text(),
        loc: location()
      };
    }

VerbatimChar
  = "''" { return "'"; }
  / [^']

VerbatimDoubleChar
  = '""' { return '"'; }
  / [^"]

NumberLiteral
  = num:$(Integer Fraction? Exponent?) !IdentifierPart {
      return {
        type: 'Literal',
        valueType: 'number',
        value: parseFloat(num),
        raw: num,
        loc: location()
      };
    }

Integer
  = "0"
  / [1-9][0-9]*

Fraction
  = "." [0-9]+

Exponent
  = [eE] [+-]? [0-9]+

BooleanLiteral
  = ("true" / "false") !IdentifierPart {
      return {
        type: 'Literal',
        valueType: 'boolean',
        value: text() === 'true',
        raw: text(),
        loc: location()
      };
    }

NullLiteral
  = "null" !IdentifierPart {
      return {
        type: 'Literal',
        valueType: 'null',
        value: null,
        raw: 'null',
        loc: location()
      };
    }

// ============================================================================
// Identifiers & Keywords
// ============================================================================

Identifier
  = !ReservedWord name:$([a-zA-Z_][a-zA-Z0-9_]*) { return name; }

IdentifierPart
  = [a-zA-Z0-9_]

ReservedWord
  = ("assert" / "else" / "error" / "false" / "for" / "function" / "if" / "import"
    / "importstr" / "in" / "local" / "null" / "self" / "super" / "tailstrict" / "then" / "true") !IdentifierPart

// ============================================================================
// Whitespace & Comments
// ============================================================================

_
  = (Whitespace / CommentCapture)*

__
  = (Whitespace / CommentCapture)+

Whitespace
  = [ \t\r\n]

CommentCapture
  = comment:(LineComment / BlockComment / HashComment) {
      addComment(comment);
      return null;
    }

LineComment
  = "//" text:[^\r\n]* {
      return {
        type: 'line',
        value: text.join(''),
        loc: location()
      };
    }

BlockComment
  = "/*" text:$(!"*/" .)* "*/" {
      return {
        type: 'block',
        value: text,
        loc: location()
      };
    }

HashComment
  = "#" text:[^\r\n]* {
      return {
        type: 'hash',
        value: text.join(''),
        loc: location()
      };
    }
