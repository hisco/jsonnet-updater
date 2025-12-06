#!/bin/bash
# Add @ts-nocheck to generated parser files to bypass TypeScript errors from grammar issues
echo "// @ts-nocheck" | cat - src-antlr4/generated/grammar-antlr4/JsonnetParser.ts > temp && mv temp src-antlr4/generated/grammar-antlr4/JsonnetParser.ts
