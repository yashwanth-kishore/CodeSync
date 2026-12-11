import prettier from 'prettier/standalone';
import babelPlugin from 'prettier/plugins/babel';
import estreePlugin from 'prettier/plugins/estree';
import htmlPlugin from 'prettier/plugins/html';
import cssPlugin from 'prettier/plugins/postcss';

let isSetup = false;

export const parseKeybinding = (bindingStr, monaco) => {
  if (!bindingStr || !monaco) return 0;
  const parts = bindingStr.toLowerCase().split('+');
  let result = 0;
  parts.forEach(part => {
    part = part.trim();
    if (part === 'ctrl' || part === 'cmd') result |= monaco.KeyMod.CtrlCmd;
    else if (part === 'shift') result |= monaco.KeyMod.Shift;
    else if (part === 'alt') result |= monaco.KeyMod.Alt;
    else if (part.length === 1) {
      result |= monaco.KeyCode[`Key${part.toUpperCase()}`];
    }
  });
  return result;
};

export const setupMonaco = (monaco) => {
  if (isSetup || !monaco) return;
  isSetup = true;

  // 1. Code Formatting with Prettier
  const formatDocument = async (model) => {
    const text = model.getValue();
    const language = model.getLanguageId();
    
    let parser = 'babel';
    let plugins = [babelPlugin, estreePlugin];

    if (language === 'html') {
      parser = 'html';
      plugins = [htmlPlugin];
    } else if (language === 'css' || language === 'scss' || language === 'less') {
      parser = 'css';
      plugins = [cssPlugin];
    } else if (language === 'json') {
      parser = 'json';
      plugins = [babelPlugin, estreePlugin];
    }

    try {
      const formatted = await prettier.format(text, {
        parser,
        plugins,
        singleQuote: true,
        trailingComma: 'es5',
      });
      return [
        {
          range: model.getFullModelRange(),
          text: formatted,
        }
      ];
    } catch (e) {
      console.error('Prettier formatting error:', e);
      return [];
    }
  };

  // Register formatting provider for common web languages
  ['javascript', 'typescript', 'html', 'css', 'json'].forEach(lang => {
    monaco.languages.registerDocumentFormattingEditProvider(lang, {
      provideDocumentFormattingEdits: async (model, options, token) => {
        return await formatDocument(model);
      }
    });
  });

  // 2. Snippets
  const createDependencyProposals = (range) => {
    return [
      {
        label: 'console.log',
        kind: monaco.languages.CompletionItemKind.Snippet,
        documentation: 'Log to console',
        insertText: 'console.log(${1:obj});',
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        range: range
      },
      {
        label: 'rfc',
        kind: monaco.languages.CompletionItemKind.Snippet,
        documentation: 'React Functional Component',
        insertText: [
          "import React from 'react';",
          '',
          'export const ${1:ComponentName} = () => {',
          '  return (',
          '    <div>',
          '      ${2}',
          '    </div>',
          '  );',
          '};'
        ].join('\n'),
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        range: range
      },
      {
        label: 'useEffect',
        kind: monaco.languages.CompletionItemKind.Snippet,
        documentation: 'React useEffect Hook',
        insertText: [
          'useEffect(() => {',
          '  ${1}',
          '}, [${2}]);'
        ].join('\n'),
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        range: range
      }
    ];
  };

  monaco.languages.registerCompletionItemProvider('javascript', {
    provideCompletionItems: function(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn
      };
      return {
        suggestions: createDependencyProposals(range)
      };
    }
  });
};
