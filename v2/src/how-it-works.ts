// "How it works" page: typeset every .tex (inline) and .tex-block (display)
// element with KaTeX. The TeX source is the element's text.
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './how-it-works.css';

for (const el of document.querySelectorAll<HTMLElement>('.tex, .tex-block')) {
  katex.render(el.textContent ?? '', el, {
    displayMode: el.classList.contains('tex-block'),
    throwOnError: false,
  });
}
