import type { RecipeLine } from '../../../shared/recipes';

export type PrintRecipeContext = {
  patientName: string;
  doctorName?: string | null;
  dateLabel: string;
};

function createSheet(doc: Document, isFront: boolean) {
  const sheet = doc.createElement('section');
  sheet.className = isFront ? 'sheet sheet-front' : 'sheet sheet-back';
  const body = doc.createElement('div');
  body.className = 'sheet-body';
  sheet.appendChild(body);
  doc.body.appendChild(sheet);
  return body;
}

function overflows(body: HTMLElement) {
  return body.scrollHeight > body.clientHeight + 1;
}

function buildArticle(doc: Document, line: RecipeLine) {
  const article = doc.createElement('article');
  if (line.category.trim()) {
    const cat = doc.createElement('p');
    cat.className = 'category';
    cat.textContent = line.category;
    article.appendChild(cat);
  }
  const title = doc.createElement('h2');
  title.textContent = line.productName;
  article.appendChild(title);

  if (line.usage.trim()) {
    const usage = doc.createElement('p');
    const strong = doc.createElement('strong');
    strong.textContent = 'Forma de uso. ';
    usage.appendChild(strong);
    usage.appendChild(doc.createTextNode(line.usage));
    article.appendChild(usage);
  }
  if (line.recommendation.trim()) {
    const rec = doc.createElement('p');
    rec.textContent = line.recommendation;
    article.appendChild(rec);
  }
  return article;
}

function appendSplitParagraph(
  doc: Document,
  getBody: () => HTMLElement,
  nextPage: () => HTMLElement,
  label: string | null,
  text: string,
) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;

  let index = 0;
  let useLabel = Boolean(label);

  while (index < words.length) {
    let body = getBody();
    const p = doc.createElement('p');
    if (useLabel && label) {
      const strong = doc.createElement('strong');
      strong.textContent = label;
      p.appendChild(strong);
    }
    const textNode = doc.createTextNode('');
    p.appendChild(textNode);
    body.appendChild(p);

    // Binary search the maximum number of words that fit on the current sheet
    let low = 1;
    let high = words.length - index;
    let best = 0;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      textNode.textContent = words.slice(index, index + mid).join(' ');
      if (!overflows(body)) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    if (best === 0) {
      p.remove();
      body = nextPage();
      // Safety: if even a single word overflows an empty sheet, force at least 1 word
      const forced = doc.createElement('p');
      if (useLabel && label) {
        const strong = doc.createElement('strong');
        strong.textContent = label;
        forced.appendChild(strong);
      }
      forced.appendChild(doc.createTextNode(words[index]));
      body.appendChild(forced);
      if (!overflows(body)) {
        // Re-run binary search on the new sheet starting from this index
        forced.remove();
        continue;
      }
      index += 1;
      useLabel = false;
      continue;
    }

    textNode.textContent = words.slice(index, index + best).join(' ');
    index += best;
    useLabel = false;
    if (index < words.length) nextPage();
  }
}

export function paginateRecipeIntoDocument(
  doc: Document,
  context: PrintRecipeContext,
  lines: RecipeLine[],
) {
  let currentBody = createSheet(doc, true);
  const nextPage = () => {
    currentBody = createSheet(doc, false);
    return currentBody;
  };

  const header = doc.createElement('header');
  const meta = doc.createElement('p');
  meta.className = 'meta';
  meta.appendChild(doc.createTextNode(context.patientName || '—'));
  meta.appendChild(doc.createElement('br'));
  meta.appendChild(doc.createTextNode(context.dateLabel));
  header.appendChild(meta);
  currentBody.appendChild(header);

  for (const line of lines) {
    const hadItems = currentBody.querySelector('article') !== null;
    const article = buildArticle(doc, line);
    currentBody.appendChild(article);

    if (!overflows(currentBody)) continue;

    // Try moving the whole product block to the next sheet first (keeps products intact)
    if (hadItems) {
      article.remove();
      nextPage();
      currentBody.appendChild(article);
      if (!overflows(currentBody)) continue;
    }

    // Single product exceeds remaining sheet space: split cleanly across sheets
    article.remove();
    const headBlock = doc.createElement('div');
    headBlock.className = 'item-head';
    if (line.category.trim()) {
      const cat = doc.createElement('p');
      cat.className = 'category';
      cat.textContent = line.category;
      headBlock.appendChild(cat);
    }
    const title = doc.createElement('h2');
    title.textContent = line.productName;
    headBlock.appendChild(title);
    currentBody.appendChild(headBlock);
    if (overflows(currentBody)) {
      headBlock.remove();
      nextPage();
      currentBody.appendChild(headBlock);
    }

    if (line.usage.trim()) {
      appendSplitParagraph(doc, () => currentBody, nextPage, 'Forma de uso. ', line.usage);
    }
    if (line.recommendation.trim()) {
      appendSplitParagraph(doc, () => currentBody, nextPage, null, line.recommendation);
    }
    const spacer = doc.createElement('div');
    spacer.className = 'item-gap';
    currentBody.appendChild(spacer);
  }
}

export function printRecipe(context: PrintRecipeContext, lines: RecipeLine[]) {
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Receta</title>
  <style>
    @page { size: 20cm 20cm; margin: 0; }
    html, body { margin: 0; padding: 0; width: 20cm; }
    body {
      font-family: Georgia, "Times New Roman", serif;
      color: #1c2b33;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 20cm;
      height: 20cm;
      box-sizing: border-box;
      overflow: hidden;
    }
    .sheet:not(:last-child) {
      break-after: page;
      page-break-after: always;
    }
    .sheet-front { padding: 5.4cm 1.5cm 5cm 1.5cm; }
    .sheet-back { padding: 1.5cm; }
    .sheet-body {
      width: 100%;
      height: 100%;
      overflow: hidden;
    }
    header { margin-bottom: 8px; }
    .meta { margin: 0 0 8px; font-size: 12px; line-height: 1.35; }
    article { margin: 0 0 8px; }
    .item-gap { height: 6px; }
    .category { margin: 0; font-size: 9px; letter-spacing: 0.06em; text-transform: uppercase; color: #5c6b73; }
    h2 { margin: 1px 0 3px; font-size: 13px; }
    p { margin: 0 0 3px; font-size: 11px; line-height: 1.3; }
  </style>
</head>
<body></body>
</html>`;

  const frame = document.createElement('iframe');
  frame.setAttribute('title', 'Receta');
  frame.style.position = 'fixed';
  frame.style.left = '-9999px';
  frame.style.top = '0';
  frame.style.width = '20cm';
  frame.style.height = '20cm';
  frame.style.border = '0';
  frame.style.opacity = '0';
  frame.style.pointerEvents = 'none';
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  const run = () => {
    paginateRecipeIntoDocument(doc, context, lines);
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 1500);
  };
  if (frame.contentWindow?.document.readyState === 'complete') run();
  else frame.onload = run;
}
