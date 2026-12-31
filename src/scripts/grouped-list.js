// Group headers and item rows share one scrollable, virtualized layout.
function createGroupedLayout(items, getCategory, getName, columns, rowHeight) {
  const groups = new Map();

  items.forEach((item, index) => {
    const category = getCategory(item);
    if (!groups.has(category.key)) {
      groups.set(category.key, { ...category, entries: [] });
    }
    groups.get(category.key).entries.push({ item, index });
  });

  const rows = [];
  let height = 0;
  const addRow = (row, rowSize) => {
    rows.push({ ...row, top: height, height: rowSize });
    height += rowSize;
  };

  const ordered = [...groups.values()].sort((a, b) =>
    (a.order ?? 0) - (b.order ?? 0) || a.label.localeCompare(b.label));

  for (const group of ordered) {
    group.entries.sort((a, b) => getName(a.item).localeCompare(getName(b.item)));
    addRow({ kind: "header", label: group.label, count: group.entries.length }, 34);
    for (let i = 0; i < group.entries.length; i += columns) {
      addRow({ kind: "items", entries: group.entries.slice(i, i + columns) }, rowHeight);
    }
  }

  return { rows, height };
}

const renderedGroupWindows = new WeakMap();

function drawGroupedWindow(list, layout, renderRow) {
  if (!layout || !layout.rows.length) {
    return;
  }

  const { rows, height } = layout;
  const maxScroll = Math.max(0, height - list.clientHeight + 14);
  if (list.scrollTop > maxScroll) {
    list.scrollTop = maxScroll;
  }
  const start = Math.max(0, list.scrollTop - 320);
  const end = list.scrollTop + Math.max(list.clientHeight, 360) + 320;
  let first = 0;
  let high = rows.length;

  while (first < high) {
    const middle = Math.floor((first + high) / 2);
    if (rows[middle].top + rows[middle].height <= start) {
      first = middle + 1;
    } else {
      high = middle;
    }
  }

  let last = first;
  while (last < rows.length && rows[last].top < end) {
    last++;
  }

  const previous = renderedGroupWindows.get(list);
  if (previous?.layout === layout && previous.first === first && previous.last === last) {
    return;
  }
  renderedGroupWindows.set(list, { layout, first, last });

  const fragment = document.createDocumentFragment();
  const spacer = size => {
    const element = document.createElement("div");
    element.className = "item-spacer";
    element.style.height = `${size}px`;
    return element;
  };

  if (first < rows.length && rows[first].top) {
    fragment.append(spacer(rows[first].top));
  }
  for (let i = first; i < last; i++) {
    const row = rows[i];
    if (row.kind === "header") {
      const heading = document.createElement("h3");
      heading.className = "group-heading";
      heading.textContent = `${row.label} (${row.count})`;
      fragment.append(heading);
    } else {
      fragment.append(renderRow(row.entries));
    }
  }
  const bottom = last < rows.length ? rows[last].top : height;
  if (bottom < height) {
    fragment.append(spacer(height - bottom));
  }
  list.replaceChildren(fragment);
}
