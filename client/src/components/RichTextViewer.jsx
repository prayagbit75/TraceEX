import { useEffect, useMemo, useRef } from 'react';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import cpp from 'highlight.js/lib/languages/cpp';
import python from 'highlight.js/lib/languages/python';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import sql from 'highlight.js/lib/languages/sql';
import go from 'highlight.js/lib/languages/go';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';

hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('python', python);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('go', go);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('json', json);

export default function RichTextViewer({ html }) {
  const containerRef = useRef(null);

  // Defense-in-depth client sanitization (server already sanitizes with sanitize-html)
  const safeHtml = useMemo(() => {
    return DOMPurify.sanitize(html || '', {
      ADD_ATTR: ['target', 'rel']
    });
  }, [html]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.querySelectorAll('pre code').forEach((block) => {
      if (!block.dataset.highlighted) {
        hljs.highlightElement(block);
      }
    });
  }, [safeHtml]);

  return (
    <div
      ref={containerRef}
      className="traceex-prose"
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
